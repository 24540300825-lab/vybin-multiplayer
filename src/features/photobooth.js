// 📸 VIBE LAB PHOTOBOOTH — bấm ghim photobooth trước cửa booth trên sân thượng:
//   bảng kính (Concept BG 4 map / Photobooth khung + rèm · Một mình / Cặp đôi + mời người kia) → studio riêng (giấy cuộn → video intro → Bin/Vy vào)
//   → 6 kiểu × đếm ngược 10 giây (đổi dáng trực tiếp) → chọn ảnh vào ô khung + bộ lọc → xuất PNG / PDF → lượt mới hoặc rời booth.
// Cảnh studio: src/features/photobooth/studio.js (HANA + compositing). Đồng bộ cặp đôi qua ctx.send/ctx.on.
import {FRAMES, CARD, FILTERS, CSS, applyFilter, drawPlaced, jpegToPdf} from './photobooth/ui.js';

// TẠM THỜI (giai đoạn test): Concept BG luôn có cả Bin + Vy; nếu người kia không online thì bot tự đồng ý dáng đôi
const TEST_DUO = false;   // (đã thay bằng: chọn Cặp đôi khi người kia offline → tự có nhân vật kia + bot)
const SHOTS = 6, COUNT = /[?&]pbfast/.test(location.search) ? 1 : 5, INVITE_MS = 20000;
const MAPS = [{id: 'woodland', name: 'Woodland room'}, {id: 'emerald', name: 'Emerald arch'}, {id: 'ginger', name: 'Gingerbread room'}, {id: 'winter', name: 'Winter lounge'}];
// 8 biến thể rèm trong collection CURTAIN của file (id = tên object)
const CURT = [['CREAMY', '#efe2c8', 'Creamy'], ['CREAMY PINK - TINT', '#f2c9c4', 'Creamy pink'], ['PINK', '#e59a9a', 'Pink'], ['RED', '#a8242c', 'Red'], ['YELLOW', '#e6c179', 'Yellow'], ['PURPLE', '#a98cc8', 'Purple'], ['TEAL', '#3f8078', 'Teal'], ['COBAN', '#2c3a64', 'Coban']];
const NAME = {bin: 'Bin', vy: 'Vy'};
const A = p => 'assets/photobooth/' + p + '?v=pb17';
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const wait = ms => new Promise(r => setTimeout(r, ms));

export default {
  id: 'photobooth',
  init(ctx) {
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const me = ctx.slot || 'bin', them = ctx.other || (me === 'bin' ? 'vy' : 'bin');
    const cfg = {mode: ctx.store.get('mode', 'concept'), map: ctx.store.get('map', 'woodland'), frame: ctx.store.get('frame', 'grid_bow'), curtain: ctx.store.get('curtain', 'CREAMY'), who: 'solo'};
    if (!CURT.some(c => c[0] === cfg.curtain)) cfg.curtain = CURT[0][0];
    let ui = null, veil = null, studio = null, Studio = null, open = false, inStudio = false, hidden = [];
    let peer = {present: false, state: 'idle'}, pendingInvite = null, session = null;   // session: {couple, host, cfg}
    let shots = [], shooting = false, curPose = null, taps = {me: null, them: null}, shotAbort = false;
    // chụp online cặp đôi: hai máy tự tải + dựng studio, rồi CHỜ NHAU (rdy) mới vào cảnh → intro / dáng / đếm ngược chạy cùng lúc trên cả hai máy
    let peerRdy = null, peerLoad = 0, pickSync = null;
    const live = () => !!(session && session.couple && !session.bot);

    // ------------------------------------------------------------ hiện / ẩn
    function hideGame(on) {
      if (on) { hidden = [...document.body.children].filter(e => e !== ui && e !== veil && (!studio || e !== studio.layer) && !/^(SCRIPT|STYLE|LINK)$/.test(e.tagName)).map(e => [e, e.style.visibility]); hidden.forEach(([e]) => { e.style.visibility = 'hidden'; }); }
      else { hidden.forEach(([e, v]) => { e.style.visibility = v; }); hidden = []; }
    }
    function gameCanvas() { return (window.VY && window.VY.renderer && window.VY.renderer.domElement) || null; }
    function setState(s) { ctx.send('st', {s}); }
    function toast(t) { const x = el('div', 'glass toast fade', t); ui.appendChild(x); setTimeout(() => { x.classList.add('out'); setTimeout(() => x.remove(), 400); }, 2200); }
    function clearUI(keep = []) { [...ui.children].forEach(c => { if (!keep.includes(c)) c.remove(); }); }

    // ------------------------------------------------------------ mở từ ghim: "máy quay lướt tới booth" (zoom + blur khung game) → bảng kính
    async function openBooth() {
      if (open) return; open = true;
      ui = el('div'); ui.id = 'pbUI'; document.body.appendChild(ui);
      veil = el('div'); veil.id = 'pbVeil'; document.body.appendChild(veil);
      const cv = gameCanvas();
      if (cv) { cv.style.transition = 'transform 1.1s cubic-bezier(.6,0,.2,1), filter 1.1s'; cv.style.transformOrigin = '50% 42%'; cv.style.transform = 'scale(1.22)'; cv.style.filter = 'blur(3px) brightness(.85)'; }
      requestAnimationFrame(() => { veil.style.opacity = '1'; });
      hideGame(true); setState('panel');
      ensureStudio().then(s => s.warm(cfg.mode)).catch(() => {});   // chuẩn bị nền trong lúc chọn
      await wait(450); showPanel();
    }
    function closeBooth() {
      if (!open) return;
      const cv = gameCanvas(); if (cv) { cv.style.transform = ''; cv.style.filter = ''; setTimeout(() => { cv.style.transition = ''; }, 1200); }
      if (studio && inStudio) { studio.stop(); inStudio = false; }
      window.__vyHold = false; hideGame(false);
      if (veil) { veil.style.opacity = '0'; const v = veil; setTimeout(() => v.remove(), 800); veil = null; }
      if (ui) { ui.remove(); ui = null; }
      open = false; session = null; shooting = false; shotAbort = true; setState('idle');
    }

    // ------------------------------------------------------------ bảng kính chọn chế độ
    function showPanel() {
      clearUI(); shotAbort = true;
      const P = el('div', 'glass panel fade');
      P.innerHTML = `<button class="x" title="Rời booth">✕</button><h1 class="serif">VIBE LAB · PHOTOBOOTH</h1><div class="sub">STUDIO</div>
        <div class="lbl">Chế độ</div><div class="seg" data-g="mode"><button data-v="concept">Concept BG</button><button data-v="photobooth">Photobooth</button></div>
        <div class="opt"></div>
        <div class="lbl">Người chụp</div>
        <div class="row"><div class="seg" data-g="who" style="min-width:260px"><button data-v="solo">Một mình</button><button data-v="couple">Cặp đôi</button></div>
          <div class="peer"><i class="dot"></i><span class="pst"></span></div></div>
        <div class="foot"><span style="font-size:12px;opacity:.6">Mỗi lượt: 1 ${'bối cảnh'} · ${SHOTS} kiểu · đếm ngược ${COUNT}s</span><button class="btn pri go">Bắt đầu</button></div>`;
      ui.appendChild(P);
      const opt = P.querySelector('.opt'), go = P.querySelector('.go');
      const segs = () => P.querySelectorAll('.seg').forEach(s => s.querySelectorAll('button').forEach(b => b.classList.toggle('on', cfg[s.dataset.g] === b.dataset.v)));
      let built = null;   // dựng lại khối lựa chọn CHỈ khi đổi chế độ (trước đây mỗi lần bấm đều dựng lại → video nạp lại, chớp như tải lại trang)
      function drawOpt() {
        if (built === cfg.mode) { opt.querySelectorAll('.card').forEach(c => c.classList.toggle('on', c.dataset.m === cfg.map)); return; }
        built = cfg.mode;
        if (cfg.mode === 'concept') {
          opt.innerHTML = '<div class="lbl">Bối cảnh</div><div class="cards">' + MAPS.map(m => `<div class="card" data-m="${m.id}"><video muted loop playsinline preload="metadata" src="${A('video/' + m.id + '_idle.mp4')}#t=0.4"></video><span>${m.name}</span></div>`).join('') + '</div>';
          opt.querySelectorAll('.card').forEach(c => { c.classList.toggle('on', c.dataset.m === cfg.map); const v = c.querySelector('video');
            c.onmouseenter = () => { v.play().catch(() => {}); }; c.onmouseleave = () => v.pause();
            c.onclick = () => { cfg.map = c.dataset.m; ctx.store.set('map', cfg.map); drawOpt(); }; });
        } else {
          opt.innerHTML = '<div class="lbl">Photobooth</div><div style="font-size:13px;opacity:.75">Rèm và khung ảnh chọn ngay trong phòng chụp, trước khi bấm chụp.</div>';
        }
      }
      function drawPeer() {
        const d = P.querySelector('.dot'), s = P.querySelector('.pst');
        const busy = peer.present && (peer.state === 'studio' || peer.state === 'panel');
        d.className = 'dot' + (peer.present ? (busy ? ' busy' : ' on') : '');
        s.textContent = !peer.present ? NAME[them] + ' đang offline' : peer.state === 'studio' ? NAME[them] + ' đang chụp trong booth' : peer.state === 'panel' ? NAME[them] + ' đang ở booth' : NAME[them] + ' đang online';
        // giai đoạn test: chơi được mọi chế độ một mình — Cặp đôi khi người kia không online thì có NAME[them] tự động + bot đồng ý dáng
        const live = cfg.who === 'couple' && peer.present && peer.state !== 'studio';
        go.disabled = false; go.textContent = cfg.who === 'couple' ? (live ? 'Mời ' + NAME[them] : 'Bắt đầu · ' + NAME[them] + ' tự động') : 'Bắt đầu';
      }
      P.querySelectorAll('.seg button').forEach(b => b.onclick = () => { const g = b.parentNode.dataset.g; cfg[g] = b.dataset.v; if (g === 'mode') ctx.store.set('mode', cfg.mode); segs(); drawOpt(); drawPeer(); });
      P.querySelector('.x').onclick = closeBooth;
      go.onclick = () => { if (cfg.who === 'couple' && peer.present && peer.state !== 'studio') sendInvite(); else startSession({couple: cfg.who === 'couple', bot: cfg.who === 'couple', host: true, cfg: {...cfg}}); };
      segs(); drawOpt(); drawPeer(); ui._drawPeer = drawPeer;
    }

    // ------------------------------------------------------------ cặp đôi: mời / nhận lời (hết hạn sau 20 giây)
    function sendInvite() {
      const id = Math.random().toString(36).slice(2, 8);
      pendingInvite = {id, cfg: {...cfg, sid: id}, t: setTimeout(() => { if (pendingInvite && pendingInvite.id === id) { pendingInvite = null; toast('⌛ ' + NAME[them] + ' chưa trả lời — lời mời đã hết hạn'); } }, INVITE_MS)};
      ctx.send('inv', {id, cfg: pendingInvite.cfg});
      toast('Đã mời ' + NAME[them] + ' · chờ tối đa 20 giây');
    }
    ctx.on('inv', d => {
      if (inStudio && session) { ctx.send('dec', {id: d.id, busy: true}); return; }
      const host = ui || (() => { const u = el('div'); u.id = 'pbUI'; document.body.appendChild(u); return u; })();
      if (!ui) ui = host;
      const c = d.cfg, what = c.mode === 'concept' ? 'Concept · ' + (MAPS.find(m => m.id === c.map) || {}).name : 'Photobooth · ' + (FRAMES.find(f => f.id === c.frame) || {}).name;
      const box = el('div', 'glass inv fade', `<div style="flex:1"><div class="serif" style="font-size:15px">📸 ${NAME[them]} mời bạn chụp ảnh đôi</div><div style="font-size:12px;opacity:.7;margin-top:3px">${what}</div></div>
        <button class="btn no">Để sau</button><button class="btn pri yes">Vào booth</button><div class="t"><i style="animation-duration:${INVITE_MS}ms"></i></div>`);
      host.appendChild(box);
      const done = () => { box.classList.add('out'); setTimeout(() => { box.remove(); if (!open && ui && !ui.children.length) { ui.remove(); ui = null; } }, 400); };
      const to = setTimeout(done, INVITE_MS);
      box.querySelector('.no').onclick = () => { clearTimeout(to); ctx.send('dec', {id: d.id}); done(); };
      box.querySelector('.yes').onclick = async () => {
        clearTimeout(to); done(); ctx.send('acc', {id: d.id});
        if (!open) { await openBoothSilently(); }
        startSession({couple: true, host: false, cfg: d.cfg});
      };
    });
    async function openBoothSilently() {
      if (ui && !open) { ui.remove(); ui = null; }
      open = true; ui = el('div'); ui.id = 'pbUI'; document.body.appendChild(ui);
      veil = el('div'); veil.id = 'pbVeil'; document.body.appendChild(veil); hideGame(true);
      if (window.__vyGoBooth) try { window.__vyGoBooth(); } catch (e) {}
    }
    ctx.on('acc', d => { if (pendingInvite && pendingInvite.id === d.id) { clearTimeout(pendingInvite.t); const c = pendingInvite.cfg; pendingInvite = null; startSession({couple: true, host: true, cfg: c}); } });
    ctx.on('dec', d => { if (pendingInvite && pendingInvite.id === d.id) { clearTimeout(pendingInvite.t); pendingInvite = null; if (ui) toast(d.busy ? NAME[them] + ' đang bận chụp' : NAME[them] + ' để lần sau nha'); } });
    ctx.on('st', d => { peer.state = d.s; if (ui && ui._drawPeer) ui._drawPeer(); });
    ctx.on('rdy', d => { peerRdy = d.sid; if (ui && ui._drawWait) ui._drawWait(); });
    ctx.on('ld', d => { peerLoad = d.p; if (ui && ui._drawWait) ui._drawWait(); });
    ctx.on('pk', d => { if (live() && pickSync) pickSync(d); });
    ctx.onPeer(p => { peer.present = !!(p && p.present); if (!peer.present) peer.state = 'idle'; else setState(inStudio ? 'studio' : open ? 'panel' : 'idle'); if (ui && ui._drawPeer) ui._drawPeer();
      if (!peer.present && session && session.couple) { toast(NAME[them] + ' đã rời đi'); session.couple = false; } });

    // ------------------------------------------------------------ studio
    function duo(s) {
      if (TEST_DUO && !s.couple && s.cfg.mode === 'concept') { s.couple = true; s.bot = true; }
      if (s.couple && !peer.present) s.bot = true;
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
      const st = new Studio({assetUrl: u => u + '?v=pb17'}); window.__pbStudio = st;
      await st.load(p => { loadP = p; loadCbs.forEach(f => f(p)); });
      studio = st; return st;
    }
    async function startFresh(s) {
      session = s; Object.assign(cfg, s.cfg); setState('studio');
      const who = duo(s);
      clearUI();
      const L = el('div', 'load fade', '<div class="serif" style="font-size:20px">Đang dựng studio…</div><div class="bar"><i style="width:4%"></i></div>');
      ui.appendChild(L);
      let lastLd = 0; const sendLd = p => { if (live() && performance.now() - lastLd > 600) { lastLd = performance.now(); ctx.send('ld', {p}); } };
      try { await ensureStudio(p => { L.querySelector('i').style.width = Math.round(6 + p * 54) + '%'; sendLd(p * 0.6); }); loadCbs.clear(); }
      catch (e) { console.error('[photobooth]', e); L.innerHTML = '<div>Không tải được studio 😢</div><div style="font-size:11px;opacity:.6;margin:6px 0;max-width:520px">' + String(e && (e.message + ' · ' + String(e.stack || '').split('\n').slice(0, 2).join(' · ')) || e).replace(/</g, '&lt;').slice(0, 300) + '</div><button class="btn">Đóng</button>'; L.querySelector('button').onclick = closeBooth; return; }
      studio.onLost = () => { if (!ui) return; clearUI(); const E = el('div', 'load fade', '<div class="serif" style="font-size:18px">Card đồ hoạ vừa reset — studio tạm đóng</div><button class="btn">Quay lại game</button>'); ui.appendChild(E); E.querySelector('button').onclick = () => { closeBooth(); studio = null; studioP = null; }; };
      L.querySelector('.serif').textContent = 'Đang chuẩn bị chất liệu…';
      // chỉ biên dịch shader cho cảnh sắp vào (nhân vật + nền của chế độ này)
      await studio.warm(cfg.mode, k => { L.querySelector('i').style.width = Math.round(60 + k * 40) + '%'; sendLd(0.6 + k * 0.4); });
      if (live()) ctx.send('ld', {p: 1});
      await waitPeer(L);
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
      const sid = session.cfg.sid || 'x';
      ctx.send('rdy', {sid});
      if (peerRdy === sid) return;
      const draw = () => { if (!L || !L.isConnected) return; L.querySelector('.serif').textContent = 'Đang chờ ' + NAME[them] + ' vào studio…';
        L.querySelector('i').style.width = Math.round(100 * Math.max(0.04, peerLoad)) + '%'; };
      ui._drawWait = draw; draw();
      const t0 = performance.now();
      await new Promise(res => { const iv = setInterval(() => {
        if (peerRdy === sid || !session || !live() || performance.now() - t0 > 120000) { clearInterval(iv); res(); return; }
        if ((performance.now() - t0) % 3000 < 260) ctx.send('rdy', {sid});   // gửi lại phòng khi tin nhắn đầu bị lỡ
      }, 250); });
      ui._drawWait = null;
      if (peerRdy === sid) ctx.send('rdy', {sid});
    }
    // vào bối cảnh
    //  concept: đen → giấy cuộn ra (video đứng frame 0) → video intro → hết intro: idle + nhân vật vào (đôi lần đầu = INTRO, còn lại RUNIN / bản SHOOTALONE) → khung ngắm (từ full màn hình)
    //  photobooth: rèm có sẵn → nhân vật chạy vào → khung ngắm
    async function enterScene(who, black, first) {
      const concept = cfg.mode === 'concept';
      if (studio.who.length) { await studio.runOut(); }
      await studio.warm(cfg.mode);   // đổi chế độ lần đầu: biên dịch nền chế độ mới (lúc nhân vật đã chạy ra, màn hình đứng yên)
      studio.setChars([]); studio.setFullFrame();
      studio.setMode(cfg.mode, {map: cfg.map, curtain: cfg.curtain});
      if (concept) await studio.prepBackground(cfg.map);          // lớp giấy mới: cuộn tròn + video đứng ở frame đầu (đè lên lớp cũ nếu có)
      if (black) { await wait(250); black.style.opacity = '0'; setTimeout(() => black.remove(), 900); await wait(950); }   // hiện hẳn rồi mới cuộn
      if (concept) await studio.playBackground(cfg.map);        // cuộn hết → intro video → (hết intro) idle
      else await wait(300);
      // intro đôi lần đầu: cả concept lẫn photobooth (cùng cơ chế), camera phối cảnh UnrollCam để thấy không gian
      await studio.runIn({who, intro: first && who.length === 2});   // bật hiện nhân vật sau khi frame đầu của clip chạy vào đã áp
      if (!concept) studio.camFocus();   // photobooth: chuyển mượt (dolly → trực giao) sang camera chụp hợp nhất
      curPose = null; taps = {me: null, them: null};
      showShoot();
    }
    // đổi map (concept): khung về full màn hình → nhân vật chạy ra → lớp giấy mới cuộn đè lên lớp cũ (idle cũ vẫn chạy bên dưới) → intro → chạy vào → khung
    async function changeScene() {
      const pp = ui && ui.querySelector('.pp');
      if (pp) { Object.assign(pp.style, {left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px'}); }
      [...ui.children].forEach(c => { if (c !== pp) c.remove(); });
      await wait(700);   // khung ngắm giữ ở full màn hình (không tắt) trong lúc nhân vật chạy ra / giấy mới cuộn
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
      clearUI(); shotAbort = false; shots = []; ui.classList.add('live');
      const pp = el('div', 'pp', '<i></i><i></i><i></i><i></i>'); ui.appendChild(pp);
      Object.assign(pp.style, {transition: 'none', left: '0px', top: '0px', width: innerWidth + 'px', height: innerHeight + 'px'});   // khung ngắm luôn bắt đầu full màn hình
      void pp.offsetWidth; pp.style.transition = '';
      syncView(pp);   // camera bám theo khung đang hiển thị: trong khung luôn = đúng ảnh chụp
      const flash = el('div', 'flash'); ui.appendChild(flash);
      const concept = cfg.mode === 'concept';
      // ---- thanh trên
      const bar = el('div', 'tbar fade');
      bar.innerHTML = `<button class="glass chip exit" title="Rời studio"><svg viewBox="0 0 24 24"><path d="M15 6l-6 6 6 6"/></svg><span>Rời studio</span></button>
        <div class="glass chip title"><span class="serif">${concept ? (MAPS.find(m => m.id === cfg.map) || {}).name : 'Photobooth'}</span>${live() ? `<span class="with"><i class="dot on"></i>cùng ${NAME[them]}</span>` : ''}<div class="shots">${'<b></b>'.repeat(SHOTS)}</div></div>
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
        left.innerHTML = `<div class="glass sw v">${CURT.map(([id, c, n]) => `<button data-c="${id}" title="${n}" style="--c:${c}"></button>`).join('')}</div>
          <button class="glass frbtn" title="Khung ảnh"><img alt=""><span>Khung</span></button>`;
        const paint = () => { left.querySelectorAll('.sw button').forEach(b => b.classList.toggle('on', b.dataset.c === cfg.curtain)); left.querySelector('.frbtn img').src = A('frames/' + cfg.frame + '.png'); };
        left.querySelectorAll('.sw button').forEach(b => b.onclick = () => { if (shooting) return; cfg.curtain = b.dataset.c; ctx.store.set('curtain', cfg.curtain); studio.setCurtain(cfg.curtain); if (session.couple) ctx.send('scene', {curtain: cfg.curtain, mode: cfg.mode}); paint(); });
        left.querySelector('.frbtn').onclick = () => {
          if (shooting) return; let pop = ui.querySelector('.frpop'); if (pop) { pop.remove(); return; }
          pop = el('div', 'glass frpop fade', list().map(f => `<button data-f="${f.id}" class="${f.id === cfg.frame ? 'on' : ''}" title="${f.name} · ${f.slots.length} ô"><img src="${A('frames/' + f.id + '.png')}"></button>`).join(''));
          ui.appendChild(pop);
          pop.querySelectorAll('button').forEach(b => b.onclick = () => { cfg.frame = b.dataset.f; ctx.store.set('frame', cfg.frame); if (session.couple) ctx.send('scene', {frame: cfg.frame, mode: cfg.mode}); pop.remove(); paint(); });
        };
        paint(); ui._drawPbo = paint;
      }
      const tray = el('div', 'tray'); ui.appendChild(tray);
      // ---- phải: thu phóng dọc (giới hạn theo khung giấy / rèm)
      const zm = el('div', 'glass zoom fade', '<span>+</span><input type="range" min="0" max="1000" step="1" orient="vertical"><span>−</span>'); ui.appendChild(zm);
      const zr = zm.querySelector('input');
      const zPaint = () => { const [a, b] = studio.zoomRange(); zr.value = String(Math.round((studio.zoom - a) / Math.max(1e-6, b - a) * 1000)); zm.classList.toggle('busy', b - a < 1e-3); };
      zr.oninput = () => { const [a, b] = studio.zoomRange(); const z = studio.setZoom(a + (b - a) * (+zr.value / 1000)); if (session.couple) ctx.send('zoom', {z}); };
      zPaint(); ui._zoomPaint = zPaint;
      // ---- dưới: dáng + nút chụp
      const kind = session.couple ? 'couple' : me, plist = studio.poses(kind);
      const dock = el('div', 'glass dock fade', `<div class="poses">${plist.map((n, i) => `<button class="pose" data-n="${n}" style="--mc:var(--${me});--tc:var(--${them})"><img src="${A('poses/' + kind + '_' + n + '.webp')}" alt="" draggable="false"><small>${i + 1}</small></button>`).join('')}</div>
        <button class="shoot" title="Chụp ${SHOTS} kiểu"><i></i><span>${SHOTS}</span></button>`);
      ui.appendChild(dock);
      if (live()) dock.insertAdjacentHTML('afterbegin', `<div class="duohint">Cả hai chạm cùng 1 dáng để đổi dáng · ai bấm chụp cũng chụp chung</div>`);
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
        if (session.bot) { taps.me = n; taps.them = null; paintPoses(); setTimeout(() => { if (taps.me !== n) return; taps.them = n; paintPoses(); setTimeout(() => { if (taps.me === n) doPose('couple', n); }, 160); }, 200); return; }
        taps.me = taps.me === n ? null : n; ctx.send('tap', {n: taps.me});
        if (taps.me && taps.me === taps.them) { ctx.send('pose', {n}); doPose('couple', n); }
        paintPoses();
      });
      const shootBtn = dock.querySelector('.shoot');
      shootBtn.onclick = () => { if (shooting) return; if (session.couple) ctx.send('shoot', {}); runShots(); };
      ui._runShots = runShots;
      async function runShots() {
        if (shooting) return; shooting = true; ui.classList.add('shooting'); shootBtn.disabled = true; exitB.disabled = true;
        ui.querySelectorAll('.strip,.frpop').forEach(x => x.remove());
        for (si = 0; si < SHOTS; si++) {
          frameTo(si);
          for (let c = COUNT; c > 0; c--) { if (shotAbort || !ui) { shooting = false; return; } cd.innerHTML = `<div>${c}</div>`; shootBtn.querySelector('span').textContent = c; await wait(1000); }
          cd.innerHTML = '';
          const cv = studio.capture(1600, 1);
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
      if (session.couple) ctx.send('scene', {...d, mode: cfg.mode, map: cfg.map});
      shotAbort = true; changeScene();
    }
    // ------------------------------------------------------------ rời studio: một mình = rời ngay; cặp đôi = người kia phải đồng ý. Đang chụp thì không rời được.
    let exitReq = null;
    function requestExit() {
      if (shooting) return;
      if (!session || !session.couple || session.bot || !peer.present) { leaveStudio(); return; }
      if (exitReq) return;
      const id = Math.random().toString(36).slice(2, 8); exitReq = id;
      ctx.send('exitReq', {id}); toast('Đang chờ ' + NAME[them] + ' đồng ý rời studio…');
      setTimeout(() => { if (exitReq === id) { exitReq = null; toast(NAME[them] + ' chưa trả lời — vẫn ở lại studio'); } }, 15000);
    }
    function leaveStudio() { if (session && session.couple) ctx.send('exitGo', {}); closeBooth(); }
    ctx.on('exitReq', d => {
      if (!ui || !inStudio) { ctx.send('exitAns', {id: d.id, ok: true}); return; }
      ui.querySelector('.ask')?.remove();
      const box = el('div', 'glass ask fade', `<div class="q"><b>${NAME[them]}</b> muốn rời studio</div><button class="btn no">Ở lại</button><button class="btn pri yes">Rời cùng</button><div class="t"><i style="animation-duration:15000ms"></i></div>`);
      ui.appendChild(box);
      const done = ok => { box.remove(); ctx.send('exitAns', {id: d.id, ok}); if (ok) closeBooth(); };
      const to = setTimeout(() => done(false), 15000);
      box.querySelector('.no').onclick = () => { clearTimeout(to); done(false); };
      box.querySelector('.yes').onclick = () => { clearTimeout(to); done(true); };
    });
    ctx.on('exitAns', d => { if (exitReq !== d.id) return; exitReq = null; if (d.ok) closeBooth(); else toast(NAME[them] + ' muốn chụp thêm — ở lại studio'); });
    ctx.on('exitGo', () => { if (open) closeBooth(); });
    function doPose(kind, n) {
      if (!studio) return;
      curPose = n; taps = {me: null, them: null};
      studio.pose(kind, n);
      if (ui && ui._paintPoses) ui._paintPoses();
      if (ui && ui._zoomPaint) setTimeout(() => ui._zoomPaint && ui._zoomPaint(), 50);   // giới hạn zoom theo camera của dáng
    }
    ctx.on('tap', d => { if (!session || !session.couple) return; taps.them = d.n; if (taps.them && taps.them === taps.me) { ctx.send('pose', {n: d.n}); doPose('couple', d.n); } if (ui && ui._paintPoses) ui._paintPoses(); });
    ctx.on('pose', d => { if (session && session.couple && curPose !== d.n) doPose('couple', d.n); });
    ctx.on('zoom', d => { if (session && session.couple && studio) { studio.setZoom(d.z); if (ui && ui._zoomPaint) ui._zoomPaint(); } });
    ctx.on('shoot', () => { if (session && session.couple && ui && ui._runShots && !shooting) ui._runShots(); });
    ctx.on('again', () => { if (session && session.couple && inStudio && !shooting) showShoot(); });
    ctx.on('scene', d => { if (session && session.couple && inStudio) { Object.assign(cfg, d); if (studio.mode === cfg.mode && cfg.mode === 'photobooth') { studio.setCurtain(cfg.curtain); if (ui && ui._drawPbo) ui._drawPbo(); } else { shotAbort = true; changeScene(); } } });

    // ------------------------------------------------------------ chọn ảnh vào ô + lọc + xuất
    function showPick() {
      clearUI(); studio.setFullFrame();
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
        if (now - pkT > 160) go(); else { clearTimeout(pkLate); pkLate = setTimeout(go, 170 - (now - pkT)); } };
      pickSync = d => { if (!P.isConnected) return; if (Array.isArray(d.pick) && d.pick.length === nSlots) d.pick.forEach((v, k) => { pick[k] = v != null && v < shots.length ? v : null; });
        if (Array.isArray(d.tr) && d.tr.length === nSlots) d.tr.forEach((t, k) => { tr[k] = {s: +t.s || 1, x: +t.x || 0, y: +t.y || 0}; });
        if (d.filter && FILTERS.some(f => f.id === d.filter)) filter = d.filter; render(); };
      const P = el('div', 'pick fade', `<div class="prev"><div class="stage"></div><div class="hint">Kéo để căn · cuộn để phóng</div></div>
        <aside class="glass col">
          <header><h1 class="serif">Chọn ảnh</h1><p>${live() ? 'Chọn chung với ' + NAME[them] + ' — ai chỉnh cũng thấy ngay' : 'Chọn ô rồi chạm ảnh để đặt vào'}</p></header>
          <section><div class="lbl">Ô trong khung</div><div class="slots"></div></section>
          <section class="grow"><div class="lbl">Ảnh đã chụp</div><div class="thumbs"></div></section>
          <section><div class="lbl">Phóng ảnh trong ô</div><div class="fit"><input type="range" min="1" max="${SMAX}" step="0.01" value="1"><button class="btn rs" title="Căn lại">↺</button></div></section>
          <section><div class="lbl">Bộ lọc</div><div class="chips">${FILTERS.map(f => `<button data-f="${f.id}">${f.name}</button>`).join('')}</div></section>
          <footer><div class="dl"><button class="btn png">⬇ PNG</button><button class="btn pdf">⬇ PDF</button></div>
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
      function render(quick) {
        const g = out.getContext('2d'); g.clearRect(0, 0, W, H); g.fillStyle = '#fff'; g.fillRect(0, 0, W, H);
        rects.forEach(([x, y, w, h], k) => { const i = pick[k]; if (i == null || !shots[i]) { g.fillStyle = '#2a2228'; g.fillRect(x, y, w, h); return; } drawPlaced(g, filtered(i), x, y, w, h, tr[k]); });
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
      const save = (blob, name) => { const u = URL.createObjectURL(blob), a = document.createElement('a'); a.href = u; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 4000); };
      P.querySelector('.png').onclick = () => clean(() => out.toBlob(b => { save(b, stamp() + '.png'); toast('Đã lưu PNG ✨'); }, 'image/png'));
      P.querySelector('.pdf').onclick = () => clean(() => out.toBlob(async b => { const j = new Uint8Array(await b.arrayBuffer()); save(jpegToPdf(j, W, H), stamp() + '.pdf'); toast('Đã lưu PDF ✨'); }, 'image/jpeg', 0.93));
      P.querySelector('.again').onclick = () => { if (session && session.couple) ctx.send('again', {}); showShoot(); };
      P.querySelector('.leave').onclick = requestExit;
      render();
    }

    // Bắt đầu từ bảng chọn khi đã ở trong studio → đổi chế độ/bối cảnh tại chỗ
    async function startSession(s) {
      if (inStudio && studio) {
        session = s; const prevMode = studio.mode, prevMap = studio.map; Object.assign(cfg, s.cfg); setState('studio');
        const who = duo(s);
        if (live()) { clearUI(); const L = el('div', 'load fade', '<div class="serif" style="font-size:20px">…</div><div class="bar"><i style="width:4%"></i></div>'); ui.appendChild(L); ctx.send('ld', {p: 1}); await waitPeer(L); L.remove(); }
        if (prevMode === cfg.mode && (cfg.mode === 'photobooth' || prevMap === cfg.map) && studio.who.join() === who.join()) { if (cfg.mode === 'photobooth') studio.setCurtain(cfg.curtain); showShoot(); return; }
        clearUI(); await enterScene(who, null, false); return;
      }
      return startFresh(s);
    }

    addEventListener('resize', () => { if (ui && ui._onResize) ui._onResize(); });
    addEventListener('keydown', e => { if (e.key !== 'Escape' || !open || shooting) return; if (inStudio) requestExit(); else closeBooth(); });

    // tải trước (ưu tiên thấp) các file nặng của studio vào cache khi game đã chạy ổn định → lần đầu mở booth không phải chờ tải mạng
    setTimeout(() => {
      const files = ['studio_chars.glb', 'studio_set.glb', 'studio_flow.json', 'studio_weights.json', 'studio_weights.bin', 'LazyRig_Data.json', 'LazyRig_Controls.json', 'LazyRig_ShapeDrivers.json'];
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
    window.__vyPhotobooth = {open: openBooth, close: closeBooth};
  },
};
