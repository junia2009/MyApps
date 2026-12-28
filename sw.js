// scripts/build.mjs が書き出す。手で編集しない
const CACHE = 'myapps-my7azf4d';
const PRECACHE = [
  "./",
  "style.css",
  "main.js",
  "site.js",
  "apps.js",
  "analytics.js",
  "manifest.webmanifest",
  "icons/favicon-48.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/apple-touch-icon.png",
  "thumbs/3D_party_game.webp",
  "thumbs/3d_graphic.webp",
  "thumbs/3d_model_studio.webp",
  "thumbs/AI_partner.webp",
  "thumbs/Home_loan_rate.webp",
  "thumbs/My_CTF_portal.webp",
  "thumbs/My_Jigsaw_Puzzle.webp",
  "thumbs/My_Work_Station.webp",
  "thumbs/Othello.webp",
  "thumbs/RSA_decoder.webp",
  "thumbs/app_timer.webp",
  "thumbs/aquarium2.webp",
  "thumbs/base64-decoder.webp",
  "thumbs/breaking_block.webp",
  "thumbs/caesar_decoder.webp",
  "thumbs/card_game_1.webp",
  "thumbs/cosmic-score.webp",
  "thumbs/cosmic_shooter.webp",
  "thumbs/disc-shelf.webp",
  "thumbs/dragon-cradle.webp",
  "thumbs/droid_navi.webp",
  "thumbs/family-memo.webp",
  "thumbs/fire_works.webp",
  "thumbs/gameboy_rpg.webp",
  "thumbs/grow-recruiter-app.webp",
  "thumbs/hex-decoder.webp",
  "thumbs/hexfrontier-wide.webp",
  "thumbs/hexfrontier.webp",
  "thumbs/hover-dodge.webp",
  "thumbs/log_hunter.webp",
  "thumbs/my-tasks.webp",
  "thumbs/my_aquarium.webp",
  "thumbs/my_cook_book.webp",
  "thumbs/my_suica_game.webp",
  "thumbs/nanimo_shinai.webp",
  "thumbs/netguard-rpg.webp",
  "thumbs/photo_geo_locator.webp",
  "thumbs/planet-puzzle.webp",
  "thumbs/play_the_tennis.webp",
  "thumbs/relax_space.webp",
  "thumbs/sc_study_wars.webp",
  "thumbs/stamp_generater.webp",
  "thumbs/suudoku_resolver.webp",
  "thumbs/uriboo_festival.webp",
  "thumbs/used_good_list.webp",
  "thumbs/vocabulary_book.webp",
  "thumbs/void-runner.webp",
  "thumbs/webdev-reference.webp",
  "covers/3D_party_game.webp",
  "covers/3d_graphic.webp",
  "covers/3d_model_studio.webp",
  "covers/AI_partner.webp",
  "covers/Home_loan_rate.webp",
  "covers/My_CTF_portal.webp",
  "covers/My_Jigsaw_Puzzle.webp",
  "covers/My_Work_Station.webp",
  "covers/Othello.webp",
  "covers/RSA_decoder.webp",
  "covers/app_timer.webp",
  "covers/aquarium2.webp",
  "covers/base64-decoder.webp",
  "covers/breaking_block.webp",
  "covers/caesar_decoder.webp",
  "covers/card_game_1.webp",
  "covers/cosmic-score.webp",
  "covers/cosmic_shooter.webp",
  "covers/disc-shelf.webp",
  "covers/dragon-cradle.webp",
  "covers/droid_navi.webp",
  "covers/family-memo.webp",
  "covers/fire_works.webp",
  "covers/gameboy_rpg.webp",
  "covers/grow-recruiter-app.webp",
  "covers/hex-decoder.webp",
  "covers/hexfrontier.webp",
  "covers/hover-dodge.webp",
  "covers/log_hunter.webp",
  "covers/my-tasks.webp",
  "covers/my_aquarium.webp",
  "covers/my_cook_book.webp",
  "covers/my_suica_game.webp",
  "covers/nanimo_shinai.webp",
  "covers/netguard-rpg.webp",
  "covers/photo_geo_locator.webp",
  "covers/planet-puzzle.webp",
  "covers/play_the_tennis.webp",
  "covers/relax_space.webp",
  "covers/sc_study_wars.webp",
  "covers/stamp_generater.webp",
  "covers/suudoku_resolver.webp",
  "covers/uriboo_festival.webp",
  "covers/used_good_list.webp",
  "covers/vocabulary_book.webp",
  "covers/void-runner.webp",
  "covers/webdev-reference.webp",
  "apps/hexfrontier/",
  "apps/nanimo_shinai/",
  "apps/uriboo_festival/",
  "apps/gameboy_rpg/",
  "apps/sc_study_wars/",
  "apps/3D_party_game/",
  "apps/hover-dodge/",
  "apps/play_the_tennis/",
  "apps/dragon-cradle/",
  "apps/my_suica_game/",
  "apps/My_Jigsaw_Puzzle/",
  "apps/planet-puzzle/",
  "apps/Othello/",
  "apps/cosmic_shooter/",
  "apps/netguard-rpg/",
  "apps/void-runner/",
  "apps/card_game_1/",
  "apps/breaking_block/",
  "apps/my_aquarium/",
  "apps/3d_graphic/",
  "apps/aquarium2/",
  "apps/fire_works/",
  "apps/relax_space/",
  "apps/3d_model_studio/",
  "apps/stamp_generater/",
  "apps/cosmic-score/",
  "apps/AI_partner/",
  "apps/My_Work_Station/",
  "apps/Home_loan_rate/",
  "apps/used_good_list/",
  "apps/my_cook_book/",
  "apps/family-memo/",
  "apps/my-tasks/",
  "apps/app_timer/",
  "apps/droid_navi/",
  "apps/suudoku_resolver/",
  "apps/disc-shelf/",
  "apps/vocabulary_book/",
  "apps/webdev-reference/",
  "apps/grow-recruiter-app/",
  "apps/My_CTF_portal/",
  "apps/log_hunter/",
  "apps/photo_geo_locator/",
  "apps/RSA_decoder/",
  "apps/caesar_decoder/",
  "apps/hex-decoder/",
  "apps/base64-decoder/",
  "games/"
];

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
