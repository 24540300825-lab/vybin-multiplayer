// 💬 THOẠI TỰ ĐỘNG CỦA NHÂN VẬT (Bin / Vy) — lời viết sẵn, giọng Anh thu sẵn, phụ đề EN / VI. Đây là thoại của nhân vật trong game, KHÔNG phải tin nhắn hay giọng của người chơi:
// không vào chat, không cộng XP, không tạo thông báo, không đụng cuộc gọi. Lõi: src/dialogue/{director,context,voice}.js · phụ đề: src/ui/ambient-subtitle.js.
import {createDirector, isEvent} from '../dialogue/director.js';
import {createContext} from '../dialogue/context.js';
import {createVoice} from '../dialogue/voice.js';
import {mountAmbientSubtitle} from '../ui/ambient-subtitle.js';
import {clockOffset} from './noel/timeline.js';
import {vurl} from '../manifest.js';
const NAME = {bin: 'Bin', vy: 'Vy'}, KEY = 'vlAmbient';
export default {
  id: 'ambient-dialogue',
  async init(ctx) {
    const V = window.VY, {api, sess, slot, other, mapId} = ctx; if (!V || !V.local || !slot) return;
    const cfg = {on: true, voice: true, vol: .85, sub: 'en'}; try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {} if (cfg.vo !== 4) { cfg.voice = true; cfg.sub = 'en'; cfg.vo = 4; try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} }   /* 24.12: giọng đã chốt (Vy = V1, Bin = B2) + phụ đề tiếng Anh → bật mặc định cho mọi máy, một lần */
    const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };
    const bank = await fetch(vurl('src/dialogue/bank.en-vo.json')).then(r => r.json()), voice = await createVoice({cfg}), sub = mountAmbientSubtitle();
    const now = () => (performance.timeOrigin + performance.now()) / 1000, C = createContext({V, api, sess, slot, mapId, now});
    const lines = Object.fromEntries(bank.entries.flatMap(e => e.turns.map(t => [t.lineId, t]))), call = () => { const v = window.VYNET && window.VYNET.voice; return !!(v && (v.active || v.incoming || v.outgoing)); }; let dk = 1;
    const duck = k => { if (k === dk) return; dk = k; if (k >= 1 && call()) return; try { window.__vyDuck && window.__vyDuck(k); } catch (e) {} };   // đang có cuộc gọi: vỏ tự giữ mức nhạc, không đụng
    // ---- phát một lượt: tiếng + phụ đề + khẩu hình + liếc mắt
    // biểu cảm: chỉ lông mày + mắt; miệng do khẩu hình giữ
    const lv = {bin: 0, vy: 0}, face = {}, EMO = {bright: 'smile', delight: 'squeal', tease: 'snicker', curious: 'hmm', wonder: 'wow', warm: 'smile', relief: 'smile', muse: 'hmm'};
    const emote = (s, cls) => { const c = charOf(s), h = c && c.face && c.face(), x = h && h.expr; if (!x || c.P.mode === 'ride') return; const e = cls && EMO[cls]; face[s] = !!cls; x.set(e || 'pose', .28); x.mouth = null; }; const charOf = s => (V.local.id === s ? V.local : V.remote && V.remote.id === s ? V.remote : null);
    function play(u, p, a) {
      const c = charOf(u.speaker), mine = u.speaker === slot; let pan = 0, dist = 0; if (!mine && c) { const cam = V.camera, d = c.char.position.clone().sub(cam.position), rt = d.clone().set(1, 0, 0).applyQuaternion(cam.quaternion); dist = c.char.position.distanceTo(V.local.char.position); pan = Math.max(-.6, Math.min(.6, d.normalize().dot(rt) * .8)); }
      const g = D.S.gen, late = Math.max(0, now() - (a.t0 + p.at)); voice.play(u.lineId, {pan, dist, since: () => now() - (a.t0 + p.at), slot: u.speaker, alive: () => D.S.gen === g}).then(ok => { if (ok) duck(.74); }); if (cfg.sub !== 'off') sub.show(u.speaker, NAME[u.speaker], u.subtitle[cfg.sub === 'vi' ? 'vi-VN' : 'en-US'], p.dur - late);
      if (c) { try { if (c.P.mode === 'free' && c.P.sp < .05) c.blink(); const o = a.kind === 'duo' ? charOf(u.speaker === 'bin' ? 'vy' : 'bin') : null; if (o && c.look) { const dx = o.P.pos.x - c.P.pos.x, dz = o.P.pos.z - c.P.pos.z, r = Math.atan2(Math.sin(Math.atan2(dx, dz) - c.P.yaw), Math.cos(Math.atan2(dx, dz) - c.P.yaw)); if (Math.abs(r) < 1.2) c.look(Math.sign(r) * Math.min(.2, Math.abs(r) * .22), 0); } } catch (e) {} }
      spk = {s: u.speaker, end: a.t0 + p.at + p.dur}; const cl = voice.man.clips[u.lineId]; for (const s of ['bin', 'vy']) if (s !== u.speaker && face[s]) emote(s, null); emote(u.speaker, (cl && cl.cls) || 'plain');
      const nx = a.plan[a.i + 1]; if (nx) voice.load(nx.lineId);
    }
    let spk = null; const quietFace = () => { spk = null; for (const s of ['bin', 'vy']) if (face[s]) { emote(s, null); face[s] = false; } };
    const stop = () => { voice.stop(); sub.hide(); duck(1); quietFace(); };
    // ---- hai người: Bin là máy dẫn (xác định, không cần chủ phòng); dẫn đề nghị → bên kia đồng ý → dẫn chốt giờ chung
    const pair = sess ? {leader: () => slot === 'bin', send: (k, d) => { if (k === 'prop') { pair.t0 = now() * 1000; ctx.send('prop', {...d, t0: pair.t0, m: mapId}); } else ctx.send(k, d); }} : null;
    const D = createDirector({bank, slot, now, facts: C.facts, blocked: C.blocked, play, stop, durOf: voice.dur, pair, prep: e => cfg.voice && e.turns.slice(0, 2).forEach(u => voice.load(u.lineId))}); D.enabled.v = cfg.on;
    if (pair) {
      ctx.on('prop', d => { const t1 = now() * 1000; if (!d || d.m !== mapId) return; C.sample(); const r = D.onProp(d), e = D.byId[d.e]; if (r.ok && e) cfg.voice && e.turns.slice(0, 2).forEach(u => voice.load(u.lineId)); ctx.send('ack', {...r, t0: d.t0, t1, t2: now() * 1000}); });
      ctx.on('ack', d => { if (!d) return; const ck = clockOffset({t0: pair.t0, t1: d.t1, t2: d.t2, t3: now() * 1000}); C.sample(); const c = D.onAck(d); if (c) { c.turns.forEach(x => voice.load(x[0])); ctx.send('go', {...c, at: c.at + (ck ? ck.off / 1000 : 0), off: !!ck}); } });   // at gửi đi đã đổi sang đồng hồ của máy nhận
      ctx.on('go', d => { if (!d) return; const n = now(), at = d.off && d.at > n - 2 && d.at < n + 4 ? d.at : n + .15; D.onCommit(d, at); }); ctx.on('end', d => D.onEnd(d)); ctx.onPeer(p => { if (!p || !p.present) { if (D.S.active && D.S.active.kind === 'duo') D.cancel('peer', false); D.S.prop = null; } });
    }
    // ---- sự kiện thật của game
    const onMoment = e => { const d = e.detail || {}; if (d.type === 'photo_saved') D.event({event: 'photo_saved', eventAudience: 'local', photoPreviewVisibleAfterSafeExit: false}, false); else if (d.type === 'photo_saved_pair') D.event({event: 'photo_saved_pair', eventAudience: 'shared', bothPhotoSafeExit: true, bothPhotoPreviewVisibleAfterSafeExit: false}, true); else if (d.type === 'ride_landed') D.event({event: 'ride_landed', eventAudience: 'local'}, false); else if (d.type === 'ride_landed_pair') D.event({event: 'ride_landed_pair', eventAudience: 'shared', rideResultCount: d.count}, true); }; addEventListener('vl:moment', onMoment);
    // ---- khẩu hình: mức năng lượng thật của câu đang phát (vào 40 ms, ra 80 ms); im hoặc chỉ có phụ đề → 0
    let lt = performance.now(); api.ambTalk = s => { const t = performance.now(); if (t - lt > 4) { const dt = Math.min(.1, (t - lt) / 1000); lt = t; for (const k in lv) { const x = voice.level(k); lv[k] += (x - lv[k]) * (1 - Math.exp(-dt / (x > lv[k] ? .04 : .08))); } } return spk && spk.s === s && now() < spk.end ? lv[s] : null; }; api.ambFace = s => !!face[s];
    let was = false; let n = 0; const tick = () => { try { if (!D.S.active && ++n % 3) return; C.sample(); D.step(); const a = !!D.S.active; if (was && !a) { duck(1); quietFace(); } was = a; } catch (e) { console.error('[thoại]', e); } }, iv = setInterval(tick, 100);   // rảnh: 300 ms một lần; đang nói: 100 ms để ngắt ngay
    document.addEventListener('visibilitychange', () => { if (document.hidden) D.cancel('ẩn tab'); }); const bye = () => { clearInterval(iv); D.reset('rời map'); stop(); sub.dispose(); voice.dispose(); removeEventListener('vl:moment', onMoment); api.ambTalk = api.ambFace = null; }; addEventListener('pagehide', bye, {once: true});
    // ---- cài đặt (tab Âm thanh)
    const page = [...document.querySelectorAll('#vsContent .vs-page')].find(p => p.dataset.name === 'Âm thanh'); if (page && !document.getElementById('sAmbDlg')) { const g = document.createElement('div'); g.className = 'vs-group'; g.id = 'sAmbDlg'; g.innerHTML = '<h4>Thoại tự động nhân vật</h4><label>Nhân vật tự nói khi rảnh <input type="checkbox" data-k="on"></label><label>Giọng nói (tiếng Anh) <input type="checkbox" data-k="voice"></label><label>Âm lượng giọng <input type="range" min="0" max="1" step="0.05" data-k="vol"></label><label>Phụ đề <select data-k="sub"><option value="en">Tiếng Anh</option><option value="vi">Tiếng Việt</option><option value="off">Tắt</option></select></label>'; page.appendChild(g);
      g.querySelectorAll('[data-k]').forEach(i => { const k = i.dataset.k; if (i.type === 'checkbox') i.checked = cfg[k]; else i.value = cfg[k]; i.addEventListener(i.type === 'range' ? 'input' : 'change', () => { cfg[k] = i.type === 'checkbox' ? i.checked : i.type === 'range' ? +i.value : i.value; save(); if (k === 'on') { D.enabled.v = cfg.on; if (!cfg.on) D.cancel('tắt'); } if (k === 'voice' && !cfg.voice) voice.stop(); if (k === 'sub' && cfg.sub === 'off') sub.hide(); }); }); }
    window.__vlAmbient = {D, C, voice, sub, cfg, bank, say: id => { const e = D.byId[id]; if (!e) return false; D.cancel('thử'); const t = now(); D.force(e, t); return true; }, isEvent, lines, tick}; void other;
  },
};
