// Vòng vẽ của màn loading, tách khỏi luồng chính.
import {createStage} from './core.js?v=2';
let hold = false, fade = 0, age = 0, st = null, z = null, on = true, t0 = 0, room = -1, live = 0, n = 0, dts = [];
const raf = self.requestAnimationFrame ? f => self.requestAnimationFrame(f) : f => setTimeout(() => f(performance.now()), 16);
function loop(t) { if (!on) return; const d = t0 ? t - t0 : 0; t0 = t; if (d && d < 1000) { dts.push(d); if (dts.length >= 120) { dts.sort((a, b) => a - b); postMessage({k: 'stat', p50: dts[60], p95: dts[114], max: dts[119], n: n += 120}); dts = []; } }
  st.step(d / 1000); st.draw(fade ? 1 - (age = Math.min(1, age + Math.min(d, 250) / 1000 / fade)) : 0); if (!live) { live = 1; postMessage({k: 'live'}); } if (st.index !== room) postMessage({k: 'room', i: room = st.index}); raf(loop); }
onmessage = async e => { const m = e.data;
  if (m.k === 'init') { z = m.s; hold = m.hold; fade = m.fade; try { st = await createStage(m.c, m.base, {start: m.start, theme: m.theme}); if (!on) return st.dispose(); st.resize(z.w, z.h, z.dpr); if (!hold) raf(loop); } catch (x) { postMessage({k: 'err', e: String(x)}); } }
  else if (m.k === 'go') { if (hold) { hold = false; if (st) raf(loop); } }
  else if (m.k === 'size') { z = m.s; st && st.resize(z.w, z.h, z.dpr); }
  else if (m.k === 'stop') { on = false; st && st.dispose(); close(); } };
