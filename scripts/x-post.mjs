// X(旧 Twitter)への自動投稿。GitHub Actions(.github/workflows/x-post.yml)が決まった曜日・時間に呼ぶ。
// 呼ばれるたびに、在庫(promo/x/queue/)から1件だけ出して promo/x/sent/ へ移す。確認なしで出る。
// 出す順: at: の日時が来たもの(古い順)→ at: のないもの(ファイル名の順)。
// at: がまだ先のものは、その日時を過ぎてから最初の回で出る。
//
//   node scripts/x-post.mjs          次の1件を投稿する
//   node scripts/x-post.mjs --check  予約を読んで、書き方の誤りだけを確かめる(投稿しない)
//   DRY_RUN=1 node scripts/x-post.mjs  投稿せず、鍵が使えるか(どのアカウントか)と次に出す内容を表示する
//
// 鍵は環境変数から読む(リポジトリには書かない。OAuth 2.0):
//   X_CLIENT_ID / X_CLIENT_SECRET / X_REFRESH_TOKEN
//   X_NEW_REFRESH_FILE … 入れかわった次のリフレッシュトークンを書き出す先(ワークフローが Secrets へもどす)
// 予約の書き方は promo/x/README.md。外部ライブラリは使わない。

import { readFileSync, readdirSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { join, basename, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const QUEUE_DIR = join(ROOT, 'promo/x/queue');
export const SENT_DIR = join(ROOT, 'promo/x/sent');
const API = 'https://api.x.com/2';

// 1回の実行で出すのは1件まで。
const MAX_PER_RUN = 1;
// 自動で出す曜日(日本時間。0 = 日曜)。Cloudflare の目覚まし(workers/x-alarm)と GitHub の予備の定期実行もこれに合わせる。
export const POST_DAYS = [1, 3, 5];
// 画像は X の上限(5MB)まで。
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const IMAGE_TYPES = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.gif': 'image/gif' };

// ───────── 予約ファイルを読む ─────────

/**
 * 予約ファイル(先頭に --- で囲んだ設定、そのあとが本文)を読む。
 * at:(この日時より後に出す)は書かなくてよい。時刻は日本時間として読む。
 */
export function parsePost(source, name = '') {
  const m = source.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error(`${name}: 先頭に --- で囲んだ設定(at: など)がありません`);
  const meta = {};
  for (const line of m[1].split(/\r?\n/)) {
    const t = line.replace(/\s+#.*$/, '').trim();
    if (!t || t.startsWith('#')) continue;
    const kv = t.match(/^([a-z_]+)\s*:\s*(.*)$/);
    if (!kv) throw new Error(`${name}: 設定の行が読めません「${line}」`);
    meta[kv[1]] = kv[2].replace(/^["']|["']$/g, '');
  }
  const text = m[2].replace(/\s+$/, '');
  const at = meta.at ? parseJst(meta.at) : null;
  if (meta.at && !at) throw new Error(`${name}: at: の日時が読めません「${meta.at}」(例: 2026-12-15 19:00)`);
  if (!text) throw new Error(`${name}: 本文が空です`);
  return { name, at, atLabel: meta.at || '(在庫)', image: meta.image || null, alt: meta.alt || null, allowUrl: meta.allow_url === 'true', text };
}

/** 「2026-12-15 19:00」を日本時間として Date にする。 */
export function parseJst(s) {
  const m = String(s).trim().match(/^(\d{4})-(\d{1,2})-(\d{1,2})[ T](\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const [, y, mo, d, h, mi] = m.map(Number);
  if (mo < 1 || mo > 12 || d < 1 || d > 31 || h > 23 || mi > 59) return null;
  return new Date(Date.UTC(y, mo - 1, d, h - 9, mi));
}

/**
 * X が数える文字数。日本語などは1文字を2と数え、280まで(全角なら140字)。
 * URL は長さにかかわらず23と数える。
 */
export function weightedLength(text) {
  let n = 0;
  const rest = text.replace(/https?:\/\/\S+/g, () => { n += 23; return ''; });
  for (const ch of rest.normalize('NFC')) {
    const c = ch.codePointAt(0);
    const light = c <= 0x10ff || (c >= 0x2000 && c <= 0x200d) || (c >= 0x2010 && c <= 0x201f) || (c >= 0x2032 && c <= 0x2037);
    n += light ? 1 : 2;
  }
  return n;
}

export const hasUrl = (text) => /https?:\/\/|\b[a-z0-9-]+\.(com|net|org|io|dev|app|jp|me)\b/i.test(text);

/** 投稿してよい形かを確かめる。だめなら理由の配列を返す。 */
export function problems(post, root = ROOT) {
  const out = [];
  const len = weightedLength(post.text);
  if (len > 280) out.push(`本文が長すぎます(${len}/280。全角なら140字まで)`);
  if (hasUrl(post.text) && !post.allowUrl) {
    out.push('本文に URL があります。URL 入りの投稿は1件 約0.20ドルかかるので、入れるなら設定に allow_url: true を書いてください');
  }
  if (post.image) {
    const p = join(root, post.image);
    const type = IMAGE_TYPES[extname(p).toLowerCase()];
    if (!type) out.push(`画像の形式が使えません: ${post.image}(jpg / png / webp / gif)`);
    else if (!existsSync(p)) out.push(`画像が見つかりません: ${post.image}`);
    else if (readFileSync(p).length > MAX_IMAGE_BYTES) out.push(`画像が 5MB をこえています: ${post.image}`);
  }
  return out;
}

export function loadQueue(dir = QUEUE_DIR) {
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((f) => f.endsWith('.md') && !f.startsWith('_'))
    .map((f) => parsePost(readFileSync(join(dir, f), 'utf8'), f))
    .sort(postOrder);
}

/** 日時つき(古い順)→ 日時なし(ファイル名の順)。 */
export function postOrder(a, b) {
  if (a.at && b.at) return a.at - b.at || a.name.localeCompare(b.name);
  if (a.at || b.at) return a.at ? -1 : 1;
  return a.name.localeCompare(b.name);
}

/** 今出せるもの(日時なし、または日時を過ぎたもの)を出す順に、最大 limit 件。 */
export function duePosts(queue, now = new Date(), limit = MAX_PER_RUN) {
  return [...queue].filter((p) => !p.at || p.at <= now).sort(postOrder).slice(0, limit);
}

// ───────── OAuth 2.0(ユーザーとして投稿するための鍵) ─────────
//
// X の Developer Console で「自分のアカウント用のアクセストークンとリフレッシュトークン」を生成し、
// リフレッシュトークンを Secrets に置く。アクセストークンは2時間ほどで切れるので、毎回リフレッシュトークンから
// 取りなおす。そのときリフレッシュトークンも新しいものに入れかわる(古いものは使えなくなる)ので、
// 新しいほうを X_NEW_REFRESH_FILE に書き出し、ワークフローが Secrets へ書きもどす。

export const TOKEN_URL = `${API}/oauth2/token`;

/** リフレッシュトークンから、アクセストークン(と次のリフレッシュトークン)をもらう。 */
export async function refreshAccessToken({ clientId, clientSecret, refreshToken }, fetchImpl = fetch) {
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
  if (clientSecret) headers.Authorization = 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const body = new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refreshToken, client_id: clientId });
  const res = await fetchImpl(TOKEN_URL, { method: 'POST', headers, body: body.toString() });
  const raw = await res.text();
  if (!res.ok) {
    throw new Error(`リフレッシュトークンで鍵を取りなおせませんでした(${res.status})。` +
      `Developer Console でアクセストークンとリフレッシュトークンを生成しなおし、X_REFRESH_TOKEN を登録しなおしてください。\n${raw.slice(0, 400)}`);
  }
  const json = JSON.parse(raw);
  if (!json.access_token) throw new Error('アクセストークンが返りませんでした');
  return { accessToken: json.access_token, refreshToken: json.refresh_token || refreshToken, scope: json.scope || '' };
}

// ───────── X API ─────────

function credsFromEnv() {
  const env = { X_CLIENT_ID: process.env.X_CLIENT_ID, X_REFRESH_TOKEN: process.env.X_REFRESH_TOKEN };
  const missing = Object.entries(env).filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error(`鍵が設定されていません: ${missing.join(', ')}(GitHub の Settings → Secrets and variables → Actions)`);
  return { clientId: env.X_CLIENT_ID, clientSecret: process.env.X_CLIENT_SECRET || '', refreshToken: env.X_REFRESH_TOKEN };
}

/** 鍵を取りなおし、新しいリフレッシュトークンをすぐ書き出す(このあと投稿が失敗しても、なくさないように)。 */
async function login() {
  const t = await refreshAccessToken(credsFromEnv());
  if (process.env.GITHUB_ACTIONS) for (const v of [t.accessToken, t.refreshToken]) console.log(`::add-mask::${v}`);
  if (process.env.X_NEW_REFRESH_FILE) writeFileSync(process.env.X_NEW_REFRESH_FILE, t.refreshToken, { mode: 0o600 });
  if (t.scope) console.log(`鍵の権限: ${t.scope}`);
  // X は media.write を「media」と返すことがあるので、頭が合えばよしとする
  const have = t.scope.split(' ');
  const need = ['tweet.write', 'media', 'offline.access'].filter((s) => t.scope && !have.some((h) => h === s || h.startsWith(s + '.')));
  if (need.length) console.log(`::warning::鍵に ${need.join(' / ')} の権限がありません。Actions の「X の鍵をつくりなおす」で取りなおしてください(promo/x/README.md)`);
  return t.accessToken;
}

async function call(method, url, token, body, headers = {}) {
  const res = await fetch(url, { method, body, headers: { Authorization: `Bearer ${token}`, ...headers } });
  const raw = await res.text();
  let json = null;
  try { json = JSON.parse(raw); } catch { /* 本文が JSON でないときはそのまま出す */ }
  if (!res.ok) throw new Error(`X API ${res.status} ${url}\n${raw.slice(0, 800)}`);
  return json;
}

async function uploadImage(path, alt, token) {
  const form = new FormData();
  const type = IMAGE_TYPES[extname(path).toLowerCase()];
  form.append('media', new Blob([readFileSync(path)], { type }), basename(path));
  form.append('media_category', 'tweet_image');
  const res = await call('POST', `${API}/media/upload`, token, form);
  const id = res?.data?.id ?? res?.media_id_string;
  if (!id) throw new Error(`画像を上げたのに ID が返りませんでした: ${JSON.stringify(res).slice(0, 400)}`);
  if (alt) {
    await call('POST', `${API}/media/metadata`, token, JSON.stringify({ id, metadata: { alt_text: { text: alt.slice(0, 1000) } } }), { 'Content-Type': 'application/json' })
      .catch((e) => console.warn('代替テキストは付けられませんでした(投稿は続けます):', e.message));
  }
  return id;
}

export async function publish(post, token, root = ROOT) {
  const body = { text: post.text };
  if (post.image) {
    // 画像が上がらなくても(鍵に media.write がない など)、文章だけで出して在庫を止めない
    try { body.media = { media_ids: [await uploadImage(join(root, post.image), post.alt, token)] }; }
    catch (e) { console.log(`::warning::画像を上げられなかったので、文章だけで投稿します。${e.message.split('\n')[0]}`); }
  }
  const res = await call('POST', `${API}/tweets`, token, JSON.stringify(body), { 'Content-Type': 'application/json' });
  const id = res?.data?.id;
  if (!id) throw new Error(`投稿したのに ID が返りませんでした: ${JSON.stringify(res).slice(0, 400)}`);
  return id;
}

/** 出し終えた予約を sent/ へ移し、いつ出たか・どの投稿かを書き足す。 */
function markSent(post, tweetId, now) {
  mkdirSync(SENT_DIR, { recursive: true });
  const from = join(QUEUE_DIR, post.name);
  const src = readFileSync(from, 'utf8');
  const stamp = `posted_at: ${now.toISOString()}\ntweet_id: ${tweetId}\nurl: https://x.com/i/web/status/${tweetId}\n`;
  writeFileSync(from, src.replace(/^(﻿?---\r?\n)/, `$1${stamp}`));
  renameSync(from, join(SENT_DIR, post.name));
}

/** 日本時間の「年-月-日」と曜日。 */
export function jstDay(d) {
  const j = new Date(d.getTime() + 9 * 3600_000);
  return { date: j.toISOString().slice(0, 10), weekday: j.getUTCDay() };
}

/** 自動の実行で出さない理由(出してよければ null)。 */
export function skipReason(now, last) {
  const today = jstDay(now);
  if (!POST_DAYS.includes(today.weekday)) return `今日(${today.date})は投稿する曜日ではない`;
  if (last && jstDay(last).date === today.date) return `今日(${today.date})はもう出している`;
  return null;
}

/** sent/ のうち、いちばん新しい投稿の時刻。 */
export function lastPostedAt(dir = SENT_DIR) {
  if (!existsSync(dir)) return null;
  let last = null;
  for (const f of readdirSync(dir).filter((f) => f.endsWith('.md'))) {
    const m = readFileSync(join(dir, f), 'utf8').match(/^posted_at:\s*(\S+)/m);
    const t = m && new Date(m[1]);
    if (t && !isNaN(t) && (!last || t > last)) last = t;
  }
  return last;
}

// ───────── 本体 ─────────

async function main() {
  const check = process.argv.includes('--check');
  const dry = process.env.DRY_RUN === '1';
  const queue = loadQueue();
  let bad = 0;
  for (const p of queue) {
    for (const why of problems(p)) { console.error(`✗ ${p.name}: ${why}`); bad++; }
  }
  if (check) {
    for (const p of queue) console.log(`・${p.atLabel}  ${p.name}(${weightedLength(p.text)}/280${p.image ? '、画像あり' : ''})`);
    console.log(bad ? `\n誤りが ${bad} 件あります` : `\n予約 ${queue.length} 件、どれも出せる形です`);
    process.exit(bad ? 1 : 0);
  }

  const now = new Date();
  // 自動の実行(Cloudflare の目覚まし・GitHub の予備の定期実行)は、決めた曜日の、まだ出していない日にだけ出す。
  // GitHub の定期実行は丸一日おくれて走ることがある(12/14 月曜の回が 12/15 火曜に走って投稿した)ので、
  // 「前の投稿から何時間」ではなく、日本時間の曜日と日付で決める。手動の実行(X_FORCE=1)はいつでも出す。
  if (process.env.X_FORCE !== '1') {
    const why = skipReason(now, lastPostedAt());
    if (why) { console.log(`${why}ので、今回は出しません`); return; }
  }
  const due = duePosts(queue.filter((p) => problems(p).length === 0), now);
  if (!due.length) {
    console.log(`今出せる投稿がありません(待ち ${queue.length} 件)`);
    if (!queue.length) { console.error('在庫が空です。promo/x/queue/ に投稿文を足してください'); process.exitCode = 1; }
    return;
  }

  const token = await login();
  if (dry) {
    const me = await call('GET', `${API}/users/me`, token).catch((e) => ({ error: e.message }));
    console.log(me?.data ? `鍵は使えます: @${me.data.username} として投稿します` : `鍵の確認: ${me.error ?? JSON.stringify(me)}`);
  }
  for (const p of due) {
    if (dry) { console.log(`[DRY_RUN] ${p.name} を出すところでした\n${p.text}\n画像: ${p.image ?? 'なし'}`); continue; }
    const id = await publish(p, token);
    markSent(p, id, now);
    console.log(`✓ ${p.name} を投稿しました https://x.com/i/web/status/${id}`);
  }
  const left = queue.length - due.length;
  if (!dry && left < 3) console.log(`::warning::投稿の在庫が残り ${left} 件です。promo/x/queue/ に足してください`);
  if (bad) process.exitCode = 1; // 書き方の誤りで出せない予約があることを、実行の結果でも知らせる
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
