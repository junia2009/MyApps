// X(旧 Twitter)への自動投稿。GitHub Actions(.github/workflows/x-post.yml)が決まった曜日・時間に呼ぶ。
// 呼ばれるたびに、在庫(promo/x/queue/)から1件だけ出して promo/x/sent/ へ移す。確認なしで出る。
// 出す順: at: の日時が来たもの(古い順)→ at: のないもの(ファイル名の順)。
// at: がまだ先のものは、その日時を過ぎてから最初の回で出る。
//
//   node scripts/x-post.mjs          次の1件を投稿する
//   node scripts/x-post.mjs --check  予約を読んで、書き方の誤りだけを確かめる(投稿しない)
//   DRY_RUN=1 node scripts/x-post.mjs  投稿のかわりに、出す内容を表示するだけ
//
// 鍵は環境変数から読む(リポジトリには書かない):
//   X_API_KEY / X_API_SECRET / X_ACCESS_TOKEN / X_ACCESS_SECRET
// 予約の書き方は promo/x/README.md。外部ライブラリは使わない。

import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, renameSync, existsSync, mkdirSync } from 'node:fs';
import { join, basename, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const QUEUE_DIR = join(ROOT, 'promo/x/queue');
export const SENT_DIR = join(ROOT, 'promo/x/sent');
const API = 'https://api.x.com/2';

// 1回の実行で出すのは1件まで。
const MAX_PER_RUN = 1;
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

// ───────── OAuth 1.0a(ユーザーとして投稿するための署名) ─────────

export const pct = (s) => encodeURIComponent(s).replace(/[!'()*]/g, (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase());

/** 署名をつくる。params には URL のクエリと(フォーム送信なら)本文の項目を入れる。JSON や multipart の本文は入れない。 */
export function oauthSignature(method, url, params, consumerSecret, tokenSecret) {
  const norm = Object.entries(params)
    .map(([k, v]) => [pct(k), pct(String(v))])
    .sort(([a, av], [b, bv]) => (a < b ? -1 : a > b ? 1 : av < bv ? -1 : av > bv ? 1 : 0))
    .map(([k, v]) => `${k}=${v}`)
    .join('&');
  const base = [method.toUpperCase(), pct(url), pct(norm)].join('&');
  return createHmac('sha1', `${pct(consumerSecret)}&${pct(tokenSecret)}`).update(base).digest('base64');
}

export function oauthHeader(method, url, keys, { nonce = randomBytes(16).toString('hex'), timestamp = Math.floor(Date.now() / 1000) } = {}) {
  const u = new URL(url);
  const oauth = {
    oauth_consumer_key: keys.apiKey,
    oauth_nonce: nonce,
    oauth_signature_method: 'HMAC-SHA1',
    oauth_timestamp: String(timestamp),
    oauth_token: keys.accessToken,
    oauth_version: '1.0',
  };
  const query = Object.fromEntries(u.searchParams);
  const sig = oauthSignature(method, u.origin + u.pathname, { ...query, ...oauth }, keys.apiSecret, keys.accessSecret);
  return 'OAuth ' + Object.entries({ ...oauth, oauth_signature: sig }).map(([k, v]) => `${pct(k)}="${pct(v)}"`).join(', ');
}

// ───────── X API ─────────

function keysFromEnv() {
  const keys = {
    apiKey: process.env.X_API_KEY,
    apiSecret: process.env.X_API_SECRET,
    accessToken: process.env.X_ACCESS_TOKEN,
    accessSecret: process.env.X_ACCESS_SECRET,
  };
  const missing = Object.entries({ X_API_KEY: keys.apiKey, X_API_SECRET: keys.apiSecret, X_ACCESS_TOKEN: keys.accessToken, X_ACCESS_SECRET: keys.accessSecret })
    .filter(([, v]) => !v).map(([k]) => k);
  if (missing.length) throw new Error(`鍵が設定されていません: ${missing.join(', ')}(GitHub の Settings → Secrets and variables → Actions)`);
  return keys;
}

async function call(method, url, keys, body, headers = {}) {
  const res = await fetch(url, { method, body, headers: { Authorization: oauthHeader(method, url, keys), ...headers } });
  const raw = await res.text();
  let json = null;
  try { json = JSON.parse(raw); } catch { /* 本文が JSON でないときはそのまま出す */ }
  if (!res.ok) throw new Error(`X API ${res.status} ${url}\n${raw.slice(0, 800)}`);
  return json;
}

async function uploadImage(path, alt, keys) {
  const form = new FormData();
  const type = IMAGE_TYPES[extname(path).toLowerCase()];
  form.append('media', new Blob([readFileSync(path)], { type }), basename(path));
  form.append('media_category', 'tweet_image');
  const res = await call('POST', `${API}/media/upload`, keys, form);
  const id = res?.data?.id ?? res?.media_id_string;
  if (!id) throw new Error(`画像を上げたのに ID が返りませんでした: ${JSON.stringify(res).slice(0, 400)}`);
  if (alt) {
    await call('POST', `${API}/media/metadata`, keys, JSON.stringify({ id, metadata: { alt_text: { text: alt.slice(0, 1000) } } }), { 'Content-Type': 'application/json' })
      .catch((e) => console.warn('代替テキストは付けられませんでした(投稿は続けます):', e.message));
  }
  return id;
}

export async function publish(post, keys, root = ROOT) {
  const body = { text: post.text };
  if (post.image) body.media = { media_ids: [await uploadImage(join(root, post.image), post.alt, keys)] };
  const res = await call('POST', `${API}/tweets`, keys, JSON.stringify(body), { 'Content-Type': 'application/json' });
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
  const due = duePosts(queue.filter((p) => problems(p).length === 0), now);
  if (!due.length) {
    console.log(`今出せる投稿がありません(待ち ${queue.length} 件)`);
    if (!queue.length) { console.error('在庫が空です。promo/x/queue/ に投稿文を足してください'); process.exitCode = 1; }
    return;
  }

  const keys = dry ? null : keysFromEnv();
  for (const p of due) {
    if (dry) { console.log(`[DRY_RUN] ${p.name} を出すところでした\n${p.text}\n画像: ${p.image ?? 'なし'}`); continue; }
    const id = await publish(p, keys);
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
