// 撮影セット(studio/<id>.html)を 1 コマずつ撮って、声・BGM・効果音を混ぜ、本番の動画に仕上げる。
//   node promo/youtube/studio/capture.mjs short-02 [--fps 60] [--from 秒 --to 秒(試し撮り)]
// 書き出すもの: promo/youtube/<id>.mp4(縦 1080×1920・60fps・H.264/AAC・-14 LUFS)
//
// - 映像: ページの window.render(t) を 1/fps 秒ずつ呼んで撮る。実時間に縛られないので、重い場面でもコマが落ちない。
// - 声: window.SHORT.voices を VOICEVOX(既定 http://127.0.0.1:50021、VOICEVOX_URL で変更)で作る。
//        promo/youtube/voice/<id>/ にしまい、台詞が変わったものだけ作りなおす。
// - BGM: window.SHORT.music の曲を、ゲームと同じ楽譜(studio/music/)から OfflineAudioContext で書き出す。
// - 効果音: window.SHORT.sfx(pop / stamp)をその場で合成する。
// Playwright(Chromium)・ffmpeg・Google Fonts に届くネットワークが要る。

import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import { existsSync, readFileSync } from 'node:fs';
import { join, extname, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { tmpdir } from 'node:os';

const HERE = dirname(fileURLToPath(import.meta.url));
const YT = join(HERE, '..');
const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const args = process.argv.slice(2);
const id = args[0];
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? Number(args[i + 1]) : d; };
const FPS = opt('--fps', 60);
if (!id || !existsSync(join(HERE, `${id}.html`))) { console.error('使い方: node promo/youtube/studio/capture.mjs <id>'); process.exit(1); }
const ff = (...a) => execFileSync('ffmpeg', ['-v', 'error', '-y', ...a], { maxBuffer: 1 << 26 });
const work = join(tmpdir(), `capture-${id}`);
await rm(work, { recursive: true, force: true });
await mkdir(join(work, 'f'), { recursive: true });

// ───────── このフォルダを配る小さなサーバー ─────────
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.mjs': 'text/javascript', '.glb': 'model/gltf-binary', '.json': 'application/json' };
const srv = createServer(async (q, r) => {
  try {
    const p = join(HERE, decodeURIComponent(q.url.split('?')[0]));
    if (!p.startsWith(HERE)) throw 0;
    r.writeHead(200, { 'content-type': MIME[extname(p)] ?? 'application/octet-stream' });
    r.end(await readFile(p));
  } catch { r.writeHead(404); r.end(); }
}).listen(0, '127.0.0.1');
await new Promise((ok) => srv.once('listening', ok));
const base = `http://127.0.0.1:${srv.address().port}`;

const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 540, height: 960 }, deviceScaleFactor: 2 });
page.on('pageerror', (e) => console.error('ページのエラー:', e.message));
await page.goto(`${base}/${id}.html`);
await page.waitForFunction(() => window.ready, null, { timeout: 180000 });
const SHORT = await page.evaluate(() => window.SHORT);
const from = opt('--from', 0), to = opt('--to', SHORT.length);
const N = Math.round((to - from) * FPS);

// ───────── 映像: 1 コマずつ ─────────
const t0 = Date.now();
for (let i = 0; i < N; i++) {
  await page.evaluate((t) => window.render(t), from + i / FPS);
  await page.screenshot({ path: join(work, 'f', `${String(i).padStart(5, '0')}.jpg`), type: 'jpeg', quality: 95 });
  if (i % FPS === 0) process.stdout.write(`\r撮影 ${(i / FPS).toFixed(0)}/${((N - 1) / FPS).toFixed(0)} 秒`);
}
console.log(`\r撮影 ${N} コマ(${((Date.now() - t0) / 1000).toFixed(0)} 秒かかった)`);

// ───────── BGM: ゲームの楽譜をオフラインで演奏する ─────────
const SR = 48000;
const musicWavs = [];
// [[秒, 大きさ], …] を ffmpeg の式にする(点のあいだは直線、外は端の値)
const envExpr = (pts) => pts.slice(0, -1).reduceRight((rest, [t0, g0], i) => {
  const [t1, g1] = pts[i + 1];
  return `if(lt(t,${t1}),${g0}+(${g1 - g0})*(t-${t0})/${t1 - t0},${rest})`;
}, String(pts.at(-1)[1]));
for (const [i, m] of SHORT.music.entries()) {
  // offset: 曲の何秒目から使うか(小節の頭に合わせる)。fadeOut: 終わりのしぼり(秒、0 でそのまま)。
  // env: [[秒, 大きさ], …] この曲の中の時刻で大きさを折れ線で変える(gain にかかる)
  const len = m.until - m.at, offset = m.offset ?? 0;
  const pcm = await page.evaluate(async ({ song, len, SR }) => {
    const { createMusic } = await import('./music/player.js');
    const ctx = new OfflineAudioContext(2, Math.ceil(SR * (len + 0.5)), SR);
    const music = createMusic({ manual: true });
    music.attach(ctx);
    music.play(song, 1);
    // 0.05 秒ごとに止めて、先の音符を予約する
    for (let t = 0.05; t < len + 0.4; t += 0.05) ctx.suspend(t).then(() => { music.pump(); ctx.resume(); });
    const buf = await ctx.startRendering();
    const L = buf.getChannelData(0), R = buf.getChannelData(1);
    const out = new Int16Array(L.length * 2);
    for (let k = 0; k < L.length; k++) { out[k * 2] = Math.max(-1, Math.min(1, L[k])) * 32767; out[k * 2 + 1] = Math.max(-1, Math.min(1, R[k])) * 32767; }
    let s = ''; const b = new Uint8Array(out.buffer);
    for (let k = 0; k < b.length; k += 0x8000) s += String.fromCharCode(...b.subarray(k, k + 0x8000));
    return btoa(s);
  }, { song: m.song, len: len + offset, SR });
  const raw = join(work, `music${i}.raw`);
  await writeFile(raw, Buffer.from(pcm, 'base64'));
  const wav = join(work, `music${i}.wav`);
  // 曲の大きさをそろえ、終わりは 0.25 秒でしぼる
  ff('-f', 's16le', '-ar', String(SR), '-ac', '2', '-i', raw, '-af', [
    `atrim=${offset}:${offset + len},asetpts=PTS-STARTPTS,volume=1.8,alimiter=limit=0.89`,
    m.env ? `volume='${envExpr(m.env)}':eval=frame` : null,
    (m.fadeOut ?? 0.25) > 0 ? `afade=t=out:st=${Math.max(0, len - (m.fadeOut ?? 0.25))}:d=${m.fadeOut ?? 0.25}` : null,
  ].filter(Boolean).join(','), wav);
  musicWavs.push({ ...m, wav });
}
await browser.close();
srv.close();

// ───────── 声(VOICEVOX) ─────────
const VOICEVOX = process.env.VOICEVOX_URL ?? 'http://127.0.0.1:50021';
const VOICE_DIR = join(YT, 'voice', id);
await mkdir(VOICE_DIR, { recursive: true });
const manifest = join(VOICE_DIR, 'lines.json');
let cached = [];
try { cached = JSON.parse(readFileSync(manifest, 'utf8')); } catch {}
const key = (v) => JSON.stringify([v.text, v.style, v.speed, v.pause ?? 1]);
for (const v of SHORT.voices) {
  const wav = join(VOICE_DIR, `${v.id}.wav`);
  if (existsSync(wav) && cached.some((c) => c.id === v.id && key(c) === key(v))) continue;
  const q = await (await fetch(`${VOICEVOX}/audio_query?speaker=${v.style}&text=${encodeURIComponent(v.text)}`, { method: 'POST' })).json();
  Object.assign(q, { speedScale: v.speed, intonationScale: 1.25, prePhonemeLength: 0.05, postPhonemeLength: 0.08, pauseLengthScale: v.pause ?? 1, outputSamplingRate: SR });
  const res = await fetch(`${VOICEVOX}/synthesis?speaker=${v.style}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(q) });
  if (!res.ok) throw new Error(`VOICEVOX: ${res.status}`);
  await writeFile(wav, Buffer.from(await res.arrayBuffer()));
  console.log('声', v.id, v.text, `(${q.kana})`);
}
// 使わなくなった声は消す
for (const f of await readdir(VOICE_DIR)) if (f.endsWith('.wav') && !SHORT.voices.some((v) => `${v.id}.wav` === f)) await rm(join(VOICE_DIR, f));
await writeFile(manifest, JSON.stringify(SHORT.voices.map(({ id, text, style, speed, pause }) => ({ id, text, style, speed, pause })), null, 2) + '\n');

// ───────── 効果音 ─────────
const SFX = {
  pop: "0.5*sin(2*PI*(380*t+9*(1-exp(-t*45))))*exp(-t*22)", // 着地の「ぽん」
  stamp: "0.9*(sin(2*PI*(70*t+4*(1-exp(-t*30))))*exp(-t*9)+0.25*(random(0)*2-1)*exp(-t*40))", // はんこの「どん」
};
for (const [k, expr] of Object.entries(SFX)) ff('-f', 'lavfi', '-i', `aevalsrc='${expr}':s=${SR}:d=0.6`, '-ac', '2', join(work, `${k}.wav`));

// ───────── 混ぜる ─────────
const inputs = [], parts = [];
const add = (file, at, gain) => {
  const i = inputs.length / 2;
  inputs.push('-i', file);
  const d = Math.max(0, Math.round((at - from) * 1000));
  parts.push(`[${i}:a]aresample=${SR},aformat=channel_layouts=stereo,volume=${gain},adelay=${d}:all=1[a${i}]`);
};
for (const m of musicWavs) add(m.wav, m.at, m.gain);
for (const v of SHORT.voices) add(join(VOICE_DIR, `${v.id}.wav`), v.at, 1.0);
for (const s of SHORT.sfx) add(join(work, `${s.kind}.wav`), s.at, s.kind === 'pop' ? 0.5 : 0.8);
const n = inputs.length / 2;
// 声が出ている間は BGM を少し下げる(サイドチェインの代わりに、声の区間で音量を下げる)
const vlen = (v) => Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', join(VOICE_DIR, `${v.id}.wav`)]).toString());
const duck = SHORT.voices.map((v) => `between(t,${Math.max(0, v.at - from - 0.15)},${v.at - from + vlen(v) + 0.1})`).join('+');
const musicIdx = SHORT.music.map((_, i) => i);
const restIdx = Array.from({ length: n - SHORT.music.length }, (_, i) => i + SHORT.music.length);
const fg = parts.join(';')
  + `;${musicIdx.map((i) => `[a${i}]`).join('')}amix=inputs=${musicIdx.length}:normalize=0,volume='if(${duck},0.55,1)':eval=frame[bgm]`
  + `;[bgm]${restIdx.map((i) => `[a${i}]`).join('')}amix=inputs=${restIdx.length + 1}:normalize=0,atrim=0:${to - from},loudnorm=I=-14:TP=-1.5:LRA=11,aresample=${SR}[aout]`;
const mix = join(work, 'mix.wav');
ff(...inputs, '-filter_complex', fg, '-map', '[aout]', '-ac', '2', mix);

const out = join(YT, args.includes('--from') || args.includes('--to') ? `${id}-test.mp4` : `${id}.mp4`);
ff('-framerate', String(FPS), '-i', join(work, 'f', '%05d.jpg'), '-i', mix,
  '-map', '0:v', '-map', '1:a', '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-r', String(FPS),
  '-c:a', 'aac', '-b:a', '192k', '-shortest', '-movflags', '+faststart', out);
console.log(`書き出し: ${out}`);
