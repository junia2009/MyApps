// YouTube ショート第1弾「ゲーム作るの、楽しすぎる」の Vコンテ(仮編集)を書き出す。
//   node promo/youtube/vconte.mjs
// 既存の素材(thumbs/・media/<id>/preview.mp4)だけで、尺・テンポ・テロップの位置を確かめるための動画。
// 本番は、実際の録画(コードを書く画面・バグの瞬間など)に差し替える。台本は short-01.md。
// 書き出すもの: promo/youtube/short-01-vconte.mp4(縦 720×1280・30秒・仮の BGM 入り)
// Playwright(Chromium)・ffmpeg・Google Fonts に届くネットワークが要る。台詞を変えたときは VOICEVOX も(short-01.md の8章)。

import { mkdirSync, rmSync, readFileSync, writeFileSync, readdirSync, existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const W = 720, H = 1280, FPS = 30;
const work = join(tmpdir(), 'short-01');
rmSync(work, { recursive: true, force: true });
mkdirSync(work, { recursive: true });
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a]);
const enc = ['-r', String(FPS), '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-an'];

const icon = `data:image/png;base64,${readFileSync(join(ROOT, 'icons/icon-192.png')).toString('base64')}`;
const fonts = '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=M+PLUS+Rounded+1c:wght@800;900&family=M+PLUS+1+Code:wght@500&display=swap">';
const css = `* { box-sizing: border-box; margin: 0; }
body { width: ${W}px; height: ${H}px; overflow: hidden; position: relative; background: transparent; color: #fff; font-family: 'M PLUS Rounded 1c', sans-serif; font-weight: 800; }
.sea { position: absolute; inset: 0; background:
  radial-gradient(80% 45% at 30% 12%, rgba(255,148,117,.5), transparent 70%),
  radial-gradient(70% 40% at 85% 95%, rgba(140,110,230,.6), transparent 70%),
  linear-gradient(180deg, #121a3a, #0b1026 55%, #1a1640); }
/* テロップ: 丸ゴシックの極太。縁取りは「後ろに置いた複製」に付けて、文字の内側を潰さない(outline() を参照)。
   ショートの UI(下20%・右端)にかからない位置に置く */
.t { position: absolute; left: 30px; right: 90px; text-align: center; font-weight: 900; line-height: 1.2; letter-spacing: .03em; }
.y { color: #ffe14d; } .o { color: #ff9475; } .c { color: #5eead4; }
.s { position: absolute; left: 40px; right: 90px; text-align: center; font-size: 36px; line-height: 1.4; font-weight: 900; }
.edge, .edge * { color: #10183a !important; -webkit-text-stroke: var(--w) #10183a; }
.edge { filter: drop-shadow(0 7px 0 rgba(0,0,0,.4)); }
.edge .box { visibility: hidden; }
.box { display: inline-block; padding: 10px 26px; border-radius: 18px; background: #fff; color: #10183a; font-size: 32px; }
.credit { position: absolute; left: 24px; bottom: 300px; font-size: 18px; color: #dfe4ff; font-weight: 800; opacity: .85; }
.note { position: absolute; left: 24px; top: 24px; font-size: 18px; padding: 6px 12px; border-radius: 8px; background: rgba(0,0,0,.55); color: #ffe14d; font-weight: 800; -webkit-text-stroke: 0; }
.badge { position: absolute; right: 24px; top: 24px; display: flex; gap: 8px; align-items: center; font-size: 20px; -webkit-text-stroke: 6px #10183a; paint-order: stroke fill; }
.badge img { width: 32px; height: 32px; border-radius: 8px; }`;
const page = (body) => `<!doctype html><html lang="ja"><head><meta charset="utf-8">${fonts}<style>${css}</style></head><body>${body}</body></html>`;
const VCON = '<p class="note">Vコンテ(仮素材)</p>';
const BADGE = `<p class="badge"><img src="${icon}">うりぼうスタジオ</p>`;

// ───────── 台本(秒は場面の中の時刻) ─────────
// bg: { clip: id, ss } / { thumbs: [...] } / { code: true } / { grid: true } / { sea: true }
const gameIds = ['hexfrontier', 'uriboo_festival', '3D_party_game', 'aquarium2', 'fire_works', 'nanimo_shinai', 'sc_study_wars', 'play_the_tennis',
  'planet-puzzle', 'dragon-cradle', 'cosmic_shooter', 'my_suica_game', 'Othello', 'void-runner', 'stamp_generater', 'cosmic-score', '3d_model_studio', 'card_game_1'];
// voice: ずんだもんの台詞(場面の頭から 0.1 秒後に入る)。場面の尺は台詞が収まるように自動でのびる。
const SCENES = [
  { name: '01 つかみ', dur: 2.2, voice: '趣味で、ゲームとアプリを45本つくったのだ!', speed: 1.3, bg: { thumbs: gameIds }, tel: [
    [0, 9, '<p class="t" style="top:215px;font-size:66px">趣味で</p>'],
    [0.5, 9, '<p class="t y" style="top:305px;font-size:180px;line-height:1">45本</p>'],
    [1.0, 9, '<p class="t" style="top:525px;font-size:62px">ゲームとアプリ<br>つくったのだ!</p>'],
  ] },
  { name: '02 コード', dur: 2.4, voice: 'コードを書くと…', bg: { code: [0, 1] }, tel: [
    [0, 9, '<p class="t" style="top:210px;font-size:76px">コードを<br>書くと…</p>'],
  ] },
  { name: '03 ドーン', dur: 2.0, voice: 'ドーン!動いたのだ!', bg: { clip: 'fire_works', ss: 0.5 }, tel: [
    [0, 9, '<p class="t o" style="top:240px;font-size:112px;transform:rotate(-6deg)">ドーーン!!</p>'],
    [0.7, 9, '<p class="t y" style="top:860px;font-size:86px">動いたのだ!!</p>'],
  ] },
  { name: '04 魚', dur: 1.8, voice: '魚が泳いだのだ!', bg: { clip: 'aquarium2', ss: 0 }, tel: [
    [0, 9, '<p class="s" style="top:220px">書いたものが、動く。</p><p class="t c" style="top:290px;font-size:84px">魚が泳いだ!</p>'],
  ] },
  { name: '05 どうぶつ', dur: 1.8, voice: 'どうぶつが走ったのだ!', bg: { clip: '3D_party_game', ss: 1 }, tel: [
    [0, 9, '<p class="s" style="top:220px">書いたものが、動く。</p><p class="t y" style="top:290px;font-size:80px">どうぶつが<br>走った!</p>'],
  ] },
  { name: '06 祭り', dur: 1.8, voice: 'お祭りができたのだ!', bg: { clip: 'uriboo_festival', ss: 1 }, tel: [
    [0, 9, '<p class="s" style="top:220px">書いたものが、動く。</p><p class="t o" style="top:290px;font-size:80px">お祭りが<br>できた!</p>'],
  ] },
  { name: '07 バグ', dur: 3.6, voice: 'でも…だいたいバグるのだ。', style: 76, at: 0.15, bg: { clip: 'aquarium2', ss: 2, bug: true }, tel: [
    [0, 9, '<p class="t" style="top:230px;font-size:78px">でも、</p>'],
    [0.9, 9, '<p class="t y" style="top:330px;font-size:100px">だいたい<br>バグるのだ。</p>'],
    [2.2, 9, '<p class="s" style="top:900px"><span class="box">魚が天井を泳ぐ</span></p>'],
    [0, 9, '<p class="note" style="top:60px">※本番は実際のバグ映像に差し替え</p>'],
  ] },
  { name: '08 直す', dur: 3.0, voice: '直して、動いた瞬間が、いちばん楽しいのだ!', bg: { clip: 'hexfrontier', ss: 1 }, tel: [
    [0, 9, '<p class="t" style="top:230px;font-size:66px">直して、<br>動いた瞬間が</p>'],
    [1.3, 9, '<p class="t y" style="top:420px;font-size:100px">いちばん<br>楽しい!</p>'],
  ] },
  { name: '09 なにもしない', dur: 3.0, voice: '楽しすぎて、なにもしないゲームまで作ったのだ。', bg: { clip: 'nanimo_shinai', ss: 0.5 }, tel: [
    [0, 9, '<p class="t" style="top:230px;font-size:66px">楽しすぎて</p>'],
    [0.9, 9, '<p class="t c" style="top:320px;font-size:82px">なにもしない<br>ゲームまで<br>作ったのだ。</p>'],
    [2.4, 9, '<p class="s" style="top:900px"><span class="box">さわらないのが正解</span></p>'],
  ] },
  { name: '10 ぜんぶ無料', dur: 3.4, voice: 'ぜんぶブラウザで、無料で遊べるのだ!', bg: { grid: true }, tel: [
    [0, 9, '<p class="t" style="top:260px;font-size:78px">ぜんぶ<br><span class="y">ブラウザで無料</span></p>'],
    [1.0, 9, '<p class="s" style="top:900px"><span class="box">インストール不要・スマホOK</span></p>'],
  ] },
  { name: '11 なかま', dur: 3.6, voice: 'いっしょに遊ぶのだ!いっしょに作るのだ!', style: 1, bg: { sea: true }, tel: [
    [0, 9, `<div style="position:absolute;left:0;right:60px;top:200px;text-align:center"><img src="${icon}" style="width:150px;border-radius:36px;box-shadow:0 10px 40px rgba(0,0,0,.5)"></div><p class="credit">VOICEVOX:ずんだもん</p>`],
    [0.1, 9, '<p class="t" style="top:400px;font-size:64px;white-space:nowrap">いっしょに<span class="y">遊ぼう!</span></p>'],
    [1.2, 9, '<p class="t" style="top:500px;font-size:64px;white-space:nowrap">いっしょに<span class="o">作ろう!</span></p>'],
    [2.2, 9, '<p class="t c" style="top:650px;font-size:62px">うりぼうスタジオ</p><p class="s" style="top:750px">チャンネル登録で、なかま入り</p><p class="s" style="top:820px;font-size:26px">junia2009.github.io/MyApps</p>'],
  ] },
  { name: '12 ループ', dur: 1.4, voice: 'だから今日も、作ってるのだ。', bg: { code: [0.55, 0.9] }, tel: [
    [0, 9, '<p class="t" style="top:240px;font-size:78px">だから今日も<br><span class="y">作ってるのだ。</span></p><p class="credit">VOICEVOX:ずんだもん</p>'],
  ] },
];

// ───────── ずんだもんの声(VOICEVOX) ─────────
// VOICEVOX(アプリでもエンジンでも)が動いているところへ台詞を送って WAV を作る。既定は http://127.0.0.1:50021。
// 書き出した WAV は voice/short-01/ に置いておき、台詞が変わったものだけ作りなおす(なので VOICEVOX なしでも書き出せる)。
// スタイル: 3 ノーマル / 1 あまあま / 7 ツンツン / 5 セクシー / 22 ささやき / 38 ヒソヒソ / 75 ヘロヘロ / 76 なみだめ
// クレジット「VOICEVOX:ずんだもん」を動画内と概要欄に入れること。
const VOICEVOX = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const VOICE_DIR = join(HERE, 'voice', 'short-01');
mkdirSync(VOICE_DIR, { recursive: true });
const manifestFile = join(VOICE_DIR, 'lines.json');
const lines = SCENES.map((sc, i) => sc.voice && { id: String(i + 1).padStart(2, '0'), text: sc.voice, style: sc.style ?? 3, speed: sc.speed ?? 1.15 }).filter(Boolean);
let cached = [];
try { cached = JSON.parse(readFileSync(manifestFile, 'utf8')); } catch {}
const same = (a, b) => a && b && a.text === b.text && a.style === b.style && a.speed === b.speed;
for (const l of lines) {
  const wav = join(VOICE_DIR, l.id + '.wav');
  if (same(l, cached.find((c) => c.id === l.id)) && existsSync(wav)) continue;
  const q = await (await fetch(`${VOICEVOX}/audio_query?speaker=${l.style}&text=${encodeURIComponent(l.text)}`, { method: 'POST' })).json();
  Object.assign(q, { speedScale: l.speed, intonationScale: 1.2, prePhonemeLength: 0.05, postPhonemeLength: 0.1, outputSamplingRate: 44100 });
  const res = await fetch(`${VOICEVOX}/synthesis?speaker=${l.style}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(q) });
  if (!res.ok) throw new Error(`VOICEVOX: ${res.status} ${await res.text()}`);
  writeFileSync(wav, Buffer.from(await res.arrayBuffer()));
  console.log('声', l.id, l.text);
}
writeFileSync(manifestFile, JSON.stringify(lines, null, 2) + '\n');
const probe = (f) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString());
let clock = 0;
SCENES.forEach((sc, i) => {
  if (sc.voice) {
    sc.wav = join(VOICE_DIR, String(i + 1).padStart(2, '0') + '.wav');
    sc.at ??= 0.1;
    sc.dur = Math.max(sc.dur, Math.ceil((sc.at + probe(sc.wav) + 0.15) * 10) / 10);
  }
  sc.start = clock;
  clock += sc.dur;
});

// ───────── 素材の書き出し ─────────
const browser = await chromium.launch();
const pg = await browser.newPage({ viewport: { width: W, height: H } });
const shot = async (html, file, transparent = true) => {
  await pg.setContent(html, { waitUntil: 'networkidle' });
  await pg.evaluate(() => document.fonts.ready);
  // 縁取り: テロップを複製して後ろに置き、複製だけに太い線を引く(文字の大きさの 1/5 くらい)
  await pg.evaluate(() => {
    for (const el of document.querySelectorAll('.t, .s')) {
      const e = el.cloneNode(true);
      e.classList.add('edge');
      e.style.setProperty('--w', Math.round(parseFloat(getComputedStyle(el).fontSize) / 5) + 'px');
      el.before(e);
    }
  });
  await pg.screenshot({ path: file, omitBackground: transparent });
};

// コードを打つ画面(本番は実際のエディタの録画に差し替え)
const CODE = `// 花火を打ち上げる
const fw = new Firework(scene);

fw.launch({
  color: 0xff9475,
  height: 320,
  sparks: 800,
});

renderer.play(); // 動け!`;
const codeFrames = join(work, 'code');
mkdirSync(codeFrames);
const CODE_N = 72;
for (let i = 0; i < CODE_N; i++) {
  const n = Math.round(CODE.length * Math.min(1, i / (CODE_N * 0.85)));
  const caret = (i >> 3) % 2 === 0 ? '<span style="background:#ffe14d;color:#ffe14d">_</span>' : '';
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const html = page(`<div class="sea"></div>
  <div style="position:absolute;left:40px;right:40px;top:470px;height:560px;border-radius:24px;background:#0d1117;box-shadow:0 20px 60px rgba(0,0,0,.5);overflow:hidden">
    <div style="height:44px;background:#161b22;display:flex;gap:10px;align-items:center;padding-left:18px">
      <i style="width:14px;height:14px;border-radius:50%;background:#ff5f57"></i><i style="width:14px;height:14px;border-radius:50%;background:#febc2e"></i><i style="width:14px;height:14px;border-radius:50%;background:#28c840"></i>
      <span style="margin-left:12px;font:500 18px 'M PLUS 1 Code';color:#8b949e">fireworks.js</span></div>
    <pre style="padding:24px 28px;font:500 28px/1.55 'M PLUS 1 Code',monospace;color:#e6edf3;white-space:pre-wrap">${esc(CODE.slice(0, n))}${caret}</pre>
  </div>`);
  await shot(html, join(codeFrames, `${String(i).padStart(3, '0')}.png`), false);
}

// ぜんぶ無料の一覧(全アプリの表紙を並べる)
const thumbs = readdirSync(join(ROOT, 'thumbs')).filter((f) => !f.includes('-wide'));
const gridHtml = page(`<div class="sea"></div>
  <div style="position:absolute;left:-60px;top:-40px;width:${W + 120}px;display:grid;grid-template-columns:repeat(6,1fr);gap:10px;transform:rotate(-8deg);opacity:.85">
  ${[...thumbs, ...thumbs].slice(0, 66).map((f) => `<img src="data:image/webp;base64,${readFileSync(join(ROOT, 'thumbs', f)).toString('base64')}" style="width:100%;border-radius:12px">`).join('')}</div>
  <div style="position:absolute;inset:0;background:linear-gradient(180deg,rgba(11,16,38,.2),rgba(11,16,38,.55))"></div>`);
const gridPng = join(work, 'grid.png');
await shot(gridHtml, gridPng, false);
const seaPng = join(work, 'sea.png');
await shot(page('<div class="sea"></div>'), seaPng, false);

// テロップ(透過 PNG)
for (const [si, sc] of SCENES.entries()) {
  sc.png = [];
  for (const [ti, [, , body]] of sc.tel.entries()) {
    const f = join(work, `tel-${si}-${ti}.png`);
    await shot(page(body + (ti === 0 ? VCON + BADGE : '')), f);
    sc.png.push(f);
  }
}
await browser.close();

// ───────── 場面ごとに動画にする ─────────
const LAYOUT = (src, extra = '') =>
  `[${src}]fps=${FPS},scale=720:960:flags=lanczos,setsar=1,tpad=stop_mode=clone:stop_duration=6${extra},split[a][b];[b]scale=960:1280,crop=720:1280,boxblur=24:2,eq=brightness=-0.18[bg];[bg][a]overlay=0:170`;
const parts = [];
for (const [si, sc] of SCENES.entries()) {
  const out = join(work, `scene-${si}.mp4`);
  const t = sc.dur.toFixed(2);
  let inputs, base;
  if (sc.bg.clip) {
    inputs = ['-ss', String(sc.bg.ss), '-i', join(ROOT, 'media', sc.bg.clip, 'preview.mp4')];
    base = sc.bg.bug
      ? `${LAYOUT('0:v', ',vflip,rgbashift=rh=8:bh=-8')},crop=690:1226:'15+14*sin(t*47)':'27+14*cos(t*39)',scale=${W}:${H}`
      : LAYOUT('0:v');
  } else if (sc.bg.thumbs) {
    const per = sc.dur / sc.bg.thumbs.length;
    const list = join(work, `list-${si}.txt`);
    writeFileSync(list, sc.bg.thumbs.map((id) => `file '${join(ROOT, 'thumbs', id + '.webp')}'\nduration ${per.toFixed(4)}`).join('\n') + `\nfile '${join(ROOT, 'thumbs', sc.bg.thumbs.at(-1) + '.webp')}'\n`);
    inputs = ['-f', 'concat', '-safe', '0', '-i', list];
    base = LAYOUT('0:v');
  } else if (sc.bg.code) {
    const [a, b] = sc.bg.code;
    const start = Math.round(a * CODE_N), n = Math.round((b - a) * CODE_N);
    inputs = ['-framerate', String(n / sc.dur), '-start_number', String(start), '-i', join(codeFrames, '%03d.png')];
    base = `[0:v]fps=${FPS},scale=${W}:${H}`;
  } else if (sc.bg.grid) {
    inputs = ['-loop', '1', '-t', t, '-i', gridPng];
    base = `[0:v]fps=${FPS},scale=w='trunc(${W}*(1+0.06*t)/2)*2':h=-2:eval=frame,crop=${W}:${H}`;
  } else {
    inputs = ['-loop', '1', '-t', t, '-i', seaPng];
    base = `[0:v]fps=${FPS},scale=${W}:${H}`;
  }
  let graph = `${base}[v0]`;
  sc.tel.forEach(([from, to], i) => {
    inputs.push('-loop', '1', '-t', t, '-i', sc.png[i]);
    graph += `;[v${i}][${i + 1}:v]overlay=0:0:enable='between(t,${from},${to})'[v${i + 1}]`;
  });
  graph += `;[v${sc.tel.length}]setsar=1[out]`;
  ff(...inputs, '-filter_complex', graph, '-map', '[out]', '-t', t, ...enc, out);
  parts.push(out);
  console.log('場面', sc.name, sc.dur + '秒');
}

// ───────── つないで、声と仮の BGM(120BPM のキック)をのせる ─────────
const total = clock;
const bugAt = SCENES.find((sc) => sc.bg.bug).start;
const joined = join(work, 'joined.mp4');
ff(...parts.flatMap((p) => ['-i', p]), '-filter_complex', `${parts.map((_, i) => `[${i}:v]`).join('')}concat=n=${parts.length}:v=1[v]`, '-map', '[v]', ...enc, joined);
const u = 'mod(t,0.5)';
// 「でも、」の 0.8 秒だけ BGM を止める(ブレーキの間)
const kick = `0.3*sin(2*PI*(48*${u}+3.5*(1-exp(-40*${u}))))*exp(-9*${u})*(1-between(t,${bugAt},${bugAt + 0.8}))`;
const voiced = SCENES.filter((sc) => sc.wav);
const mix = voiced.map((sc, i) => `[${i + 2}:a]aresample=44100,adelay=${Math.round((sc.start + sc.at) * 1000)}:all=1[a${i}]`).join(';')
  + `;[1:a]${voiced.map((_, i) => `[a${i}]`).join('')}amix=inputs=${voiced.length + 1}:normalize=0:duration=first,alimiter=limit=0.95[aout]`;
const out = join(HERE, 'short-01-vconte.mp4');
ff('-i', joined, '-f', 'lavfi', '-t', total.toFixed(2), '-i', `aevalsrc='${kick}':s=44100`, ...voiced.flatMap((sc) => ['-i', sc.wav]),
  '-filter_complex', mix, '-map', '0:v', '-map', '[aout]', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '160k', '-movflags', '+faststart', out);
console.log(`書き出し: ${out}(${total.toFixed(1)}秒)`);
