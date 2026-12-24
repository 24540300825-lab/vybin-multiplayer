// UI REVIEW MODE — bảng điều khiển cho designer / QA (phím F8). Chỉ được nạp khi CONFIG.review (preview + ?review=1), xem src/config.js.
// Mọi nút gọi CHÍNH giao diện thật của game (progress-ui, quests-ui, photobooth, xmas-ride…) — không có bản UI giả.
// Dữ liệu: máy chủ giả lập trong trình duyệt (dev/review-backend.js) → không đụng tài khoản, tiến trình hay slot phòng thật.
import {CONFIG} from '../config.js';
import {MAP_LIST, mapOpen} from '../maps.js';
import {Notify} from '../ui/notify.js';
import {PROTO, APP_VERSION} from '../version.js';

const $ = id => document.getElementById(id);
const NAME = {bin: 'Bin', vy: 'Vy'};
const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const docs = () => { const d = [document]; try { if (parent !== window && parent.document) d.push(parent.document); } catch (e) {} return d; };

const CSS = `
#rvBadge{position:fixed;left:50%;bottom:6px;transform:translateX(-50%);z-index:2147483000;pointer-events:auto;cursor:pointer;display:flex;gap:6px;align-items:center;
  font:600 10px/16px Inter,system-ui,sans-serif;letter-spacing:.08em;color:#123236;background:#E7C889;border-radius:999px;padding:2px 10px;box-shadow:0 2px 10px rgba(0,0,0,.25)}
#rvBadge kbd{font:inherit;background:rgba(18,50,54,.14);border-radius:4px;padding:0 4px}
#rvFps{position:fixed;left:8px;bottom:8px;z-index:2147483000;pointer-events:none;font:500 11px/16px ui-monospace,Menlo,Consolas,monospace;color:#F4F7F3;
  background:rgba(18,50,54,.82);border-radius:6px;padding:4px 8px;font-variant-numeric:tabular-nums;white-space:pre}
#rvFps .bad{color:#F1A8A4}#rvFps .ok{color:#B9E7D8}
#rvP{position:fixed;right:12px;top:68px;bottom:12px;width:332px;z-index:2147483001;display:flex;flex-direction:column;color:#F4F7F3;
  background:rgba(13,38,40,.94);border:1px solid rgba(244,247,243,.12);border-radius:12px;box-shadow:0 18px 50px rgba(0,0,0,.45);
  font:400 12px/18px Inter,system-ui,sans-serif;-webkit-backdrop-filter:blur(10px);backdrop-filter:blur(10px);overflow:hidden}
#rvP[hidden],#rvBadge[hidden],#rvFps[hidden]{display:none!important}
#rvP .h{display:flex;align-items:center;gap:8px;padding:10px 12px 8px;border-bottom:1px solid rgba(244,247,243,.08)}
#rvP .h b{font:600 16px/20px 'Bricolage Grotesque',Inter,sans-serif;letter-spacing:.04em;text-transform:uppercase}
#rvP .h small{color:rgba(244,247,243,.6)}#rvP .h .sp{flex:1}
#rvP .x{background:none;border:0;color:inherit;font-size:16px;cursor:pointer;padding:2px 6px;border-radius:6px}#rvP .x:hover{background:rgba(244,247,243,.08)}
#rvP .tabs{display:flex;flex-wrap:wrap;gap:4px;padding:8px 10px;border-bottom:1px solid rgba(244,247,243,.08)}
#rvP .tabs button{all:unset;cursor:pointer;padding:3px 9px;border-radius:999px;font:500 11px/18px Inter,sans-serif;color:rgba(244,247,243,.72);background:rgba(244,247,243,.06)}
#rvP .tabs button.on{background:#B9E7D8;color:#123236}
#rvP .q{padding:8px 10px 0}#rvP .q input{width:100%;box-sizing:border-box;height:30px;padding:0 10px;border-radius:4px;border:1px solid rgba(244,247,243,.16);background:rgba(6,22,24,.5);color:#F4F7F3;font:400 12px/18px Inter,sans-serif}#rvP .q input:focus{outline:2px solid #B9E7D8;outline-offset:1px}
#rvP .b{flex:1;overflow:auto;padding:6px 10px 14px}
#rvP h4{margin:12px 0 6px;font:600 11px/16px Inter,sans-serif;letter-spacing:.08em;text-transform:uppercase;color:#E7C889}
#rvP .g{display:grid;grid-template-columns:1fr 1fr;gap:5px}
#rvP .g.c3{grid-template-columns:1fr 1fr 1fr}#rvP .g.c4{grid-template-columns:repeat(4,1fr)}#rvP .g.c1{grid-template-columns:1fr}
#rvP .g button{all:unset;box-sizing:border-box;cursor:pointer;padding:6px 8px;border-radius:7px;background:rgba(244,247,243,.07);border:1px solid rgba(244,247,243,.06);
  font:500 11.5px/16px Inter,sans-serif;color:#F4F7F3;text-align:left;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#rvP .g button:hover{background:rgba(244,247,243,.14)}#rvP .g button:active{transform:translateY(1px)}
#rvP .g button.on{background:#B9E7D8;color:#123236;border-color:#B9E7D8}
#rvP .g button.warn{border-color:rgba(241,168,164,.5)}
#rvP .g button[disabled]{opacity:.4;cursor:default}
#rvP p.n{margin:4px 0 2px;color:rgba(244,247,243,.6);font-size:11px;line-height:16px}
#rvP .st{font:500 11px/16px Inter,sans-serif;color:#B9E7D8;margin-top:6px}
#rvP .f{padding:8px 10px;border-top:1px solid rgba(244,247,243,.08);color:rgba(244,247,243,.55);font-size:10.5px;line-height:15px}
`;

export function mountReview({api, sess, slot, mapId, SH}) {
  const RV = sess && sess.sb && sess.sb.__review; if (!RV) { console.warn('[review] không có máy chủ giả lập'); return; }
  const other = slot === 'bin' ? 'vy' : 'bin';
  const toast = m => { try { (window.__vyToast || (SH && SH.toast) || (() => {}))(m); } catch (e) {} };
  const top = () => window.top || window;
  // ---------- chuyển nhân vật / đặt lại ----------
  const go = (mut) => { const W = top(), u = new URL(W.location.href); mut(u); u.searchParams.delete('g'); u.searchParams.delete('m'); W.location.href = u.toString(); };
  const switchChar = to => { to = to === 'bin' || to === 'vy' ? to : other; RV.choose(to); go(u => u.searchParams.set('as', to)); };
  const resetAll = () => { if (!confirm('Đặt lại toàn bộ dữ liệu thử (tiến trình, túi đồ, nhiệm vụ, cài đặt của phiên review)? Dữ liệu người chơi thật không bị ảnh hưởng.')) return; try { localStorage.clear(); sessionStorage.clear(); } catch (e) {} RV.reset(); go(u => u.searchParams.delete('as')); };
  window.__VL_REVIEW = {switchChar, reset: resetAll};

  const st = document.createElement('style'); st.id = 'rvCss'; st.textContent = CSS; document.head.appendChild(st);
  const badge = document.createElement('div'); badge.id = 'rvBadge'; badge.title = 'UI Review Mode — dữ liệu thử, không phải tài khoản thật. Bấm hoặc F8 để mở bảng.';
  badge.innerHTML = 'REVIEW · SANDBOX · ' + NAME[slot].toUpperCase() + ' <kbd>F8</kbd>'; document.body.appendChild(badge);
  const P = document.createElement('div'); P.id = 'rvP'; P.hidden = true; P.setAttribute('role', 'dialog'); P.setAttribute('aria-label', 'UI Review'); document.body.appendChild(P);
  const fpsEl = document.createElement('div'); fpsEl.id = 'rvFps'; fpsEl.hidden = true; document.body.appendChild(fpsEl);

  const S = (() => { try { return JSON.parse(sessionStorage.getItem('rvUi') || '{}'); } catch (e) { return {}; } })();
  S.tab ||= 'screens'; S.speed ||= 1; S.reply ||= 'yes';
  const saveS = () => { try { sessionStorage.setItem('rvUi', JSON.stringify(S)); } catch (e) {} };
  let hiddenAll = !!S.hiddenAll;
  const paintVis = () => { badge.hidden = hiddenAll; fpsEl.hidden = hiddenAll || !S.fps; P.hidden = hiddenAll || !S.open; };
  const setOpen = v => { S.open = v; hiddenAll = false; S.hiddenAll = false; saveS(); paintVis(); if (v) render(); };
  badge.onclick = () => setOpen(true);
  addEventListener('keydown', e => {
    if (e.code !== 'F8') return; e.preventDefault(); e.stopPropagation();
    if (hiddenAll) { hiddenAll = false; S.hiddenAll = false; S.open = true; saveS(); paintVis(); render(); } else setOpen(!S.open);
  }, true);
  try { parent !== window && parent.addEventListener('keydown', e => { if (e.code === 'F8') { e.preventDefault(); setOpen(!S.open); } }, true); } catch (e) {}

  // =========================================================== HÀNH ĐỘNG
  const prog = () => window.VYPROG;
  const refresh = () => prog() && prog().refresh();
  const Q = () => window.__vyQuests;
  const click = id => { const b = $(id); if (b) { b.click(); return true; } toast('Chưa có nút ' + id + ' trên màn hình này'); return false; };
  const closeModals = () => { document.querySelectorAll('.modal.on').forEach(m => m.classList.remove('on')); };

  // --- loading: phát lại màn loading thật (cùng phần tử #load) với tiến độ chạy theo các bước khởi động thật ---
  let loadBusy = false;
  async function replayLoading() {
    if (loadBusy) return; loadBusy = true;
    const L = $('load'); if (!L) { loadBusy = false; return; }
    L.classList.remove('out', 'black', 'pick'); L.style.display = ''; const img = $('lbg'); img && img.classList.add('ok');
    const set = (p, t) => { $('lb') && ($('lb').style.width = p + '%'); $('lpct') && ($('lpct').textContent = Math.round(p) + '%'); if (t && $('lmsg')) $('lmsg').textContent = t; };
    const steps = [[5, 'Đang kết nối phòng "review"...'], [10, 'Đang tải bản đồ & nhân vật ' + slot.toUpperCase() + '...'], [70, ''], [75, 'Dựng cảnh...'], [88, 'Biên dịch shader...'], [100, 'Xong!']];
    let p = 0, t0 = performance.now();
    await new Promise(res => { const f = now => { const k = Math.min(1, (now - t0) * S.speed / 3400); p = k * 100; let msg = ''; for (const [q, m] of steps) if (p >= q && m) msg = m; set(p, msg); if (k < 1) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
    await sleep(260 / S.speed); L.classList.add('black'); await sleep(280 / S.speed); L.classList.add('out'); await sleep(450 / S.speed); L.style.display = 'none'; loadBusy = false;
  }
  // --- màn đăng nhập / chọn nhân vật: dựng lại đúng component, trên nền loading ---
  let closePre = null;
  async function showOver() { const L = $('load'); L.classList.remove('out', 'black'); L.style.display = ''; $('lbg') && $('lbg').classList.add('ok'); }
  function hideOver() { const L = $('load'); if (closePre) { try { closePre(); } catch (e) {} closePre = null; } L.classList.remove('pick'); ['login', 'pick'].forEach(id => { const n = $(id); if (n) n.remove(); }); L.classList.add('out'); setTimeout(() => { L.style.display = 'none'; }, 450); }
  async function previewLogin() {
    hideOverNow(); await showOver(); const {loginScreen} = await import('../ui/login.js');
    closePre = loginScreen({onGoogle: async () => { throw new Error('Review Mode không đăng nhập Google (bản xem giao diện). Bấm Esc hoặc F8 → Đóng xem trước.'); }});
  }
  async function previewPick() {
    hideOverNow(); await showOver(); const {pickChar} = await import('../ui/pick.js');
    const k = await pickChar({hint: 'Review Mode: chọn nhân vật để chuyển (dữ liệu thử). Esc để đóng.'});
    if (k !== slot) switchChar(k); else hideOver();
  }
  const hideOverNow = () => { ['login', 'pick'].forEach(id => { const n = $(id); if (n) n.remove(); }); };
  addEventListener('keydown', e => { if (e.code === 'Escape' && ($('login') || $('pick'))) hideOver(); });
  // --- cổng trạng thái kết nối (#mpGate) ---
  function gate(icon, title, desc) {
    const g = $('mpGate'); if (!g) return toast('Không có cổng trạng thái');
    $('mgI').textContent = icon; $('mgT').textContent = title; $('mgD').textContent = desc;
    const b = $('mgB'); b.innerHTML = ''; const x = document.createElement('button'); x.className = 'ib'; x.textContent = 'Đóng (xem thử)'; x.onclick = () => g.classList.remove('on'); b.appendChild(x);
    g.classList.add('on');
  }

  // --- người chơi thứ hai giả lập ---
  const ghost = {on: false, pos: null, n: 0, t: null};
  const deliver = m => { try { sess._onMsg(m); } catch (e) { console.warn('[review] ghost', e); } };
  const feat = (f, t, d) => deliver({k: 'f', f, t, d});
  function ghostSnap() {
    if (!ghost.on) return; const L = window.VY && window.VY.local; if (!L) return;
    if (!ghost.pos) { const p = L.P.pos, w = L.P.yaw; ghost.pos = {x: p.x + Math.sin(w + 1.2) * 1.4, y: p.y, z: p.z + Math.cos(w + 1.2) * 1.4, l: L.P.level}; }
    const g = ghost.pos, sx = window.__santa && window.__santa.act.get(other), sp = sx && sx.on && sx.pose; if (sp) { g.x = sp.x; g.z = sp.z; } deliver({k: 's', n: ++ghost.n, x: g.x, y: g.y, z: g.z, w: sp ? sp.yaw : Math.atan2(L.P.pos.x - g.x, L.P.pos.z - g.z), l: g.l, m: sp ? 'ride' : 'free', b: 0, vx: 0, vz: 0, mv: 0, mp: window.MAPID, ts: Math.round(performance.now()), ix: 0, iz: 0, ir: 0, im: 0});
  }
  function ghostOn() {
    S.ghost = true; saveS(); if (ghost.on) return; ghost.on = true; ghost.pos = null;
    RV.ghostOn(other, {pv: PROTO, app: APP_VERSION}); setTimeout(ghostSnap, 300); ghost.t = setInterval(ghostSnap, 1500); render();
  }
  function ghostOff() { S.ghost = false; saveS(); if (!ghost.on) return; ghost.on = false; clearInterval(ghost.t); RV.ghostOff(); render(); }
  // người kia tự trả lời lời mời mình gửi (nhận lời / từ chối / im lặng) — quan sát tin mình gửi đi
  const send0 = sess.send.bind(sess);
  sess.send = m => {
    const r = send0(m);
    if (ghost.on && m && m.k === 'f' && m.t === 'inv' && S.reply !== 'none') {
      const yes = S.reply === 'yes', d = m.d || {}, f = m.f;
      setTimeout(() => {
        if (f === 'potato' || f === 'hideseek') feat(f, yes ? 'yes' : 'no', {});
        else if (f === 'xmas-ride') feat(f, 'ans', {sid: d.sid, ok: yes});
        else if (f === 'photobooth') feat(f, yes ? 'acc' : 'dec', {id: d.id});
      }, 1400 / S.speed);
    }
    if (ghost.on && m && m.k === 'f' && m.f === 'xmas-ride' && m.t === 'go' && S.reply2 !== 'no') {   // người chơi 2 giả lập bấm QTE giữa cửa sổ (gói tin thật, đi qua đúng bộ kiểm của game)
      // đứng vai B thật sự về giao thức: báo sẵn sàng, bấm đúng luật từng sự kiện bằng gói 'mark' (đi qua bộ kiểm của game)
      let seq = 0; const sid = m.d.sid, sent = {}, iv = setInterval(() => { const x = XR(), R = x && x.R; if (!R || R.sid !== sid) { if (Object.keys(sent).length || !x) clearInterval(iv); return; }
        if (R.wait && !sent.rdy) { sent.rdy = 1; feat('xmas-ride', 'rdy', {sid, seg: 'city'}); } if (R.seg !== 'city' || R.wait) return;
        for (const ev in x.EV) { const e = x.EV[ev], c = e.roles.B, t = R.t - e.q0; if (t < 0 || R.t >= e.q1) continue; const put = (i, at) => { const k = ev + i; if (sent[k] || t < at) return; sent[k] = 1; feat('xmas-ride', 'mark', {sid, ev, r: 'B', i, at: +(e.q0 + at).toFixed(3), dn: null, seq: ++seq}); };
          if (c.type === 'tap') put(0, c.beat ?? (c.win[0] + c.win[1]) / 2); if (c.type === 'seq') c.steps.forEach((q, i) => put(i, (q.win[0] + q.win[1]) / 2)); if (c.type === 'mash') for (let i = 0; i < c.n; i++) put(i, .5 + i * .45); if (c.type === 'beats') c.at.forEach((q, i) => put(i, q + .02)); } }, 40); setTimeout(() => clearInterval(iv), 260000);
    }
    if (ghost.on && m && m.k === 'ping') setTimeout(() => deliver({k: 'pong', t: m.t}), 40);   // như máy thật: có trả lời ping → phiên không tưởng là mất kết nối
    if (ghost.on && m && m.k === 'hello') setTimeout(ghostSnap, 50);
    return r;
  };
  sess.on('reconnected', () => { if (ghost.on) RV.ghostOn(other, {pv: PROTO, app: APP_VERSION}); });
  // Secret Santa: người thứ hai giả lập chơi đúng luật qua cùng bộ máy (dev/santa-ghost.js)
  const santa = {stop: null};
  async function santaGhost(speed) { ghostOn(); const {startSantaGhost} = await import('../../dev/santa-ghost.js'); if (santa.stop) santa.stop(); { const st = startSantaGhost({RV, me: slot, other, deliver, speed}), sn = setInterval(ghostSnap, 200); santa.stop = () => { st(); clearInterval(sn); santa.stop = null; }; } toast(NAME[other] + ' giả lập đã vào Nhà Giáng sinh. Ra bàn trà bấm E để mời', 3200); render(); }
  async function santaFill() { const {sampleDrafts} = await import('../../dev/santa-ghost.js'), d = sampleDrafts(), N = window.__santa.N, m = N.st && N.st.me; if (!m || N.st.round.phase !== 'prep') return toast('Chỉ dùng được lúc đang chuẩn bị quà'); try { await N.op('draft', {kind: 'gift', base: m.gv, body: d.gift, done: true}); await N.op('draft', {kind: 'card', base: N.st.me.cv, body: d.card, done: true}); toast('Đã điền quà + thiệp mẫu'); } catch (e) { toast(e.message); } }
  const invite = kind => {
    if (!ghost.on) { toast('Bật "' + NAME[other] + ' online" trước'); return; }
    const sid = Math.random().toString(36).slice(2, 9);
    if (kind === 'potato') feat('potato', 'inv', {mode: 'fr', bet: 0, seed: (Math.random() * 2e9) | 0, from: other});
    if (kind === 'hideseek') feat('hideseek', 'inv', {mode: 'fr', bet: 0, hide: 15, seeker: slot});
    if (kind === 'ride') feat('xmas-ride', 'inv', {sid});
    if (kind === 'booth') feat('photobooth', 'inv', {id: sid, cfg: {mode: 'concept', map: 'woodland', frame: 'grid_bow', curtain: 'CREAMY', who: 'duo', sid}});
    if (kind === 'boothReady') feat('photobooth', 'rdy', {sid: (window.__vyPhotobooth && window.__vyPhotobooth.sid && window.__vyPhotobooth.sid()) || sid});
  };

  // --- QTE / cưỡi tuần lộc ---
  const XR = () => window.__xmasRide;
  async function ride(step) {
    const x = XR(); if (!x) { toast('Chuyến xe tuần lộc chỉ có ở Sân thượng Giáng sinh (Giáng sinh · nhà L2+)'); return; }
    if (step === 'start') { x.start(); return; }
    if (step === 'finale') return x.jump('S42', -1.2);
    await x.jump('S16'); if (step !== 'ok') return; setTimeout(() => x.down('Space'), 1650); setTimeout(() => x.up('Space'), 3050);
  }
  // nhảy tới đúng cảnh S00…S53 trên chuyến xe thật (đang đi một mình hay đôi đều được)
  const ambI = {bin: 0, vy: 0, duo: 0}; function amb(k) { const A = window.__vlAmbient; if (!A) return; const L = A.bank.entries.filter(e => k === 'duo' ? e.kind === 'duo' : e.kind === 'solo' && e.turns[0].speaker === k), e = L[ambI[k]++ % L.length], b = A.C.blocked(); if (b) return toast('Đang bận: ' + b); A.say(e.id); }   // nghe lần lượt từng mục
  async function shot(id) { const x = XR(); if (!x) { toast('Chuyến xe tuần lộc chỉ có ở Sân thượng Giáng sinh (nhà L2)'); return; } await x.jump(id); }
  const quitRide = () => dispatchEvent(new KeyboardEvent('keydown', {code: 'Escape', key: 'Escape', bubbles: true}));

  // --- dịch chuyển tới chỗ có tính năng (các ghim tương tác của map) ---
  function teleport(o) {
    const V = window.VY, a = o.it.at(); if (!a) return; const P = V.local.P;
    P.pos.x = a.x + 1.0; P.pos.z = a.z + 0.9; if (a.y != null && Math.abs(a.y - P.pos.y) > 1.5) P.pos.y = a.y;
    P.yaw = Math.atan2(a.x - P.pos.x, a.z - P.pos.z); try { V.local.plan.length = 0; } catch (e) {}
    try { V.controls.target.set(P.pos.x, P.pos.y + 1, P.pos.z); V.camera.position.set(P.pos.x + 3.2, P.pos.y + 2.8, P.pos.z + 4.2); } catch (e) {}
    try { V.api.pins && V.api.pins.update(); } catch (e) {}
  }

  // --- chuyển động: tốc độ, giảm chuyển động, font, phát lại ---
  let rateLoop = 0;
  function applyRate() {
    cancelAnimationFrame(rateLoop);
    const r = S.speed;
    const step = () => { for (const d of docs()) { try { for (const a of d.getAnimations()) if (a.playbackRate !== r) a.playbackRate = r; } catch (e) {} } if (r !== 1) rateLoop = requestAnimationFrame(step); };
    step();
  }
  const setRm = v => { S.rm = v; saveS(); docs().forEach(d => d.documentElement.classList.toggle('lm-rm', v)); };
  const FONT = {oswald: 'Oswald:wght@500;600', fraunces: 'Fraunces:opsz,wght@9..144,600'};
  function setDisp(k) {
    S.disp = k; saveS();
    for (const d of docs()) {
      if (k === 'barlow') delete d.documentElement.dataset.disp; else d.documentElement.dataset.disp = k;
      if (FONT[k] && !d.getElementById('rvFont-' + k)) { const l = d.createElement('link'); l.id = 'rvFont-' + k; l.rel = 'stylesheet'; l.href = 'https://fonts.googleapis.com/css2?family=' + FONT[k] + '&display=swap'; d.head.appendChild(l); }
    }
  }
  const replayAll = () => { for (const d of docs()) try { d.getAnimations().forEach(a => { a.cancel(); a.play(); if (S.speed !== 1) a.playbackRate = S.speed; }); } catch (e) {} };
  function restartTransition() {
    const m = [...document.querySelectorAll('.modal.on')];
    if (m.length) { m.forEach(x => x.classList.remove('on')); requestAnimationFrame(() => requestAnimationFrame(() => m.forEach(x => x.classList.add('on')))); return toast('Mở lại: ' + m.map(x => x.getAttribute('aria-label') || x.id).join(', ')); }
    if (window.__vlLocReplay) { window.__vlLocReplay(); return toast('Phát lại: tên địa điểm'); }
  }
  // --- FPS ---
  let fpsT = 0;
  function fps(on) {
    S.fps = on; saveS(); paintVis(); cancelAnimationFrame(fpsT); if (!on) return;
    let n = 0, worst = 0, last = performance.now(), t0 = last;
    const f = now => { const d = now - last; last = now; n++; if (d > worst) worst = d;
      if (now - t0 >= 500) { const v = n * 1000 / (now - t0), R = window.VY && window.VY.renderer && window.VY.renderer.info;
        fpsEl.innerHTML = `<span class="${v < 50 ? 'bad' : 'ok'}">${v.toFixed(0)} FPS</span>  max ${worst.toFixed(1)} ms` + (R ? `\n${R.render.calls} calls · ${(R.render.triangles / 1000).toFixed(0)}k tris` : '') + `\nUI ${document.querySelectorAll('.modal.on').length ? 'modal mở' : 'HUD'} · motion ×${S.speed}`;
        n = 0; worst = 0; t0 = now; }
      fpsT = requestAnimationFrame(f); };
    fpsT = requestAnimationFrame(f);
  }

  // =========================================================== GIAO DIỆN BẢNG
  const TABS = [['screens', 'Màn hình'], ['events', 'Sự kiện'], ['peer', 'Người chơi 2'], ['play', 'QTE & cảnh'], ['state', 'Trạng thái'], ['map', 'Bản đồ'], ['motion', 'Chuyển động']];
  const B = (label, fn, cls = '') => ({label, fn, cls});
  function sections() {
    const st = RV.mode();
    if (S.tab === 'screens') {
      const tops = [...document.querySelectorAll('#hTop button[title]')].filter(b => b.offsetParent !== null || true).map(b => B(b.title, () => b.click()));
      return [
        ['Khởi động', [B('Loading (phát lại)', replayLoading), B('Chọn nhân vật', previewPick), B('Đăng nhập (xem giao diện)', previewLogin), B('Đóng xem trước', hideOver)]],
        ['Hồ sơ & tiến trình', [B('Hồ sơ · Tổng quan', () => window.__openProgress && window.__openProgress('sum')), B('Hộp quà', () => window.__openProgress && window.__openProgress('inbox')), B('Kỹ năng', () => window.__openProgress && window.__openProgress('skills')), B('Thành tựu', () => window.__openProgress && window.__openProgress('ach')), B('Lịch sử ví', () => window.__openProgress && window.__openProgress('hist')), B('Phiên tập trung', () => click('iFocus'))]],
        ['Nhiệm vụ', [B('Hôm nay', () => Q() && Q().openQuests('daily')), B('Tuần này', () => Q() && Q().openQuests('weekly')), B('Cùng nhau', () => Q() && Q().openQuests('coop')), B('Hướng dẫn', () => Q() && Q().openQuests('tutorial'))]],
        ['Túi đồ · cửa hàng · tuỳ biến', [B('Túi của tôi', () => Q() && Q().openBag('mine')), B('Kho nhà', () => Q() && Q().openBag('house')), B('Cửa hàng', () => Q() && Q().openBag('shop')), B('Chế tạo', () => Q() && Q().openBag('craft')),
          B('Sắp xếp nội thất', () => window.__vyFurn ? window.__vyFurn.arrange() : toast('Map này không đặt nội thất được')), B('Tủ đồ (trang phục)', () => { const b = [...document.querySelectorAll('#hTop button')].find(x => /Trang phục|Tủ đồ/.test(x.title)); b ? b.click() : toast('Tủ đồ chỉ có trong mùa lễ'); })]],
        ['HUD & hệ thống', [B('Bản đồ', () => click('iMap')), B('Cài đặt', () => click('iSet')), B('Chat', () => click('iChat')), B('Thông báo', () => click('iNote')), B('Việc hôm nay', () => click('iTask')), B('Menu nhanh (Tab)', () => window.__vlOrbit && window.__vlOrbit()), B('Gọi thoại', () => click('iVoice')), B('Đóng mọi hộp thoại', closeModals)]],
        ['Tính năng', [B('Photobooth', () => window.__vyPhotobooth ? window.__vyPhotobooth.open() : toast('Photobooth ở Sân thượng Giáng sinh')), B('Workroom (Phòng Vy)', () => SH && SH.workroom ? SH.workroom.open() : toast('Cần chạy trong trang vỏ')), B('Chế độ chụp ảnh', () => click('iCam')), B('Rạp chung (TV)', () => api.cinema && api.cinema.open ? api.cinema.open() : toast('TV có ở Phòng khách'))]],
        ['Mọi nút trên thanh trên cùng', tops.length ? tops : [B('(chưa có nút)', () => {})]],
        ['Cổng kết nối', [B('Đang kết nối…', () => gate('⏳', 'Đang kết nối…', 'Đang vào phòng "review"')), B('Phòng đã đủ 2 người', () => gate('🚪', 'Phòng đã đủ 2 người', 'BIN và VY đều đã có người. Thử lại sau, hoặc vào phòng khác bằng ?room=ten-phong.')), B('Mở ở thiết bị khác', () => gate('🪟', 'Đang chơi ở thiết bị khác', 'Tài khoản này vừa được mở ở một tab hoặc thiết bị khác.')), B('Mất kết nối', () => gate('⚠️', 'Không kết nối được', 'Mạng đang chập chờn — thử lại sau.'))]],
      ];
    }
    if (S.tab === 'events') return [
      ['XP · cấp · chỉ số', [B('+25 XP', async () => { RV.addXp(25); await refresh(); }), B('+140 XP', async () => { RV.addXp(140); await refresh(); }), B('Lên cấp', async () => { RV.levelUp(); await refresh(); }), B('Quà mới vào Hộp quà', async () => { RV.gift(); await refresh(); toast('Có quà mới trong Hộp quà'); }),
        B('HP −25', () => { const s = window.__vyStats; s && s.set('hp', s.get().hp - 25); }), B('HP thấp (12)', () => window.__vyStats && window.__vyStats.set('hp', 12)), B('STA thấp (8)', () => window.__vyStats && window.__vyStats.set('st', 8)), B('HAP −30', () => { const s = window.__vyStats; s && s.set('mo', s.get().mo - 30); }), B('Hồi đầy chỉ số', () => { const s = window.__vyStats; s && ['hp', 'st', 'fo', 'mo'].forEach(k => s.set(k, 96)); })]],
      ['Thành tựu · thông báo', [B('Mở khoá thành tựu', async () => { const r = RV.achievement(); if (!r) return toast('Đã đạt hết thành tựu — Trạng thái → Đặt lại để thử lại'); prog() && prog()._after(r); }), B('Thông báo (chuông)', () => { Notify.add({type: 'peer', title: 'Thông báo thử', body: 'Tạo từ bảng Review (F8)'}); toast('Đã thêm 1 thông báo vào chuông'); }),
        B('Toast ngắn', () => toast('Đây là thông báo nhanh (toast)')), B('Nhiệm vụ hoàn thành', async () => { const r = await prog().report('sleep', {}, 'rv:' + Date.now()); if (r && r.quests && !r.quests.length) toast('Đã báo sự kiện "ngủ" — xem Nhiệm vụ'); })]],
      ['Lời thoại (phụ đề)', [B('Vy nói 1 câu', () => window.__vlDialogue && window.__vlDialogue.say('vy', 'Vy', 'Tối nay mình lên sân thượng xem pháo hoa nhé?')), B('Bin nói 1 câu', () => window.__vlDialogue && window.__vlDialogue.say('bin', 'Bin', 'Ok, để mình mang chăn với ca cao lên.')),
        B('Câu dài (2 dòng)', () => window.__vlDialogue && window.__vlDialogue.say(other, NAME[other], 'Câu thoại dài để kiểm tra xuống dòng: phụ đề tối đa hai dòng, tự ẩn sau vài giây, không che nhân vật và không che lời nhắc tương tác ở giữa màn hình.')), B('Xoá phụ đề', () => window.__vlDialogue && window.__vlDialogue.clear())]],
      ['Đếm ngược · chờ · tiến độ', [B('Phiên tập trung còn 12 s', async () => { RV.focusSoon(12); await refresh(); }), B('Pháo hoa đếm 10 s', () => window.__fireworks ? window.__fireworks.countdown() : toast('Không có pháo hoa ở bản này')), B('Tên địa điểm (phát lại)', () => window.__vlLocReplay && window.__vlLocReplay()), B('Loading (phát lại)', replayLoading)]],
    ];
    if (S.tab === 'peer') return [
      [NAME[other] + ' (giả lập)', [B(ghost.on ? NAME[other] + ' đang online' : NAME[other] + ' online', ghostOn, ghost.on ? 'on' : ''), B(ghost.on ? 'Cho ' + NAME[other] + ' offline' : NAME[other] + ' đang offline', ghostOff, ghost.on ? '' : 'on'),
        B(NAME[other] + ' nhắn tin', () => { if (!ghost.on) return toast('Bật online trước'); RV.ghostChat(CONFIG.room, other, ['Đang ở đâu đó?', 'Lên sân thượng chụp ảnh đi!', 'Mình xong việc rồi nè'][ghost.n % 3]); }),
        B(NAME[other] + ' nói (phụ đề)', () => window.__vlDialogue && window.__vlDialogue.say(other, NAME[other], 'Chờ mình chút, mình qua liền!'))]],
      [NAME[other] + ' mời bạn', [B('Khoai nóng', () => invite('potato')), B('Tắt đèn đi trốn', () => invite('hideseek')), B('Cưỡi tuần lộc', () => invite('ride')), B('Chụp ảnh đôi (booth)', () => invite('booth')), B('Photobooth: người kia sẵn sàng', () => invite('boothReady'))]],
      ['Khi bạn mời, ' + NAME[other] + ' sẽ', [B('Nhận lời', () => { S.reply = 'yes'; saveS(); render(); }, S.reply === 'yes' ? 'on' : ''), B('Từ chối', () => { S.reply = 'no'; saveS(); render(); }, S.reply === 'no' ? 'on' : ''), B('Im lặng (chờ hết giờ)', () => { S.reply = 'none'; saveS(); render(); }, S.reply === 'none' ? 'on' : '')]],
      ['Trong QTE, ' + NAME[other] + ' sẽ', [B('Bấm đúng nhịp', () => { S.reply2 = 'yes'; saveS(); render(); }, S.reply2 !== 'no' ? 'on' : ''), B('Không bấm', () => { S.reply2 = 'no'; saveS(); render(); }, S.reply2 === 'no' ? 'on' : '')]],
      ['Hai người thật', [B('Mở tab ' + NAME[other] + ' (cùng trình duyệt)', () => { const u = new URL(top().location.href); u.searchParams.set('as', other); u.searchParams.delete('g'); u.searchParams.delete('m'); open(u.toString(), '_blank'); })]],
    ];
    if (S.tab === 'play') return [
      ['Chuyến xe Noel Expanse', [B('Lên xe (một mình)', () => ride('start')), B('QTE thành công', () => ride('ok')), B('QTE trượt', () => ride('fail')), B('Tới màn kết', () => ride('finale')), B('Xuống xe', quitRide, 'warn')]],
      ['Secret Santa (Nhà Giáng sinh)', window.__santa ? [B(santa.stop ? NAME[other] + ' giả lập đang chơi cùng' : 'Chơi với ' + NAME[other] + ' giả lập', () => santaGhost(1), santa.stop ? 'on' : ''), B('Giả lập làm nhanh ×5', () => santaGhost(5)), B('Làm sẵn quà + thiệp của mình', santaFill), B('Mở bàn gói quà', () => window.__santa.desk('gift')), B('Mở bàn viết thiệp', () => window.__santa.desk('card')), B('Xoá ván + kỷ niệm thử', () => { RV.santa.clear(); window.__santa.N.refresh(); toast('Đã xoá dữ liệu Secret Santa của bản thử'); }, 'warn')] : [B('(mở ở Nhà Giáng sinh)', () => (SH ? SH.go('xmasin') : window.__switchMap('xmasin')))]],
      ['Thoại nhân vật (giọng Anh)', window.__vlAmbient ? [B('Bin nói một câu', () => amb('bin')), B('Vy nói một câu', () => amb('vy')), B('Hai người đối đáp', () => amb('duo')), B('Dừng', () => window.__vlAmbient.D.cancel('review'), 'warn')] : [B('(chưa nạp)', () => {})]],
      ['Noel Expanse · cảnh S01–S16 (nhảy tới)', XR() ? [...XR().cues.list.map(c => B(c.id + ' · ' + c.name, () => shot(c.id)))] : [B('(mở ở Sân thượng Giáng sinh)', () => {})]],
      ['Cảnh / cutscene', [B('Bật chế độ điện ảnh (ẩn HUD)', () => document.documentElement.classList.toggle('lm-cine'), document.documentElement.classList.contains('lm-cine') ? 'on' : ''), B('Pháo hoa ngay', () => window.__fireworks && window.__fireworks.start(20))]],
      ['Minigame (mình mời)', [B('Khoai nóng', () => { const b = [...document.querySelectorAll('#hTop button')].find(x => /Khoai/.test(x.title)); b ? b.click() : toast('Khoai nóng chơi ngoài vườn'); }), B('Tắt đèn đi trốn', () => { const b = [...document.querySelectorAll('#hTop button')].find(x => /trốn|đèn/i.test(x.title)); b ? b.click() : toast('Tắt đèn đi trốn chơi trong nhà'); })]],
      ['Photobooth', [B('Mở booth', () => window.__vyPhotobooth ? window.__vyPhotobooth.open() : toast('Photobooth ở Sân thượng Giáng sinh')), B('Đóng booth', () => window.__vyPhotobooth && window.__vyPhotobooth.close())]],
    ];
    if (S.tab === 'state') return [
      ['Dữ liệu các bảng (túi, cửa hàng, nhiệm vụ, lịch sử…)', [['normal', 'Bình thường'], ['empty', 'Rỗng'], ['slow', 'Đang tải (4 s)'], ['error', 'Lỗi']].map(([k, l]) => B(l, () => { RV.mode(k); render(); toast('Trạng thái dữ liệu: ' + l + ' — mở một bảng để xem'); }, st === k ? 'on' : ''))],
      ['Mở nhanh để xem', [B('Túi đồ', () => Q() && Q().openBag('mine')), B('Cửa hàng', () => Q() && Q().openBag('shop')), B('Chế tạo', () => Q() && Q().openBag('craft')), B('Nhiệm vụ', () => Q() && Q().openQuests('daily')), B('Lịch sử ví', () => window.__openProgress && window.__openProgress('hist')), B('Hộp quà', () => window.__openProgress && window.__openProgress('inbox'))]],
      ['Hoàn thành', [B('Xong mọi nhiệm vụ + thành tựu', async () => { RV.complete(); await refresh(); Q() && Q().openQuests('daily'); }), B('Nhận hết Hộp quà', async () => { try { await prog().claim(null); } catch (e) {} })]],
      ['Dữ liệu thử', [B('Đặt lại toàn bộ (reset demo)', resetAll, 'warn'), B('Đổi sang ' + NAME[other], () => switchChar(other))]],
    ];
    if (S.tab === 'map') {
      const pins = (api.pins && api.pins.list) || [];
      return [
        ['Chuyển map', Object.keys(MAP_LIST).filter(id => mapOpen(id)).map(id => B((id === mapId ? '● ' : '') + MAP_LIST[id].name, () => (SH ? SH.go(id) : window.__switchMap(id)), id === mapId ? 'on' : ''))],
        ['Dịch chuyển tới (map này)', pins.length ? pins.map(o => B(o.it.label || o.it.key, () => teleport(o))) : [B('(map này không có điểm tương tác)', () => {})]],
      ];
    }
    if (S.tab === 'motion') return [
      ['Tốc độ chuyển động', [0.25, 0.5, 1, 2].map(r => B(r + '×', () => { S.speed = r; saveS(); applyRate(); render(); }, S.speed === r ? 'on' : ''))],
      ['Phát lại', [B('Phát lại animation đang có', replayAll), B('Mở lại hộp thoại / transition', restartTransition), B('Tên địa điểm', () => window.__vlLocReplay && window.__vlLocReplay()), B('Loading', replayLoading)]],
      ['Giảm chuyển động', [B(S.rm ? 'Đang xem: giảm chuyển động' : 'Xem trước giảm chuyển động', () => { setRm(!S.rm); render(); }, S.rm ? 'on' : '')]],
      ['Chữ display (so sánh)', [['barlow', 'Bricolage (chuẩn)'], ['oswald', 'Oswald'], ['fraunces', 'Fraunces']].map(([k, l]) => B(l, () => { setDisp(k); render(); }, (S.disp || 'barlow') === k ? 'on' : ''))],
      ['Hiệu năng', [B(S.fps ? 'Ẩn FPS' : 'Hiện FPS', () => { fps(!S.fps); render(); }, S.fps ? 'on' : '')]],
      ['Chụp màn hình sạch', [B('Ẩn hoàn toàn (F8 để hiện lại)', () => { hiddenAll = true; S.hiddenAll = true; saveS(); paintVis(); })]],
    ];
    return [];
  }
  const NOTE = {
    screens: 'Mọi nút mở đúng giao diện thật của game. "Mọi nút trên thanh trên cùng" tự liệt kê cả tính năng mới thêm.',
    events: 'Thay đổi chỉ nằm trong dữ liệu thử của trình duyệt này.',
    peer: 'Người chơi thứ hai giả lập chỉ tồn tại trong tab này. Muốn thử đồng bộ thật: mở tab thứ hai bằng nút cuối.',
    play: 'QTE: bảng tự lên xe rồi tua tới đúng lúc vòng QTE mở.',
    state: 'Áp cho mọi bảng danh sách (túi đồ, cửa hàng, chế tạo, nhiệm vụ, lịch sử, nội thất). HUD và hồ sơ vẫn bình thường.',
    map: 'Chuyển map dùng đúng màn loading thật. Dịch chuyển đặt nhân vật cạnh điểm tương tác.',
    motion: 'Tốc độ áp cho mọi animation/transition CSS và Web Animations. Hẹn giờ bằng JS (thời gian hiện toast, phụ đề) giữ nguyên.',
  };
  function render() {
    if (P.hidden) return;
    const q = (S.q || '').trim(), norm = t => t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd'); let secs;
    if (q) { const t0 = S.tab, nq = norm(q); secs = []; for (const [k, l] of TABS) { S.tab = k; for (const [h, list] of sections()) { const hit = list.filter(x => norm(l + ' ' + h + ' ' + x.label).includes(nq)); if (hit.length) secs.push([l + ' · ' + h, hit]); } } S.tab = t0; if (!secs.length) secs = [['Không thấy lệnh nào khớp', []]]; }
    else secs = sections();
    P.innerHTML = `<div class="h"><b>UI Review</b><small>${NAME[slot]} · ${esc((MAP_LIST[mapId] || {}).name || mapId)}</small><span class="sp"></span><button class="x" data-a="hide" title="Ẩn bảng (F8)" aria-label="Ẩn bảng">✕</button></div>
      <label class="q"><input type="search" placeholder="Tìm lệnh (vd. qte, lên cấp, S11)" value="${esc(S.q || '')}" aria-label="Tìm lệnh"></label>
      <div class="tabs" role="tablist">${TABS.map(([k, l]) => `<button role="tab" data-t="${k}" class="${S.tab === k ? 'on' : ''}">${l}</button>`).join('')}</div>
      <div class="b">${secs.map(([h, list], i) => `<h4>${esc(h)}</h4><div class="g${list.length === 1 ? ' c1' : list.length === 4 && i === 0 && S.tab === 'motion' ? ' c4' : ''}">${list.map((x, j) => `<button data-s="${i}" data-i="${j}" class="${x.cls}" title="${esc(x.label)}">${esc(x.label)}</button>`).join('')}</div>`).join('')}
      <p class="n">${esc(NOTE[S.tab] || '')}</p><div class="st">Dữ liệu: ${esc({normal: 'bình thường', empty: 'rỗng', slow: 'đang tải chậm', error: 'lỗi giả lập'}[RV.mode()])} · ${ghost.on ? NAME[other] + ' online' : NAME[other] + ' offline'} · motion ×${S.speed}${S.rm ? ' · giảm chuyển động' : ''}</div></div>
      <div class="f">Sandbox trong trình duyệt — không đăng nhập Google, không đọc/ghi dữ liệu thật của Bin &amp; Vy, không chiếm slot phòng thật.</div>`;
    P._secs = secs;
  }
  P.addEventListener('click', e => {
    const t = e.target.closest('[data-t]'); if (t) { S.tab = t.dataset.t; S.q = ''; saveS(); render(); return; }
    if (e.target.closest('[data-a="hide"]')) { setOpen(false); return; }
    const b = e.target.closest('[data-s]'); if (!b || !P._secs) return;
    const x = P._secs[+b.dataset.s][1][+b.dataset.i]; if (!x) return;
    Promise.resolve().then(() => x.fn()).catch(er => { console.warn('[review]', er); toast('Lỗi: ' + (er && er.message || er)); }).finally(() => { if (S.tab !== 'screens') setTimeout(render, 60); });
  });
  P.addEventListener('input', e => { if (e.target.type !== 'search') return; S.q = e.target.value; const c = e.target.selectionStart; render(); const n = P.querySelector('.q input'); n.focus(); n.setSelectionRange(c, c); });
  // giữ phím trong bảng không lọt xuống game (WASD…)
  P.addEventListener('keydown', e => e.stopPropagation());

  // ---------- khôi phục trạng thái sau khi đổi map / tải lại ----------
  if (S.rm) setRm(true);
  if (S.disp && S.disp !== 'barlow') setDisp(S.disp);
  if (S.speed !== 1) applyRate();
  if (S.fps) fps(true);
  paintVis(); render();
  // tự giữ người chơi 2 online qua lần đổi map
  if (S.ghost) setTimeout(ghostOn, 800);
  Object.assign(window.__VL_REVIEW, {open: () => setOpen(true), ghostOn, ghostOff, invite, ride, replayLoading, rv: RV});
}
