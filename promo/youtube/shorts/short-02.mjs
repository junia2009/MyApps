// ショート第2弾「個人開発者が広報やってみたけど、ムズすぎる!助けて!」の台本。
//   node promo/youtube/vconte.mjs short-02
// 型: 感情・事件(正直に言う)+数字(あと◯回)。14秒・冒頭に事件・テロップ2行・最後は冒頭に戻るループ。
// ★ 書き出す直前に BEST(いまの最高再生回数)を最新にする。「あと◯回」は自動で計算する。

const BEST = 1869; // 夏祭り(12/20 20:16 時点)
const GOAL = 2000;
const LEFT = GOAL - BEST;
const n = (v) => v.toLocaleString('en-US');

// 再生回数の棒グラフ(紹介型の伸びなかった3本)
const bars = [['ボス紹介', 451], ['森のなかま', 140], ['TOP5', 95]];
const panel = `<div style="position:absolute;left:70px;right:110px;top:600px;padding:26px 30px;border-radius:24px;background:rgba(255,255,255,.95);color:#10183a">
  <p style="font-size:24px;opacity:.7">再生回数(がんばった紹介動画)</p>
  ${bars.map(([name, v]) => `<div style="display:flex;align-items:center;gap:14px;margin-top:16px;font-size:26px">
    <span style="width:150px">${name}</span><i style="height:26px;width:${Math.max(8, v / 4)}px;border-radius:8px;background:#ff6b6b"></i><b>${v}回</b></div>`).join('')}
</div>`;

// 目標までのゲージ
const gauge = `<div style="position:absolute;left:70px;right:110px;top:640px">
  <div style="display:flex;justify-content:space-between;font-size:28px;font-weight:900"><span>最高 ${n(BEST)}回</span><span class="y">目標 ${n(GOAL)}</span></div>
  <div style="margin-top:12px;height:46px;border-radius:23px;background:rgba(255,255,255,.18);border:3px solid #fff;overflow:hidden">
    <i style="display:block;height:100%;width:${(BEST / GOAL) * 100}%;background:linear-gradient(90deg,#ff9475,#ffe14d)"></i></div>
</div>`;

export const scenes = ({ icon }) => [
  { name: '01 ムズすぎ', dur: 2.4, voice: '広報、ムズすぎるのだ…', style: 76, speed: 1.3, bg: { sea: true }, tel: [
    [0, 9, '<p class="t" style="top:240px;font-size:44px;white-space:nowrap">個人開発者が広報やってみた</p>'],
    [0.4, 9, '<p class="t o" style="top:320px;font-size:92px;white-space:nowrap;transform:rotate(-4deg)">ムズすぎる!!</p>'],
    [0, 9, panel],
  ] },
  { name: '02 目標', dur: 2.4, voice: `目標${GOAL}回。あと${LEFT}回なのだ!`, speed: 1.4, bg: { sea: true }, tel: [
    [0, 9, `<p class="t" style="top:240px;font-size:72px">目標 <span class="y">${n(GOAL)}回</span></p>`],
    [0, 9, gauge],
    [1.0, 9, `<p class="t o" style="top:370px;font-size:100px;white-space:nowrap">あと${LEFT}回</p>`],
  ] },
  { name: '03 お願い', dur: 1.8, brake: true, voice: 'だから、15秒だけちょうだい!', speed: 1.25, bg: { code: [0.3, 0.75] }, tel: [
    [0, 9, '<p class="t" style="top:200px;font-size:56px">正直に言うのだ</p>'],
    [0.5, 9, '<p class="t y" style="top:280px;font-size:72px">15秒だけ<br>ちょうだい!</p>'],
  ] },
  // 見返りの8秒: いちばん伸びた夏祭り。声は入れず、ゲームの音(祭囃子・下駄・花火)だけにする
  { name: '04 夏祭り', dur: 4.0, bg: { clip: 'uriboo_festival', ss: 0 }, tel: [
    [0.4, 9, '<p class="t" style="top:230px;font-size:58px">ひとりで作った</p><p class="t o" style="top:310px;font-size:84px">夏祭りなのだ</p>'],
  ] },
  { name: '05 どうだった', dur: 2.0, voice: '…どうだったのだ?', style: 1, bg: { clip: 'fire_works', ss: 1 }, tel: [
    [0, 9, '<p class="t" style="top:230px;font-size:76px">…どうだった?</p><p class="credit">VOICEVOX:ずんだもん</p>'],
    [0.8, 9, `<p class="t y" style="top:340px;font-size:70px">あと${LEFT}回、<br>助けて!</p>`],
  ] },
];
