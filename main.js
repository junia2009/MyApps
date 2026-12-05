// ページの動き。カードや紹介文は scripts/build.mjs が HTML に書き出しているので、
// ここは「絞り込み・検索」と「動き」と「集計」だけを足す(JS が無くても全部読める)。

import { APPS, catOf, verb, sortedApps, num } from './site.js';
import { initAnalytics, trackOpen, trackPwaLaunch } from './analytics.js';

document.documentElement.classList.add('js');
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

// ---- スクロールで現れる ----
const io = new IntersectionObserver((ents) => {
  for (const e of ents) if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
}, { rootMargin: '0px 0px -8% 0px' });
function watchReveal() {
  $$('.grid').forEach((g) => $$('.card:not(.in)', g).forEach((c) => { c.style.setProperty('--d', 0); io.observe(c); }));
  $$('.gallery').forEach((g) => $$('.tile:not(.in)', g).forEach((c, i) => { c.style.setProperty('--d', i % 4); io.observe(c); }));
  $$('.reveal:not(.in)').forEach((el) => io.observe(el));
  // 速くスクロールすると、画面を一瞬で通り過ぎた段に合図が来ないことがある。
  // 止まったところで、画面より上にあるものは全部出しておく
  let timer;
  addEventListener('scroll', () => {
    clearTimeout(timer);
    timer = setTimeout(() => {
      for (const el of $$('.card:not(.in), .tile:not(.in), .reveal:not(.in)')) {
        if (el.getBoundingClientRect().top < innerHeight) { el.classList.add('in'); io.unobserve(el); }
      }
    }, 120);
  }, { passive: true });
}

// ---- 「今日は、〜？」の問いかけを、アプリを替えながら打ち直す ----
// 最初の1つ(イチオシ)は HTML に書き出してあるので、JS が無くても読める
function askRotate() {
  const q = $('.ask-q'); if (!q) return;
  const first = q.getAttribute('href');
  const pool = APPS.filter((a) => a.ask && `apps/${a.id}/` !== first);
  for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
  let n = 0;
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const show = (app) => { q.href = `apps/${app.id}/`; q.style.setProperty('--c', app.color ?? '#ff9475'); };
  (async () => {
    await sleep(3200);
    for (;;) {
      const app = pool[n++ % pool.length];
      if (calm || document.hidden) { show(app); q.textContent = app.ask; await sleep(4000); continue; }
      q.classList.add('typing');
      for (let s = q.textContent; s.length; ) { s = [...s].slice(0, -1).join(''); q.textContent = s; await sleep(35); }
      show(app);
      const chars = [...app.ask];
      for (let k = 1; k <= chars.length; k++) { q.textContent = chars.slice(0, k).join(''); await sleep(85); }
      q.classList.remove('typing');
      await sleep(2600);
    }
  })();
}

// ---- トップのカルーセル: 画面のパネルをドラムに並べて回す ----
// 正面のパネルだけ試し見の動画を流す(通信と電池を食わないように、動画は常に1本だけ)。
// ドラッグ・スワイプ・左右キー・‹ › ボタンで回せる。さわらずにいると、少しずつ次へ進む。
function carousel() {
  const stage = $('#stage'), ring = $('#ring'), sel = $('#sel'); if (!stage || !ring || !sel) return;
  const hero = stage.closest('.hero');
  const panels = $$('.panel', ring);
  const list = sortedApps();
  const N = panels.length;
  const STEP = 28;                 // となりのパネルとの角度(度)
  const AUTO = 6000;               // 動画1周ぶんで次へ
  let pos = +stage.dataset.start || 0;  // 今の位置(小数。0 = 1枚目が正面)
  let target = pos, vel = 0, dragging = false, active = -1, raf = 0, lastTouch = -1e9, timer = 0;
  let W = 0, R = 0, GAP = 0;
  hero.classList.add('has-ring');

  const wrap = (d) => ((d % N) + N * 1.5) % N - N / 2;   // -N/2〜N/2 に折り返す(一周つながる)
  const idx = (p) => ((Math.round(p) % N) + N) % N;
  // スマホでは間隔を詰めて、左右のパネルがはっきり見えるようにする
  const measure = () => {
    W = panels[0].offsetWidth;
    GAP = W * (innerWidth < 700 ? 1.02 : 1.1);
    R = GAP / (2 * Math.sin((STEP / 2) * Math.PI / 180));
  };

  const layout = () => {
    for (let i = 0; i < N; i++) {
      const d = wrap(i - pos), a = Math.abs(d), p = panels[i];
      if (a > 4.2) { if (p.style.visibility !== 'hidden') p.style.visibility = 'hidden'; continue; }
      p.style.visibility = 'visible';
      // 遠近はパネルごとに持たせる(Safari は、立体の入れ子と暗くする効果を重ねると、パネルが消えることがある)
      p.style.transform = `translate(-50%, -50%) perspective(1500px) translateZ(${-R}px) rotateY(${d * STEP}deg) translateZ(${R}px) scale(${Math.max(0.55, 1 - a * 0.16).toFixed(3)})`;
      p.style.setProperty('--shade', Math.min(0.62, a * 0.2).toFixed(3));
      p.style.zIndex = String(100 - Math.round(a * 10));
    }
  };

  // 正面が替わったら、情報欄と動画を入れ替える
  const fill = (k, v) => { const el = $(`[data-sel="${k}"]`, sel); if (el) el.textContent = v; };
  const show = (i) => {
    if (i === active) return;
    active = i;
    const app = list[i]; if (!app) return;
    const c = catOf(app.cat);
    panels.forEach((p, j) => { p.classList.toggle('front', j === i); p.tabIndex = j === i ? 0 : -1; });
    hero.style.setProperty('--c', app.color ?? '#ff9475');
    sel.style.setProperty('--c', app.color ?? '#ff9475'); sel.style.setProperty('--k', c.color);
    sel.classList.remove('swap'); void sel.offsetWidth; sel.classList.add('swap');
    fill('catEn', c.en); fill('num', num(i)); fill('cur', num(i)); fill('cat', c.label);
    fill('title', app.name); fill('catch', app.catch ?? ''); fill('desc', app.desc);
    fill('tags', app.tags.join(' / ')); fill('verb', verb(app));
    $('[data-sel="land"]', sel).hidden = app.orient !== 'landscape';
    const page = `apps/${app.id}/`;
    $('[data-sel="title"]', sel).href = page; $('[data-sel="page"]', sel).href = page;
    const play = $('[data-sel="play"]', sel); play.href = app.url; play.dataset.open = app.id;
    clearTimeout(show.t); show.t = setTimeout(() => playFront(i), 260);
  };
  const playFront = (i) => {
    for (const p of panels) if (p.dataset.i != i) { const v = $('video', p); if (v) { v.pause(); v.removeAttribute('src'); v.load(); v.remove(); } }
    const p = panels[i]; if (!p?.dataset.preview || calm || $('video', p)) return;
    const face = $('.face', p);
    const v = Object.assign(document.createElement('video'), { src: p.dataset.preview, muted: true, loop: true, playsInline: true, autoplay: true, preload: 'auto' });
    v.setAttribute('aria-hidden', 'true'); v.setAttribute('playsinline', ''); v.setAttribute('muted', '');
    // 表紙を少し見せてから、動画に切り替える
    v.addEventListener('playing', () => setTimeout(() => v.classList.add('on'), 1600), { once: true });
    face.append(v); v.play().catch(() => {});
  };

  // ばねで target に寄せる
  const tick = () => {
    if (!dragging) {
      if (Math.abs(vel) > 0.0005) { target = pos + vel * 9; vel *= 0.9; if (Math.abs(vel) < 0.004) { vel = 0; target = Math.round(target); } }
      const diff = target - pos;
      pos += calm ? diff : diff * 0.12;
      if (Math.abs(diff) < 0.0008 && !vel) pos = target;
    }
    layout();
    show(idx(pos));
    raf = (dragging || vel || pos !== target) ? requestAnimationFrame(tick) : 0;
  };
  const kick = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const go = (step) => { lastTouch = performance.now(); vel = 0; target = Math.round(target) + step; kick(); };
  const goTo = (i) => { lastTouch = performance.now(); vel = 0; target = Math.round(pos) + wrap(i - pos); kick(); };

  // ドラッグ(縦のスクロールは邪魔しない)
  let sx = 0, sy = 0, spos = 0, lx = 0, lt = 0, moved = false, decided = false, pid = null;
  stage.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return;
    pid = e.pointerId; sx = lx = e.clientX; sy = e.clientY; lt = performance.now(); spos = pos; moved = false; decided = false;
    vel = 0; lastTouch = performance.now();
  });
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid) return;
    const dx = e.clientX - sx, dy = e.clientY - sy;
    if (!decided) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      decided = true;
      if (e.pointerType !== 'mouse' && Math.abs(dy) > Math.abs(dx)) { pid = null; return; }   // 指で縦: ページのスクロールにまかせる
      dragging = true; stage.setPointerCapture(pid);
    }
    if (!dragging) return;
    if (Math.abs(dx) > 5) moved = true;
    pos = spos - dx / GAP;
    const now = performance.now(), dt = Math.max(1, now - lt);
    vel = vel * 0.6 + (-(e.clientX - lx) / GAP / dt * 16) * 0.4;
    lx = e.clientX; lt = now;
    kick();
  });
  const end = (e) => {
    if (e.pointerId !== pid) return;
    pid = null;
    if (!dragging) return;
    dragging = false; lastTouch = performance.now();
    if (performance.now() - lt > 80) vel = 0;
    vel = Math.max(-0.6, Math.min(0.6, vel));
    if (!vel) target = Math.round(pos);
    kick();
  };
  stage.addEventListener('pointerup', end);
  stage.addEventListener('pointercancel', end);
  stage.addEventListener('lostpointercapture', (e) => { if (e.target === stage && dragging) end(e); });
  stage.addEventListener('touchmove', (e) => { if (dragging) e.preventDefault(); }, { passive: false });
  // クリック: 正面なら紹介ページへ、横のパネルならそれを正面へ
  ring.addEventListener('click', (e) => {
    const p = e.target.closest('.panel'); if (!p) return;
    if (moved) { e.preventDefault(); moved = false; return; }
    if (+p.dataset.i !== active) { e.preventDefault(); goTo(+p.dataset.i); }
  });
  ring.addEventListener('dragstart', (e) => e.preventDefault());
  $$('[data-step]', sel).forEach((b) => b.addEventListener('click', () => go(+b.dataset.step)));
  stage.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go(1); }
    if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); }
  });
  // 画面に見えている間は、入力欄の外でも左右キーで回せる
  let inView = true;
  new IntersectionObserver(([en]) => { inView = en.isIntersecting; }, { threshold: 0.3 }).observe(stage);
  document.addEventListener('keydown', (e) => {
    if (!inView || e.target.closest('input, textarea, select, #stage') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1);
  });
  // さわらずにいると、少しずつ次へ
  let lastAuto = performance.now();
  if (!calm) timer = setInterval(() => {
    const now = performance.now();
    if (!inView || document.hidden || dragging || stage.matches(':hover')) { lastAuto = now; return; }
    if (now - Math.max(lastTouch + AUTO, lastAuto) > AUTO) { lastAuto = now; target = Math.round(target) + 1; kick(); }
  }, 250);
  // 見えない間は動画も止める
  new IntersectionObserver(([en]) => { const v = $('.panel.front video'); if (v) (en.isIntersecting ? v.play().catch(() => {}) : v.pause()); }).observe(stage);

  addEventListener('resize', () => { measure(); layout(); });
  measure(); target = pos; layout(); show(idx(pos));
}

// ---- 見出し帯: 少しスクロールしたら、地の色を敷く ----
function headBar() {
  const h = $('.site-head'); if (!h) return;
  const on = () => h.classList.toggle('solid', scrollY > 40);
  addEventListener('scroll', on, { passive: true }); on();
}

// ---- 本数を 00 から数え上げる ----
function countUp() {
  const el = $('[data-count]'); if (!el || calm) return;
  const to = +el.dataset.count; const t0 = performance.now();
  const step = (t) => { const k = Math.min(1, (t - t0) / 1200); el.textContent = String(Math.round(to * (1 - (1 - k) ** 3))).padStart(2, '0'); if (k < 1) requestAnimationFrame(step); };
  requestAnimationFrame(step);
}

// ---- 試し見: カードの写真の上で、実物の動きを流す ----
// マウスなら重ねたとき。指の端末なら、画面のまんなかに来たカードを(同時に2つまで)。
function previews() {
  if (calm) return;
  const start = (card) => {
    const a = $('.thumb[data-preview]', card); if (!a) return;
    let v = $('video', a);
    if (!v) { v = Object.assign(document.createElement('video'), { src: a.dataset.preview, muted: true, loop: true, playsInline: true, preload: 'auto' }); v.setAttribute('aria-hidden', 'true'); a.prepend(v); }
    v.play().then(() => card.classList.add('playing')).catch(() => {});
  };
  const stop = (card) => { const v = $('.thumb video', card); if (v) { v.pause(); card.classList.remove('playing'); } };
  if (finePointer) {
    document.addEventListener('pointerover', (e) => { const c = e.target.closest('.card, .tile'); if (c && !c.contains(e.relatedTarget)) start(c); });
    document.addEventListener('pointerout', (e) => { const c = e.target.closest('.card, .tile'); if (c && !c.contains(e.relatedTarget)) stop(c); });
    return;
  }
  const live = new Set();
  const mid = new IntersectionObserver((ents) => {
    for (const e of ents) {
      if (e.isIntersecting) { live.add(e.target); if (live.size > 2) { const first = live.values().next().value; live.delete(first); stop(first); } start(e.target); }
      else { live.delete(e.target); stop(e.target); }
    }
  }, { rootMargin: '-35% 0px -35% 0px' });
  $$('.card').forEach((c) => $('.thumb[data-preview]', c) && mid.observe(c));
}

// ---- 動画: 見えている間だけ流す(音なし) ----
function autoplayVideos() {
  const vio = new IntersectionObserver((ents) => {
    for (const e of ents) { const v = e.target; if (e.isIntersecting && !calm) v.play().catch(() => {}); else v.pause(); }
  }, { threshold: 0.35 });
  $$('video[data-autoplay]').forEach((v) => { v.preload = 'metadata'; vio.observe(v); });
  // 紹介動画はタップで止める/流す(音は入っていないので操作バーは出さない)
  $$('video[data-tap]').forEach((v) => v.addEventListener('click', () => (v.paused ? v.play() : v.pause())));
}

// ---- 押したときの波紋 ----
function ripples() {
  document.addEventListener('pointerdown', (e) => {
    const b = e.target.closest('.btn'); if (!b || calm) return;
    const r = b.getBoundingClientRect(); const s = Math.max(r.width, r.height);
    const dot = Object.assign(document.createElement('span'), { className: 'ripple' });
    Object.assign(dot.style, { width: `${s}px`, height: `${s}px`, left: `${e.clientX - r.left - s / 2}px`, top: `${e.clientY - r.top - s / 2}px` });
    b.append(dot); setTimeout(() => dot.remove(), 650);
  });
}

// ---- 絞り込みと検索(トップだけ) ----
function filters() {
  const grid = $('#grid'); if (!grid) return;
  const state = { cat: 'all', q: '' };
  // 個人ページのパンくずから来たら、その分類で開く
  const fromHash = new URLSearchParams(location.hash.replace(/^#list\??/, '')).get('cat');
  if (fromHash && catOf(fromHash)) state.cat = fromHash;
  const hay = Object.fromEntries(APPS.map((a) => [a.id, [a.name, a.desc, a.id, a.catch ?? '', catOf(a.cat)?.label, ...a.tags].join(' ').toLowerCase()]));
  const apply = () => {
    const q = state.q.trim().toLowerCase();
    let n = 0;
    for (const card of $$('.card', grid)) {
      const ok = (state.cat === 'all' || card.dataset.cat === state.cat) && (!q || q.split(/\s+/).every((w) => hay[card.dataset.id]?.includes(w)));
      card.hidden = !ok; if (ok) { n++; card.classList.add('in'); }
    }
    $$('.chip').forEach((c) => c.setAttribute('aria-selected', String(c.dataset.cat === state.cat)));
    $('#empty').hidden = n > 0;
    $('#result').innerHTML = `<b>${n}</b> APPS`;
    $('#result').setAttribute('aria-label', `${state.cat === 'all' ? 'すべて' : catOf(state.cat).label}: ${n} 本`);
  };
  const go = () => (document.startViewTransition && !calm ? document.startViewTransition(apply) : apply());
  $('.chips').addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (!b) return; state.cat = b.dataset.cat; go(); });
  $('#q').addEventListener('input', (e) => { state.q = e.target.value; apply(); });
  if (state.cat !== 'all') apply();
}

// ---- 共有(個人ページ) ----
function share() {
  const b = $('[data-share]'); if (!b) return;
  b.addEventListener('click', async () => {
    const data = { title: document.title, url: location.href };
    if (navigator.share) { try { await navigator.share(data); } catch {} return; }
    try { await navigator.clipboard.writeText(location.href); toast('リンクをコピーしました'); } catch { toast(location.href); }
  });
}
function toast(msg) {
  const t = Object.assign(document.createElement('div'), { className: 'toast', textContent: msg });
  document.body.append(t); setTimeout(() => t.remove(), 2200);
}

// ---- PWA: オフライン用の保存と「ホーム画面に追加」 ----
const standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function pwa() {
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    // main.js と同じ場所の sw.js。個人ページから読んでもサイトの根を指す
    navigator.serviceWorker.register(new URL('sw.js', import.meta.url)).catch(() => {});
  }
  const btn = $('[data-install]'); if (!btn || standalone) return;
  let deferred = null;
  // Android・PC の Chrome / Edge: ボタン1つで追加できる
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; btn.hidden = false; });
  addEventListener('appinstalled', () => { btn.hidden = true; toast('ホーム画面に追加しました'); });
  // iPhone / iPad の Safari: 追加の口が無いので、手順を案内する
  const ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios) btn.hidden = false;
  btn.addEventListener('click', async () => {
    if (deferred) { deferred.prompt(); await deferred.userChoice.catch(() => {}); deferred = null; btn.hidden = true; return; }
    if (ios) toast('下の共有ボタン(□↑)→「ホーム画面に追加」で追加できます');
  });
}

// ---- どのアプリが開かれたかを数える(匿名) ----
document.addEventListener('click', (e) => {
  const a = e.target.closest('[data-open]'); if (!a) return;
  const app = APPS.find((x) => x.id === a.dataset.open); if (app) trackOpen(app.name);
});

watchReveal();
askRotate();
headBar();
countUp();
carousel();
previews();
autoplayVideos();
ripples();
filters();
share();
pwa();
initAnalytics();
if (standalone) trackPwaLaunch();
