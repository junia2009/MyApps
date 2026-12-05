// アプリごとの表紙(カルーセルのパネルに出す静止画)を書き出す。
//   node scripts/covers.mjs            全部
//   node scripts/covers.mjs hexfrontier  1本だけ
// 画面写真(thumbs/<id>.webp)を背景に、番号・分類・名前・キャッチ・技術を載せて covers/<id>.webp に出す。
// Playwright(Chromium)と、Google Fonts に届くネットワークが要る。
// アプリを足したり、名前やキャッチを変えたりしたら実行して、そのあと scripts/build.mjs も実行する。

import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { APPS, CATEGORIES } from '../apps.js';
import { sortedApps, num, esc } from '../site.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const W = 720, H = 960;
const dataUrl = (p, type) => `data:${type};base64,${readFileSync(join(ROOT, p)).toString('base64')}`;
const icon = dataUrl('icons/icon-192.png', 'image/png');
const list = sortedApps();
const only = process.argv[2];
const latin = (s) => /^[\x20-\x7e]+$/.test(s);
// 日本語の名前は言葉の切れ目でだけ折り返す(1文字だけの切れ端は前の言葉にくっつける)
const seg = new Intl.Segmenter('ja', { granularity: 'word' });
const words = (s) => {
  const out = [];
  for (const { segment: w } of seg.segment(s)) {
    if (out.length && (w.length === 1 || /^\s+$/.test(out.at(-1)))) out[out.length - 1] += w;
    else out.push(w);
  }
  if (out.length > 1 && out[0].length === 1) out.splice(0, 2, out[0] + out[1]);
  return out;
};
const titleHtml = (s) => latin(s) ? esc(s) : words(s).map(esc).join('<wbr>');

function html(app, n) {
  const c = CATEGORIES.find((k) => k.id === app.cat);
  const color = app.color ?? '#ff9475';
  return `<!doctype html><html lang="ja"><head><meta charset="utf-8">
<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Anton&family=Dela+Gothic+One&family=M+PLUS+Rounded+1c:wght@800&family=Space+Mono:wght@700&display=swap">
<style>
* { box-sizing: border-box; margin: 0; }
body { width: ${W}px; height: ${H}px; overflow: hidden; position: relative; background: #16607a; color: #fffaf0; font-family: 'M PLUS Rounded 1c', sans-serif; --c: ${color}; --k: ${c.color}; }
.bg { position: absolute; inset: 0; background: url('${dataUrl(`thumbs/${app.id}.webp`, 'image/webp')}') center / cover; transform: scale(1.04); filter: saturate(1.1); }
/* 上と下を、あたたかい深海の色へ溶かす */
.fade { position: absolute; inset: 0; background:
  linear-gradient(180deg, rgba(10, 52, 66, 0.92) 0%, rgba(10, 52, 66, 0.6) 11%, rgba(10, 52, 66, 0) 26%),
  linear-gradient(180deg, rgba(10, 52, 66, 0) 36%, rgba(12, 60, 76, 0.7) 54%, rgba(10, 50, 64, 0.96) 72%, #0b3a49 100%); }
.tint { position: absolute; inset: 0; background:
  radial-gradient(120% 60% at 0% 100%, color-mix(in srgb, var(--c) 34%, transparent), transparent 60%),
  radial-gradient(90% 40% at 60% -5%, rgba(255, 222, 160, 0.3), transparent 70%); mix-blend-mode: screen; }
.rays { position: absolute; inset: -10% -30% 50%; background: repeating-linear-gradient(98deg, transparent 0 60px, rgba(255, 238, 196, 0.12) 85px, transparent 120px, transparent 200px); filter: blur(8px); }
.top { position: absolute; left: 36px; right: 36px; top: 32px; display: flex; align-items: center; justify-content: space-between; }
.brand { display: flex; align-items: center; gap: 12px; font-family: Anton; font-size: 26px; letter-spacing: 0.04em; text-shadow: 0 2px 10px rgba(0, 0, 0, 0.35); }
.brand img { width: 44px; height: 44px; border-radius: 12px; box-shadow: 0 0 0 2px rgba(255, 255, 255, 0.45), 0 4px 14px rgba(0, 0, 0, 0.35); }
.no { font-family: 'Space Mono'; font-size: 22px; letter-spacing: 0.12em; padding: 6px 14px; border-radius: 999px; background: rgba(8, 44, 56, 0.55); border: 1.5px solid rgba(255, 255, 255, 0.35); }
.bottom { position: absolute; left: 44px; right: 44px; bottom: 44px; }
.cat { display: inline-flex; align-items: center; gap: 12px; font-family: 'Space Mono'; font-size: 20px; letter-spacing: 0.28em; color: rgba(236, 250, 247, 0.9); }
.cat i { width: 16px; height: 16px; background: var(--k); transform: rotate(45deg); }
.cat b { font-family: 'M PLUS Rounded 1c'; letter-spacing: 0.06em; font-size: 22px; }
h1 { margin-top: 12px; font-weight: 400; line-height: 1.02; letter-spacing: 0.01em; text-shadow: 0 4px 24px rgba(4, 36, 48, 0.55); text-wrap: balance; }
h1.lat { font-family: Anton; text-transform: uppercase; }
h1.ja { font-family: 'Dela Gothic One'; line-height: 1.12; word-break: keep-all; }
.bar { width: 96px; height: 7px; border-radius: 99px; background: var(--c); margin: 20px 0 18px; box-shadow: 0 0 18px color-mix(in srgb, var(--c) 60%, transparent); }
.catch { font-size: 31px; line-height: 1.45; color: color-mix(in srgb, var(--c) 62%, #fffaf0); text-shadow: 0 2px 14px rgba(4, 36, 48, 0.6); }
.tags { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 22px; }
.tags span { font-family: 'Space Mono'; font-size: 17px; padding: 3px 14px; border-radius: 999px; border: 1.5px solid rgba(255, 255, 255, 0.4); color: rgba(236, 250, 247, 0.92); background: rgba(8, 44, 56, 0.35); }
</style></head><body>
<div class="bg"></div><div class="rays"></div><div class="fade"></div><div class="tint"></div>
<div class="top"><span class="brand"><img src="${icon}">URIBOU STUDIO</span><span class="no">No.${n}</span></div>
<div class="bottom">
  <p class="cat"><i></i>${c.en}<b>${esc(c.label)}</b></p>
  <h1 id="t" class="${latin(app.name) ? 'lat' : 'ja'}">${titleHtml(app.name)}</h1>
  <div class="bar"></div>
  ${app.catch ? `<p class="catch">${esc(app.catch)}</p>` : ''}
  <div class="tags">${app.tags.map((t) => `<span>${esc(t)}</span>`).join('')}</div>
</div>
</body></html>`;
}

// 名前の大きさ: なるべく1行で。1行だと小さくなりすぎる名前だけ、言葉の切れ目で2行にする
const fit = () => {
  const t = document.getElementById('t');
  const lines = () => Math.round(t.getBoundingClientRect().height / parseFloat(getComputedStyle(t).lineHeight));
  const ok = (s, max) => { t.style.fontSize = s + 'px'; return t.scrollWidth <= t.clientWidth && lines() <= max; };
  for (let s = 108; s >= 74; s -= 2) if (ok(s, 1)) return;
  for (let s = 92; s >= 40; s -= 2) if (ok(s, 2)) return;
};

// PNG を WebP にする(ブラウザの canvas で)
const toWebp = (b64) => new Promise((ok) => {
  const img = new Image();
  img.onload = () => {
    const cv = Object.assign(document.createElement('canvas'), { width: img.width, height: img.height });
    cv.getContext('2d').drawImage(img, 0, 0);
    ok(cv.toDataURL('image/webp', 0.86).split(',')[1]);
  };
  img.src = `data:image/png;base64,${b64}`;
});

const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
mkdirSync(join(ROOT, 'covers'), { recursive: true });
let done = 0;
for (const [i, app] of list.entries()) {
  if (only && app.id !== only) continue;
  await page.setContent(html(app, num(i)), { waitUntil: 'networkidle' });
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(fit);
  const png = (await page.screenshot({ type: 'png' })).toString('base64');
  const webp = await page.evaluate(toWebp, png);
  writeFileSync(join(ROOT, 'covers', `${app.id}.webp`), Buffer.from(webp, 'base64'));
  done++;
}
await browser.close();
console.log(`表紙を書き出し: covers/ に ${done} 枚`);
