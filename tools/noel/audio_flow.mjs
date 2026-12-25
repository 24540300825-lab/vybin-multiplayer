// Nhạc chuyến xe không được phát lại đoạn đã nghe: chạy audio.js thật với đầu phát giả, đồng hồ có khựng. In mọi lần vị trí nhạc (trên trục bài gốc) lùi lại.
import fs from 'node:fs';
let NOW = 0; class El { constructor() { this.paused = true; this.currentTime = 0; this.volume = 0; this.playbackRate = 1; this.ended = false; this.seeking = false; } load() {} play() { this.paused = false; return Promise.resolve(); } pause() { this.paused = true; } }
const E = []; globalThis.Audio = class extends El { constructor() { super(); E.push(this); } }; globalThis.window = {__vyBgmLevel: () => .45, __vyBgm() {}}; globalThis.location = {search: ''}; globalThis.fetch = () => new Promise(() => {}); globalThis.performance = {now: () => NOW};
const src = fs.readFileSync(new URL('../../src/features/noel/audio.js', import.meta.url), 'utf8'); const fnm = src.slice(src.indexOf('  function music(R, dt) {'), src.indexOf('  function setLoops(')); const {LEN} = await import('../../src/features/noel/timeline.js');
const mk = new Function('M', 'LEN', 'cl', 'END0', 'ENDL', `let duck=0,mv=0,seg='',endT=0,clock=0,voDuck=1;const log=()=>null,r3=x=>x;${fnm};return (R,dt)=>{clock+=dt;music(R,dt)}`);
let bad = 0; for (const [name, wait, hitch] of [['đi đều, chờ 0,2 s', .2, 0], ['chờ tải 6 s', 6, 0], ['khựng 1,2 s lúc bay lên và lúc vào thành phố', 1, 1.2], ['khựng liên tục 0,45 s', .5, .45]]) {
  const M = {roof: new El(), city: new El()}, music = mk(M, LEN, (x, a, b) => Math.max(a, Math.min(b, x)), 150.05, -20); let R = {seg: 'roof', t: 0, wait: null}, dt = 1 / 30, heard = -1, rep = 0, sil = 0, w = 0;
  for (let i = 0; i < 30 * 60; i++) { const h = hitch && (i % 97 === 5 || (R.seg === 'city' && R.t > .2 && R.t < .25)) ? hitch : 0; // khựng: nhạc chạy tiếp, hình đứng
    for (const k in M) { const e = M[k]; if (!e.paused) { const a = e.currentTime + (k === 'city' ? LEN.roof : 0); if (e.volume > .02) { if (a < heard - .06) rep += heard - a; heard = Math.max(heard, a); } e.currentTime += (dt + h) * e.playbackRate; if (e.volume > .02) heard = Math.max(heard, e.currentTime + (k === 'city' ? LEN.roof : 0)); } }
    if (R.wait) { w += dt; R.t = 0; if (w >= wait) R.wait = null; } else { R.t += dt; if (R.seg === 'roof' && R.t >= LEN.roof) { R = {seg: 'roof', t: LEN.roof - .001, wait: {}}; } } if (R.wait && R.seg === 'roof' && w > .05) R.seg = 'city'; music(R, dt); }
  if (rep > .1) bad++; console.log(rep > .1 ? 'HỎNG' : 'ĐẠT ', name, '· nghe lại', rep.toFixed(2), 's · city đang ở', M.city.currentTime.toFixed(1), 'hình', R.t.toFixed(1)); }
process.exit(bad ? 1 : 0);
