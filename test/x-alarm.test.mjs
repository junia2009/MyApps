// X の目覚まし時計(workers/x-alarm)が、GitHub のワークフローを正しく呼ぶかを確かめる。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dispatch } from '../workers/x-alarm/index.js';

test('x-post.yml を main で、目覚まし(alarm)として、本番(ためしでない)で呼ぶ', async () => {
  let seen;
  await dispatch({ GH_DISPATCH_TOKEN: 'T' }, async (url, o) => { seen = { url, ...o }; return new Response(null, { status: 204 }); });
  assert.equal(seen.url, 'https://api.github.com/repos/junia2009/MyApps/actions/workflows/x-post.yml/dispatches');
  assert.equal(seen.method, 'POST');
  assert.equal(seen.headers.Authorization, 'Bearer T');
  assert.ok(seen.headers['User-Agent']);
  assert.deepEqual(JSON.parse(seen.body), { ref: 'main', inputs: { dry_run: 'false', source: 'alarm' } });
});

test('GitHub がことわったら失敗にする', async () => {
  await assert.rejects(dispatch({ GH_DISPATCH_TOKEN: 'T' }, async () => new Response('Bad credentials', { status: 401 })), /401/);
});

test('呼ぶ先のワークフローが、目覚ましから来た回を二重投稿よけの対象にしている', () => {
  const y = readFileSync(new URL('../.github/workflows/x-post.yml', import.meta.url), 'utf8');
  assert.match(y, /source:/);
  assert.match(y, /inputs\.source != 'alarm'/);
  const w = readFileSync(new URL('../workers/x-alarm/wrangler.toml', import.meta.url), 'utf8');
  assert.match(w, /crons = \["0 10 \* \* MON,WED,FRI"\]/); // UTC 10時 = 日本時間 19時
});
