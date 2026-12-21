// ショート第1弾「ゲーム作るの、楽しすぎる」の台本。node promo/youtube/vconte.mjs short-01
// 場面の書き方は vconte.mjs の先頭を参照。
// bg: { clip: id, ss } / { thumbs: [...] } / { code: true } / { grid: true } / { sea: true }
const gameIds = ['hexfrontier', 'uriboo_festival', '3D_party_game', 'aquarium2', 'fire_works', 'nanimo_shinai', 'sc_study_wars', 'play_the_tennis',
  'planet-puzzle', 'dragon-cradle', 'cosmic_shooter', 'my_suica_game', 'Othello', 'void-runner', 'stamp_generater', 'cosmic-score', '3d_model_studio', 'card_game_1'];
// voice: ずんだもんの台詞(場面の頭から 0.1 秒後に入る)。場面の尺は台詞が収まるように自動でのびる。
export const scenes = ({ icon }) => [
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

