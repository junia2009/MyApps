// apps.js からページを書き出す。アプリを足したり説明を変えたりしたら実行する。
//   node scripts/build.mjs
// 書き出すもの:
//   index.html             トップ(カードを最初から HTML に入れる → 検索エンジンが読める)
//   apps/<id>/index.html   アプリごとの紹介ページ(CM・特長・構造化データ)
//   games/index.html       ゲームだけの一覧「無料で遊べるブラウザゲーム」(「ブラウザゲーム」で探す人の入口)
//   sitemap.xml
// media/<id>/ に cm.mp4 などがあれば使い、なければ画面写真だけで組む。

import { writeFileSync, mkdirSync, existsSync, readFileSync, rmSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { APPS, CATEGORIES, FEATURED, repoUrl } from '../apps.js';
import { SITE, esc, catOf, verb, isGame, tileHtml, rowHtml, num, sortedApps } from '../site.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const has = (p) => existsSync(join(ROOT, p));
const media = Object.fromEntries(APPS.map((a) => [a.id, has(`media/${a.id}/preview.mp4`)]));
const hasCm = (id) => has(`media/${id}/cm.mp4`);
const coverOf = (id) => (has(`covers/${id}.webp`) ? `covers/${id}.webp` : `thumbs/${id}.webp`);
const ogOf = (id) => (has(`media/${id}/og.jpg`) ? `media/${id}/og.jpg` : `thumbs/${id}.webp`);
const json = (o) => JSON.stringify(o).replace(/</g, '\\u003c');
const ver = Date.now().toString(36);
const BG = '#16607a'; // 地の色(theme-color・マニフェストと揃える)

// ゲームだけ(「ブラウザゲーム」の一覧ページと、トップ・個人ページの言葉に使う)
const GAMES = sortedApps(APPS.filter(isGame));
const G = GAMES.length;

const APP_CATEGORY = { game: 'GameApplication', calm: 'EntertainmentApplication', make: 'DesignApplication', life: 'LifestyleApplication', learn: 'EducationalApplication', sec: 'SecurityApplication' };

function head({ title, desc, url, image, root, extra = '' }) {
  return `<meta charset="utf-8">
<script>document.documentElement.classList.add('js')</script>
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<link rel="canonical" href="${url}">
<meta name="theme-color" content="${BG}">
<meta name="author" content="${SITE.author}">
${SITE.googleVerification ? `<meta name="google-site-verification" content="${SITE.googleVerification}">` : ''}
<link rel="icon" href="${root}icons/favicon-48.png" type="image/png" sizes="48x48">
<link rel="icon" href="${root}icons/icon-192.png" type="image/png" sizes="192x192">
<link rel="manifest" href="${root}manifest.webmanifest">
<link rel="apple-touch-icon" href="${root}icons/apple-touch-icon.png">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="${esc(SITE.name)}">
<meta property="og:site_name" content="${esc(SITE.name)}">
<meta property="og:locale" content="ja_JP">
<meta property="og:type" content="website">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(desc)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${SITE.base}${image}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Dela+Gothic+One&family=Space+Mono:wght@400;700&family=Noto+Sans+JP:wght@400;500;700;900&display=swap">
<link rel="stylesheet" href="${root}style.css?v=${ver}">
${extra}`;
}

const footer = (root) => `<footer class="foot">
  <div class="wrap">
    <p class="foot-logo">${esc(SITE.en)}</p>
    <p>© ${SITE.author} ・ このページも GitHub Pages で公開しています(<a href="https://github.com/junia2009/MyApps" rel="noopener">ソース</a>)</p>
    <p class="note">ここにあるのは個人のファン作品・非公式の作品で、本家・原作の権利者や公式とは関係ありません。</p>
    <p class="note">匿名のアクセス数だけを <a href="https://www.goatcounter.com/" rel="noopener">GoatCounter</a> で数えています(Cookie なし)。</p>
  </div>
</footer>`;

// 背景: あたたかい深海。水面から差す光の筋と、ゆっくり昇る泡
const backdrop = `<div class="sea" aria-hidden="true"><i class="rays r1"></i><i class="rays r2"></i><span class="bubbles"><i style="--x:43%;--s:7px;--t:26s;--d:-20s"></i><i style="--x:8%;--s:6px;--t:17s;--d:-11s"></i><i style="--x:76%;--s:5px;--t:30s;--d:-6s"></i><i style="--x:6%;--s:6px;--t:27s;--d:-13s"></i><i style="--x:10%;--s:8px;--t:16s;--d:-17s"></i><i style="--x:56%;--s:5px;--t:17s;--d:-30s"></i><i style="--x:30%;--s:15px;--t:15s;--d:-18s"></i><i style="--x:76%;--s:11px;--t:15s;--d:-7s"></i><i style="--x:7%;--s:13px;--t:18s;--d:-9s"></i><i style="--x:55%;--s:7px;--t:17s;--d:-18s"></i><i style="--x:41%;--s:13px;--t:19s;--d:-3s"></i><i style="--x:76%;--s:14px;--t:20s;--d:-11s"></i><i style="--x:14%;--s:13px;--t:16s;--d:-18s"></i><i style="--x:9%;--s:14px;--t:20s;--d:-15s"></i><i style="--x:89%;--s:13px;--t:27s;--d:-24s"></i><i style="--x:42%;--s:12px;--t:28s;--d:-11s"></i></span></div>`;

// どのページにも出る細い見出し帯
const siteHead = (root) => `<header class="site-head">
  <a class="logo" href="${root}" aria-label="${esc(SITE.name)} のトップへ"><img src="${root}icons/icon-192.png" alt="" width="34" height="34">${esc(SITE.en)}</a>
  <nav class="head-nav">
    <a href="${root}#list">INDEX</a>
    <a href="${root}games/">GAMES</a>
    <a href="${SITE.github}" rel="noopener">GITHUB</a>
    ${SITE.qiita ? `<a href="${SITE.qiita}" rel="noopener">QIITA</a>` : ''}
    <button class="install" type="button" data-install hidden>＋ ホームに追加</button>
  </nav>
</header>`;

// 見出し(英字の小見出し + 日本語の大見出し)
const secHead = (en, ja, id) => `<div class="sec-head reveal"><p class="sec-en">${en}</p><h2${id ? ` id="${id}"` : ''}>${ja}</h2></div>`;

// ---------------- トップ ----------------
// カルーセルの正面にあるアプリの情報。main.js が data-sel の中身を差し替える
function selHtml(app, n, total) {
  const c = catOf(app.cat);
  return `<div class="sel" id="sel" style="--c:${app.color ?? '#ff9475'};--k:${c.color}">
      <div class="sel-no"><span class="sel-cat-en" data-sel="catEn">${c.en}</span><span class="sel-num" data-sel="num">${n}</span></div>
      <div class="sel-main" aria-live="polite">
        <p class="sel-cat"><span data-sel="cat">${esc(c.label)}</span></p>
        <h2 class="sel-title"><a data-sel="title" href="apps/${app.id}/">${esc(app.name)}</a></h2>
        <p class="sel-catch" data-sel="catch">${esc(app.catch ?? '')}</p>
        <p class="sel-desc" data-sel="desc">${esc(app.desc)}</p>
        <p class="sel-meta"><span>TECH</span><span data-sel="tags">${esc(app.tags.join(' / '))}</span><span class="sel-land" data-sel="land"${app.orient === 'landscape' ? '' : ' hidden'}>横持ち</span></p>
      </div>
      <div class="sel-actions">
        <a class="btn-play" data-sel="play" href="${app.url}" data-open="${app.id}" rel="noopener"><span data-sel="verb">${verb(app)}</span><i aria-hidden="true">→</i></a>
        <a class="more" data-sel="page" href="apps/${app.id}/">紹介を見る</a>
        <div class="sel-nav">
          <button type="button" class="nav-btn prev" data-step="-1" aria-label="前のアプリ"></button>
          <span class="sel-counter"><b data-sel="cur">${n}</b><i>/</i>${String(total).padStart(2, '0')}</span>
          <button type="button" class="nav-btn next" data-step="1" aria-label="次のアプリ"></button>
        </div>
      </div>
    </div>`;
}

function indexPage() {
  const list = sortedApps();
  const no = Object.fromEntries(list.map((a, i) => [a.id, num(i)]));
  const f = APPS.find((a) => a.id === FEATURED);
  const start = 0; // カルーセルは、通し番号 01 を正面にして始める
  const fArticle = SITE.articles[f.id];
  const fVideo = hasCm(f.id)
    ? `<video class="feat-video" src="media/${f.id}/cm.mp4" poster="media/${f.id}/poster.jpg" muted loop playsinline preload="none" data-autoplay aria-label="${esc(f.name)} の紹介動画"></video>`
    : `<img src="thumbs/${f.id}.webp" alt="${esc(f.name)} の画面" width="480" height="640">`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'WebSite', name: SITE.name, alternateName: SITE.en, url: SITE.base, inLanguage: 'ja', author: { '@type': 'Person', name: SITE.author, url: SITE.github } },
    { '@context': 'https://schema.org', '@type': 'ItemList', name: 'アプリ一覧', numberOfItems: list.length,
      itemListElement: list.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE.base}apps/${a.id}/`, name: a.name })) },
  ];
  const n = APPS.length;
  // 「ブラウザゲーム」で探す人にも見つかるように、題と説明に その言葉を入れる
  const desc = `${SITE.name}(${SITE.author})の、無料で遊べるブラウザゲーム ${G} 本と個人開発アプリ、あわせて ${n} 本。パーティーゲーム・アクション・パズル・ボードゲームから、癒し・ものづくり・暮らしの便利ツールまで、インストールなしでスマホ・PC のブラウザからそのまま遊べます。`;
  return `<!doctype html>
<html lang="ja">
<head>
${head({ title: `${SITE.name} ― 無料のブラウザゲームと個人開発アプリ ${n} 本`, desc, url: SITE.base, image: 'og.png', root: '',
  extra: `<script type="application/ld+json">${json(ld)}</script>\n<script type="module" src="main.js?v=${ver}"></script>` })}
</head>
<body class="top">
${backdrop}
${siteHead('')}

<section class="hero" aria-labelledby="site-title" style="--c:${(list[start].color) ?? '#ff9475'}">
  <p class="hero-logo" aria-hidden="true"><span>URIBOU</span> <span>STUDIO</span></p>
  <div class="stage" id="stage" role="group" aria-roledescription="カルーセル" aria-label="アプリを選ぶ(左右の矢印キーかドラッグで回せます)" tabindex="0" data-start="${start}">
    <div class="ring" id="ring">
${list.map((a, i) => `      <a class="panel" href="apps/${a.id}/" data-i="${i}" data-id="${a.id}"${media[a.id] ? ` data-preview="media/${a.id}/preview.mp4"` : ''} tabindex="-1" style="--c:${a.color ?? '#ff9475'}"><span class="face"><img src="${coverOf(a.id)}" alt="${esc(a.name)}" width="480" height="640" loading="${Math.abs(i - start) < 4 || Math.abs(i - start) > n - 4 ? 'eager' : 'lazy'}" draggable="false"></span><img class="refl" src="${coverOf(a.id)}" alt="" aria-hidden="true" width="480" height="640" loading="lazy" draggable="false"></a>`).join('\n')}
    </div>
  </div>
  <div class="wrap hero-info">
    <p class="hero-sub"><span>ブラウザで動く個人開発アプリ <b data-count="${n}">${n}</b> 本</span><i>•</i><span>インストール不要</span><i>•</i><span>スマホ・PC対応</span><i>•</i><a href="games/">無料ブラウザゲーム ${G} 本 →</a></p>
    ${selHtml(list[start], no[list[start].id], n)}
    <p class="hero-hint" aria-hidden="true"><span>DRAG TO SPIN</span><span>← →</span></p>
  </div>
  <div class="wrap hero-intro">
    <h1 class="title" id="site-title">${esc(SITE.name)}</h1>
    <p class="ask">今日は、<a class="ask-q" href="apps/${f.id}/" style="--c:${f.color ?? '#ff9475'}">${esc(f.ask)}</a></p>
    <p class="fan">ファンが楽しむために作った、非公式の作品集です。<a href="#about">くわしく</a></p>
  </div>
  <div class="wrap hero-fallback">
    <ul class="gallery" aria-label="アプリの画面">
${list.map((a) => tileHtml(a, { media, n: no[a.id] })).join('\n')}
    </ul>
  </div>
</section>

<main class="wrap">
  <section class="featured" aria-labelledby="pick-h" style="--c:${f.color ?? '#ff9475'}">
    ${secHead('PICK UP', 'イチオシ', 'pick-h')}
    <div class="feat reveal">
      <div class="feat-media">${fVideo}</div>
      <div class="feat-text">
        <p class="feat-n">${no[f.id]} / ${String(n).padStart(2, '0')}</p>
        <h3>${esc(f.name)}</h3>
        <p class="catch">${esc(f.catch ?? '')}</p>
        <p class="feat-desc">${esc(f.desc)}</p>
        ${f.points ? `<ol class="feat-points">${f.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ol>` : ''}
        <div class="actions">
          <a class="btn big" href="${f.url}" data-open="${f.id}" rel="noopener">▶ ${verb(f)}</a>
          <a class="more" href="apps/${f.id}/">紹介を見る →</a>
          ${fArticle ? `<a class="more" href="${fArticle}" rel="noopener">作り方の記事(Qiita)</a>` : ''}
        </div>
      </div>
    </div>
  </section>

  <section class="games-link reveal" aria-labelledby="games-h">
    ${secHead('GAMES', '無料で遊べるブラウザゲーム', 'games-h')}
    <p>パーティーゲーム・アクション・パズル・ボードゲームなど、ブラウザですぐ遊べるゲームが ${G} 本。インストールも登録もいりません。</p>
    <p><a class="btn" href="games/">ブラウザゲームだけ見る(${G} 本)→</a></p>
  </section>

  <section id="list" class="index" aria-labelledby="list-h">
    ${secHead('INDEX', `全アプリ ${n} 本`, 'list-h')}
    <div class="controls">
      <div class="chips" role="tablist" aria-label="分類">
        <button class="chip" role="tab" data-cat="all" aria-selected="true"><i class="dot all"></i>ALL<small>${n}</small></button>
        ${CATEGORIES.map((c) => `<button class="chip" role="tab" data-cat="${c.id}" aria-selected="false" style="--k:${c.color}"><i class="dot"></i>${esc(c.label)}<small>${APPS.filter((a) => a.cat === c.id).length}</small></button>`).join('\n        ')}
      </div>
      <label class="search">
        <span class="sr-only">アプリを探す</span>
        <input id="q" type="search" placeholder="名前・説明・技術で探す" autocomplete="off">
      </label>
      <p class="result" id="result" aria-live="polite"><b>${n}</b> APPS</p>
    </div>
    <ul class="grid" id="grid">
${list.map((a) => rowHtml(a, { media, n: no[a.id] })).join('\n')}
    </ul>
    <p class="empty" id="empty" hidden>見つかりませんでした。別のことばで探してみてください。</p>
  </section>

  <section class="about reveal" id="about" aria-labelledby="about-h">
    <p class="sec-en">ABOUT</p>
    <h2 id="about-h">このサイトについて</h2>
    <p>ここに並んでいるのは、${esc(SITE.author)} が<strong>楽しむために個人で作ったファン作品</strong>です。</p>
    <ul>
      <li>元になったゲームや作品(本家・原作・公式)がある場合も、その会社・権利者・公式とは<strong>一切関係のない非公式の作品</strong>です。</li>
      <li>作品名・商標などの権利は、それぞれの権利者に帰属します。</li>
      <li>営利目的ではありません。本家へのお問い合わせはご遠慮ください。</li>
      <li>問題があれば <a href="${SITE.github}" rel="noopener">GitHub</a> からお知らせください。すぐに対応します。</li>
    </ul>
  </section>
</main>
${footer('')}
</body>
</html>
`;
}

// ---------------- 個人ページ ----------------
const no = Object.fromEntries(sortedApps().map((a, i) => [a.id, num(i)]));
function appPage(app) {
  const c = catOf(app.cat);
  const root = '../../';
  const url = `${SITE.base}apps/${app.id}/`;
  const cm = hasCm(app.id);
  const article = SITE.articles[app.id];
  const game = isGame(app);
  const title = `${app.name}${app.catch ? ` ― ${app.catch}` : ''} | ${game ? '無料ブラウザゲーム | ' : ''}${SITE.name}`;
  const desc = game
    ? `${app.desc}${app.catch ? ` ${app.catch}` : ''} 無料のブラウザゲーム。インストール不要で、スマホ・PC のブラウザからそのまま遊べます。`
    : `${app.desc}${app.catch ? ` ${app.catch}` : ''} ブラウザでそのまま使えます。無料・インストール不要。`;
  // パンくずの 2 段目: ゲームは「ブラウザゲーム」の一覧へ
  const crumb = game ? { name: 'ブラウザゲーム', href: `${root}games/`, item: `${SITE.base}games/` } : { name: c.label, href: `${root}#list?cat=${app.cat}`, item: `${SITE.base}#list` };
  const related = sortedApps(APPS.filter((a) => a.cat === app.cat && a.id !== app.id)).slice(0, 4);
  const more = related.length < 4 ? sortedApps(APPS.filter((a) => a.cat !== app.cat && a.id !== app.id)).slice(0, 4 - related.length) : [];
  const ld = [
    {
      '@context': 'https://schema.org', '@type': app.cat === 'game' ? ['VideoGame', 'SoftwareApplication'] : 'SoftwareApplication',
      name: app.name, description: app.desc, url: app.url, sameAs: [url, repoUrl(app)],
      applicationCategory: APP_CATEGORY[app.cat], operatingSystem: 'Web ブラウザ(スマホ・PC)', inLanguage: 'ja',
      image: `${SITE.base}${ogOf(app.id)}`, dateModified: `${app.updated}-01`,
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
      author: { '@type': 'Person', name: SITE.author, url: SITE.github },
      ...(app.points ? { featureList: app.points.join(' / ') } : {}),
      ...(cm ? { video: {
        '@type': 'VideoObject', name: `${app.name} の紹介動画`, description: app.catch ?? app.desc,
        thumbnailUrl: `${SITE.base}media/${app.id}/poster.jpg`, contentUrl: `${SITE.base}media/${app.id}/cm.mp4`,
        uploadDate: `${app.updated}-01`, duration: 'PT14S',
      } } : {}),
    },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE.name, item: SITE.base },
      { '@type': 'ListItem', position: 2, name: crumb.name, item: crumb.item },
      { '@type': 'ListItem', position: 3, name: app.name, item: url },
    ] },
  ];
  const mediaHtml = cm
    ? `<div class="phone"><video src="${root}media/${app.id}/cm.mp4" poster="${root}media/${app.id}/poster.jpg" muted loop playsinline preload="metadata" data-autoplay data-tap aria-label="${esc(app.name)} の紹介動画(14秒・音なし)。タップで一時停止"></video></div>`
    : `<div class="phone still"><img src="${root}thumbs/${app.id}.webp" alt="${esc(app.name)} の画面" width="480" height="640"></div>`;
  const points = app.points ?? [];
  return `<!doctype html>
<html lang="ja">
<head>
${head({ title, desc, url, image: ogOf(app.id), root,
  extra: `<script type="application/ld+json">${json(ld)}</script>\n<script type="module" src="${root}main.js?v=${ver}"></script>` })}
</head>
<body class="detail" style="--c:${app.color ?? '#ff9475'};--k:${c.color}">
${backdrop}
${siteHead(root)}
<nav class="crumbs wrap" aria-label="パンくず">
  <a href="${root}">${esc(SITE.name)}</a> <span>›</span>
  <a href="${crumb.href}"${game ? '' : ` data-cat-link="${app.cat}"`}>${esc(crumb.name)}</a> <span>›</span>
  <span aria-current="page">${esc(app.name)}</span>
</nav>

<main class="wrap">
  <section class="app-hero">
    <div class="app-media rise">${mediaHtml}</div>
    <div class="app-text">
      <p class="app-n rise" style="--d:1"><span class="pill" style="--k:${c.color}">${esc(c.label)}</span> No.${no[app.id]} / ${String(APPS.length).padStart(2, '0')}</p>
      <h1 class="rise" style="--d:2">${esc(app.name)}</h1>
      ${app.catch ? `<p class="catch rise" style="--d:3">${esc(app.catch)}</p>` : ''}
      <p class="lead rise" style="--d:4">${esc(app.desc)}</p>
      <div class="actions rise" style="--d:5">
        <a class="btn big" href="${app.url}" data-open="${app.id}" rel="noopener">▶ 今すぐ${verb(app)}</a>
        <a class="more" href="${repoUrl(app)}" rel="noopener">ソースを見る</a>
        <button class="more share" type="button" data-share>共有する</button>
      </div>
      <ul class="facts rise" style="--d:6">
        <li><b>料金</b>無料</li>
        ${game ? '<li><b>種類</b>ブラウザゲーム</li>' : ''}
        <li><b>動く場所</b>ブラウザ(スマホ・PC)${app.orient === 'landscape' ? '<br><small>横持ちで遊びます</small>' : ''}</li>
        <li><b>インストール</b>不要</li>
        <li><b>最終更新</b>${app.updated.replace('-', '年')}月</li>
      </ul>
      ${article ? `<p class="rise" style="--d:7"><a class="more" href="${article}" rel="noopener">作り方の記事を読む(Qiita)→</a></p>` : ''}
    </div>
  </section>

  ${points.length ? `<section class="points" aria-labelledby="pt-h">
    ${secHead('POINTS', 'ここが推し', 'pt-h')}
    <ol>
      ${points.map((p, i) => `<li class="reveal" style="--d:${i}"><span class="num">${String(i + 1).padStart(2, '0')}</span><p>${esc(p)}</p></li>`).join('\n      ')}
    </ol>
  </section>` : ''}

  <section class="tech reveal" aria-labelledby="tech-h">
    <p class="sec-en">TECH</p><h2 id="tech-h">使っている技術</h2>
    <div class="tags big">${app.tags.map((t) => `<span class="tag">${esc(t)}</span>`).join('')}</div>
  </section>

  <section class="related" aria-labelledby="rel-h">
    ${secHead('MORE', related.length ? `ほかの「${esc(c.label)}」も` : 'ほかのアプリも', 'rel-h')}
    <ul class="gallery">
${[...related, ...more].map((a) => tileHtml(a, { root, media, n: no[a.id] })).join('\n')}
    </ul>
    <p class="back reveal">${game ? `<a class="btn ghost" href="${root}games/">← ブラウザゲーム ${G} 本の一覧へ</a> ` : ''}<a class="btn ghost" href="${root}#list">← 全 ${APPS.length} 本の一覧へ</a></p>
  </section>
</main>
${footer(root)}
</body>
</html>
`;
}

// ---------------- ブラウザゲームの一覧 ----------------
// 「ブラウザゲーム」で探す人の入口。ゲームだけを並べ、1 本ずつ 説明と特長を書く(検索エンジンが読める本文)
function gamesPage() {
  const root = '../';
  const url = `${SITE.base}games/`;
  const title = `無料で遊べるブラウザゲーム ${G} 本 | ${SITE.name}`;
  const desc = `インストールなしで、スマホ・PC のブラウザからすぐ遊べる無料ゲーム ${G} 本。${GAMES.slice(0, 6).map((a) => a.name).join('・')} など、パーティーゲーム・アクション・パズル・ボードゲームを個人開発で作っています。`;
  const ld = [
    { '@context': 'https://schema.org', '@type': 'CollectionPage', name: `無料で遊べるブラウザゲーム ${G} 本`, url, inLanguage: 'ja', description: desc,
      mainEntity: { '@type': 'ItemList', numberOfItems: G,
        itemListElement: GAMES.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: `${SITE.base}apps/${a.id}/`, name: a.name })) } },
    { '@context': 'https://schema.org', '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: SITE.name, item: SITE.base },
      { '@type': 'ListItem', position: 2, name: 'ブラウザゲーム', item: url },
    ] },
  ];
  const row = (a) => {
    const html = rowHtml(a, { root, media, n: no[a.id] });
    // 特長(points)も本文に入れる
    return a.points ? html.replace('<div class="tags">', `<ul class="game-points">${a.points.map((p) => `<li>${esc(p)}</li>`).join('')}</ul>\n    <div class="tags">`) : html;
  };
  return `<!doctype html>
<html lang="ja">
<head>
${head({ title, desc, url, image: 'og.png', root,
  extra: `<script type="application/ld+json">${json(ld)}</script>\n<script type="module" src="${root}main.js?v=${ver}"></script>` })}
</head>
<body class="detail games">
${backdrop}
${siteHead(root)}
<nav class="crumbs wrap" aria-label="パンくず">
  <a href="${root}">${esc(SITE.name)}</a> <span>›</span>
  <span aria-current="page">ブラウザゲーム</span>
</nav>

<main class="wrap">
  <section class="games-hero">
    <p class="sec-en rise">BROWSER GAMES</p>
    <h1 class="rise" style="--d:1">無料で遊べるブラウザゲーム ${G} 本</h1>
    <p class="lead rise" style="--d:2">ぜんぶ、ブラウザで開くだけで遊べます。インストールも会員登録もいりません。スマホでも PC でも。</p>
    <ul class="facts rise" style="--d:3">
      <li><b>料金</b>ぜんぶ無料</li>
      <li><b>動く場所</b>ブラウザ(スマホ・PC)</li>
      <li><b>インストール</b>不要</li>
      <li><b>ジャンル</b>パーティー・アクション・パズル・ボードなど</li>
    </ul>
  </section>

  <section class="index" aria-labelledby="games-list-h">
    ${secHead('GAMES', 'ゲーム一覧', 'games-list-h')}
    <ul class="grid">
${GAMES.map(row).join('\n')}
    </ul>
    <p class="back reveal"><a class="btn ghost" href="${root}#list">← ゲーム以外もふくめた全 ${APPS.length} 本の一覧へ</a></p>
  </section>
</main>
${footer(root)}
</body>
</html>
`;
}

// ---------------- 書き出し ----------------
writeFileSync(join(ROOT, 'index.html'), indexPage());
mkdirSync(join(ROOT, 'games'), { recursive: true });
writeFileSync(join(ROOT, 'games', 'index.html'), gamesPage());
const appsDir = join(ROOT, 'apps');
// 一覧から外したアプリのページは消す
if (existsSync(appsDir)) for (const d of readdirSync(appsDir)) if (!APPS.some((a) => a.id === d)) rmSync(join(appsDir, d), { recursive: true });
for (const a of APPS) {
  mkdirSync(join(appsDir, a.id), { recursive: true });
  writeFileSync(join(appsDir, a.id, 'index.html'), appPage(a));
}
const today = new Date().toISOString().slice(0, 10);
writeFileSync(join(ROOT, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url><loc>${SITE.base}</loc><lastmod>${today}</lastmod></url>
  <url><loc>${SITE.base}games/</loc><lastmod>${today}</lastmod></url>
${APPS.map((a) => `  <url><loc>${SITE.base}apps/${a.id}/</loc><lastmod>${a.updated}-01</lastmod></url>`).join('\n')}
</urlset>
`);
// ---------------- PWA ----------------
// マニフェスト(ホーム画面に追加したときの名前・色・アイコン)
writeFileSync(join(ROOT, 'manifest.webmanifest'), JSON.stringify({
  name: SITE.name, short_name: SITE.name, lang: 'ja',
  description: `${SITE.author} が作った、ブラウザで動くアプリ ${APPS.length} 本の一覧`,
  start_url: './', scope: './', display: 'standalone',
  background_color: BG, theme_color: BG,
  icons: [
    { src: 'icons/icon-192.png', sizes: '192x192', type: 'image/png' },
    { src: 'icons/icon-512.png', sizes: '512x512', type: 'image/png' },
    { src: 'icons/maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
  ],
}, null, 2) + '\n');

// Service Worker。最初に開いたとき、ページ・見た目・画面写真をまとめて保存しておく
// (一度開けば、電波がなくても一覧と紹介ページを読める)。
// CM 動画(合計で数十 MB)は保存しない ── 毎回ネットワークから流す。
// キャッシュ名に書き出した時刻を入れるので、書き出し直すたびに入れ替わる。
const precache = [
  './', 'style.css', 'main.js', 'site.js', 'apps.js', 'analytics.js', 'manifest.webmanifest', 'icons/favicon-48.png',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...readdirSync(join(ROOT, 'thumbs')).filter((f) => f.endsWith('.webp')).map((f) => `thumbs/${f}`),
  ...readdirSync(join(ROOT, 'covers')).filter((f) => f.endsWith('.webp')).map((f) => `covers/${f}`),
  ...APPS.map((a) => `apps/${a.id}/`),
  'games/',
];
writeFileSync(join(ROOT, 'sw.js'), `// scripts/build.mjs が書き出す。手で編集しない
const CACHE = 'myapps-${ver}';
const PRECACHE = ${JSON.stringify(precache, null, 2)};

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(PRECACHE.map((u) => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k.startsWith('myapps-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // 動画は Range 要求で少しずつ取るので、手を出さない
  if (url.pathname.endsWith('.mp4')) return;
  const sameOrigin = url.origin === self.location.origin;
  const font = url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com';
  if (!sameOrigin && !font) return;
  // ネットワーク優先(更新がすぐ届く)。つながらないときだけ保存分を出す
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      // ブラウザの HTTP キャッシュ(GitHub Pages は10分)を使わず、毎回サーバーに新しさを確かめる
      const res = await fetch(req, sameOrigin ? { cache: 'no-cache' } : {});
      if (res.ok && (sameOrigin || font)) cache.put(req, res.clone());
      return res;
    } catch {
      const hit = await cache.match(req, { ignoreSearch: true });
      if (hit) return hit;
      if (req.mode === 'navigate') return (await cache.match('./')) ?? Response.error();
      return Response.error();
    }
  })());
});
`);

console.log(`書き出し: index.html / games/(${G}) / apps/*(${APPS.length}) / sitemap.xml ・ CM あり ${APPS.filter((a) => hasCm(a.id)).length} 本`);
