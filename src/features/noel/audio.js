// ÂM THANH CHUYẾN XE NOEL (Round 2): nhạc gốc theo bảng cảnh + tiếng nền theo tốc độ / độ cao / nơi bay + tiếng động bám sự kiện thật.
// - Nhạc (R3): một bài chính RIDING chạy suốt (ride-roof → ride-city), bài kết MAYBE FINAL (ride-end) do vỏ game giữ (src/bgm.js) từ giây END0 của thành phố tới hết bài, kể cả khi đã xuống xe. tools/noel/audio/ride_music.py. Cách bám đồng hồ cảnh: noel/music.js. Âm lượng theo thanh nhạc của người chơi.
// - Tiếng động: 1 tệp gộp (tools/noel/audio/sfx.py), đi qua bus hiệu ứng của game → theo thanh hiệu ứng + nút tắt.
// - Chân chạm sàn, vó, cú ngồi: bắt từ xương / clip đang chạy, không hẹn giờ. Thoát / huỷ / rớt mạng: stop() tắt mọi vòng lặp, trả nhạc nền của map.
import * as THREE from 'three';
import {vurl} from '../../manifest.js';
import {SFX} from '../../sfx.js';
import {SFX_MAP} from './audio-map.js';
import {CUES} from './audio-cues.js';
import {LEN, cue as cueOf} from './timeline.js';
import {rideMusic} from './music.js';
import {VO} from './vo-map.js';
import {mountAmbientSubtitle} from '../../ui/ambient-subtitle.js';
// phụ đề chuyến xe: chỉ câu có lời (tiếng cười, thở… không ghi) · [tiếng Anh, tiếng Việt]
const VO_TXT = {v_look: ['Oh... look at that.', 'Ôi… nhìn kìa.'], b_see: ['Yeah... I see it.', 'Ừ… anh thấy rồi.'], b_glad: ["Hey. I'm really glad it's you here with me.", 'Nè. Thật vui vì người ở đây với anh là em.'], b_ok: ["Okay... we're okay.", 'Ổn rồi… mình ổn rồi.'], v_tree: ['Yay! We made it! Look, look, the whole tree is glowing!', 'Yay! Tới nơi rồi! Nhìn kìa, cả cây đang sáng rực luôn!']};
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (x, a, b) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const VAR = {step: 5, hoof: 4, jingle: 4, bell: 3, snap: 3, strap: 3, cloth: 3, creak: 2, leather: 2, gust: 2, pass: 2};
const GAIN = {step: .34, hoof: .26, jingle: .22, bell: .55, snap: .42, strap: .55, cloth: .30, creak: .26, leather: .34, gust: .40, pass: .42, sit: .55, grip: .42, press: .40, open: .34, res0: .28, res1: .40, res2: .50, whoosh: .42, land: .75, catch: .55, star1: .45, star2: .75, twinkle: .35};
const RIVER = {S07A: .15, S07B: .5, S07C: .5, S07D: .6, S08A: .7, S08B: .8, S08C: .8, S08E: .4};

export const END0 = 150.05, ENDL = END0 - (LEN.city + .55);   // giây CITY nhạc kết vào · cùng mốc đó tính theo đồng hồ LAND
export async function createRideAudio({camera, G, rig, cast}) {
  let buf = null, off = 0, loading = null, out = null, loops = null, live = 0, on = false, clock = 0, cueQ = [], seg = '', duck = 0, mv = 0, deerP = [0, 0], airJ = 0, endT = 0, lastV = 0, disposed = false, rideAt = -9; const feet = new Map(), last = {}, a = new THREE.Vector3(), b = new THREE.Vector3(), M = {};
  const log = () => window.__noelAudioLog, r3 = x => Math.round(x * 1000) / 1000;
  for (const k of ['roof', 'city']) { const e = M[k] = new Audio(); e.preload = 'none'; e.src = vurl('assets/noel-audio/ride-' + k + '.m4a'); e.volume = 0; if ('preservesPitch' in e) e.preservesPitch = true; }
  const MU = rideMusic(M, LEN, {log: (...a) => { if (log()) log().push(['mu', r3(clock), ...a.map(x => typeof x === 'number' ? r3(x) : x)]); }});
  // ---- R3-17 thoại (Vy = V1, Bin = B2): bật / tắt theo nút "Giọng đọc" trong Cài đặt âm thanh
  let vb = null, vL = null, voT = null, voDone = new Set(), voDuck = 1; const talk = {A: 0, B: 0}, voOn = () => /[?&]vo=1/.test(location.search) || !!(window.__vlAmbient && window.__vlAmbient.cfg.voice);
  let sub = null; const subSeen = new Set(), subLang = () => (window.__vlAmbient && window.__vlAmbient.cfg.sub) || 'en', subOff = () => { subSeen.clear(); if (sub) { sub.dispose(); sub = null; } };
  const voTimes = () => voT || (voT = (() => { const o = {}; for (const k in VO) { const v = VO[k], m = /^(\w+)\+([\d.]+)$/.exec(v.cond); o[k] = m && o[m[1]] != null ? o[m[1]] + VO[m[1]].at[1] + +m[2] : cueOf(v.shot).t0 + v.dt; } return o; })());
  function voice(R, dt) { talk.A = talk.B = 0; let act = 0; if (R.seg === 'city' && !R.wait) { const T = voTimes(), t = R.t; for (const k in T) { const v = VO[k], u = t - T[k]; if (u < 0) { voDone.delete(k); subSeen.delete(k); continue; } if (u > v.at[1]) continue; if (v.cond === 'gift' && !(R.S.out.gift && R.S.out.gift.n > 0)) continue; if (v.who === 'B' ? !cast.B : !cast.A) continue;
        if (VO_TXT[k] && !subSeen.has(k)) { subSeen.add(k); const g = subLang(); if (g !== 'off') (sub ||= mountAmbientSubtitle('vlRideSub')).show(v.who === 'B' ? 'vy' : 'bin', '', VO_TXT[k][g === 'vi' ? 1 : 0], v.at[1] - u + .55); }
        if (!voOn()) continue;
        talk[v.who] = +v.m[Math.min(v.m.length - 1, u * 24 | 0)] || 0; act = Math.max(act, v.at[1] > 1 ? .37 : .2); if (voDone.has(k)) continue; voDone.add(k); if (log()) log().push(['v', r3(clock), k, r3(t)]); const E = SFX.engine; if (!vb || !E || !open() || !SFX.ready || !SFX.cfg.on) continue; const c = E.ctx, src = c.createBufferSource(), g = c.createGain(), pn = c.createStereoPanner(); src.buffer = vb; g.gain.value = .95 * (window.__vlAmbient ? window.__vlAmbient.cfg.vol : .85); pn.pan.value = v.who === 'A' ? .12 : -.12; src.connect(g); g.connect(pn); pn.connect(E.master); src.start(0, v.at[0] + vOff + u, v.at[1] - u + .03); vL = {src, g}; } }
    voDuck += ((1 - act) - voDuck) * (1 - Math.exp(-dt * (act ? 16 : 4))); }
  let vOff = 0;
  async function load() { if (!vb && SFX.engine && voOn()) fetch(vurl('assets/noel-audio/ride-vo.m4a')).then(r => r.arrayBuffer()).then(x => SFX.engine.ctx.decodeAudioData(x)).then(x => { const d = x.getChannelData(0); let i = 0; const n = x.sampleRate * .4 | 0; while (i < n && Math.abs(d[i]) < .02) i++; vOff = i < n ? Math.max(0, i / x.sampleRate - .235) : 0; vb = x; }).catch(e => console.warn('[noel] không tải được giọng', e.message)); for (const k in M) if (M[k].preload !== 'auto') { M[k].preload = 'auto'; try { M[k].load(); } catch (e) {} }
    const E = SFX.engine; if (buf || !E) return; return loading || (loading = fetch(vurl('assets/noel-audio/ride-sfx.m4a')).then(r => r.arrayBuffer()).then(x => E.ctx.decodeAudioData(x)).then(x => { const d = x.getChannelData(0); let i = 0; const n = x.sampleRate * .25 | 0; while (i < n && Math.abs(d[i]) < .3) i++; off = i < n ? i / x.sampleRate - SFX_MAP.mark : 0; buf = x; }).catch(e => { loading = null; console.warn('[noel] không tải được tiếng động', e.message); })); }
  function open() { const E = SFX.engine; if (!E || !buf || loops) return !!loops; const c = E.ctx; out = c.createGain(); out.gain.value = 1; const lim = c.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 6; lim.attack.value = .003; lim.release.value = .16; out.connect(lim); lim.connect(E.master); out._lim = lim; loops = {};
    for (const n of SFX_MAP.loops) { const [s, d] = SFX_MAP.clips[n], src = c.createBufferSource(), g = c.createGain(); src.buffer = buf; src.loop = true; src.loopStart = s + off; src.loopEnd = s + off + d; g.gain.value = 0; src.connect(g); g.connect(out); src.start(0, s + off + Math.random() * d * .8); loops[n] = {src, g, v: 0}; } if (E.bus && E.bus.amb) { out._amb = E.bus.amb; } return true; }
  /** gần / xa theo máy quay + lệch trái phải theo khung hình */
  function place(p) { const cam = camera; if (!p) return {k: 1, pan: 0}; a.copy(p); cam.worldToLocal(b.copy(a)); const d = b.length(); return {k: 1 / (1 + Math.pow(d / 7, 1.5)), pan: cl(b.x / (Math.abs(b.z) + 3), -1, 1) * .55, d}; }
  function play(name, {v = 1, i, p = rig.position, ui = false} = {}) {
    const n = VAR[name]; let id = name; if (n) { let k = i == null ? Math.random() * n | 0 : i % n; if (i == null && k === last[name]) k = (k + 1) % n; last[name] = k; id = name + k; } const C = SFX_MAP.clips[id]; if (!C) return;
    const s = ui ? {k: 1, pan: 0} : place(p), g = (GAIN[name] || .4) * v * (ui ? 1 : .25 + .75 * s.k), rate = ui || /^(bell|res|star|open)/.test(name) ? 1 : .94 + Math.random() * .12; if (/^(res|bell|star|land)/.test(name)) duck = Math.max(duck, name === 'land' ? .3 : .22); if (log()) log().push(['p', r3(clock), id, r3(g), r3(s.pan), r3(rate)]);
    const E = SFX.engine; if (!open() || !SFX.ready || !SFX.cfg.on || live > 26) return; const c = E.ctx, src = c.createBufferSource(), gn = c.createGain(), pn = c.createStereoPanner(); src.buffer = buf; src.playbackRate.value = rate; gn.gain.value = g; pn.pan.value = s.pan; src.connect(gn); gn.connect(pn); pn.connect(out); live++; src.onended = () => { live--; pn.disconnect(); }; src.start(0, C[0] + off, C[1] + .02); }
  const PLAY = (name, o = {}) => play(name, /^(open|press|res\d)$/.test(name) ? {...o, ui: true} : o);
  function cue(c) { const L = CUES[c.id]; if (L) for (const [n, t, v] of L) cueQ.push({n, t: c.t0 + t, seg: c.seg, v}); }
  /** bàn chân: bắt lúc gót ngừng hạ (đổi chiều) ở sát mặt sàn */
  function footfalls() { for (const r of ['A', 'B']) { const x = cast[r]; if (!x || !x.c.char) continue; let f = feet.get(x.c.char); if (!f) { f = ['l', 'r'].map(s => ({o: x.c.char.getObjectByName('foot' + s) || x.c.char.getObjectByName('foot.' + s) || x.c.char.getObjectByName('foot_fk' + s), y: 9, vy: 0, lo: 9, t: -9})); feet.set(x.c.char, f); }
    const walk = x.st === 'run' || (x.st === 'off' && x.st2 === 1); for (const q of f) { if (!q.o) continue; q.o.getWorldPosition(a); const y = a.y - (walk ? x.c.char.position.y : 0), vy = y - q.y; q.lo = Math.min(q.lo + .0006, y); if (walk && q.vy < -.002 && vy >= -.0012 && y < q.lo + .055 && clock - q.t > .16) { q.t = clock; play('step', {v: r === 'A' ? 1 : .82, p: b.copy(a).clone()}); } q.vy = vy; q.y = y; }
    if (x._sSt !== x.st) { if (x.st === 'seat' && x._sSt === 'hop') play('sit', {v: r === 'A' ? 1 : .85}); x._sSt = x.st; } if (x.st === 'off' && x.st2 === 1 && !x._sLd) { x._sLd = 1; play('step', {v: 1.3}); } } }
  function music(R, dt) {
    const L = window.__vyBgmLevel ? window.__vyBgmLevel() : .45, s = R.seg, t = R.t; duck = Math.max(0, duck - dt * .55); mv += ((R.wait ? .0 : 1) - mv) * (1 - Math.exp(-dt * 3));
    if (s !== seg) { seg = s; if (log()) log().push(['m', r3(clock), s, r3(t)]); }
    if (window.__vyBgm && !endT && clock - rideAt > 1) { rideAt = clock; window.__vyBgm('ride'); }   // nhắc lại mỗi giây: không nhạc nền nào chen vào giữa chuyến
    // nhạc kết: gọi mỗi giây để bám đồng hồ (tự nhảy đúng chỗ khi lệch > 0,7 s); một đầu phát duy nhất nên không có mối nối
    { const te = s === 'city' ? t - END0 : s === 'land' ? t - ENDL : -1; if (te >= 0 && window.__vyBgm) { if (!endT || clock - endT > 1) { if (!endT && log()) log().push(['e', r3(clock), r3(te)]); endT = clock; window.__vyBgm('end:' + te.toFixed(3)); } } else if (endT && te < 0) { endT = 0; rideAt = -9; } }
    MU.step(s, t, !!R.wait, cl(L * 1.25 * (1 - duck) * voDuck, 0, 1), dt); }
  function setLoops(o, dt) { if (log()) { const q = log(); if (!q._t || clock - q._t > .09) { q._t = clock; q.push(['l', r3(clock), Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r3(v)]))]); } } if (!open()) return; const c = SFX.engine.ctx; for (const n in loops) { const l = loops[n], v = o[n] || 0; if (Math.abs(v - l.v) > .004 || (v === 0 && l.v)) { l.v = v; l.g.gain.setTargetAtTime(v, c.currentTime, .12); } } }
  function step(dt, R, {v = 0, gust = 0, warm = 0} = {}) {
    if (disposed) return; if (!on) { on = true; MU.reset(); rideAt = -9; clock = 0; endT = 0; cueQ = []; seg = ''; feet.clear(); for (const r of ['A', 'B']) if (cast[r]) { cast[r]._sSt = cast[r].st; cast[r]._sLd = 0; } load(); } clock += dt; voice(R, dt); music(R, dt);
    for (let i = cueQ.length - 1; i >= 0; i--) { const q = cueQ[i]; if (q.seg !== R.seg || R.t - q.t > .5) cueQ.splice(i, 1); else if (R.t >= q.t) { cueQ.splice(i, 1); play(q.n, {v: q.v}); } }
    footfalls(); const city = R.seg === 'city', gnd = !city && rig.position.y < .16, P = place(rig.position), near = P.k, id = R.cue ? R.cue.id : '';
    // vó: hai lần chạm mỗi vòng phi; trên không chỉ còn tiếng chuông cổ rất khẽ
    G.deer.forEach((d, i) => { const D = d.a.getClip().duration, u = (d.a.time / D) % 1, p = deerP[i]; for (const m of [.12, .30, .55, .72]) if ((p < m && u >= m) || (p > u && (u >= m || p < m))) { if (gnd && v > .4) play('hoof', {v: .8 + .4 * Math.random()}); else if (m === .12 && !gnd && ++airJ % 2 === 0) play('jingle', {v: .20 + .25 * near}); } deerP[i] = u; });
    const sp = sm(v, 2, 34), w = R.wait ? 0 : 1, lake = /^S11|^S16[FGC]/.test(id) ? 1 : 0, calm = /^S16[FGC]/.test(id) ? .45 : 1;
    setLoops({wind: w * calm * (.10 + .42 * sp + .22 * gust) * (.65 + .35 * near) * (R.seg === 'roof' && gnd ? .5 : 1), gale: w * (.04 * sp + .55 * gust * (.6 + .4 * near)), runner: w * (gnd ? .75 * sm(v, .15, 5) * near : 0), city: w * (city ? (.10 + .30 * warm + (/^S1[3-6]/.test(id) ? .16 : 0)) * (lake ? .35 : 1) : .05), river: w * (city ? (RIVER[id] || 0) * .55 : 0)}, dt);
    if (out && out._amb) { const am = city ? 0 : .6; if (out._av !== am) { out._av = am; out._amb.gain.setTargetAtTime(am, SFX.engine.ctx.currentTime, .4); } } lastV = v; }
  function stop(cut = true) { const FD = cut ? 900 : 3200; subOff(); if (!on) return; on = false; seg = ''; cueQ = []; voDone.clear(); voDuck = 1; talk.A = talk.B = 0; if (vL) { try { vL.src.stop(); } catch (e) {} vL = null; } feet.clear(); duck = 0; if (log()) log().push(['x', r3(clock)]);
    for (const k in M) { const e = M[k], v0 = e.volume, t0 = performance.now(); if (e.paused) continue; const it = setInterval(() => { if (on) { clearInterval(it); return; } const u = (performance.now() - t0) / FD; if (u >= 1) { clearInterval(it); e.pause(); e.playbackRate = 1; } else e.volume = v0 * (1 - u) * (1 - u); }, 40); }
    if (loops) { const c = SFX.engine.ctx, o = out, L = loops; o.gain.setTargetAtTime(0, c.currentTime, .12); if (o._amb) o._amb.gain.setTargetAtTime(1, c.currentTime, .4); setTimeout(() => { for (const n in L) { try { L[n].src.stop(); } catch (e) {} } o.disconnect(); o._lim.disconnect(); }, 900); loops = null; out = null; } if (window.__vyBgm) { window.__vyBgm('unride'); window.__vyBgm('walk'); } void lastV; }
  return {cue, talk, voTimes, play: PLAY, step, stop, load, get state() { return {on, seg, clock, live, loops: loops ? Object.fromEntries(Object.entries(loops).map(([k, l]) => [k, l.v])) : null, music: Object.fromEntries(Object.entries(M).map(([k, e]) => [k, {paused: e.paused, t: e.currentTime, v: e.volume, rate: e.playbackRate}])), buf: !!buf, off}; }, dispose() { stop(); disposed = true; }};
}
