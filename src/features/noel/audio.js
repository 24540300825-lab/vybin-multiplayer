// ÂM THANH CHUYẾN XE NOEL (Round 2): nhạc gốc theo bảng cảnh + tiếng nền theo tốc độ / độ cao / nơi bay + tiếng động bám sự kiện thật.
// - Nhạc: 3 tệp (sân thượng · thành phố · về nhà) viết riêng, tools/noel/audio/score.py. Bám đồng hồ cảnh: lệch nhẹ → chỉnh tốc độ 3 %, lệch lớn → nhảy tới đúng chỗ. Âm lượng theo thanh nhạc của người chơi.
// - Tiếng động: 1 tệp gộp (tools/noel/audio/sfx.py), đi qua bus hiệu ứng của game → theo thanh hiệu ứng + nút tắt.
// - Chân chạm sàn, vó, cú ngồi: bắt từ xương / clip đang chạy, không hẹn giờ. Thoát / huỷ / rớt mạng: stop() tắt mọi vòng lặp, trả nhạc nền của map.
import * as THREE from 'three';
import {vurl} from '../../manifest.js';
import {SFX} from '../../sfx.js';
import {SFX_MAP} from './audio-map.js';
import {CUES} from './audio-cues.js';
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), sm = (x, a, b) => { x = cl((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const VAR = {step: 5, hoof: 4, jingle: 4, bell: 3, snap: 3, strap: 3, cloth: 3, creak: 2, leather: 2, gust: 2, pass: 2};
const GAIN = {step: .34, hoof: .26, jingle: .22, bell: .55, snap: .42, strap: .55, cloth: .30, creak: .26, leather: .34, gust: .40, pass: .42, sit: .55, grip: .42, press: .40, open: .34, res0: .28, res1: .40, res2: .50, whoosh: .42, land: .75, catch: .55, star1: .45, star2: .75, twinkle: .35};
const RIVER = {S07A: .15, S07B: .5, S07C: .5, S07D: .6, S08A: .7, S08B: .8, S08C: .8, S08E: .4};

export async function createRideAudio({camera, G, rig, cast}) {
  let buf = null, off = 0, loading = null, out = null, loops = null, live = 0, on = false, clock = 0, cueQ = [], seg = '', duck = 0, mv = 0, deerP = [0, 0], airJ = 0, lastV = 0, disposed = false; const feet = new Map(), last = {}, a = new THREE.Vector3(), b = new THREE.Vector3(), M = {};
  const log = () => window.__noelAudioLog, r3 = x => Math.round(x * 1000) / 1000;
  for (const k of ['roof', 'city', 'land']) { const e = M[k] = new Audio(); e.preload = 'none'; e.src = vurl('assets/noel-audio/ride-' + k + '.m4a'); e.volume = 0; if ('preservesPitch' in e) e.preservesPitch = true; }
  async function load() { for (const k in M) if (M[k].preload !== 'auto') { M[k].preload = 'auto'; try { M[k].load(); } catch (e) {} }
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
    if (s !== seg) { seg = s; if (log()) log().push(['m', r3(clock), s, r3(t)]); if (window.__vyBgm) window.__vyBgm('off'); }
    for (const k in M) { const e = M[k], cur = k === s; if (cur) { if (t < 0 || L <= 0) { if (!e.paused) e.pause(); continue; } if (e.paused && !e.ended) { if (Math.abs(e.currentTime - t) > .1) e.currentTime = t; if (!e._p) { e._p = 1; e.play().then(() => { e._p = 0; }, () => { setTimeout(() => { e._p = 0; }, 600); }); } }
        const d = t - e.currentTime; if (!e.paused && !e.seeking) { if (Math.abs(d) > .7) e.currentTime = t; else e.playbackRate = Math.abs(d) > .07 ? cl(1 + d * .5, .97, 1.03) : 1; } e._v = 1; e.volume = cl(L * 1.25 * (1 - duck), 0, 1); }
      else if (!e.paused) { e._v = Math.max(0, (e._v ?? 1) - dt / 1.6); e.volume = cl(L * 1.25 * e._v * e._v, 0, 1); if (e._v <= 0) { e.pause(); e.playbackRate = 1; } } } }
  function setLoops(o, dt) { if (log()) { const q = log(); if (!q._t || clock - q._t > .09) { q._t = clock; q.push(['l', r3(clock), Object.fromEntries(Object.entries(o).map(([k, v]) => [k, r3(v)]))]); } } if (!open()) return; const c = SFX.engine.ctx; for (const n in loops) { const l = loops[n], v = o[n] || 0; if (Math.abs(v - l.v) > .004 || (v === 0 && l.v)) { l.v = v; l.g.gain.setTargetAtTime(v, c.currentTime, .12); } } }
  function step(dt, R, {v = 0, gust = 0, warm = 0} = {}) {
    if (disposed) return; if (!on) { on = true; clock = 0; cueQ = []; seg = ''; feet.clear(); for (const r of ['A', 'B']) if (cast[r]) { cast[r]._sSt = cast[r].st; cast[r]._sLd = 0; } load(); } clock += dt; music(R, dt);
    for (let i = cueQ.length - 1; i >= 0; i--) { const q = cueQ[i]; if (q.seg !== R.seg || R.t - q.t > .5) cueQ.splice(i, 1); else if (R.t >= q.t) { cueQ.splice(i, 1); play(q.n, {v: q.v}); } }
    footfalls(); const city = R.seg === 'city', gnd = !city && rig.position.y < .16, P = place(rig.position), near = P.k, id = R.cue ? R.cue.id : '';
    // vó: hai lần chạm mỗi vòng phi; trên không chỉ còn tiếng chuông cổ rất khẽ
    G.deer.forEach((d, i) => { const D = d.a.getClip().duration, u = (d.a.time / D) % 1, p = deerP[i]; for (const m of [.12, .30, .55, .72]) if ((p < m && u >= m) || (p > u && (u >= m || p < m))) { if (gnd && v > .4) play('hoof', {v: .8 + .4 * Math.random()}); else if (m === .12 && !gnd && ++airJ % 2 === 0) play('jingle', {v: .20 + .25 * near}); } deerP[i] = u; });
    const sp = sm(v, 2, 34), w = R.wait ? 0 : 1, lake = /^S11|^S16[FGC]/.test(id) ? 1 : 0, calm = /^S16[FGC]/.test(id) ? .45 : 1;
    setLoops({wind: w * calm * (.10 + .42 * sp + .22 * gust) * (.65 + .35 * near) * (R.seg === 'roof' && gnd ? .5 : 1), gale: w * (.04 * sp + .55 * gust * (.6 + .4 * near)), runner: w * (gnd ? .75 * sm(v, .15, 5) * near : 0), city: w * (city ? (.10 + .30 * warm + (/^S1[3-6]/.test(id) ? .16 : 0)) * (lake ? .35 : 1) : .05), river: w * (city ? (RIVER[id] || 0) * .55 : 0)}, dt);
    if (out && out._amb) { const am = city ? 0 : .6; if (out._av !== am) { out._av = am; out._amb.gain.setTargetAtTime(am, SFX.engine.ctx.currentTime, .4); } } lastV = v; }
  function stop(cut = true) { const FD = cut ? 900 : 3200; if (!on) return; on = false; seg = ''; cueQ = []; feet.clear(); duck = 0; if (log()) log().push(['x', r3(clock)]);
    for (const k in M) { const e = M[k], v0 = e.volume, t0 = performance.now(); if (e.paused) continue; const it = setInterval(() => { if (on) { clearInterval(it); return; } const u = (performance.now() - t0) / FD; if (u >= 1) { clearInterval(it); e.pause(); e.playbackRate = 1; } else e.volume = v0 * (1 - u) * (1 - u); }, 40); }
    if (loops) { const c = SFX.engine.ctx, o = out, L = loops; o.gain.setTargetAtTime(0, c.currentTime, .12); if (o._amb) o._amb.gain.setTargetAtTime(1, c.currentTime, .4); setTimeout(() => { for (const n in L) { try { L[n].src.stop(); } catch (e) {} } o.disconnect(); o._lim.disconnect(); }, 900); loops = null; out = null; } if (window.__vyBgm) window.__vyBgm('walk'); void lastV; }
  return {cue, play: PLAY, step, stop, load, get state() { return {on, seg, clock, live, loops: loops ? Object.fromEntries(Object.entries(loops).map(([k, l]) => [k, l.v])) : null, music: Object.fromEntries(Object.entries(M).map(([k, e]) => [k, {paused: e.paused, t: e.currentTime, v: e.volume, rate: e.playbackRate}])), buf: !!buf, off}; }, dispose() { stop(); disposed = true; }};
}
