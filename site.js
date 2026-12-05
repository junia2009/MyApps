// トップページ・個人ページ・生成スクリプト(scripts/build.mjs)で共有する部品。
// ブラウザでも Node でも動くように、DOM には触らない(文字列を返すだけ)。

import { APPS, CATEGORIES, PINNED, repoUrl } from './apps.js';

export const SITE = {
  name: 'うりぼうスタジオ',
  en: 'URIBOU STUDIO',
  base: 'https://junia2009.github.io/MyApps/',
  author: 'junia2009',
  // Google Search Console の所有権の確認
  googleVerification: '8ZyND1Ku-veyU-mxRLHPgO6U8lg9MsXpHRgqj-qspWU',
  github: 'https://github.com/junia2009',
  // Qiita のプロフィールと記事。入れると見出し・イチオシ・個人ページにリンクが出る
  qiita: '',
  articles: {
    // hexfrontier: 'https://qiita.com/...',
  },
};

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const catOf = (id) => CATEGORIES.find((c) => c.id === id);
export const appOf = (id) => APPS.find((a) => a.id === id);
export const isGame = (app) => app.cat === 'game';
export const verb = (app) => (isGame(app) ? '遊ぶ' : '使う');

// 「最近の更新」: 最後に手を入れた月が、今月か先月
export function isRecent(updated, now = new Date()) {
  const [y, m] = updated.split('-').map(Number);
  return (now.getFullYear() - y) * 12 + (now.getMonth() + 1 - m) <= 1;
}

// 分類の順 → 新しく手を入れた順
export function sortedApps(list = APPS) {
  const order = Object.fromEntries(CATEGORIES.map((c, i) => [c.id, i]));
  const pin = (a) => (PINNED.includes(a.id) ? PINNED.indexOf(a.id) : PINNED.length);
  return [...list].sort((a, b) => pin(a) - pin(b) || order[a.cat] - order[b.cat] || b.updated.localeCompare(a.updated));
}

// 2桁の通し番号(01, 02, …)
export const num = (i) => String(i + 1).padStart(2, '0');

// 目印(最近の更新・横持ち・CM あり)
function marksHtml(app, { media = {}, now } = {}) {
  return [
    isRecent(app.updated, now) ? '<span class="mark new">NEW</span>' : '',
    app.orient === 'landscape' ? '<span class="mark">横持ち</span>' : '',
    media[app.id] ? '<span class="mark play" aria-hidden="true">▶ CM</span>' : '',
  ].join('');
}

// 画面写真のタイル(トップの一覧・個人ページの「ほかのアプリ」)。番号と名前だけの、写真が主役の札。
// root はページから見たサイトの根(トップは ''、個人ページは '../../')
// media: { [id]: true } … CM の試し見(preview.mp4)があるアプリ
export function tileHtml(app, { root = '', media = {}, now, n } = {}) {
  const page = `${root}apps/${app.id}/`;
  const preview = media[app.id] ? ` data-preview="${root}media/${app.id}/preview.mp4"` : '';
  return `<li class="tile" data-id="${app.id}" data-cat="${app.cat}" style="--c:${app.color ?? '#ff9475'};--k:${catOf(app.cat).color}">
  <a class="thumb" href="${page}"${preview} aria-label="${esc(app.name)} の紹介ページ">
    <img src="${root}thumbs/${app.id}.webp" alt="" loading="lazy" width="480" height="640">
    <span class="marks">${marksHtml(app, { media, now })}</span>
  </a>
  <a class="tile-cap" href="${page}" tabindex="-1"><span class="tile-n">${n ?? ''}</span><span class="tile-name">${esc(app.name)}</span><span class="tile-go" aria-hidden="true">→</span></a>
</li>`;
}

// インデックスの1行(トップ下の「全アプリ」)。番号・名前・キャッチ・説明・分類と技術・写真。
export function rowHtml(app, { root = '', media = {}, now, n } = {}) {
  const c = catOf(app.cat);
  const page = `${root}apps/${app.id}/`;
  const preview = media[app.id] ? ` data-preview="${root}media/${app.id}/preview.mp4"` : '';
  return `<li class="card" data-id="${app.id}" data-cat="${app.cat}" style="--c:${app.color ?? '#ff9475'};--k:${c.color}">
  <span class="row-n" aria-hidden="true">${n ?? ''}</span>
  <div class="body">
    <h3><a href="${page}">${esc(app.name)}</a></h3>
    ${app.catch ? `<p class="catch">${esc(app.catch)}</p>` : ''}
    <p class="slug">${esc(app.id)}</p>
    <p class="desc">${esc(app.desc)}</p>
    <div class="tags"><span class="pill" style="--k:${c.color}">${esc(c.label)}</span>${app.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}${marksHtml(app, { media, now })}</div>
    <div class="actions">
      <a class="btn" href="${app.url}" data-open="${app.id}" rel="noopener">▶ ${verb(app)}</a>
      <a class="more" href="${page}">紹介を見る →</a>
    </div>
  </div>
  <a class="thumb" href="${page}"${preview} tabindex="-1" aria-hidden="true">
    <img src="${root}thumbs/${app.id}.webp" alt="" loading="lazy" width="480" height="640">
  </a>
</li>`;
}

export { APPS, CATEGORIES, repoUrl };
