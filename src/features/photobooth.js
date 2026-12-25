// 📸 VIBE LAB PHOTOBOOTH — bấm ghim photobooth trước cửa booth trên sân thượng:
//   bảng kính (Concept BG 4 map / Photobooth khung + rèm · Một mình / Cặp đôi + mời người kia) → studio riêng (giấy cuộn → video intro → Bin/Vy vào)
//   → 6 kiểu × đếm ngược 10 giây (đổi dáng trực tiếp) → chọn ảnh vào ô khung + bộ lọc → xuất PNG / PDF → lượt mới hoặc rời booth.
// Cảnh studio: src/features/photobooth/studio.js (HANA + compositing). Đồng bộ cặp đôi qua ctx.send/ctx.on.
import {BACKDROPS, bdOf} from './photobooth/backdrops.js';
import {FRAMES, CARD, FILTERS, CSS, applyFilter, drawPlaced, jpegToPdf} from './photobooth/ui.js';
import {ic} from '../ui/icons.js';
import {EMOTES} from './photobooth/face-expr.js';
import {createRecap, recordCanvas} from './photobooth/recap.js';

// TẠM THỜI (giai đoạn test): Concept BG luôn có cả Bin + Vy; nếu người kia không online thì bot tự đồng ý dáng đôi
const TEST_DUO = false;   // (đã thay bằng: chọn Cặp đôi khi người kia offline → tự có nhân vật kia + bot)
const SHOTS = 6, COUNT = /[?&]pbfast/.test(location.search) ? 1 : 5, INVITE_MS = 20000;
const MAPS = [{id: 'woodland', name: 'Woodland room'}, {id: 'emerald', name: 'Emerald arch'}, {id: 'ginger', name: 'Gingerbread room'}, {id: 'winter', name: 'Winter lounge'}];
const NAME = {bin: 'Bin', vy: 'Vy'};
const A = p => 'assets/photobooth/' + p + '?v=pb36';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const wait = ms => new Promise(r => setTimeout(r, ms));

export default {
  id: 'photobooth',
  init(ctx) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const me = ctx.slot || 'bin', them = ctx.other || (me === 'bin' ? 'vy' : 'bin');
    const cfg = {mode: ctx.store.get('mode', 'concept'), map: ctx.store.get('map', 'woodland'), frame: ctx.store.get('frame', 'grid_bow'), curtain: bdOf(ctx.store.get('curtain', 'santa')).id, tints: ctx.store.get('pbTints', null) || {}, who: 'solo'};
    const okTint = t => (t && typeof t === 'object' && /^#[0-9a-f]{6}$/i.test(t.sh) && /^#[0-9a-f]{6}$/i.test(t.hi) && t.k >= 0 && t.k <= 1) ? {sh: t.sh, hi: t.hi, k: +t.k} : null;
    const applyCurtain = () => { studio.setTint(cfg.curtain, okTint(cfg.tints[cfg.curtain])); return studio.setCurtain(cfg.curtain); };
    const takeTint = d => { if (d && d.curtain) d.curtain = bdOf(d.curtain).id; if (d && 'tint' in d) { const c = d.curtain || cfg.curtain, t = okTint(d.tint); if (t) cfg.tints[c] = t; else delete cfg.tints[c]; delete d.tint; } return d; };
    let ui = null, veil = null, studio = null, Studio = null, open = false, inStudio = false, hidden = [];
    let peer = {present: false, state: 'idle', seen: 0}, pendingInvite = null, session = null;
    const peerOn = () => peer.present || performance.now() - peer.seen < 20000;   // presence của kênh chập chờn → còn thấy nhau trong 20 s vẫn tính là online   // session: {couple, host, cfg}
    let recap = null;   // ghi stop-motion từng lần chụp (photobooth/recap.js)
    let shots = [], shooting = false, curPose = null, taps = {me: null, them: null}, shotAbort = false;
    // ---------------- chụp online cặp đôi ----------------
    // • phiên (sid) do lời mời tạo; KHÔNG dựa vào "presence" của kênh (hay chập chờn) → nhịp tim riêng (hb) mỗi 1.5 s, mất 7 s = mất kết nối
    // • lệnh quan trọng (vào cảnh, dáng, chụp, đổi cảnh, chụp tiếp, rời) gửi kèm id + xác nhận (ack), tự gửi lại tới khi người kia nhận, chống trùng
    // • hai máy tải xong → CHỜ NHAU → chủ phòng phát lệnh 'go' → cùng vào cảnh. Mất kết nối: người còn lại vẫn chụp (tự đồng ý dáng);
    //   nối lại: chủ phòng gửi ảnh chụp trạng thái (snap) → máy kia khớp lại cảnh / rèm / khung / zoom / dáng / màn hình
    let peerRdy = null, peerLoad = 0, pickSync = null, goSid = null, phase = 'idle';
    let lastSeen = 0, peerLost = false, rtt = 0.15, hbTimer = 0, peerTap = null;
    const live = () => !!(session && session.couple && session.online);            // đang chụp đôi với người thật
    const auto = () => !!(session && session.couple && (!session.online || peerLost));  // người kia vắng → tự đồng ý dáng
    const sidOf = () => (session && session.sid) || 'x';
    let rseq = 0; const rpend = new Map(), rseen = new Set(), RH = {};
    function rsend(k, d, sid = sidOf()) {
      const id = sid + ':' + me + ':' + (++rseq) + ':' + Math.random().toString(36).slice(2, 5), msg = {id, sid, k, d}; let n = 0;
      const go = () => { const p = rpend.get(id); if (!p) return; if (n++ > 14) { rpend.delete(id); return; } ctx.send('r', msg); p.t = setTimeout(go, Math.min(2500, 500 + n * 200)); };
      rpend.set(id, {k}); go();
    }
    ctx.on('r', m => { if (!m || !m.id) return; ctx.send('ra', {id: m.id}); if (rseen.has(m.id)) return; rseen.add(m.id); if (rseen.size > 400) rseen.delete(rseen.values().next().value);
      const f = RH[m.k]; if (f) try { f(m.d || {}, m.sid); } catch (e) { console.error('[photobooth] ' + m.k, e); } });
    ctx.on('ra', d => { const p = d && rpend.get(d.id); if (p) { clearTimeout(p.t); rpend.delete(d.id); } });
    function dropPending() { for (const p of rpend.values()) clearTimeout(p.t); rpend.clear(); }
    // nhịp tim + đo trễ
    function startHB() {
      clearInterval(hbTimer); lastSeen = performance.now(); peerLost = false;
      hbTimer = setInterval(() => {
        if (!live()) { clearInterval(hbTimer); return; }
        ctx.send('hb', {sid: sidOf(), t: performance.now(), ph: phase, tap: taps.me});
        const gap = performance.now() - lastSeen;
        if (!peerLost && gap > 7000) { peerLost = true; netChip(); if (ui) toast('Mất kết nối với ' + NAME[them] + ' — đang thử nối lại…'); }
      }, 1500);
    }
    ctx.on('hb', d => {
      if (!live() || !d || d.sid !== sidOf()) return;
      ctx.send('hbe', {t: d.t});
      lastSeen = performance.now(); if ((d.tap ?? null) !== peerTap) { peerTap = d.tap ?? null; taps.them = peerTap; if (ui && ui._paintPoses) ui._paintPoses(); }
      if (peerLost) { peerLost = false; netChip(); if (ui) toast(NAME[them] + ' đã kết nối lại'); if (session.host) sendSnap(); if (studio) rsend('emo', {who: me, id: studio.emote(me)}); }
      // người kia vẫn đang chờ vào cảnh trong khi mình đã vào → mời vào ngay
      if (session.host && d.ph === 'ready' && phase !== 'load' && phase !== 'ready') { rsend('go', {}); sendSnap(); }
    });
    ctx.on('hbe', d => { if (d && d.t) { const r = (performance.now() - d.t) / 1000; if (r > 0 && r < 10) rtt = rtt * 0.7 + r * 0.3; } });
    function netChip() { const w = ui && ui.querySelector('.title .with'); if (!w) return; w.classList.toggle('lost', peerLost); w.lastChild.textContent = peerLost ? NAME[them] + ' mất kết nối…' : 'cùng ' + NAME[them]; }
    function sendSnap() { if (!live()) return; rsend('snap', {ph: phase, mode: cfg.mode, map: cfg.map, curtain: cfg.curtain, tint: cfg.tints[cfg.curtain] || null, frame: cfg.frame, zoom: studio ? studio.zoom : 1, pose: curPose, emo: studio ? {who: me, id: studio.emote(me)} : null}); }
    RH.snap = d => {
      if (!session || !inStudio || !studio) return;
      takeTint(d); const sceneChg = d.mode !== cfg.mode || (d.mode === 'concept' && d.map !== cfg.map);
      Object.assign(cfg, {mode: d.mode, map: d.map, curtain: d.curtain, frame: d.frame});
      if (sceneChg) { shotAbort = true; changeScene(); return; }
      if (cfg.mode === 'photobooth') { applyCurtain(); if (ui && ui._drawPbo) ui._drawPbo(); }
      if (d.pose != null && d.pose !== curPose && phase !== 'scene') doPose('couple', d.pose);
      if (d.emo && (d.emo.who === 'bin' || d.emo.who === 'vy') && d.emo.who !== me) studio.setEmote(d.emo.who, d.emo.id);
      if (d.zoom) { studio.setZoom(d.zoom); if (ui && ui._zoomPaint) ui._zoomPaint(); }
      if (d.ph === 'shoot' && phase === 'pick') showShoot();
    };

    // ------------------------------------------------------------ hiện / ẩn
    function hideGame(on) {
      if (on) { hidden = [...document.body.children].filter(e => e !== ui && e !== veil && (!studio || e !== studio.layer) && !/^(SCRIPT|STYLE|LINK)$/.test(e.tagName)).map(e => [e, e.style.visibility]); hidden.forEach(([e]) => { e.style.visibility = 'hidden'; }); }
      else { hidden.forEach(([e, v]) => { e.style.visibility = v; }); hidden = []; }
    }
    function gameCanvas() { return (window.VY && window.VY.renderer && window.VY.renderer.domElement) || null; }
    function setState(s) { stNow = s; ctx.send('st', {s}); }
    let stNow = 'idle'; setInterval(() => { if (stNow !== 'idle' || open) ctx.send('st', {s: stNow}); }, 5000);   // nhịp trạng thái (bổ sung cho presence)
    function toast(t, ok) { const x = el('div', 'glass toast fade', t); if (ok) { x.classList.add('ok'); x.insertAdjacentHTML('afterbegin', '<svg class="ck" viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'); } ui.appendChild(x); setTimeout(() => { x.classList.add('out'); setTimeout(() => x.remove(), 400); }, 2200); }
    function clearUI(keep = []) { [...ui.children].forEach(c => { if (!keep.includes(c)) c.remove(); }); }

    // ------------------------------------------------------------ mở từ ghim: "máy quay lướt tới booth" (zoom + blur khung game) → bảng kính
    async function openBooth() {
      if (open) return; open = true; window.__vyBgm && window.__vyBgm('ptb');
      ui = el('div'); ui.id = 'pbUI'; document.body.appendChild(ui);
      veil = el('div'); veil.id = 'pbVeil'; document.body.appendChild(veil);
      const cv = gameCanvas();
      if (cv) { cv.style.transition = 'transform 1.1s cubic-bezier(.6,0,.2,1), filter 1.1s'; cv.style.transformOrigin = '50% 42%'; cv.style.transform = 'scale(1.22)'; cv.style.filter = 'blur(3px) brightness(.85)'; }
      requestAnimationFrame(() => { veil.style.opacity = '1'; });
      hideGame(true); setState('panel');
      ensureStudio().then(s => s.warm(cfg.mode)).catch(() => {});   // chuẩn bị nền trong lúc chọn
      await wait(450); showPanel();
    }
    let savedAny = false;   // đã lưu ảnh thật trong lần mở này (thoại nhân vật dùng sau khi rời booth)
    function closeBooth() {
      if (!open) return; if (savedAny) { const pair = !!live(); savedAny = false; setTimeout(() => dispatchEvent(new CustomEvent('vl:moment', {detail: {type: pair ? 'photo_saved_pair' : 'photo_saved'}})), 900); } window.__vyBgm && window.__vyBgm('walk');
      const cv = gameCanvas(); if (cv) { cv.style.transform = ''; cv.style.filter = ''; setTimeout(() => { cv.style.transition = ''; }, 1200); }
      if (studio && inStudio) { studio.stop(); inStudio = false; }
      window.__vyHold = false; hideGame(false);
      if (veil) { veil.style.opacity = '0'; const v = veil; setTimeout(() => v.remove(), 800); veil = null; }
      if (ui) { ui.remove(); ui = null; }
      open = false; session = null; shooting = false; shotAbort = true; setState('idle'); clearInterval(hbTimer); phase = 'idle'; peerLost = false;
    }

    // ------------------------------------------------------------ bảng kính chọn chế độ
    function showPanel() {
      clearUI(); shotAbort = true;
      const P = el('div', 'glass panel fade');
      P.innerHTML = `<button class="x" title="Rời booth" aria-label="Rời booth">${ic('x')}</button>
        <header class="pb-start-heading"><h1 class="serif">Photobooth</h1><p>Chọn người chụp và bối cảnh.</p></header>
        <div class="pb-start-grid">
          <section><div class="lbl">Người chụp</div><div class="seg" data-g="who"><button data-v="solo">Một mình</button><button data-v="couple">Cặp đôi</button></div>
            <div class="peer"><i class="dot"></i><span class="pst"></span></div></section>
          <section><div class="lbl">Bối cảnh chụp</div><div class="seg" data-g="mode"><button data-v="concept">Concept BG</button><button data-v="photobooth">Photobooth</button></div></section>
        </div>
        <div class="opt"></div>
        <div class="foot"><span class="pb-session-info">${SHOTS} kiểu ảnh · đếm ngược ${COUNT}s</span><button class="btn pri go">Bắt đầu</button></div>`;
      ui.appendChild(P);
      const opt = P.querySelector('.opt'), go = P.querySelector('.go');
      const segs = () => P.querySelectorAll('.seg').forEach(s => s.querySelectorAll('button').forEach(b => b.classList.toggle('on', cfg[s.dataset.g] === b.dataset.v)));
      let built = null;   // dựng lại khối lựa chọn CHỈ khi đổi chế độ (trước đây mỗi lần bấm đều dựng lại → video nạp lại, chớp như tải lại trang)
      function drawOpt() {
        if (built === cfg.mode) { opt.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.dataset.m === cfg.map)); return; }
        built = cfg.mode;
        if (cfg.mode === 'concept') {
          opt.innerHTML = '<div class="lbl">Bối cảnh</div><div class="cards">' + MAPS.map(m => `<button type="button" class="card" data-m="${m.id}"><video muted loop playsinline preload="metadata" src="${A('video/' + m.id + '_idle.mp4')}#t=0.4"></video><span>${m.name}</span></button>`).join('') + '</div>';
          opt.querySelectorAll('.card').forEach(c => { c.classList.toggle('on', c.dataset.m === cfg.map); const v = c.querySelector('video');
            c.onmouseenter = () => { v.play().catch(() => {}); }; c.onmouseleave = () => v.pause();
            c.onclick = () => { cfg.map = c.dataset.m; ctx.store.set('map', cfg.map); drawOpt(); }; });
        } else {
          opt.innerHTML = '<div class="lbl">Photobooth</div><div style="font-size:13px;opacity:.75">Phông nền và khung ảnh chọn ngay trong phòng chụp, trước khi bấm chụp.</div>';
        }
      }
      function drawPeer() {
        const d = P.querySelector('.dot'), s = P.querySelector('.pst');
        const on = peerOn(), busy = on && (peer.state === 'studio' || peer.state === 'panel');
        d.className = 'dot' + (on ? (busy ? ' busy' : ' on') : '');
        s.textContent = !on ? NAME[them] + ' đang offline' : peer.state === 'studio' ? NAME[them] + ' đang chụp trong booth' : peer.state === 'panel' ? NAME[them] + ' đang ở booth' : NAME[them] + ' đang online';
        // giai đoạn test: chơi được mọi chế độ một mình — Cặp đôi khi người kia không online thì có NAME[them] tự động + bot đồng ý dáng
        const live = cfg.who === 'couple' && peerOn() && peer.state !== 'studio';
        go.disabled = false; go.textContent = cfg.who === 'couple' ? (live ? 'Mời ' + NAME[them] : 'Bắt đầu · ' + NAME[them] + ' tự động') : 'Bắt đầu';
      }
      P.querySelectorAll('.seg button').forEach(b => b.onclick = () => { const g = b.parentNode.dataset.g; cfg[g] = b.dataset.v; if (g === 'mode') ctx.store.set('mode', cfg.mode); segs(); drawOpt(); drawPeer(); });
      P.querySelector('.x').onclick = closeBooth;
      go.onclick = () => { if (cfg.who === 'couple' && peerOn() && peer.state !== 'studio') sendInvite(); else startSession({couple: cfg.who === 'couple', bot: cfg.who === 'couple', host: true, cfg: {...cfg}}); };
      segs(); drawOpt(); drawPeer(); ui._drawPeer = drawPeer;
    }

    // ------------------------------------------------------------ cặp đôi: mời / nhận lời (hết hạn sau 20 giây)
    function sendInvite() {
      const id = Math.random().toString(36).slice(2, 8);
      pendingInvite = {id, cfg: {...cfg, sid: id}, t: setTimeout(() => { if (pendingInvite && pendingInvite.id === id) { pendingInvite = null; toast(NAME[them] + ' chưa trả lời — lời mời đã hết hạn'); } }, INVITE_MS)};
      { const go = ui && ui.querySelector('.panel .go'); if (go) { go.disabled = true; go.textContent = 'Đang chờ ' + NAME[them] + '…'; setTimeout(() => { if (ui && ui._drawPeer) ui._drawPeer(); }, INVITE_MS); } }
      ctx.send('inv', {id, cfg: pendingInvite.cfg}); setTimeout(() => { if (pendingInvite && pendingInvite.id === id) ctx.send('inv', {id, cfg: pendingInvite.cfg}); }, 1500);   // gửi lại 1 lần phòng khi lỡ gói
      toast('Đã mời ' + NAME[them] + ' · chờ tối đa 20 giây');
    }
    const invSeen = new Set();
    ctx.on('inv', d => {
      if (!d || invSeen.has(d.id)) return; invSeen.add(d.id); peer.seen = performance.now();
      if (inStudio && session) { ctx.send('dec', {id: d.id, busy: true}); return; }
      const host = ui || (() => { const u = el('div'); u.id = 'pbUI'; document.body.appendChild(u); return u; })();
      if (!ui) ui = host;
      const c = d.cfg, what = c.mode === 'concept' ? 'Concept · ' + (MAPS.find(m => m.id === c.map) || {}).name : 'Photobooth · ' + (FRAMES.find(f => f.id === c.frame) || {}).name;
      const box = el('div', 'glass inv fade', `<div style="flex:1"><div class="serif" style="font-size:15px">${NAME[them]} mời bạn chụp ảnh đôi</div><div style="font-size:12px;opacity:.7;margin-top:3px">${what}</div></div>
        <button class="btn no">Để sau</button><button class="btn pri yes">Vào booth</button><div class="t"><i style="animation-duration:${INVITE_MS}ms"></i></div>`);
      host.appendChild(box);
      const done = () => { box.classList.add('out'); setTimeout(() => { box.remove(); if (!open && ui && !ui.children.length) { ui.remove(); ui = null; } }, 400); };
      const to = setTimeout(done, INVITE_MS);
      box.querySelector('.no').onclick = () => { clearTimeout(to); ctx.send('dec', {id: d.id}); done(); };
      box.querySelector('.yes').onclick = async () => {
        clearTimeout(to); done(); rsend('acc', {}, d.id);   // gửi lại tới khi chủ phòng nhận
        if (!open) { await openBoothSilently(); }
        startSession({couple: true, online: true, host: false, sid: d.id, cfg: d.cfg});
      };
    });
    async function openBoothSilently() {
      if (ui && !open) { ui.remove(); ui = null; }
      open = true; window.__vyBgm && window.__vyBgm('ptb'); ui = el('div'); ui.id = 'pbUI'; document.body.appendChild(ui);
      veil = el('div'); veil.id = 'pbVeil'; document.body.appendChild(veil); hideGame(true);
      if (window.__vyGoBooth) try { window.__vyGoBooth(); } catch (e) {}
    }
    RH.acc = (d, sid) => { if (pendingInvite && pendingInvite.id === sid) { clearTimeout(pendingInvite.t); const c = pendingInvite.cfg; pendingInvite = null; startSession({couple: true, online: true, host: true, sid, cfg: c}); } };
    ctx.on('acc', d => RH.acc(d, d.id));   // tương thích bản cũ
    ctx.on('dec', d => { if (pendingInvite && pendingInvite.id === d.id) { clearTimeout(pendingInvite.t); pendingInvite = null; if (ui) toast(d.busy ? NAME[them] + ' đang bận chụp' : NAME[them] + ' để lần sau nha'); } });
    ctx.on('st', d => { peer.state = d.s; peer.seen = performance.now(); if (ui && ui._drawPeer) ui._drawPeer(); });
    ctx.on('rdy', d => { if (!d) return; peerRdy = d.sid; lastSeen = performance.now(); if (ui && ui._drawWait) ui._drawWait();
      // mình đã ở trong cảnh mà người kia mới tải xong (vào muộn / tải lại) → cho vào ngay + khớp trạng thái
      if (live() && session.host && d.sid === sidOf() && phase !== 'load' && phase !== 'ready') { rsend('go', {}); sendSnap(); } });
    ctx.on('ld', d => { if (!d) return; peerLoad = d.p; lastSeen = performance.now(); if (ui && ui._drawWait) ui._drawWait(); });
    RH.go = (d, sid) => { if (sid === sidOf()) goSid = sid; };
    ctx.on('pk', d => { if (live() && pickSync) pickSync(d); });
    ctx.onPeer(p => { peer.present = !!(p && p.present); if (peer.present) peer.seen = performance.now(); else if (!peerOn()) peer.state = 'idle'; if (peer.present) setState(inStudio ? 'studio' : open ? 'panel' : 'idle'); if (ui && ui._drawPeer) ui._drawPeer();
    });

    // ------------------------------------------------------------ studio
    function duo(s) {
      if (TEST_DUO && !s.couple && s.cfg.mode === 'concept') { s.couple = true; s.bot = true; }
      if (s.couple && !s.online) s.bot = true;
      return s.couple ? ['bin', 'vy'] : [me];
    }
    // tải + dựng studio MỘT lần (promise dùng chung): bắt đầu ngay khi mở bảng booth, chạy nền trong lúc người chơi chọn chế độ
    let studioP = null, loadP = 0; const loadCbs = new Set();
    function ensureStudio(onP) {
      if (onP) { loadCbs.add(onP); onP(loadP); }
      return (studioP ||= buildStudio().catch(e => { studioP = null; throw e; }));
    }
    async function buildStudio() {
      if (studio) return studio;
      // module lỗi (vd tải dở lúc Vercel đang đổi bản) bị trình duyệt nhớ theo URL → thử lại 1 lần với URL mới
      if (!Studio) { try { Studio = (await import('./photobooth/studio.js')).Studio; } catch (e) { console.warn('[photobooth] import lại studio.js', e); Studio = (await import('./photobooth/studio.js?r=' + Date.now())).Studio; } }
      const st = new Studio({assetUrl: u => u + '?v=pb36'}); window.__pbStudio = st;
      await st.load(p => { loadP = p; loadCbs.forEach(f => f(p)); });
      studio = st; return st;
    }
    async function startFresh(s) {
      session = s; Object.assign(cfg, s.cfg); setState('studio'); phase = 'load'; goSid = null; dropPending();
      if (live()) startHB();
      const who = duo(s);
      clearUI();
      const L = el('div', 'load fade', '<div class="serif" style="font-size:20px">Đang dựng studio…</div><div class="bar"><i style="width:4%"></i></div>');
      ui.appendChild(L);
      let lastLd = 0; const sendLd = p => { if (live() && performance.now() - lastLd > 600) { lastLd = performance.now(); ctx.send('ld', {p}); } };
      try { await ensureStudio(p => { L.querySelector('i').style.width = Math.round(6 + p * 54) + '%'; sendLd(p * 0.6); }); loadCbs.clear(); }
      catch (e) { console.error('[photobooth]', e); L.innerHTML = '<div>Không tải được studio</div><div style="font-size:11px;opacity:.6;margin:6px 0;max-width:520px">' + String(e && (e.message + ' · ' + String(e.stack || '').split('\n').slice(0, 2).join(' · ')) || e).replace(/</g, '&lt;').slice(0, 300) + '</div><button class="btn">Đóng</button>'; L.querySelector('button').onclick = closeBooth; return; }
      studio.onLost = () => { if (!ui) return; clearUI(); const E = el('div', 'load fade', '<div class="serif" style="font-size:18px">Card đồ hoạ vừa reset — studio tạm đóng</div><button class="btn">Quay lại game</button>'); ui.appendChild(E); E.querySelector('button').onclick = () => { closeBooth(); studio = null; studioP = null; }; };
      L.querySelector('.serif').textContent = 'Đang chuẩn bị chất liệu…';
      // chỉ biên dịch shader cho cảnh sắp vào (nhân vật + nền của chế độ này)
      studio.wantCurtain = cfg.curtain; studio.setTint(cfg.curtain, okTint(cfg.tints[cfg.curtain]));
      await studio.warm(cfg.mode, k => { L.querySelector('i').style.width = Math.round(60 + k * 40) + '%'; sendLd(0.6 + k * 0.4); });
      if (live()) ctx.send('ld', {p: 1});
      await waitPeer(L);
      phase = 'scene';
      if (!ui) return;
      window.__vyHold = true;
      const black = el('div', 'black'); ui.appendChild(black); L.remove();
      if (veil) veil.style.opacity = '0';   // lớp tối chỉ dành cho game phía sau — trong studio giữ màu video nguyên bản
      if (!inStudio) { studio.start(); inStudio = true; }
      await enterScene(who, black, true);
    }
    // chờ người kia tải xong studio (cặp đôi online) — hiện tiến độ của cả hai; quá 120 giây thì vào trước, người kia vào sau vẫn đồng bộ dáng / chụp
    async function waitPeer(L) {
      if (!live()) return;
      const sid = sidOf(); phase = 'ready';
      const draw = () => { if (!L || !L.isConnected) return; L.querySelector('.serif').textContent = 'Đang chờ ' + NAME[them] + ' vào studio…';
        L.querySelector('i').style.width = Math.round(100 * Math.max(0.04, peerLoad)) + '%';
        const sk = L.querySelector('.skip'); if (sk) sk.style.display = performance.now() - t0 > 45000 ? '' : 'none'; };
      if (!L.querySelector('.skip')) { L.insertAdjacentHTML('beforeend', '<button class="btn skip" style="display:none;margin-top:14px">Vào trước</button>'); L.querySelector('.skip').onclick = () => { skip = true; }; }
      let skip = false; const t0 = performance.now();
      ui._drawWait = draw; draw();
      await new Promise(res => { let lastR = 0; const iv = setInterval(() => {
        const now = performance.now();
        if (now - lastR > 1000) { lastR = now; ctx.send('rdy', {sid}); }
        if (session && session.host && peerRdy === sid && goSid !== sid) { goSid = sid; rsend('go', {}); }   // cả hai đã sẵn sàng → chủ phòng cho vào
        const go = goSid === sid;
        if (go || skip || !live() || now - t0 > 120000) { clearInterval(iv); res(); }
      }, 100); });
      ui._drawWait = null;
      if (session && session.host && goSid === sid) await wait(Math.min(250, rtt * 500));   // chủ phòng chờ nửa vòng trễ → hai máy vào cùng lúc
      if (goSid !== sid && live()) { peerLost = true; toast(NAME[them] + ' chưa vào kịp — vào trước, ' + NAME[them] + ' sẽ vào sau'); }
    }
    // vào bối cảnh
    //  concept: đen → giấy cuộn ra (video đứng frame 0) → video intro → hết intro: idle + nhân vật vào (đôi lần đầu = INTRO, còn lại RUNIN / bản SHOOTALONE) → khung ngắm (từ full màn hình)
    //  photobooth: rèm có sẵn → nhân vật chạy vào → khung ngắm
    async function enterScene(who, black, first) {
      const concept = cfg.mode === 'concept'; phase = 'scene';
      const pre = concept ? studio.preloadBackground(cfg.map) : null;   // nạp video bối cảnh mới song song lúc nhân vật chạy ra
      const fromPb = concept && studio.mode === 'photobooth';
      if (studio.who.length) { await studio.runOut(); }
      // photobooth → concept: nhân vật chạy ra hết → màn hình chuyển đen → (đổi cảnh sau màn đen) → giấy cuộn ra trên nền đen
      if (fromPb && !black && ui) { black = el('div', 'black'); black.style.opacity = '0'; ui.appendChild(black); void black.offsetWidth; black.style.transition = 'opacity .45s ease'; black.style.opacity = '1'; await wait(480); }
      if (pre) await pre;
      await studio.warm(cfg.mode);   // đổi chế độ lần đầu: biên dịch nền chế độ mới (lúc nhân vật đã chạy ra, màn hình đứng yên)
      studio.setChars([]); studio.setFullFrame();
      if (cfg.mode === 'photobooth') await applyCurtain();
      studio.setMode(cfg.mode, {map: cfg.map, curtain: cfg.curtain});
      if (concept) await studio.prepBackground(cfg.map);          // lớp giấy mới: cuộn tròn + video đứng ở frame đầu (đè lên lớp cũ nếu có)
      if (black) { await wait(120); black.style.opacity = '0'; setTimeout(() => black.remove(), 900); await wait(concept ? 500 : 200); }   // hiện gần hẳn là cuộn luôn
      if (concept) await studio.playBackground(cfg.map);        // cuộn hết → intro video → (hết intro) idle
      
      // intro đôi lần đầu: cả concept lẫn photobooth (cùng cơ chế), camera phối cảnh UnrollCam để thấy không gian
      await studio.runIn({who, intro: first && who.length === 2});   // bật hiện nhân vật sau khi frame đầu của clip chạy vào đã áp
      studio.camFocus();   // cả hai chế độ: chuyển mượt (dolly → trực giao) sang camera chụp theo trọng tâm nhân vật (concept: nền gắn camera)
      curPose = null; taps = {me: null, them: null};
      showShoot();
    }
    // đổi map (concept): khung về full màn hình → nhân vật chạy ra → lớp giấy mới cuộn đè lên lớp cũ (idle cũ vẫn chạy bên dưới) → intro → chạy vào → khung
    async function changeScene() {
      const pp = ui && ui.querySelector('.pp');
      if (pp) { Object.assign(pp.style, {left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px'}); }
      [...ui.children].forEach(c => { if (c !== pp) c.remove(); });
      // khung ngắm giãn ra full màn hình cùng lúc nhân vật chạy ra (không chờ)
      const who = studio.who.slice();
      await enterScene(who, null, false);
    }

    function syncView(pp) {
      if (pp._sync) return; pp._sync = true;
      const loop = () => {
        if (!pp.isConnected || !inStudio) { pp._sync = false; if (studio && !(ui && ui.querySelector('.pp'))) studio.setFullFrame(); return; }
        const r = pp.getBoundingClientRect(), H = innerHeight, h = Math.max(1, Math.min(r.height, H));
        studio.setFrame(h / H, Math.max(1, r.width) / h);
        requestAnimationFrame(loop);
      };
      loop();
    }
    // ------------------------------------------------------------ giao diện chụp
    // Bố cục theo vùng an toàn quanh khung ngắm (studio.frameRect: chừa 128 px trên / dưới, 180 px hai bên) → không UI nào đè lên ảnh:
    //   trên: [Rời studio] · [tên bối cảnh + tiến độ 6 kiểu] · [Concept | Photobooth] (+ Bối cảnh)
    //   trái: rèm + khung (photobooth) / ảnh vừa chụp (lúc chụp) · phải: thu phóng dọc · dưới: dáng + nút chụp tròn
    function showShoot() {
      clearUI(); shotAbort = false; shots = []; if (studio) { if (recap) recap.dispose(); recap = createRecap(studio); } ui.classList.add('live'); phase = 'shoot';
      const pp = el('div', 'pp', '<i></i><i></i><i></i><i></i>'); ui.appendChild(pp);
      Object.assign(pp.style, {transition: 'none', left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px'});   // khung ngắm luôn bắt đầu full màn hình
      void pp.offsetWidth; pp.style.transition = '';
      syncView(pp);   // camera bám theo khung đang hiển thị: trong khung luôn = đúng ảnh chụp
      const flash = el('div', 'flash'); ui.appendChild(flash);
      const concept = cfg.mode === 'concept';
      // ---- thanh trên
      const bar = el('div', 'tbar fade');
      bar.innerHTML = `<button class="glass chip exit" title="Rời studio"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><span>Rời studio</span></button>
        <div class="glass chip title"><span class="serif">${concept ? (MAPS.find(m => m.id === cfg.map) || {}).name : 'Photobooth'}</span>${live() ? `<span class="with${peerLost ? ' lost' : ''}"><i class="dot on"></i><span>${peerLost ? NAME[them] + ' mất kết nối…' : 'cùng ' + NAME[them]}</span></span>` : ''}<div class="shots">${'<b></b>'.repeat(SHOTS)}</div></div>
        <div class="right"><div class="glass seg mode"><button data-v="concept">Concept</button><button data-v="photobooth">Photobooth</button></div>${concept ? '<button class="glass chip scn">Bối cảnh</button>' : ''}</div>`;
      ui.appendChild(bar);
      const exitB = bar.querySelector('.exit'), title = bar.querySelector('.title');
      bar.querySelectorAll('.mode button').forEach(b => { b.classList.toggle('on', b.dataset.v === cfg.mode); b.onclick = () => { if (shooting || b.dataset.v === cfg.mode) return; switchScene({mode: b.dataset.v}); }; });
      exitB.onclick = () => requestExit();
      // ---- bối cảnh (concept): dải 4 ô ngay dưới thanh trên, chạm là đổi
      const scn = bar.querySelector('.scn');
      if (scn) scn.onclick = () => {
        if (shooting) return; let strip = ui.querySelector('.strip'); if (strip) { strip.remove(); return; }
        strip = el('div', 'glass strip fade', MAPS.map(m => `<button data-m="${m.id}" class="${m.id === cfg.map ? 'on' : ''}"><video muted loop playsinline autoplay src="${A('video/' + m.id + '_idle.mp4')}"></video><span>${m.name}</span></button>`).join(''));
        ui.appendChild(strip);
        strip.querySelectorAll('button').forEach(b => b.onclick = () => { strip.remove(); if (b.dataset.m !== cfg.map) switchScene({map: b.dataset.m}); });
      };
      // ---- trái: rèm + khung (photobooth) — đổi tại chỗ, không dựng lại giao diện
      const left = el('div', 'lcol fade'); ui.appendChild(left);
      if (!concept) {
        const list = () => FRAMES.filter(f => !f.who || session.couple || f.who === me);
        if (!list().find(f => f.id === cfg.frame)) cfg.frame = list()[0].id;
        const T = id => A('backdrops/' + id + '_t.webp');
        left.innerHTML = `<button class="glass frbtn bdbtn" title="Phông nền"><img alt=""><span>Phông</span></button>
          <button class="glass frbtn" data-k="fr" title="Khung ảnh"><img alt=""><span>Khung</span></button>`;
        const tintOf = () => cfg.tints[cfg.curtain] || bdOf(cfg.curtain);
        const paint = () => { left.querySelector('.bdbtn img').src = T(cfg.curtain); left.querySelector('[data-k=fr] img').src = A('frames/' + cfg.frame + '.png');
          const p = ui.querySelector('.bdpop'); if (p) { p.querySelectorAll('[data-c]').forEach(b => { const on = b.dataset.c === cfg.curtain; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); const t = tintOf(); p.querySelector('[name=sh]').value = t.sh; p.querySelector('[name=hi]').value = t.hi; p.querySelector('[name=k]').value = Math.round(t.k * 100); p.querySelector('.rst').disabled = !cfg.tints[cfg.curtain]; } };
        const setTint = t => { if (t) cfg.tints[cfg.curtain] = t; else delete cfg.tints[cfg.curtain]; ctx.store.set('pbTints', cfg.tints); studio.setTint(cfg.curtain, t);
          if (live()) { clearTimeout(ui._tt); ui._tt = setTimeout(() => rsend('scene', {curtain: cfg.curtain, tint: t, mode: cfg.mode}), 250); } };
        left.querySelector('.bdbtn').onclick = () => {
          if (shooting) return; const o = ui.querySelector('.frpop'), was = o && o.classList.contains('bdpop'); if (o) o.remove(); if (was) return;
          const pop = el('div', 'glass frpop bdpop fade', `<div class="bdgrid">${BACKDROPS.map(b => `<button data-c="${b.id}"><img src="${T(b.id)}" alt=""><span>${b.name}</span></button>`).join('')}</div>
            <div class="bdt"><label>Màu bóng<input type="color" name="sh"></label><label>Màu sáng<input type="color" name="hi"></label><label class="k">Độ toon<input type="range" name="k" min="0" max="100"></label><button class="rst">Mặc định</button></div>`);
          ui.appendChild(pop);
          pop.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { if (shooting || b.dataset.c === cfg.curtain) return; cfg.curtain = b.dataset.c; ctx.store.set('curtain', cfg.curtain); applyCurtain(); if (live()) rsend('scene', {curtain: cfg.curtain, tint: cfg.tints[cfg.curtain] || null, mode: cfg.mode}); paint(); });
          const q = n => pop.querySelector(`[name=${n}]`), chg = () => { setTint({sh: q('sh').value, hi: q('hi').value, k: +q('k').value / 100}); pop.querySelector('.rst').disabled = false; };
          for (const n of ['sh', 'hi', 'k']) q(n).oninput = chg;
          pop.querySelector('.rst').onclick = () => { setTint(null); paint(); };
          paint();
        };
        left.querySelector('[data-k=fr]').onclick = () => {
          if (shooting) return; let pop = ui.querySelector('.frpop'); const was = pop && !pop.classList.contains('bdpop'); if (pop) pop.remove(); if (was) return;
          pop = el('div', 'glass frpop fade', list().map(f => `<button data-f="${f.id}" class="${f.id === cfg.frame ? 'on' : ''}" title="${f.name} · ${f.slots.length} ô"><img src="${A('frames/' + f.id + '.png')}"></button>`).join(''));
          ui.appendChild(pop);
          pop.querySelectorAll('button').forEach(b => b.onclick = () => { cfg.frame = b.dataset.f; ctx.store.set('frame', cfg.frame); if (live()) rsend('scene', {frame: cfg.frame, mode: cfg.mode}); pop.remove(); paint(); });
        };
        paint(); ui._drawPbo = paint;
      }
      const tray = el('div', 'tray'); ui.appendChild(tray);
      // ---- phải: thu phóng dọc (giới hạn theo khung giấy / rèm)
      const zm = el('div', 'glass zoom fade', '<span>+</span><input type="range" min="0" max="1000" step="1" orient="vertical"><span>−</span>'); ui.appendChild(zm);
      const zr = zm.querySelector('input');
      const zPaint = () => { const [a, b] = studio.zoomRange(); zr.value = String(Math.round((studio.zoom - a) / Math.max(1e-6, b - a) * 1000)); zm.classList.toggle('busy', b - a < 1e-3); };
      zr.oninput = () => { const [a, b] = studio.zoomRange(); const z = studio.setZoom(a + (b - a) * (+zr.value / 1000)); if (live()) { clearTimeout(zr._t); const now = performance.now(); if (!(zr._l > now - 120)) { zr._l = now; ctx.send('zoom', {z}); } zr._t = setTimeout(() => ctx.send('zoom', {z: studio.zoom}), 200); } };
      zPaint(); ui._zoomPaint = zPaint;
      // ---- dưới: dáng + nút chụp
      const kind = session.couple ? 'couple' : me, plist = studio.poses(kind);
      const dock = el('div', 'glass dock fade', `<div class="poses">${plist.map((n, i) => `<button class="pose" data-n="${n}" style="--mc:var(--${me});--tc:var(--${them})"><img src="${A('poses/' + kind + '_' + n + '.webp')}" alt="" draggable="false"><small>${i + 1}</small></button>`).join('')}</div>
        <button class="shoot" title="Chụp ${SHOTS} kiểu"><i></i><span>${SHOTS}</span></button>`);
      ui.appendChild(dock);
      if (live()) dock.insertAdjacentHTML('afterbegin', `<div class="duohint">Cả hai chạm cùng 1 dáng để đổi dáng · ai bấm chụp cũng chụp chung</div>`);
      // ---- biểu cảm (mày + mắt + miệng) của nhân vật mình — giữ nguyên khi đổi dáng; cặp đôi: mỗi người chọn cho nhân vật của mình
      const emo = el('div', 'glass emo fade' + (live() ? ' duo' : ''), EMOTES.map(e => `<button data-e="${e.id}" title="${e.name}"><span>${e.ico}</span></button>`).join(''));
      ui.appendChild(emo);
      const emoPaint = () => { const cur = studio.emote(me); emo.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.e === cur)); };
      emo.querySelectorAll('button').forEach(b => b.onclick = () => { if (!studio) return; studio.setEmote(me, b.dataset.e); if (live()) rsend('emo', {who: me, id: b.dataset.e}); emoPaint(); });
      emoPaint();
      const cd = el('div', 'cd'); ui.appendChild(cd);
      let si = 0;
      function frameTo(i) {
        const f = studio.frameRect();
        Object.assign(pp.style, {left: f.x + 'px', top: f.y + 'px', width: f.w + 'px', height: f.h + 'px'});
        title.querySelectorAll('.shots b').forEach((b, k) => { b.classList.toggle('on', k < shots.length); b.classList.toggle('cur', shooting && k === i); });
      }
      requestAnimationFrame(() => requestAnimationFrame(() => frameTo(0))); ui._onResize = () => frameTo(si);
      function paintPoses() { dock.querySelectorAll('.pose').forEach(b => { const n = +b.dataset.n; b.classList.toggle('cur', n === curPose); b.classList.toggle('me', session.couple && taps.me === n && curPose !== n); b.classList.toggle('them', session.couple && taps.them === n && curPose !== n); }); }
      ui._paintPoses = paintPoses;
      // chạm dáng: phản hồi NGAY trên nút (pointerdown), không chờ click
      dock.querySelectorAll('.pose').forEach(b => b.onpointerdown = e => {
        if (e.button) return; const n = +b.dataset.n;
        if (!session.couple) { doPose(me, n); return; }
        if (auto()) { taps.me = n; taps.them = null; paintPoses(); setTimeout(() => { if (taps.me !== n) return; taps.them = n; paintPoses(); setTimeout(() => { if (taps.me === n) doPose('couple', n); }, 160); }, 200); return; }
        taps.me = taps.me === n ? null : n; ctx.send('tap', {n: taps.me});
        if (taps.me && taps.me === taps.them) { rsend('pose', {n}); doPose('couple', n); }
        paintPoses();
      });
      const shootBtn = dock.querySelector('.shoot');
      shootBtn.onclick = async () => { if (shooting) return; if (live() && !peerLost) { rsend('shoot', {}); shooting = 'pending'; await wait(Math.min(250, rtt * 500)); shooting = false; } runShots(); };   // chờ nửa vòng trễ → hai máy đếm cùng nhịp
      ui._runShots = runShots;
      async function runShots() {
        if (shooting === true) return; shooting = true; phase = 'shooting'; ui.classList.add('shooting'); shootBtn.disabled = true; exitB.disabled = true;
        ui.querySelectorAll('.strip,.frpop').forEach(x => x.remove());
        for (si = 0; si < SHOTS; si++) {
          frameTo(si); if (recap) recap.start(si);
          for (let c = COUNT; c > 0; c--) { if (shotAbort || !ui) { shooting = false; return; } cd.innerHTML = `<div>${c}</div>`; shootBtn.querySelector('span').textContent = c; await wait(1000); }
          cd.innerHTML = '';
          const cv = studio.capture(1600, 1); if (recap) recap.stop(si, cv);
          flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
          shots.push(cv); frameTo(si + 1);
          const th = new Image(); th.src = cv.toDataURL('image/jpeg', 0.6); tray.appendChild(th);
          await wait(450);
        }
        shooting = false; if (ui) ui.classList.remove('shooting'); await wait(250); showPick();
      }
    }
    // đổi chế độ / bối cảnh ngay trong studio (không qua bảng chọn); cặp đôi: người kia đổi theo
    function switchScene(d) {
      if (shooting) return;
      Object.assign(cfg, d); if (d.mode) ctx.store.set('mode', cfg.mode); if (d.map) ctx.store.set('map', cfg.map);
      if (live()) rsend('scene', {...d, mode: cfg.mode, map: cfg.map});
      shotAbort = true; changeScene();
    }
    // ------------------------------------------------------------ rời studio: một mình = rời ngay; cặp đôi = người kia phải đồng ý. Đang chụp thì không rời được.
    let exitReq = null;
    function requestExit() {
      if (shooting) return;
      if (!live() || peerLost) { leaveStudio(); return; }
      if (exitReq) return;
      const id = Math.random().toString(36).slice(2, 8); exitReq = id;
      rsend('exitReq', {id}); toast('Đang chờ ' + NAME[them] + ' đồng ý rời studio…');
      setTimeout(() => { if (exitReq === id) { exitReq = null; toast(NAME[them] + ' chưa trả lời — vẫn ở lại studio'); } }, 15000);
    }
    function leaveStudio() { if (live()) { rsend('exitGo', {}); setTimeout(closeBooth, 120); } else closeBooth(); }
    RH.exitReq = d => {
      if (!ui || !inStudio) { rsend('exitAns', {id: d.id, ok: true}); return; }
      ui.querySelector('.ask')?.remove();
      const box = el('div', 'glass ask fade', `<div class="q"><b>${NAME[them]}</b> muốn rời studio</div><button class="btn no">Ở lại</button><button class="btn pri yes">Rời cùng</button><div class="t"><i style="animation-duration:15000ms"></i></div>`);
      ui.appendChild(box);
      const done = ok => { box.remove(); rsend('exitAns', {id: d.id, ok}); if (ok) setTimeout(closeBooth, 150); };
      const to = setTimeout(() => done(false), 15000);
      box.querySelector('.no').onclick = () => { clearTimeout(to); done(false); };
      box.querySelector('.yes').onclick = () => { clearTimeout(to); done(true); };
    };
    RH.exitAns = d => { if (exitReq !== d.id) return; exitReq = null; if (d.ok) closeBooth(); else toast(NAME[them] + ' muốn chụp thêm — ở lại studio'); };
    RH.exitGo = () => { if (open) closeBooth(); };
    function doPose(kind, n) {
      if (!studio) return;
      curPose = n; taps = {me: null, them: null};
      studio.pose(kind, n);
      if (ui && ui._paintPoses) ui._paintPoses();
      if (ui && ui._zoomPaint) setTimeout(() => ui._zoomPaint && ui._zoomPaint(), 50);   // giới hạn zoom theo camera của dáng
    }
    ctx.on('tap', d => { if (!live()) return; taps.them = d.n; if (taps.them && taps.them === taps.me) { rsend('pose', {n: d.n}); doPose('couple', d.n); } if (ui && ui._paintPoses) ui._paintPoses(); });
    RH.emo = d => { if (live() && studio && d && (d.who === 'bin' || d.who === 'vy')) studio.setEmote(d.who, d.id); };
    RH.pose = d => { if (live() && curPose !== d.n && phase !== 'scene') doPose('couple', d.n); };
    ctx.on('zoom', d => { if (live() && studio && d) { studio.setZoom(d.z); if (ui && ui._zoomPaint) ui._zoomPaint(); } });
    RH.shoot = () => { if (!live() || !inStudio || phase === 'scene' || phase === 'load' || phase === 'ready') return; if (phase === 'pick') showShoot(); if (ui && ui._runShots && shooting !== true) ui._runShots(); };
    RH.again = () => { if (live() && inStudio && shooting !== true && phase === 'pick') showShoot(); };
    RH.scene = d => { if (live() && inStudio) { Object.assign(cfg, takeTint(d)); if (studio.mode === cfg.mode && cfg.mode === 'photobooth' && phase !== 'scene') { applyCurtain(); if (ui && ui._drawPbo) ui._drawPbo(); } else { shotAbort = true; changeScene(); } } };

    // ------------------------------------------------------------ chọn ảnh vào ô + lọc + xuất
    function showPick() {
      clearUI(); studio.setFullFrame(); phase = 'pick';
      const concept = cfg.mode === 'concept', fr = FRAMES.find(f => f.id === cfg.frame) || FRAMES[0];
      const nSlots = concept ? 4 : fr.slots.length;
      const pick = Array(nSlots).fill(null); let filter = 'none', cur = 0;
      for (let i = 0; i < nSlots; i++) pick[i] = i < shots.length ? i : null;
      // căn ảnh trong ô: s = phóng (1 = vừa phủ kín ô, tối đa 2.2), x / y = dời (−1…1 của phần dư) — luôn phủ kín ô, không lộ nền
      const SMAX = 2.2, place0 = () => ({s: 1, x: 0, y: 0}), tr = Array.from({length: nSlots}, place0);
      const W = concept ? CARD.w * 2 : fr.w, H = concept ? CARD.h * 2 : fr.h;
      const rects = concept ? [0, 1, 2, 3].map(k => { const [x, y, w, h] = CARD.slot; return [(k % 2) * CARD.w + x, (k >> 1) * CARD.h + y, w, h]; }) : fr.slots;
      const out = document.createElement('canvas'); out.width = W; out.height = H; out.style.touchAction = 'none'; out.style.cursor = 'grab';
      // cặp đôi online: ô / ảnh / căn / bộ lọc dùng chung (ai chỉnh người kia thấy ngay) — mỗi máy giữ bản ảnh của chính mình (cùng dáng, cùng nhịp)
      let pkT = 0, pkLate = 0;
      const sendPk = () => { if (!live()) return; const now = performance.now(), go = () => { pkT = performance.now(); ctx.send('pk', {pick, tr, filter}); };
        if (now - pkT > 160) go(); else { clearTimeout(pkLate); pkLate = setTimeout(go, 170 - (now - pkT)); }
        clearTimeout(sendPk._t2); sendPk._t2 = setTimeout(go, 1200); };   // gửi lại bản cuối phòng khi gói trước bị lỡ
      pickSync = d => { if (!P.isConnected) return; if (Array.isArray(d.pick) && d.pick.length === nSlots) d.pick.forEach((v, k) => { pick[k] = v != null && v < shots.length ? v : null; });
        if (Array.isArray(d.tr) && d.tr.length === nSlots) d.tr.forEach((t, k) => { tr[k] = {s: +t.s || 1, x: +t.x || 0, y: +t.y || 0}; });
        if (d.filter && FILTERS.some(f => f.id === d.filter)) filter = d.filter; render(); };
      const P = el('div', 'pick fade', `<div class="prev"><div class="stage"></div><div class="under"><div class="hint">Kéo để căn · cuộn để phóng</div><div class="livebt" role="group" aria-label="Kiểu xem ảnh"><button data-l="1" title="Ô ảnh chạy lại lúc chụp">Ảnh động</button><button data-l="0" title="Đúng như bản PNG, PDF sẽ lưu">Ảnh tĩnh</button></div></div></div>
        <aside class="glass col">
          <header><h1 class="serif">Chọn ảnh</h1><p>${live() ? 'Chọn chung với ' + NAME[them] + ' — ai chỉnh cũng thấy ngay' : 'Chọn ô rồi chạm ảnh để đặt vào'}</p></header>
          <section><div class="lbl">Ô trong khung</div><div class="slots"></div></section>
          <section class="grow"><div class="lbl">Ảnh đã chụp</div><div class="thumbs"></div></section>
          <section><div class="lbl">Phóng ảnh trong ô</div><div class="fit"><input type="range" min="1" max="${SMAX}" step="0.01" value="1"><button class="btn rs" title="Căn lại">↺</button></div></section>
          <section><div class="lbl">Bộ lọc</div><div class="chips">${FILTERS.map(f => `<button data-f="${f.id}">${f.name}</button>`).join('')}</div></section>
          <footer><div class="dl"><button class="btn png">${ic('download')}PNG</button><button class="btn pdf">${ic('download')}PDF</button><button class="btn mp4">${ic('download')}Video</button></div>
            <div class="go"><button class="btn leave">Rời studio</button><button class="btn pri again">Chụp tiếp</button></div></footer>
        </aside>`);
      ui.appendChild(P); const stage = P.querySelector('.stage'); stage.appendChild(out);
      // khung xem trước luôn vừa khít vùng trái (tính bằng JS, không phụ thuộc % CSS) → không bao giờ tràn / đè cột điều khiển
      const fitPrev = () => { const r = stage.getBoundingClientRect(); if (!r.width || !r.height) return; const k = Math.min(r.width / W, r.height / H);
        out.style.width = Math.floor(W * k) + 'px'; out.style.height = Math.floor(H * k) + 'px'; };
      const ro = new ResizeObserver(fitPrev); ro.observe(stage); fitPrev();
      const thumbs = P.querySelector('.thumbs'), slotsEl = P.querySelector('.slots'), fit = P.querySelector('.fit input');
      shots.forEach((s, i) => { const b = el('button', '', `<img src="${s.toDataURL('image/jpeg', 0.6)}">`); b.onclick = () => { pick[cur] = i; tr[cur] = place0(); cur = (cur + 1) % nSlots; render(); sendPk(); }; thumbs.appendChild(b); });
      // ảnh đã lọc: tính 1 lần / (ảnh, bộ lọc) → kéo / phóng chỉ còn drawImage
      const fcache = new Map();
      const filtered = i => { const k = i + ':' + filter; if (fcache.has(k)) return fcache.get(k); const s = shots[i];
        let c = s; if (filter !== 'none') { c = document.createElement('canvas'); c.width = s.width; c.height = s.height; const cg = c.getContext('2d'); cg.drawImage(s, 0, 0); applyFilter(cg, c.width, c.height, filter); }
        fcache.set(k, c); return c; };
      const frameImg = new Image(); frameImg.src = concept ? A('frames/card_' + cfg.map + '.png') : A('frames/' + fr.id + '.png'); frameImg.onload = () => render();
      let raf = 0; const draw = () => { if (!raf) raf = requestAnimationFrame(() => { raf = 0; render(true); }); };
      // ---- LIVE PHOTO (recap.js): ô nào đặt ảnh nào thì chạy đúng đoạn ghi stop-motion của ảnh đó, lệch nhịp nhau, chớp trắng khi chạm ảnh thật rồi dừng ở ảnh ----
      const RC = recap, LAG = 0.35, HOLD = 1.8;
      let liveOn = !!(RC && RC.clips.some(c => c && c.frames.length)), liveT0 = performance.now(), liveTimer = 0;
      const liveCache = new Map();
      const clipFrame = (i, img) => { if (filter === 'none') return img; const key = i + ':' + filter; let m = liveCache.get(key); if (!m) liveCache.set(key, m = new Map());
        let c = m.get(img); if (!c) { c = document.createElement('canvas'); c.width = img.width; c.height = img.height; const cg = c.getContext('2d'); cg.drawImage(img, 0, 0); applyFilter(cg, c.width, c.height, filter); m.set(img, c); } return c; };
      const livePeriod = () => { let p = 0; pick.forEach((i, k) => { if (i != null && RC) p = Math.max(p, k * LAG + RC.dur(i)); }); return p + HOLD; };
      const liveT = () => ((performance.now() - liveT0) / 1000) % Math.max(1, livePeriod());
      // vẽ các ô: tl = thời điểm trên dòng thời gian live (null = ảnh tĩnh)
      function paintSlots(g, tl) {
        rects.forEach(([x, y, w, h], k) => { const i = pick[k]; if (i == null || !shots[i]) { g.fillStyle = '#2a2228'; g.fillRect(x, y, w, h); return; }
          let st = null; if (tl != null && RC) st = RC.at(i, tl - k * LAG);
          if (st && st.img) drawPlaced(g, clipFrame(i, st.img), x, y, w, h, tr[k]); else drawPlaced(g, filtered(i), x, y, w, h, tr[k]);
          if (st && st.flash > 0) { g.save(); g.fillStyle = `rgba(255,255,255,${(st.flash * 0.8).toFixed(3)})`; g.fillRect(x, y, w, h); g.restore(); } });
      }
      const liveLoop = () => { clearTimeout(liveTimer); if (!liveOn || !P.isConnected) return; if (RC) pick.forEach(i => { if (i != null && RC.clips[i] && !RC.clips[i].imgs) RC.ready(i); }); render(true); liveTimer = setTimeout(liveLoop, 1000 / 12); };
      const prepLive = async () => { if (!RC) return; await Promise.all([...new Set(pick.filter(i => i != null))].map(i => RC.ready(i))); liveLoop(); };
      function render(quick) {
        const g = out.getContext('2d'); g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        paintSlots(g, liveOn && !render.clean ? liveT() : null);
        if (frameImg.complete && frameImg.naturalWidth) { if (concept) for (let k = 0; k < 4; k++) g.drawImage(frameImg, (k % 2) * CARD.w, (k >> 1) * CARD.h, CARD.w, CARD.h); else g.drawImage(frameImg, 0, 0, W, H); }
        // viền ô đang chọn (chỉ trên màn hình — xuất file vẽ lại không viền)
        if (!render.clean) { const [x, y, w, h] = rects[cur]; g.save(); g.strokeStyle = 'rgba(233,201,143,.95)'; g.lineWidth = Math.max(3, W / 300); g.setLineDash([W / 60, W / 90]); g.strokeRect(x + 2, y + 2, w - 4, h - 4); g.restore(); }
        fit.value = String(tr[cur].s);
        if (quick) return;
        slotsEl.innerHTML = pick.map((p, k) => `<button class="${k === cur ? 'on' : ''}" data-k="${k}">Ô ${k + 1}<small>${p != null ? 'ảnh ' + (p + 1) : 'trống'}</small></button>`).join('');
        slotsEl.querySelectorAll('button').forEach(b => b.onclick = () => { cur = +b.dataset.k; render(); });
        thumbs.querySelectorAll('button').forEach((b, i) => { const ks = pick.map((p, k) => p === i ? k + 1 : 0).filter(Boolean); b.classList.toggle('used', ks.length > 0); b.querySelector('em')?.remove(); if (ks.length) b.insertAdjacentHTML('beforeend', `<em>${ks.join(',')}</em>`); });
        P.querySelectorAll('[data-f]').forEach(b => b.classList.toggle('on', b.dataset.f === filter));
      }
      const clean = fn => { render.clean = true; render(); try { fn(); } finally { render.clean = false; render(); } };
      // kéo để căn, lăn chuột để phóng (trong ô đang chạm)
      const toCanvas = e => { const r = out.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height, W / r.width]; };
      const slotAt = (x, y) => rects.findIndex(([rx, ry, rw, rh]) => x >= rx && x <= rx + rw && y >= ry && y <= ry + rh);
      let drag = null;
      out.onpointerdown = e => { const [x, y, k] = toCanvas(e), s = slotAt(x, y); if (s < 0) return; if (s !== cur) { cur = s; render(); }
        if (pick[s] == null) return; drag = {x, y, t: {...tr[s]}, k}; out.setPointerCapture(e.pointerId); out.style.cursor = 'grabbing'; };
      out.onpointermove = e => { if (!drag) return; const [x, y] = toCanvas(e), [, , w, h] = rects[cur], img = shots[pick[cur]];
        const s0 = Math.max(w / img.width, h / img.height) * tr[cur].s, ex = (img.width * s0 - w) / 2, ey = (img.height * s0 - h) / 2;
        tr[cur].x = ex > 0.5 ? Math.max(-1, Math.min(1, drag.t.x + (x - drag.x) / ex)) : 0; tr[cur].y = ey > 0.5 ? Math.max(-1, Math.min(1, drag.t.y + (y - drag.y) / ey)) : 0; draw(); sendPk(); };
      out.onpointerup = out.onpointercancel = () => { drag = null; out.style.cursor = 'grab'; };
      out.onwheel = e => { const [x, y] = toCanvas(e), s = slotAt(x, y); if (s < 0 || pick[s] == null) return; e.preventDefault(); if (s !== cur) { cur = s; render(); }
        tr[s].s = Math.max(1, Math.min(SMAX, tr[s].s * Math.exp(-e.deltaY * 0.0015))); draw(); sendPk(); };
      fit.oninput = () => { tr[cur].s = Math.max(1, Math.min(SMAX, +fit.value)); draw(); sendPk(); };
      P.querySelector('.rs').onclick = () => { tr[cur] = place0(); render(); sendPk(); };
      P.querySelectorAll('[data-f]').forEach(b => b.onclick = () => { filter = b.dataset.f; render(); sendPk(); });
      const stamp = () => 'vibelab-photobooth-' + new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
      const save = (blob, name) => { if (blob) savedAny = true; const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
      P.querySelector('.png').onclick = () => clean(() => out.toBlob(b => { save(b, stamp() + '.png'); toast('Đã lưu PNG', true); }, 'image/png'));
      P.querySelector('.pdf').onclick = () => clean(() => out.toBlob(async b => { const j = new Uint8Array(await b.arrayBuffer()); save(jpegToPdf(j, W, H), stamp() + '.pdf'); toast('Đã lưu PDF', true); }, 'image/jpeg', 0.93));
      P.querySelector('.again').onclick = () => { if (live()) rsend('again', {}); showShoot(); };
      P.querySelector('.leave').onclick = requestExit;
      const lb = P.querySelector('.livebt'), mp4 = P.querySelector('.mp4');
      if (!liveOn) { lb.style.display = 'none'; mp4.style.display = 'none'; }
      const lbPaint = () => lb.querySelectorAll('button').forEach(b => { const on = (b.dataset.l === '1') === liveOn; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); lbPaint();
      lb.onclick = e => { const b = e.target.closest('button'); if (!b || (b.dataset.l === '1') === liveOn) return; liveOn = !liveOn; lbPaint(); if (liveOn) { liveT0 = performance.now(); prepLive(); } else { clearTimeout(liveTimer); render(); } };
      // video dọc 9:16 (1080×1920, ~9 s, không tiếng): nền = bản in làm mờ, khung ở giữa, các ô chạy đoạn ghi lệch nhịp rồi dừng ở bản in hoàn chỉnh
      mp4.onclick = async () => {
        if (mp4.disabled) return; mp4.disabled = true; const label = mp4.textContent;
        try {
          await prepLive();
          const VW = 1080, VH = 1920, vc = document.createElement('canvas'); vc.width = VW; vc.height = VH; const vg = vc.getContext('2d');
          const pc = document.createElement('canvas'); pc.width = W; pc.height = H; const pg = pc.getContext('2d');
          const paintPrint = tl => { pg.clearRect(0, 0, W, H); pg.fillStyle = '#fff'; pg.fillRect(0, 0, W, H); paintSlots(pg, tl);
            if (frameImg.complete && frameImg.naturalWidth) { if (concept) for (let k = 0; k < 4; k++) pg.drawImage(frameImg, (k % 2) * CARD.w, (k >> 1) * CARD.h, CARD.w, CARD.h); else pg.drawImage(frameImg, 0, 0, W, H); } };
          paintPrint(null);
          const bg = document.createElement('canvas'); bg.width = VW; bg.height = VH; { const b = bg.getContext('2d'), k = Math.max(VW / W, VH / H); b.filter = 'blur(42px) saturate(1.1)'; b.drawImage(pc, (VW - W * k) / 2, (VH - H * k) / 2, W * k, H * k); b.filter = 'none'; b.fillStyle = 'rgba(14,10,16,.42)'; b.fillRect(0, 0, VW, VH); }
          const k = Math.min(VW * 0.9 / W, VH * 0.82 / H), fw = W * k, fh = H * k, fx = (VW - fw) / 2, fy = (VH - fh) / 2;
          const lead = 0.6, D = Math.max(8, Math.min(10, lead + livePeriod() - HOLD + 2.2));
          const drawV = t => { vg.drawImage(bg, 0, 0); const tl = t - lead; paintPrint(tl < 0 ? 0 : tl);
            const a = Math.min(1, t / 0.5), z = 0.965 + 0.035 * (1 - Math.pow(1 - Math.min(1, t / 0.9), 3));
            vg.save(); vg.globalAlpha = a; vg.shadowColor = 'rgba(0,0,0,.45)'; vg.shadowBlur = 50; vg.shadowOffsetY = 18;
            vg.translate(VW / 2, VH / 2); vg.scale(z, z); vg.drawImage(pc, -fw / 2, -fh / 2, fw, fh); vg.restore(); };
          const {blob, ext} = await recordCanvas(vc, drawV, D, p => { mp4.textContent = 'Đang tạo video ' + Math.round(p * 100) + '%'; });
          save(blob, stamp() + '.' + ext); toast(ext === 'mp4' ? 'Đã lưu video MP4' : 'Đã lưu video (WebM)', true);
        } catch (e) { console.warn('[pb] video', e); toast('Không tạo được video: ' + (e.message || e)); }
        finally { mp4.disabled = false; mp4.textContent = label; }
      };
      render();
      if (liveOn) prepLive();
    }

    // Bắt đầu từ bảng chọn khi đã ở trong studio → đổi chế độ/bối cảnh tại chỗ
    async function startSession(s) {
      s.cfg.curtain = bdOf(s.cfg.curtain).id; s.cfg.tints = {...cfg.tints, ...(s.cfg.tints && typeof s.cfg.tints === 'object' ? s.cfg.tints : {})};
      if (inStudio && studio) {
        session = s; const prevMode = studio.mode, prevMap = studio.map; Object.assign(cfg, s.cfg); setState('studio');
        const who = duo(s);
        goSid = null; dropPending();
        if (live()) { startHB(); clearUI(); const L = el('div', 'load fade', '<div class="serif" style="font-size:20px">…</div><div class="bar"><i style="width:4%"></i></div>'); ui.appendChild(L); ctx.send('ld', {p: 1}); await waitPeer(L); L.remove(); }
        phase = 'scene';
        if (prevMode === cfg.mode && (cfg.mode === 'photobooth' || prevMap === cfg.map) && studio.who.join() === who.join()) { if (cfg.mode === 'photobooth') applyCurtain(); showShoot(); return; }
        clearUI(); await enterScene(who, null, false); return;
      }
      return startFresh(s);
    }

    addEventListener('resize', () => { if (ui && ui._onResize) ui._onResize(); });
    addEventListener('keydown', e => { if (e.key !== 'Escape' || !open || shooting) return; if (inStudio) requestExit(); else closeBooth(); });

    // tải trước (ưu tiên thấp) các file nặng của studio vào cache khi game đã chạy ổn định → lần đầu mở booth không phải chờ tải mạng
    setTimeout(() => {
      const files = ['studio_chars.glb', 'studio_set.glb', 'studio_flow.json', 'studio_weights.json', 'studio_weights.bin', 'LazyRig_Data.json', 'LazyRig_Controls.json', 'LazyRig_ShapeDrivers.json', 'backdrops/glints.json', `backdrops/${cfg.curtain}.webp`, `backdrops/${cfg.curtain}_m.webp`];
      const get = f => fetch(A(f), {priority: 'low'}).then(r => r.arrayBuffer()).catch(() => {});
      // + texture HANA đã nướng (phần tĩnh của shader nhân vật / rèm / giấy)
      const go = () => files.reduce((p, f) => p.then(() => get(f)), Promise.resolve())
        .then(() => import('./photobooth/hana-lite.js')).then(m => [...new Set(Object.values(m.LITE).flatMap(L => [...L.files.pos, ...L.files.uv]))]
          .reduce((p, f) => p.then(() => get('lite/' + f)), Promise.resolve())).catch(() => {});
      (window.requestIdleCallback || (f => setTimeout(f, 1)))(go, {timeout: 8000});
    }, 15000);
    // ghim photobooth (đồ trang trí Giáng sinh) → mở booth mới (thay chế độ 📸 cũ)
    const prev = window.__vySpot;
    window.__vySpot = (id, d) => { if (id === 'photobooth' || id === 'PIN_photobooth') { setTimeout(openBooth, 700); return true; } return prev ? prev(id, d) : false; };
    window.__vyPhotobooth = {open: openBooth, close: closeBooth, sid: () => sidOf()};   // sid: UI Review Mode giả lập người kia 'sẵn sàng'
  },
};

