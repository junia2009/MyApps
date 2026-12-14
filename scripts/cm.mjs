// アプリの CM(14秒・縦 720×1280)と、試し見・ポスター・共有画像を作る。
//   node scripts/cm.mjs <id> <録画した動画> [使う区間(秒)。例 "3-8,12-15.5"]
// 録画は、アプリを実際に操作した画面の動画(縦長なら 360×720、横長なら 640×360 くらい。横長なら横持ちの端末に映す)。
// 名前・キャッチ・特長3つ・色は apps.js から読む。
// 書き出すもの: media/<id>/cm.mp4・poster.jpg・preview.mp4・og.jpg
// Playwright(Chromium)・ffmpeg・Google Fonts に届くネットワークが要る。

import { mkdirSync, rmSync, readdirSync, readFileSync, existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { APPS, CATEGORIES } from '../apps.js';
import { SITE, esc, verb } from '../site.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const [id, clipArg, segArg] = process.argv.slice(2);
const app = APPS.find((a) => a.id === id);
if (!app || !clipArg) { console.error('使い方: node scripts/cm.mjs <id> <録画した動画> ["3-8,12-15"]'); process.exit(1); }
const clip = resolve(clipArg);
const cat = CATEGORIES.find((c) => c.id === app.cat);
const color = app.color ?? '#ff9475';

const W = 720, H = 1280, FPS = 30, LEN = 14;
const PHONE = [2.6, 11.2]; // 画面を見せる区間
const SHOW = PHONE[1] - PHONE[0];
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const dur = Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', clip]).toString());
// 横長の録画なら、横持ちの端末に映す
const [cw, ch] = execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-show_entries', 'stream=width,height', '-of', 'csv=p=0', clip]).toString().trim().split(',').map(Number);
const land = app.orient === 'landscape' || cw > ch;

// 使う区間をつないで、画面を見せる長さぶんのコマにする
const segs = (segArg ?? `${Math.max(0, dur - SHOW - 0.3)}-${dur - 0.3}`).split(',').map((s) => s.split('-').map(Number));
const work = join(tmpdir(), `cm-${id}`);
rmSync(work, { recursive: true, force: true });
mkdirSync(join(work, 'clip'), { recursive: true });
mkdirSync(join(work, 'out'), { recursive: true });
const sw = land ? 640 : 360, sh = land ? 360 : 720;
const parts = segs.map(([a, b], i) => {
  const f = join(work, `seg${i}.mp4`);
  ff('-ss', String(a), '-t', String(b - a), '-i', clip, '-vf', `fps=${FPS},scale=${sw * 2}:${sh * 2}:flags=lanczos`, '-an', '-c:v', 'libx264', '-crf', '14', '-pix_fmt', 'yuv420p', f);
  return f;
});
const joined = join(work, 'joined.mp4');
if (parts.length === 1) ff('-i', parts[0], '-c', 'copy', joined);
else ff(...parts.flatMap((p) => ['-i', p]), '-filter_complex', `${parts.map((_, i) => `[${i}:v]`).join('')}concat=n=${parts.length}:v=1[v]`, '-map', '[v]', '-c:v', 'libx264', '-crf', '14', joined);
ff('-i', joined, '-q:v', '3', join(work, 'clip', '%04d.jpg'));
const clipFrames = readdirSync(join(work, 'clip')).length;

const icon = `data:image/png;base64,${readFileSync(join(ROOT, 'icons/icon-192.png')).toString('base64')}`;
const lines = (s) => esc(s).replace(/([。!?！？])(?=.)/g, '$1<br>');
const fonts = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@500;800&display=swap">';

const cmHtml = `<!doctype html><html lang="ja"><head><meta charset="utf-8">${fonts}<style>
* { box-sizing: border-box; margin: 0; }
body { width: ${W}px; height: ${H}px; overflow: hidden; position: relative; font-family: 'M PLUS Rounded 1c', sans-serif; font-weight: 800; color: #fff; background: #0b1026; --c: ${color}; }
.bg { position: absolute; inset: 0; background:
  radial-gradient(80% 45% at 30% 12%, color-mix(in srgb, var(--c) 55%, transparent), transparent 70%),
  radial-gradient(70% 40% at 85% 95%, rgba(140, 110, 230, 0.6), transparent 70%),
  linear-gradient(180deg, #121a3a, #0b1026 55%, #1a1640); }
.stars i { position: absolute; width: var(--s); height: var(--s); border-radius: 50%; background: #fff; opacity: var(--o); }
.badge { position: absolute; left: 30px; top: 28px; display: flex; align-items: center; gap: 10px; font-size: 21px; letter-spacing: 0.04em; }
.badge img { width: 34px; height: 34px; border-radius: 9px; }
.scene { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
.pill { display: inline-flex; align-items: center; gap: 10px; padding: 8px 22px; border-radius: 99px; background: rgba(255, 255, 255, 0.14); border: 2px solid rgba(255, 255, 255, 0.25); font-size: 26px; }
.pill i { width: 14px; height: 14px; border-radius: 50%; background: var(--c); }
.name { font-size: 76px; line-height: 1.15; margin: 22px 40px 0; text-shadow: 0 6px 30px rgba(0, 0, 0, 0.4); }
.catch { font-size: 34px; line-height: 1.6; margin-top: 22px; color: #eef2ff; }
#phone .ttl { position: absolute; top: 112px; left: 0; right: 0; text-align: center; font-size: 46px; }
.dev { position: absolute; left: 50%; top: ${land ? 400 : 186}px; transform: translateX(-50%); padding: 14px; border-radius: ${land ? 44 : 56}px; background: #05070f; box-shadow: 0 0 0 3px #2b3354, 0 30px 80px rgba(0, 0, 0, 0.55); }
.dev img { display: block; width: ${land ? 620 : 384}px; height: ${land ? 349 : 768}px; border-radius: ${land ? 32 : 42}px; object-fit: cover; }
.cap { position: absolute; left: 50%; top: ${land ? 820 : 990}px; width: 640px; margin-left: -320px; display: flex; align-items: center; gap: 18px; padding: 20px 26px; border-radius: 26px; background: #fff; color: #10183a; font-size: 31px; text-align: left; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.35); }
.cap b { flex: none; width: 52px; height: 52px; border-radius: 14px; display: grid; place-items: center; background: var(--c); color: #0b1026; font-size: 30px; }
.big { font-size: 74px; line-height: 1.25; }
.sub { font-size: 38px; margin-top: 30px; }
.btn { margin-top: 40px; padding: 22px 64px; border-radius: 99px; background: var(--c); color: #0b1026; font-size: 44px; box-shadow: 0 0 50px color-mix(in srgb, var(--c) 60%, transparent); }
.note { margin-top: 30px; font-size: 25px; color: #dfe4ff; }
.url { margin-top: 34px; padding: 12px 26px; border-radius: 14px; background: rgba(255, 255, 255, 0.14); font-size: 27px; letter-spacing: 0.02em; }
</style></head><body>
<div class="bg"></div><div class="stars"></div>
<div class="badge"><img src="${icon}">${esc(SITE.name)}</div>
<div class="scene" id="intro"><span class="pill"><i></i>${esc(cat.label)}</span><h1 class="name">${esc(app.name)}</h1><p class="catch">${lines(app.catch)}</p></div>
<div class="scene" id="phone"><p class="ttl">${esc(app.name)}</p><div class="dev"><img id="shot"></div>
${app.points.map((p, i) => `<p class="cap" data-i="${i}"><b>${i + 1}</b>${esc(p)}</p>`).join('')}</div>
<div class="scene" id="outro"><p class="big">ブラウザで、<br>今すぐ。</p><p class="sub">${esc(app.name)}</p><p class="btn">▶ 無料で${verb(app)}</p><p class="note">インストール不要 ・ スマホでも PC でも</p><p class="url">junia2009.github.io/MyApps</p></div>
<script>
const R = (() => { let s = 7; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
const stars = document.querySelector('.stars');
const st = Array.from({ length: 70 }, () => ({ x: R() * ${W}, y: R() * ${H}, s: 1 + R() * 3, o: 0.25 + R() * 0.6, v: 4 + R() * 14 }));
for (const s of st) { const i = document.createElement('i'); i.style.cssText = '--s:' + s.s + 'px;--o:' + s.o; stars.append(i); s.el = i; }
const clamp = (v) => Math.max(0, Math.min(1, v));
const ease = (v) => 1 - Math.pow(1 - clamp(v), 3);
const span = (t, a, b) => ease((t - a) / (b - a));
const $ = (q) => document.querySelector(q);
const caps = [...document.querySelectorAll('.cap')];
const step = ${SHOW / 3};
window.render = (t) => {
  for (const s of st) s.el.style.transform = 'translate(' + s.x + 'px,' + ((s.y - t * s.v + ${H}) % ${H}) + 'px)';
  const fadeOut = (a) => 1 - span(t, a, a + 0.35);
  // はじめ
  const intro = $('#intro'); intro.style.opacity = fadeOut(${PHONE[0] - 0.35});
  intro.children[0].style.cssText = 'opacity:' + span(t, 0, 0.4) + ';transform:scale(' + (0.8 + 0.2 * span(t, 0, 0.4)) + ')';
  intro.children[1].style.cssText = 'opacity:' + span(t, 0.2, 0.8) + ';transform:translateY(' + (40 * (1 - span(t, 0.2, 0.8))) + 'px)';
  intro.children[2].style.cssText = 'opacity:' + span(t, 0.6, 1.2) + ';transform:translateY(' + (30 * (1 - span(t, 0.6, 1.2))) + 'px)';
  // 画面
  const ph = $('#phone'), k = span(t, ${PHONE[0]}, ${PHONE[0] + 0.5});
  ph.style.opacity = Math.min(k, fadeOut(${PHONE[1] - 0.3}));
  $('.dev').style.transform = 'translateX(-50%) translateY(' + (80 * (1 - k)) + 'px)';
  caps.forEach((c, i) => {
    const a = ${PHONE[0] + 0.4} + i * step, b = a + step;
    const on = t >= a && (t < b || i === caps.length - 1);
    const p = span(t, a, a + 0.35);
    c.style.opacity = on ? p : 0;
    c.style.transform = 'translateY(' + (24 * (1 - p)) + 'px) scale(' + (0.94 + 0.06 * p) + ')';
  });
  // おわり
  const o = $('#outro'), q = span(t, ${PHONE[1]}, ${PHONE[1] + 0.5});
  o.style.opacity = q;
  o.children[0].style.transform = 'translateY(' + (30 * (1 - q)) + 'px)';
  o.children[2].style.transform = 'scale(' + (1 + 0.04 * Math.sin(Math.max(0, t - ${PHONE[1] + 0.6}) * 5)) + ')';
};
</script></body></html>`;

const ogHtml = (shot) => `<!doctype html><html lang="ja"><head><meta charset="utf-8">${fonts}<style>
* { box-sizing: border-box; margin: 0; }
body { width: 1200px; height: 630px; overflow: hidden; position: relative; font-family: 'M PLUS Rounded 1c', sans-serif; font-weight: 800; color: #fff; --c: ${color};
  background: radial-gradient(60% 70% at 15% 10%, color-mix(in srgb, var(--c) 45%, transparent), transparent 70%), radial-gradient(50% 60% at 100% 100%, rgba(140, 110, 230, 0.5), transparent 70%), #0b1026; }
.txt { position: absolute; left: 72px; top: 0; bottom: 0; width: ${land ? 560 : 620}px; display: flex; flex-direction: column; justify-content: center; }
.cat { display: flex; align-items: center; gap: 12px; font-size: 24px; } .cat i { width: 14px; height: 14px; border-radius: 50%; background: var(--c); }
h1 { font-size: ${app.name.length > 10 ? 64 : 80}px; line-height: 1.15; margin-top: 18px; }
p.c { font-size: 32px; line-height: 1.5; margin-top: 26px; color: color-mix(in srgb, var(--c) 55%, #fff); }
p.f { font-size: 20px; margin-top: 44px; color: #dfe4ff; font-weight: 500; }
.dev { position: absolute; ${land ? 'right: 40px; top: 150px;' : 'right: 70px; top: 40px;'} padding: 12px; border-radius: 40px; background: #05070f; box-shadow: 0 0 0 3px #2b3354, 0 30px 80px rgba(0, 0, 0, 0.55); transform: rotate(4deg); }
.dev img { display: block; width: ${land ? 540 : 380}px; height: ${land ? 304 : 560}px; object-fit: cover; object-position: top; border-radius: 30px; }
</style></head><body>
<div class="txt"><p class="cat"><i></i>${esc(cat.label)}</p><h1>${esc(app.name)}</h1><p class="c">${lines(app.catch)}</p><p class="f">${esc(SITE.name)} ・ ${esc(SITE.author)} の個人開発 ・ ブラウザで無料</p></div>
<div class="dev"><img src="${shot}"></div>
</body></html>`;

const out = join(ROOT, 'media', id);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: W, height: H } });
const htmlFile = join(work, 'cm.html');
(await import('node:fs')).writeFileSync(htmlFile, cmHtml);
await page.goto(pathToFileURL(htmlFile).href, { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
const total = LEN * FPS;
for (let f = 0; f < total; f++) {
  const t = f / FPS;
  const ci = Math.min(clipFrames, Math.max(1, Math.floor((t - PHONE[0]) * FPS) + 1));
  await page.evaluate(async ([t, src]) => {
    const img = document.getElementById('shot');
    if (img.getAttribute('src') !== src) { img.src = src; await img.decode().catch(() => {}); }
    window.render(t);
  }, [t, pathToFileURL(join(work, 'clip', `${String(ci).padStart(4, '0')}.jpg`)).href]);
  await page.screenshot({ path: join(work, 'out', `${String(f).padStart(4, '0')}.jpg`), type: 'jpeg', quality: 92 });
}
ff('-framerate', String(FPS), '-i', join(work, 'out', '%04d.jpg'), '-c:v', 'libx264', '-preset', 'slow', '-crf', '27', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'cm.mp4'));
ff('-i', join(work, 'out', `${String(Math.round((PHONE[0] + SHOW * 0.45) * FPS)).padStart(4, '0')}.jpg`), '-q:v', '4', join(out, 'poster.jpg'));

// 試し見: 画面の動きだけを 6 秒、縦 3:4 に切り抜く
const crop = land ? 'crop=ih*3/4:ih' : 'crop=iw:iw*4/3:0:(ih-iw*4/3)/3';
ff('-i', joined, '-t', '6', '-vf', `${crop},scale=270:360:flags=lanczos,fps=24`, '-an', '-c:v', 'libx264', '-crf', '28', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', join(out, 'preview.mp4'));

// 共有画像
const shotFile = join(work, 'clip', `${String(Math.round(clipFrames * 0.45)).padStart(4, '0')}.jpg`);
const thumb = join(ROOT, 'thumbs', `${id}.webp`);
const shot = !land && existsSync(thumb) ? `data:image/webp;base64,${readFileSync(thumb).toString('base64')}` : `data:image/jpeg;base64,${readFileSync(shotFile).toString('base64')}`;
await page.setViewportSize({ width: 1200, height: 630 });
await page.setContent(ogHtml(shot), { waitUntil: 'networkidle' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(out, 'og.jpg'), type: 'jpeg', quality: 86 });
await browser.close();
rmSync(work, { recursive: true, force: true });
console.log(`CM を書き出し: media/${id}/ (cm.mp4・poster.jpg・preview.mp4・og.jpg)`);
