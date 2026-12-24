// SECRET SANTA — THOẠI: phát câu tiếng Anh thu sẵn (Vy = V1, Bin = B2) + phụ đề. Thiếu file thì chỉ hiện phụ đề.
import {vurl} from '../../manifest.js';
import {unlock} from './snd.js';
export function createVoice({me, show}) {
  let L = {}, ready = null, cur = null; const buf = new Map(); const load = () => ready || (ready = fetch(vurl('assets/santa/vo/vo.json')).then(r => r.json()).then(j => { L = j.lines; }).catch(() => {}));
  const ext = document.createElement('audio').canPlayType('audio/ogg; codecs=opus') ? 'opus' : 'm4a', lang = () => { try { return JSON.parse(localStorage.getItem('vlAmbient') || '{}').sub || 'en'; } catch (e) { return 'en'; } }, vol = () => { try { const c = JSON.parse(localStorage.getItem('vySfx') || '{}'); return c.on === false ? 0 : Math.min(1, (c.vol ?? .7) * 1.25); } catch (e) { return .8; } };
  async function get(ac, id) { if (buf.has(id)) return buf.get(id); const r = await fetch(vurl(`assets/santa/vo/${id}.${ext}`)), b = await ac.decodeAudioData(await r.arrayBuffer()); buf.set(id, b); return b; }
  // nhạc nền: trong cảnh quay lùi xuống mức bed, lúc có thoại lùi thêm; hết cảnh trả về như cũ
  let bed = 1; const duck = k0 => { const k = Math.min(k0, bed); try { window.__vyDuck && window.__vyDuck(k); } catch (e) {} };
  const self = {load, bed(k) { bed = k; duck(cur ? .42 : 1); }, get lines() { return L; }, level: s => { if (!cur || cur.who !== s) return 0; cur.an.getByteTimeDomainData(cur.d); let m = 0; for (const x of cur.d) m = Math.max(m, Math.abs(x - 128)); return Math.min(1, m / 60); }, speaking: s => !!(cur && cur.who === s),
    /** id đủ ('A01_1') hoặc nhóm ('E01'): nhóm → câu của chính mình. force = phát đúng câu đó dù là của người kia (cảnh chung) */
    async say(id, {force = false} = {}) { await load(); let k = id; if (!L[k] || (!force && L[k].who !== me)) { const g = (L[id] ? id.replace(/_\d+$/, '') : id) + '_', c = Object.keys(L).filter(x => x.startsWith(g) && L[x].who === me); if (!c.length) return 0; k = c[Math.floor(Math.random() * c.length)]; } const u = L[k]; self.stop(); if (lang() !== 'off') show(u.who, lang() === 'vi' ? u.vi : u.en, Math.max(1500, u.ms + 700)); const ac = unlock(), v = vol(); if (!ac || !v || ac.state !== 'running') return u.ms; try { const b = await get(ac, k), s = ac.createBufferSource(), g = ac.createGain(), an = ac.createAnalyser(); an.fftSize = 256; s.buffer = b; g.gain.value = v; s.connect(g).connect(an).connect(ac.destination); s.start(); const q = cur = {s, g, an, who: u.who, d: new Uint8Array(128)}; duck(.42); s.onended = () => { if (cur === q) { cur = null; setTimeout(() => { if (!cur) duck(1); }, 250); } }; } catch (e) {} return u.ms; },
    stop() { if (cur) { try { cur.s.stop(); } catch (e) {} cur = null; } }};
  return self;
}
