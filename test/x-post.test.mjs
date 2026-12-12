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
