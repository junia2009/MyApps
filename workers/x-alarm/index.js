// X の自動投稿の「目覚まし時計」。Cloudflare の Cron Triggers で月・水・金の 19:00(日本時間)に起きて、
// GitHub の「X に自動投稿」ワークフローを呼ぶだけ。投稿そのものは GitHub 側(scripts/x-post.mjs)がする。
// GitHub の定期実行は時間どおりに動く保証がない(遅れたり飛ばされたりする)ので、こちらで時間を守る。
// GitHub 側の定期実行も予備として残してあり、先にこちらで出ていれば、あとの回は何もしない。
//
// 秘密: GH_DISPATCH_TOKEN(MyApps の Actions を Read and write できる GitHub のトークン)
// 配信: .github/workflows/x-alarm.yml(main に push すると自動)

export const REPO = 'junia2009/MyApps';
export const WORKFLOW = 'x-post.yml';

export async function dispatch(env, fetchImpl = fetch) {
  const res = await fetchImpl(`https://api.github.com/repos/${REPO}/actions/workflows/${WORKFLOW}/dispatches`, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${env.GH_DISPATCH_TOKEN}`,
      Accept: 'application/vnd.github+json',
      'Content-Type': 'application/json',
      'User-Agent': 'x-alarm-worker',
      'X-GitHub-Api-Version': '2022-11-28',
    },
    // source: alarm … 手動実行とちがい、月・水・金の、まだ出していない日にだけ出す(二重投稿・曜日ちがいよけ)
    body: JSON.stringify({ ref: 'main', inputs: { dry_run: 'false', source: 'alarm' } }),
  });
  if (res.status !== 204) throw new Error(`GitHub ${res.status}: ${(await res.text()).slice(0, 300)}`);
}

export default {
  async scheduled(event, env, ctx) {
    // 失敗したら少し待ってもう一度(GitHub が一時的に落ちていることがある)
    for (let i = 0; i < 3; i++) {
      try { await dispatch(env); console.log('GitHub のワークフローを呼びました'); return; }
      catch (e) { console.error(`失敗(${i + 1}回目)`, e.message); await new Promise((r) => setTimeout(r, 20_000)); }
    }
    throw new Error('GitHub のワークフローを呼べませんでした');
  },
};
