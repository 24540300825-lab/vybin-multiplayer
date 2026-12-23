// QTE CHUYẾN XE (Round 2) — một ngôn ngữ cho cả năm sự kiện, vẽ trên một canvas trong suốt. Đọc trong một lần nhìn, theo đúng thứ tự: PHÍM (to, nền đặc) → CÁCH BẤM (Giữ / Nhấn / Kéo / Theo nhịp) → việc làm → người kia.
// Vòng quanh phím luôn là DỮ LIỆU thật, tuyến tính theo cửa sổ nhận phím (giữ = tiến độ giữ · bấm = vòng khép về vạch · lái = thời gian còn lại · kéo = ba nấc). Không có nét trang trí.
// Chuyển động: vào 180 ms · lún 75 ms, nhả 150 ms · chốt kết quả 350 ms · tan 150 ms. Đã bấm ≠ thành công: chỉ hiện dấu kết quả khi máy chủ / đồng hồ chung đã chốt.
// Chỉ vẽ trạng thái được đưa vào (paint) — không có đồng hồ riêng.
import {mountRideUi} from '../xmas-ride/ride-ui.js';
import {KEYNAME} from './timeline.js';
const COL = {bin: [231, 200, 137], vy: [185, 231, 216]}, NAME = {bin: 'Bin', vy: 'Vy'}, TX = [244, 247, 243];
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), sm = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, out3 = t => 1 - Math.pow(1 - cl(t, 0, 1), 3), back = t => { t = cl(t, 0, 1); const c = 1.4; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${cl(a, 0, 1).toFixed(3)})`;
export const VERDICT = {wind: ['Gió qua rồi', 'Vừa kịp giữ', 'Giữ vững cùng nhau'], canal: ['Qua khúc cua', 'Gần khớp', 'Lượn thật đẹp'], gift: ['Quà vẫn an toàn', 'Giữ được quà', 'Bắt gọn cùng nhau'], bells: ['Tiếng chuông đã ngân', 'Khu phố đang nghe', 'Khu phố bừng sáng'], finale: ['Cây đã sáng', 'Cây đã sáng', 'Cùng một nhịp']};

export function mountNoelUi({me, onExit}) {
  const base = mountRideUi({me, onTap() {}, onExit}); base.el.classList.add('nx'); for (const q of ['.orbit', '.rail', '.count', '.result']) { const e = base.el.querySelector(q); if (e) e.remove(); }
  const fadeEl = base.el.querySelector('.fade'); fadeEl.style.transition = 'none'; const load = document.createElement('div'); load.className = 'nxl'; load.hidden = true; load.innerHTML = '<i><u></u></i><span></span>'; fadeEl.after(load);
  const cv = document.createElement('canvas'); cv.className = 'nxq'; cv.setAttribute('aria-hidden', 'true'); base.el.insertBefore(cv, base.el.querySelector('.exit')); const live = document.createElement('div'); live.className = 'nxa'; live.setAttribute('role', 'status'); live.setAttribute('aria-live', 'assertive'); base.el.appendChild(live);
  const res = document.createElement('div'); res.className = 'nxr'; res.setAttribute('role', 'status'); base.el.appendChild(res);
  const g = cv.getContext('2d'); let W = 0, H = 0, D = 1, dirty = false; const F = {t: 'Barlow Condensed', b: 'Inter'}; { const s = getComputedStyle(document.documentElement), k = n => s.getPropertyValue(n).trim(); F.t = k('--font-title') || F.t; F.b = k('--font-body') || F.b; }
  const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('lm-rm');
  const size = () => { D = Math.min(2, devicePixelRatio || 1); W = innerWidth; H = innerHeight; cv.width = Math.round(W * D); cv.height = Math.round(H * D); }; addEventListener('resize', size); size();
  let U = 1;                                                                                      // 1 đơn vị = 1 px ở màn cao 900
  const line = (pts, w, c) => { g.lineWidth = w * U; g.strokeStyle = c; g.beginPath(); pts.forEach((p, i) => (i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1]))); g.stroke(); };
  const arc = (x, y, r, a0, a1, w, c) => { if (a1 - a0 < .002) return; g.lineWidth = w * U; g.strokeStyle = c; g.beginPath(); g.arc(x, y, r * U, a0, a1); g.stroke(); };
  const dot = (x, y, r, c) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r * U, 0, 6.2832); g.fill(); };
  const text = (s, x, y, px, wt, c, al = 'center', f = F.b) => { g.font = `${wt} ${(px * U).toFixed(1)}px ${f}`; g.textAlign = al; g.textBaseline = 'middle'; g.shadowColor = 'rgba(3,10,14,.75)'; g.shadowBlur = 7 * U * D; g.fillStyle = c; g.fillText(s, x, y); g.shadowBlur = 0; };
  const soft = (x, y, rx, ry, a) => { g.save(); g.translate(x, y); g.scale(1, ry / rx); const q = g.createRadialGradient(0, 0, 0, 0, 0, rx * U); q.addColorStop(0, `rgba(5,14,20,${a})`); q.addColorStop(.55, `rgba(5,14,20,${a * .62})`); q.addColorStop(1, 'rgba(5,14,20,0)'); g.fillStyle = q; g.fillRect(-rx * U, -rx * U, 2 * rx * U, 2 * rx * U); g.restore(); };
  const TAU = 6.2832, UP = -Math.PI / 2, GR = 78, INK = 'rgba(7,20,27,';                          // GR = bán kính vòng dữ liệu
  const disc = (x, y, r, a) => { g.fillStyle = INK + a + ')'; g.beginPath(); g.arc(x, y, r * U, 0, TAU); g.fill(); };
  /** phím vật lý: thân đặc, mép sáng, có chiều dày. dn 0..1 = độ lún */
  function key(label, x, y, k, col, dn, lit) {
    const wide = label.length > 1, h = 58, w = wide ? 124 : 62, r = 11, d = 6 * (1 - dn); g.save(); g.translate(x, y); const s = (1 - .07 * dn) * U; g.scale(s, s); g.globalAlpha *= .6 + .4 * k; const rr = (dy, hh) => { g.beginPath(); g.roundRect(-w / 2, dy - hh / 2, w, hh, r); };
    rr(3 + d / 2, h + d); g.fillStyle = 'rgba(2,8,11,.95)'; g.fill(); rr(3 - d / 2, h); g.fillStyle = lit > 0 ? rgba(col, 1) : 'rgba(17,45,53,1)'; g.fill(); g.lineWidth = 2; g.strokeStyle = lit > 0 ? 'rgba(255,255,255,.95)' : rgba(TX, .95); g.stroke();
    g.font = `600 ${wide ? 27 : 36}px ${F.t}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = lit > 0 ? 'rgba(7,20,27,1)' : rgba(TX, 1); if (wide) { try { g.letterSpacing = '2px'; } catch (e) {} } g.fillText(label, wide ? 1 : 0, 4.5 - d / 2); try { g.letterSpacing = '0px'; } catch (e) {} g.restore();
  }
  const track = (X, Y, k) => { arc(X, Y, GR, 0, TAU, 5, rgba(TX, .22 * k)); }, prog = (X, Y, f, c, w = 6) => arc(X, Y, GR, UP, UP + TAU * cl(f, 0, 1), w, c);
  // ---- từng loại thao tác. v = {x: giây từ lúc nhận phím, k: hiện dần, hold 0..1, marks, me, pc, done}. Trả {verb, sub}
  const DRAW = {
    hold(v, X, Y) { track(X, Y, v.k); prog(X, Y, v.hold, rgba(v.me, 1), 7); const full = v.hold >= 1;
      if (full && !v.done) { arc(X, Y, GR + 9 + 3 * Math.sin(v.t * 13), 0, TAU, 2.4, rgba(v.me, .9)); if (v.c.type === 'holdBeat') ringIn(v, X, Y, v.c.beat, v.c.tol); }
      return {verb: full && !v.done ? 'THẢ' : 'GIỮ', now: full && !v.done, sub: v.c.type === 'holdBeat' ? (full ? 'Thả quà đúng lúc vòng chạm' : 'Nâng quà, chờ nhịp') : full ? 'Đủ lực rồi' : ''}; },
    tap(v, X, Y) { track(X, Y, v.k); if (v.done) prog(X, Y, 1, rgba(v.me, 1)); const inn = ringIn(v, X, Y, v.c.beat ?? (v.c.win[0] + v.c.win[1]) / 2, (v.c.win[1] - v.c.win[0]) / 2); return {verb: 'NHẤN', now: inn}; },
    seq(v, X, Y, cur) { track(X, Y, v.k); const s = v.c.steps[cur], on = v.x >= s.win[0] && v.x < s.win[1] && !v.marks[cur]; if (on) prog(X, Y, 1 - (v.x - s.win[0]) / (s.win[1] - s.win[0]), rgba(v.me, 1));
      if (s.dir) { const d = s.dir === 'right' ? 1 : -1; for (let i = 0; i < 3; i++) { const f = RM() ? .5 : (v.t * 1.7 - i / 3 + 9) % 1; chev(X + d * (GR + 30 + i * 21) * U, Y, d, rgba(on || v.pre ? v.me : TX, (on ? .45 + .55 * (1 - f) : .5) * v.k), 1.7); } }   // mũi tên nằm về phía phải rẽ, chảy theo hướng bay
      pips(v, X, Y - (GR + 16) * U, v.c.steps.length, v.marks, on ? cur : -1); return {verb: s.dir ? (s.dir === 'right' ? 'RẼ PHẢI' : 'RẼ TRÁI') : 'NHẤN', now: on}; },
    mash(v, X, Y) { const n = v.c.n, got = v.marks.filter(Boolean).length, gap = .13; for (let i = 0; i < n; i++) { const a0 = UP + TAU * i / n + gap / 2, a1 = UP + TAU * (i + 1) / n - gap / 2, f = cl(v.pull - i, 0, 1); arc(X, Y, GR, a0, a1, 6, rgba(TX, .24 * v.k)); if (f > 0) arc(X, Y, GR, a0, a0 + (a1 - a0) * f, 7, rgba(v.me, 1)); }
      const f = v.marks[0]; if (f && got < n) arc(X, Y, GR + 11, UP, UP + TAU * cl(1 - (v.now - f.at) / v.c.within, 0, 1), 2.4, rgba(TX, .9)); return {verb: `KÉO ${Math.min(got + (v.done ? 0 : 1), n)}/${n}`, now: got > 0 && got < n}; },
    beats(v, X, Y) {   // chuông trôi từ phải vào đúng phím; vạch đích là khung quanh phím. Chấm nhỏ dưới chuông = người kia đã rung
      const V0 = 190 * U, Lh = 330 * U; g.save(); g.beginPath(); g.roundRect(X - Lh, Y - 30 * U, 2 * Lh, 60 * U, 30 * U); const q = g.createLinearGradient(X - Lh, 0, X + Lh, 0); q.addColorStop(0, INK + '0)'); q.addColorStop(.2, INK + '.74)'); q.addColorStop(.8, INK + '.74)'); q.addColorStop(1, INK + '0)'); g.fillStyle = q; g.fill(); g.restore();
      let now = false; const next = v.c.at.findIndex((b, i) => !v.marks[i] && v.x < b + v.c.tol); v.c.at.forEach((b, i) => { const px = (b - v.x) * V0, a = v.marks[i], p = v.pmarks[i], miss = !a && v.x > b + v.c.tol, hx = a ? (b - (a.at - v.q0)) * V0 * 0 + px : px; if (Math.abs(hx) > Lh) return; const e = 1 - Math.pow(Math.abs(hx) / Lh, 4), inn = !a && Math.abs(v.x - b) < v.c.tol; now = now || inn; const rot = a ? Math.sin((v.now - a.at) * 26) * .45 * Math.exp(-(v.now - a.at) * 3) : 0;
        if (Math.abs(hx) > 74 * U || a) { bell(X + hx, Y - 2 * U, rgba(a ? v.me : TX, e * (miss ? .3 : 1)), a ? 1.75 : 1.5, rot); dot(X + hx, Y + 22 * U, 3.4, rgba(p ? v.pc : TX, e * (p ? 1 : .25))); } });
      const b = next >= 0 ? v.c.at[next] : null, d = b == null ? 9 : Math.abs(b - v.x), w = 124 + 26 + cl(d - v.c.tol * .5, 0, .9) * 90; g.beginPath(); g.roundRect(X - w / 2 * U, Y - (42 + (w - 150) * .10) * U, w * U, (84 + (w - 150) * .20) * U, 20 * U); g.lineWidth = (now ? 5 : 2.4) * U; g.strokeStyle = rgba(now ? v.me : TX, (now ? 1 : .7) * v.k); g.stroke();
      return {verb: 'NHẤN KHI CHUÔNG TỚI', now}; },
  };
  /** vòng khép: chạm vạch đúng lúc = giữa cửa sổ nhận. Trả true khi đang trong cửa sổ */
  function ringIn(v, X, Y, beat, tol) { const d = beat - v.x; if (v.done || v.x > beat + tol) return false; const inn = Math.abs(d) <= tol, R = GR + cl(d, 0, 1.5) * 30; if (inn) { g.fillStyle = rgba(v.me, .20); g.beginPath(); g.arc(X, Y, GR * U, 0, TAU); g.fill(); } arc(X, Y, R, 0, TAU, inn ? 7 : 3, rgba(inn ? v.me : TX, v.k * (inn ? 1 : cl(1.3 - d * .6, .25, .95)))); return inn; }
  function pips(v, X, y, n, marks, cur) { for (let i = 0; i < n; i++) { const x = X + (i - (n - 1) / 2) * 20 * U; if (marks[i]) dot(x, y, 5, rgba(v.me, 1)); else arc(x, y, 4.4, 0, TAU, i === cur ? 2.4 : 1.6, rgba(TX, i === cur ? 1 : .6)); } }
  function chev(x, y, d, c, s) { g.lineWidth = 5 * U; g.strokeStyle = c; g.beginPath(); g.moveTo(x - 5 * d * s * U, y - 10 * s * U); g.lineTo(x + 5 * d * s * U, y); g.lineTo(x - 5 * d * s * U, y + 10 * s * U); g.stroke(); }
  function bell(x, y, c, s, rot) { g.save(); g.translate(x, y - 11 * s * U); g.rotate(rot); g.scale(s * U, s * U); g.fillStyle = c; g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(5, 0, 6.5, 4, 7, 9); g.bezierCurveTo(7.3, 12, 8.6, 13, 9.4, 14.4); g.lineTo(-9.4, 14.4); g.bezierCurveTo(-8.6, 13, -7.3, 12, -7, 9); g.bezierCurveTo(-6.5, 4, -5, 0, 0, 0); g.fill(); g.beginPath(); g.arc(0, 17, 2.4, 0, TAU); g.fill(); g.restore(); }
  const tick = (x, y, s, c, w) => line([[x - 9 * s * U, y], [x - 3 * s * U, y + 7 * s * U], [x + 10 * s * U, y - 8 * s * U]], w, c);

  let pull = 0, last = null, lastTxt = '';
  /** q = null | {ev, c (vai của mình), peer (vai kia), t, q0, q1, kin 0..1, mode:'pre'|'open'|'done', hold, marks, pmarks, done, pdone, out, at:[x,y], helper, sincePress, held, miss, missT, end, fade} */
  function paint(q, dt = .016) {
    if (!q) { if (dirty) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height); dirty = false; } if (last) { last = null; pull = 0; live.textContent = ''; lastTxt = ''; } return; }
    if (last !== q.ev) { last = q.ev; pull = 0; } dirty = true; g.setTransform(D, 0, 0, D, 0, 0); g.clearRect(0, 0, W, H); U = cl(H / 760, .8, 2.2); g.lineCap = 'round'; g.lineJoin = 'round';
    const rm = RM(), me1 = COL[me], other = me === 'bin' ? 'vy' : 'bin', pc = COL[other], c = q.c, x = q.t - q.q0, beats = c.type === 'beats', got = q.marks.filter(Boolean).length, wx = beats ? 330 : 150, X = cl(q.at[0] * W, .05 * W + wx * U, .95 * W - wx * U), Y0 = cl(q.at[1] * H, .05 * H + 170 * U, .95 * H - 130 * U);
    pull += (got - pull) * (1 - Math.exp(-dt * 22)); const kin = rm ? 1 : out3(q.kin), Y = Y0 + (1 - kin) * 10 * U; g.globalAlpha = Math.min(1, kin * 1.25) * (q.fade ?? 1);
    const nm = q.helper ? 'Trợ lý' : NAME[other], pn = beats ? q.peer.at.length : q.peer.type === 'seq' ? q.peer.steps.length : q.peer.type === 'mash' ? q.peer.n : 0;
    if (q.mode !== 'done') {
      soft(X, Y - 8 * U, beats ? 470 : 280, beats ? 210 : 250, .62); if (!beats) disc(X, Y, GR + 14, .72); g.save(); g.translate(X, Y); const sc = .92 + .08 * kin; g.scale(sc, sc); g.translate(-X, -Y);
      const cur = c.type === 'seq' ? (i => (i < 0 ? c.steps.length - 1 : i))(c.steps.findIndex((s, i) => x < s.win[1] && !(q.marks[i] && i < c.steps.length - 1))) : 0, v = {t: q.t, now: q.t, x, q0: q.q0, k: kin, hold: q.hold, marks: q.marks, pmarks: q.pmarks, me: me1, pc, c, pull, done: q.done, pre: q.mode === 'pre'}, r = (c.type === 'holdBeat' ? DRAW.hold : DRAW[c.type])(v, X, Y, cur);
      const sp = q.sincePress < 0 ? 9 : q.sincePress, dn = q.held ? cl(sp / .075, 0, 1) : sp < .075 ? sp / .075 : 1 - out3((sp - .075) / .15), hitNow = sp < .24, shake = q.miss && !rm ? Math.sin(q.missT * 62) * 5 * U * cl(1 - q.missT / .18, 0, 1) : 0, wait = q.done && !beats, shut = !q.done && q.t > q.q1;
      key(KEYNAME[c.type === 'seq' ? c.steps[cur].key : c.key], X + shake, Y, q.mode === 'pre' || wait || shut ? 0 : 1, me1, dn, !q.miss && (q.held || hitNow) ? 1 : 0);
      const ty = beats ? Y - 104 * U : c.type === 'seq' ? Y - (GR + 76) * U : Y - (GR + 58) * U; text(q.mode === 'pre' ? 'CHUẨN BỊ' : wait ? 'ĐÃ NHẬN' : shut ? '…' : r.verb, X, ty, 30, 600, rgba(q.mode !== 'pre' && (r.now || wait) ? me1 : TX, 1), 'center', F.t); text(q.miss && !q.done ? q.miss : wait ? (q.pdone ? 'Cả hai đã sẵn sàng' : `Chờ ${nm}`) : r.sub || c.act, X, ty + 28 * U, 17, 600, q.miss && !q.done ? rgba([255, 196, 178], 1) : rgba(TX, .95));
      // người kia: một dòng phụ (dấu + tên + trạng thái), không phải phím thứ hai
      const py = beats ? Y + 66 * U : Y + (GR + 34) * U, stt = q.mode === 'pre' ? 'sẵn sàng' : q.pdone ? 'xong' : pn ? `${q.pmarks.filter(Boolean).length}/${pn}` : 'đang làm'; g.font = `600 ${15 * U}px ${F.b}`; const w1 = g.measureText(nm + '  ').width, w2 = g.measureText(stt).width, x0 = X - (w1 + w2 + 20 * U) / 2; if (q.pdone) tick(x0 + 5 * U, py, .62, rgba(pc, 1), 2.6); else arc(x0 + 5 * U, py, 4.6, 0, TAU, 1.9, rgba(pc, 1)); text(nm + '  ', x0 + 20 * U, py, 15, 600, rgba(pc, 1), 'left'); text(stt, x0 + 20 * U + w1, py, 15, 500, rgba(TX, .92), 'left'); g.restore();
    } else {   // chốt: hai nửa vòng (mình trái, người kia phải) khép lại; thiếu ai thì nửa đó để nét mờ. Đủ cả hai mới có dấu đầy
      const o = q.out, n = verd(o), e = q.t - q.end, u = rm ? 1 : out3(e / .35), pop = rm ? 1 : back(e / .35), cy = beats ? Y - 20 * U : Y, r0 = 36; soft(X, cy + 22 * U, 250, 160, .62); disc(X, cy, r0 + 9, .78); for (const [a0, a1, col, ok] of [[Math.PI / 2 + .10, Math.PI * 1.5 - .10, me1, o[q.role]], [-Math.PI / 2 + .10, Math.PI / 2 - .10, pc, o[q.role === 'A' ? 'B' : 'A']]]) { arc(X, cy, r0, a0, a1, 5, rgba(TX, .22)); if (ok) arc(X, cy, r0, a0, a0 + (a1 - a0) * u, 6, rgba(col, 1)); }
      if (n === 2) { if (e > .05) tick(X, cy, 1.25 * cl(pop, 0, 1.12), rgba([255, 244, 218], 1), 5); } else if (n === 1) dot(X, cy, 6 * pop, rgba(TX, .95)); else line([[X - 9 * U, cy], [X + 9 * U, cy]], 4, rgba(TX, .8));
      text(VERDICT[q.ev][n], X, cy + 70 * U, 24, 600, rgba(TX, u), 'center', F.t); if (o.of > 2) text(`${o.n}/${o.of} nhịp chung`, X, cy + 96 * U, 15, 500, rgba(TX, .92 * u)); }
    g.globalAlpha = 1; const tx = q.mode === 'done' ? VERDICT[q.ev][verd(q.out)] : q.mode === 'pre' ? `Chuẩn bị: ${c.act}` : `${c.act}, phím ${KEYNAME[c.key || c.steps[0].key]}`; if (tx !== lastTxt) { lastTxt = tx; live.textContent = tx; }
  }
  const verd = o => (o.of > 2 ? (o.n >= o.of ? 2 : o.n > 0 ? 1 : 0) : o.n);
  /** tổng kết nhỏ ở góc trái dưới, cảnh S49 */
  let resOn = false; function result(tot, slots, k) { if (!tot) { if (resOn) { res.classList.remove('on'); resOn = false; } return; } if (resOn) return; resOn = true; const n = tot.A + tot.B; res.innerHTML = `<b>${n >= 9 ? 'Một chuyến trọn vẹn' : 'Cây Noel đã sáng'}</b><span><i data-s="${slots.A || 'helper'}">${slots.A ? NAME[slots.A] : 'Trợ lý'} ${tot.A}/5</i><i data-s="${slots.B || 'helper'}">${slots.B ? NAME[slots.B] : 'Trợ lý'} ${tot.B}/5</i></span>`; void res.offsetWidth; res.classList.add('on'); void k; }
  let fk = -1; const fade = k => { k = cl(k, 0, 1); if (Math.abs(k - fk) > .002) { fk = k; fadeEl.style.opacity = k.toFixed(3); } };
  const loading = (on, k = 0, txt = 'Đang tới Noel Expanse') => { if (load.hidden === !!on) load.hidden = !on; if (on) { load.querySelector('u').style.transform = `scaleX(${k.toFixed(3)})`; const s = load.querySelector('span'); if (s.textContent !== txt) s.textContent = txt; } };
  return {...base, get asking() { return base.asking; }, paint, result, fadeTo: fade, loading, clear() { paint(null); result(null); loading(false); base.note(''); base.exit(false); }, dispose() { removeEventListener('resize', size); base.dispose(); }};
}
