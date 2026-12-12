// X の鍵(リフレッシュトークン)を、必要な権限つきで取りなおす。ワークフロー「X の鍵をつくりなおす」が呼ぶ。
// Developer Console の「生成」で出るトークンには画像を上げる権限(media.write)が付かないため、
// ふつうのログイン(OAuth 2.0 の認可コード)でトークンを作る。
//
// ログイン後にもらえる code は数十秒で切れるので、手で貼っていては間に合わない。そこで:
//   1. このスクリプトがログイン用の URL を出して、待ちに入る
//   2. X でログインして許可すると promo/x/callback.html に戻り、code 入りの Issue 作成画面へ自動で進む
//   3. 「Create」を押すと、待っていたこのスクリプトがすぐ code を拾って引きかえ、Issue は伏せて閉じる
//
// 環境変数: X_CLIENT_ID / X_CLIENT_SECRET / GITHUB_TOKEN / GITHUB_REPOSITORY / X_NEW_REFRESH_FILE

import { writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

export const SCOPES = ['tweet.read', 'tweet.write', 'users.read', 'media.write', 'offline.access'];
export const DEFAULT_REDIRECT = 'https://junia2009.github.io/MyApps/promo/x/callback.html';
export const ISSUE_TITLE = 'X の鍵の code';
// PKCE の確かめ用の文字列。plain で送るので URL にもそのまま載る。
// 引きかえにはクライアントシークレットも要る(鍵は Secrets にしかない)ので、これが見えても代わりに引きかえられない。
const VERIFIER = 'uribou-studio-x-autopost-pkce-verifier-0001';

export function authorizeUrl(clientId, redirectUri = DEFAULT_REDIRECT, state = 'uribou') {
  const q = new URLSearchParams({
    response_type: 'code', client_id: clientId, redirect_uri: redirectUri,
    scope: SCOPES.join(' '), state, code_challenge: VERIFIER, code_challenge_method: 'plain',
  });
  return `https://x.com/i/oauth2/authorize?${q}`;
}

export async function exchangeCode({ clientId, clientSecret, code, redirectUri = DEFAULT_REDIRECT }, fetchImpl = fetch) {
  const headers = { 'Content-Type': 'application/x-www-form-urlencoded' };
  if (clientSecret) headers.Authorization = 'Basic ' + Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
  const body = new URLSearchParams({ grant_type: 'authorization_code', code, redirect_uri: redirectUri, code_verifier: VERIFIER, client_id: clientId });
  const res = await fetchImpl('https://api.x.com/2/oauth2/token', { method: 'POST', headers, body: body.toString() });
  const raw = await res.text();
  if (!res.ok) throw new Error(`code を引きかえられませんでした(${res.status})。code はすぐ切れるので、ワークフローの実行からやりなおしてください。\n${raw.slice(0, 400)}`);
  const json = JSON.parse(raw);
  if (!json.refresh_token) throw new Error('リフレッシュトークンが返りませんでした(offline.access の権限が付いていない)');
  return { refreshToken: json.refresh_token, scope: json.scope || '' };
}

/** Issue の本文から code を取り出す(callback.html が「code: ...」で書く)。 */
export function codeFromIssue(body) {
  const m = String(body || '').match(/code:\s*([A-Za-z0-9._~-]+)/);
  return m ? m[1] : '';
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function gh(path, init = {}) {
  const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${process.env.GITHUB_TOKEN}`, Accept: 'application/vnd.github+json', 'Content-Type': 'application/json', ...init.headers },
  });
  if (!res.ok) throw new Error(`GitHub ${res.status} ${path}: ${(await res.text()).slice(0, 300)}`);
  return res.json();
}

async function main() {
  const clientId = process.env.X_CLIENT_ID;
  if (!clientId) throw new Error('X_CLIENT_ID が設定されていません');
  const owner = (process.env.GITHUB_REPOSITORY || '').split('/')[0];
  // Secrets の値はログや Summary で *** に伏せられてリンクが壊れるので、URL には伏せない写しを使う(クライアントID は秘密ではない)
  const url = authorizeUrl(process.env.X_CLIENT_ID_PUBLIC || clientId);
  const say = `**1.** [ここを押して X でログインし、「許可」(Authorize app)を押す](${url})\n\n` +
    `**2.** GitHub の Issue 作成画面に進むので、そのまま **Create** を押す\n\n` +
    `10分のあいだ待っています。`;
  console.log(`次の URL を開いて X でログインし、許可を押してください。\n${url}\n\nGitHub の Issue 作成画面に進んだら、そのまま Create を押してください(10分待ちます)。`);
  if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `## X の鍵をつくりなおす\n\n${say}\n`);

  const since = new Date(Date.now() - 60_000).toISOString();
  const seen = new Set();
  const until = Date.now() + 10 * 60_000;
  while (Date.now() < until) {
    const issues = await gh(`/issues?state=open&since=${since}&per_page=20&sort=created`);
    for (const is of issues) {
      if (seen.has(is.number) || is.pull_request || is.title !== ISSUE_TITLE) continue;
      seen.add(is.number);
      const code = codeFromIssue(is.body);
      // 使い終わった code は伏せて閉じる(code は数十秒で切れるので、引きかえを先にする)
      const close = () => gh(`/issues/${is.number}`, { method: 'PATCH', body: JSON.stringify({ body: '(使用済みの code は消しました)', state: 'closed' }) }).catch(() => {});
      if (is.user?.login !== owner || !code) { await close(); console.log(`Issue #${is.number} は使えないので閉じました`); continue; }
      if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${code}`);
      const t = await exchangeCode({ clientId, clientSecret: process.env.X_CLIENT_SECRET || '', code }).finally(close);
      if (process.env.GITHUB_ACTIONS) console.log(`::add-mask::${t.refreshToken}`);
      if (process.env.X_NEW_REFRESH_FILE) writeFileSync(process.env.X_NEW_REFRESH_FILE, t.refreshToken, { mode: 0o600 });
      console.log(`鍵を取りなおしました。権限: ${t.scope}`);
      if (process.env.GITHUB_STEP_SUMMARY) writeFileSync(process.env.GITHUB_STEP_SUMMARY, `## X の鍵をつくりなおしました\n\n権限: \`${t.scope}\`\n`);
      return;
    }
    await sleep(2000);
  }
  throw new Error('10分のあいだに Issue が来ませんでした。もう一度実行してください');
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  main().catch((e) => { console.error(e.message); process.exit(1); });
}
