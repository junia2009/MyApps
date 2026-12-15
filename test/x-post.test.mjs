// node --test test/  で回す。X への自動投稿(scripts/x-post.mjs)の、投稿しない部分を確かめる。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parsePost, parseJst, weightedLength, hasUrl, problems, duePosts, refreshAccessToken, loadQueue } from '../scripts/x-post.mjs';

test('リフレッシュトークンから鍵を取りなおし、入れかわった次のトークンを返す', async () => {
  let seen;
  const fake = async (url, opt) => { seen = { url, ...opt }; return new Response(JSON.stringify({ access_token: 'AT', refresh_token: 'RT2', scope: 'tweet.write media.write offline.access' })); };
  const t = await refreshAccessToken({ clientId: 'cid', clientSecret: 'sec', refreshToken: 'RT1' }, fake);
  assert.deepEqual(t, { accessToken: 'AT', refreshToken: 'RT2', scope: 'tweet.write media.write offline.access' });
  assert.equal(seen.url, 'https://api.x.com/2/oauth2/token');
  assert.equal(seen.headers.Authorization, 'Basic ' + Buffer.from('cid:sec').toString('base64'));
  const body = new URLSearchParams(seen.body);
  assert.equal(body.get('grant_type'), 'refresh_token');
  assert.equal(body.get('refresh_token'), 'RT1');
  assert.equal(body.get('client_id'), 'cid');
});

test('次のトークンが返らなければ今のを使いつづけ、失敗はわかる言葉で止める', async () => {
  const keep = await refreshAccessToken({ clientId: 'c', refreshToken: 'RT1' }, async (u, o) => {
    assert.equal(o.headers.Authorization, undefined); // シークレットなし(公開クライアント)なら Basic をつけない
    return new Response('{"access_token":"AT"}');
  });
  assert.equal(keep.refreshToken, 'RT1');
  await assert.rejects(refreshAccessToken({ clientId: 'c', refreshToken: 'old' }, async () => new Response('{"error":"invalid_request"}', { status: 400 })), /生成しなおし/);
});

test('日時は日本時間として読む', () => {
  assert.equal(parseJst('2026-12-15 19:00').toISOString(), '2026-12-15T10:00:00.000Z');
  assert.equal(parseJst('2026-12-15T09:30').toISOString(), '2026-12-15T00:30:00.000Z');
  assert.equal(parseJst('12/15 19:00'), null);
  assert.equal(parseJst('2026-13-01 19:00'), null);
});

test('予約ファイルを読む(at: は書かなくてよい)', () => {
  const p = parsePost('---\nat: 2026-12-15 19:00  # 日本時間\nimage: media/x/og.jpg\nalt: "画面"\n---\n本文です\n\n二行目\n', 'a.md');
  assert.equal(p.at.toISOString(), '2026-12-15T10:00:00.000Z');
  assert.equal(p.image, 'media/x/og.jpg');
  assert.equal(p.alt, '画面');
  assert.equal(p.text, '本文です\n\n二行目');
  const q = parsePost('---\nimage: media/x/og.jpg\n---\n在庫\n', 'b.md');
  assert.equal(q.at, null);
  assert.throws(() => parsePost('本文だけ', 'c.md'), /設定/);
  assert.throws(() => parsePost('---\nat: あした\n---\n本文', 'd.md'), /日時が読めません/);
  assert.throws(() => parsePost('---\nimage: a.jpg\n---\n\n', 'e.md'), /本文が空/);
});

test('文字数は X の数え方(全角は2、URL は23)', () => {
  assert.equal(weightedLength('abc'), 3);
  assert.equal(weightedLength('あいう'), 6);
  assert.equal(weightedLength('見て https://example.com/very/long/path/here'), 4 + 1 + 23);
  assert.equal(weightedLength('🎮'), 2);
  const ok = 'あ'.repeat(140), ng = 'あ'.repeat(141);
  assert.deepEqual(problems({ text: ok, allowUrl: false, image: null }), []);
  assert.match(problems({ text: ng, allowUrl: false, image: null })[0], /長すぎ/);
});

test('URL は高いので、allow_url: true がないと止める', () => {
  assert.ok(hasUrl('遊んでね https://junia2009.github.io/MyApps/'));
  assert.ok(hasUrl('example.com で'));
  assert.ok(!hasUrl('#個人開発 のゲームです'));
  assert.match(problems({ text: 'https://a.com', allowUrl: false, image: null })[0], /URL/);
  assert.deepEqual(problems({ text: 'https://a.com', allowUrl: true, image: null }), []);
});

test('画像がないと止める', () => {
  assert.match(problems({ text: 'a', image: 'media/nai/og.jpg' })[0], /見つかりません/);
  assert.match(problems({ text: 'a', image: 'README.md' })[0], /形式/);
});

test('出す順: 日時が来たもの → 在庫(ファイル名順)。先の日時は待つ。1回1件', () => {
  const now = new Date('2026-12-15T12:00:00Z');
  const mk = (name, at) => ({ name, at: at ? new Date(at) : null });
  const q = [mk('020.md'), mk('010.md'), mk('later.md', '2026-12-20T00:00:00Z'), mk('due.md', '2026-12-15T10:00:00Z')];
  assert.deepEqual(duePosts(q, now).map((p) => p.name), ['due.md']);
  assert.deepEqual(duePosts(q, now, 9).map((p) => p.name), ['due.md', '010.md', '020.md']);
  assert.deepEqual(duePosts([mk('later.md', '2026-12-20T00:00:00Z')], now), []);
});

test('リポジトリの在庫がすべて出せる形になっている', () => {
  for (const p of loadQueue()) assert.deepEqual(problems(p), [], p.name);
});

test('鍵のつくりなおし: 画像の権限つきでログインし、Issue の code を引きかえる', async () => {
  const { authorizeUrl, codeFromIssue, exchangeCode } = await import('../scripts/x-auth.mjs');
  const u = new URL(authorizeUrl('cid'));
  assert.equal(u.origin + u.pathname, 'https://x.com/i/oauth2/authorize');
  for (const s of ['tweet.write', 'media.write', 'offline.access', 'users.read']) assert.ok(u.searchParams.get('scope').split(' ').includes(s), s);
  assert.equal(u.searchParams.get('redirect_uri'), 'https://junia2009.github.io/MyApps/promo/x/callback.html');
  assert.equal(codeFromIssue('code: Ab-1_c.d~e\n\n(このまま…)'), 'Ab-1_c.d~e');
  assert.equal(codeFromIssue('なにもない'), '');
  let seen;
  const t = await exchangeCode({ clientId: 'cid', clientSecret: 'sec', code: 'C' }, async (url, o) => { seen = o; return new Response('{"refresh_token":"R","scope":"media.write"}'); });
  assert.deepEqual(t, { refreshToken: 'R', scope: 'media.write' });
  const b = new URLSearchParams(seen.body);
  assert.equal(b.get('grant_type'), 'authorization_code');
  assert.equal(b.get('code_verifier'), u.searchParams.get('code_challenge')); // plain なので同じ文字列
  assert.equal(b.get('redirect_uri'), u.searchParams.get('redirect_uri'));
});

test('画像が上がらなくても、文章だけで投稿して在庫を止めない', async () => {
  const { publish } = await import('../scripts/x-post.mjs');
  const real = globalThis.fetch;
  const bodies = [];
  globalThis.fetch = async (url, o) => {
    if (url.endsWith('/media/upload')) return new Response('{"title":"Forbidden"}', { status: 403 });
    bodies.push(JSON.parse(o.body));
    return new Response('{"data":{"id":"42"}}');
  };
  try {
    const id = await publish({ text: 'こんにちは', image: 'media/hexfrontier/og.jpg', alt: null }, 'AT');
    assert.equal(id, '42');
    assert.deepEqual(bodies, [{ text: 'こんにちは' }]);
  } finally { globalThis.fetch = real; }
});

test('いちばん新しい投稿の時刻を sent/ から読む(予備の回で二重に出さないため)', async () => {
  const { lastPostedAt } = await import('../scripts/x-post.mjs');
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const { tmpdir } = await import('node:os');
  const d = mkdtempSync(tmpdir() + '/sent-');
  assert.equal(lastPostedAt(d), null);
  writeFileSync(d + '/a.md', '---\nposted_at: 2026-12-12T11:42:47.374Z\ntweet_id: 1\n---\nx\n');
  writeFileSync(d + '/b.md', '---\nposted_at: 2026-12-14T10:07:00.000Z\n---\ny\n');
  writeFileSync(d + '/_note.txt', 'posted_at: 2030-01-01T00:00:00Z');
  assert.equal(lastPostedAt(d).toISOString(), '2026-12-14T10:07:00.000Z');
});

test('自動の実行は、月・水・金の、まだ出していない日だけ出す(日本時間で数える)', async () => {
  const { skipReason } = await import('../scripts/x-post.mjs');
  const at = (s) => new Date(s);
  // 月曜の回が丸一日おくれて火曜に走っても出さない(12/15 に実際に起きた)
  assert.match(skipReason(at('2026-12-15T09:58:47Z'), at('2026-12-14T12:06:47Z')), /曜日ではない/);
  // 水曜 19:00(日本時間)の目覚まし: 前の投稿が火曜なら出す
  assert.equal(skipReason(at('2026-12-16T10:00:00Z'), at('2026-12-15T09:58:56Z')), null);
  // 同じ水曜に予備の回が来ても、もう出していれば出さない
  assert.match(skipReason(at('2026-12-16T13:07:00Z'), at('2026-12-16T10:00:30Z')), /もう出している/);
  // 日付の境目は日本時間: 金曜 23:59 JST(= 14:59 UTC)は金曜あつかい、土曜 0:30 JST(= 金曜 15:30 UTC)は土曜あつかい
  assert.equal(skipReason(at('2026-12-18T14:59:00Z'), null), null);
  assert.match(skipReason(at('2026-12-18T15:30:00Z'), null), /曜日ではない/);
});
