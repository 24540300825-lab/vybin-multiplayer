// GIỌNG THOẠI TỰ ĐỘNG: phát file đã thu sẵn (assets/dialogue/en), tải trước vài câu, giữ tối đa 20 câu trong bộ nhớ. Không bao giờ dùng giọng đọc của trình duyệt.
import {vurl} from '../manifest.js';
const LRU = 20, PAR = 2;
export async function createVoice({cfg}) {
  let man = {clips: {}}; try { const r = await fetch(vurl('assets/dialogue/en/manifest.json')); if (r.ok) man = await r.json(); } catch (e) { console.warn('[thoại] không có manifest', e.message); }
  const ext = (() => { const a = document.createElement('audio'); return a.canPlayType('audio/ogg; codecs=opus') ? 'opus' : 'm4a'; })();
  let ac = null, out = null, cur = null; const buf = new Map(), wait = new Map(), queue = []; let run = 0;
  const unlock = () => { if (!ac) { try { ac = new (window.AudioContext || window.webkitAudioContext)({latencyHint: 'playback'}); out = ac.createGain(); out.connect(ac.destination); } catch (e) { return; } } if (ac.state === 'suspended') ac.resume().catch(() => {}); };
  for (const e of ['pointerdown', 'keydown']) addEventListener(e, unlock, {passive: true, capture: true});
  const clip = id => man.clips[id] || null;
  function pump() { while (run < PAR && queue.length) { const j = queue.shift(); run++; j().finally(() => { run--; pump(); }); } }
  /** AudioBuffer + đường bao năng lượng 50 Hz (đo từ chính âm thanh, dùng cho khẩu hình) */
  function load(id) {
    if (buf.has(id)) { const b = buf.get(id); buf.delete(id); buf.set(id, b); return Promise.resolve(b); } if (wait.has(id)) return wait.get(id); const c = clip(id); if (!c || !ac) return Promise.resolve(null);
    const p = new Promise(res => { queue.push(async () => { let r = null; try { const q = await fetch(vurl(c.url[ext])); if (!q.ok) throw Error(q.status); const b = await ac.decodeAudioData(await q.arrayBuffer()), d = b.getChannelData(0), n = Math.round(b.sampleRate / 50), env = new Float32Array(Math.ceil(d.length / n)); let mx = 1e-6; for (let i = 0; i < env.length; i++) { let s = 0; for (let k = i * n; k < Math.min(d.length, (i + 1) * n); k++) s += d[k] * d[k]; env[i] = Math.sqrt(s / n); mx = Math.max(mx, env[i]); } for (let i = 0; i < env.length; i++) env[i] /= mx; r = {b, env}; buf.set(id, r); while (buf.size > LRU) buf.delete(buf.keys().next().value); } catch (e) { console.warn('[thoại] không tải được', id, e.message); } wait.delete(id); res(r); }); pump(); }); wait.set(id, p); return p;
  }
  function stop(fade = .085) { const c = cur; cur = null; if (!c || !c.src) return; const t = ac.currentTime; try { c.g.gain.cancelScheduledValues(t); c.g.gain.setValueAtTime(c.g.gain.value, t); c.g.gain.linearRampToValueAtTime(0, t + fade); c.src.stop(t + fade + .02); } catch (e) {} }
  return {
    man, load, stop, unlock, get ac() { return ac; }, get cached() { return buf.size; }, has: id => !!clip(id), dur: u => { const c = clip(u.lineId); return c ? c.durationMs : u.estimatedSubtitleMs; },
    /** token: chỉ phát nếu vẫn là lượt hiện tại khi tải xong; late = giây đã trôi so với giờ hẹn */
    async play(id, {pan = 0, dist = 0, since = () => 0, alive = () => true, slot} = {}) { stop(.03); const me = cur = {id, slot, t0: 0, src: null}; if (!cfg.voice || !ac || ac.state !== 'running') return false; const r = await load(id); if (!r || cur !== me || !alive()) return false; const late = since(); const t = ac.currentTime, s = ac.createBufferSource(), g = ac.createGain(); s.buffer = r.b; const v = cfg.vol * Math.max(.35, 1 - dist / 14); g.gain.value = v; let n = g; if (ac.createStereoPanner && Math.abs(pan) > .02) { const p = ac.createStereoPanner(); p.pan.value = pan; g.connect(p); n = p; } s.connect(g); n.connect(out); if (late > r.b.duration - .1) return false; s.start(t, Math.max(0, late > .25 ? late : 0)); Object.assign(me, {src: s, g, t0: t - Math.max(0, late > .25 ? late : 0), env: r.env, dur: r.b.duration}); s.onended = () => { if (cur === me) cur = null; try { n.disconnect(); g.disconnect(); } catch (e) {} }; return true; },
    /** 0..1 năng lượng hiện tại của người nói slot (0 khi im hoặc chỉ có phụ đề) */
    level(slot) { const c = cur; if (!c || !c.src || c.slot !== slot) return 0; const i = Math.floor((ac.currentTime - c.t0) * 50); return c.env[i] || 0; },
    get playing() { return !!(cur && cur.src); }, dispose() { stop(0); for (const e of ['pointerdown', 'keydown']) removeEventListener(e, unlock, {capture: true}); buf.clear(); if (ac) ac.close().catch(() => {}); ac = null; }};
}
