// Sân khấu giấy Noel của màn loading (Canvas 2D)
// MỘT camera chạy ngang qua MỘT không gian toạ độ mét. Mặt phẳng ở độ sâu nào thì có tỉ lệ p (px/m) nấy, và tốc độ cuộn = p × v camera:
//   x màn hình = CX + (x − cam)·p ,  y màn hình = YH + (EYE − cao)·p
// → vật cùng tầng khoá cứng với nhau; chỉ HẬU / TRUNG / TIỀN trượt tương đối; chân vật luôn đúng điểm trên sàn. — chạy được trong Worker (OffscreenCanvas) lẫn luồng chính. KHÔNG dùng three.js / GLB.
// Dữ liệu: assets/ui/loading/scenes.v1.json + 1 atlas WebP mỗi phòng (tools/loading). Khung chuẩn cao 1080; bề ngang tự nở theo màn hình, không kéo méo.
const H = 1080, IN = {x: 40, t: 40, b: 104, r: 54};            // tờ bồi quanh cảnh: lề ngang, trên, dưới (chừa chỗ chữ), bán kính góc khoét
const RATE = {bin: .9519, vy: 1.3353};                              // tốc độ phát clip: khớp quãng chân chạm đất với mặt đất 2,3 m/s — clip giữ nguyên
export async function createStage(canvas, base, {start = 0, ver = 'v1', theme = '', canvasOf} = {}) {
  const mk = canvasOf || ((w, h) => new OffscreenCanvas(w, h)), g = canvas.getContext('2d', {alpha: false});
  const get = async f => { const r = await fetch(base + f); if (!r.ok) throw new Error(r.status + ' ' + f); return r; };
  const img = async f => createImageBitmap(await (await get(f)).blob());
  if (theme) ver = theme + '.' + ver;
  const pre = Promise.all([img('runners.v1.webp'), img(`frame.${ver}.webp`)]); pre.catch(() => {});   // tải song song với bảng cảnh → vào hình sớm hơn
  const M = await (await get(`scenes.${ver}.json`)).json(), N = M.order.length;
  const rooms = new Map();                                       // chỉ giữ phòng hiện tại + kế tiếp
  const load = id => { let r = rooms.get(id); if (!r) { r = {id, d: M.rooms[id], bmp: null, bad: 0}; rooms.set(id, r); img(r.d.file).then(b => { if (rooms.get(id) === r && !dead) r.bmp = b; else b.close(); }).catch(() => { r.bad = 1; }); } return r; };
  const drop = keep => { for (const [k, r] of rooms) if (!keep.includes(k)) { r.bmp && r.bmp.close(); rooms.delete(k); } };
  // K(màu sepia gốc, độ sâu 0 xa … 1 gần) → màu của bản phối (công thức chung với tools/loading/themes.py)
  const TH = M.theme || null, memo = new Map(), rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), hexs = c => 'rgb(' + c.map(v => Math.round(v)).join(',') + ')';
  const ramp = (L, st) => { let i = 0; while (i < st.length - 2 && L > st[i + 1][0]) i++; const [a, A] = st[i], [b, B] = st[i + 1], k = Math.max(0, Math.min(1, (L - a) / (b - a))), p = rgb(A), q = rgb(B); return p.map((v, j) => v + (q[j] - v) * k); };
  const K = (c, d) => { if (!TH) return c; const key = c + d; let r = memo.get(key); if (r) return r; const al = c[0] === '#' ? null : c.match(/[\d.]+/g).map(Number), v = al ? al.slice(0, 3) : rgb(c), L = (.299 * v[0] + .587 * v[1] + .114 * v[2]) / 255; let w = Math.max(0, Math.min(1, (d - TH.w[0]) / (TH.w[1] - TH.w[0]))); w = w * w * (3 - 2 * w);
    const x = ramp(L, TH.cold), y = ramp(L, TH.warm), o = x.map((e, j) => { const t = e * (1 - w) + y[j] * w; return v[j] * (1 - TH.mix) + t * TH.mix; }); r = al ? 'rgba(' + o.map(e => Math.round(e)).join(',') + ',' + al[3] + ')' : hexs(o); memo.set(key, r); return r; };
  const Z = (k, i, d) => TH ? (i == null ? TH[k] : TH[k][i]) : d;
  let dead = false, W = 1920, S = 1, CX = 880, back = null, frame = null, mist = null;
  let idx = ((start % N) + N) % N;
  const first = load(M.order[idx]), [run, orn] = await pre; for (let i = 0; i < 600 && !first.bmp && !first.bad; i++) await new Promise(r => setTimeout(r, 16));
  if (!first.bmp) throw new Error('phòng đầu không tải được');
  // ---- phối cảnh
  const PR = 235, PF = 520, V = 2.3, YH = 580, EYE = 1.2, BASE = YH + EYE * PR;       // người chạy: 235 px/m · tầng tiền: 520 px/m
  const X = (x, p) => CX + (x - cam) * p, Y = (y, p) => YH + (EYE - y) * p;
  // các đoạn không gian nối tiếp nhau: [x0, x0 + len]; giữa hai đoạn là bức tường ngăn có cửa
  let T = 0, cam = first.d.kind === 'in' ? 1.7 : 4.4, segs = [{r: first, x0: 0, len: first.d.w, prev: 1}];
  const kick = () => load(M.order[(idx + 1) % N]);
  const put = (r, n, x, y, p, s, flip) => { const m = r.d.sp[n], [ax, ay, aw, ah] = m.r, k = s * p / m.k, sx = X(x, p), sy = Y(y, p); if (flip) { g.save(); g.translate(sx, 0); g.scale(-1, 1); g.drawImage(r.bmp, ax, ay, aw, ah, -m.ax * k, sy - m.ay * k, aw * k, ah * k); g.restore(); } else g.drawImage(r.bmp, ax, ay, aw, ah, sx - m.ax * k, sy - m.ay * k, aw * k, ah * k); };
  function plane(s, l, a, b) {
    const L = l.loop || s.r.d.w, p = l.p;
    for (const [n, x, y, sc, f] of l.it) { const m = s.r.d.sp[n], k = sc * p / m.k, lo = (f ? m.r[2] - m.ax : m.ax) * k, hi = (f ? m.ax : m.r[2] - m.ax) * k;
      // lặp theo chu kỳ của lớp (ngoài trời) hoặc theo bề ngang phòng (khi phòng kế chưa kịp giải mã)
      let i0 = Math.ceil((cam + (a - hi - CX) / p - s.x0 - x) / L), i1 = Math.floor((cam + (b + lo - CX) / p - s.x0 - x) / L); if (!l.loop) { i0 = Math.max(0, i0); i1 = Math.min(Math.round(s.len / L) - 1, i1); }
      for (let i = i0; i <= i1; i++) put(s.r, n, s.x0 + x + i * L, y, p, sc, f); }
  }
  const poly = (c, ...q) => { g.fillStyle = c; g.beginPath(); for (let i = 0; i < q.length; i += 2) i ? g.lineTo(q[i], q[i + 1]) : g.moveTo(q[i], q[i + 1]); g.closePath(); g.fill(); };
  const line = (c, w, ...q) => { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); for (let i = 0; i < q.length; i += 2) i % 4 ? g.lineTo(q[i], q[i + 1]) : g.moveTo(q[i], q[i + 1]); g.stroke(); };
  function veil(a, x0, x1, y) { g.globalAlpha = a; g.drawImage(mist, x0, y - 420, x1 - x0, 420); g.globalAlpha = 1; }
  function grad(y0, y1, ...st) { const q = g.createLinearGradient(0, y0, 0, y1); st.forEach((c, i) => q.addColorStop(i / (st.length - 1), c)); return q; }
  // ---- sàn trong nhà: ván / gạch nằm yên trong không gian, hội tụ về đường chân trời → sàn, đồ đạc và chân người chạy khớp nhau
  function floorIn(s, a, b) {
    const pw = s.r.d.planes[0].p, y0 = Y(0, pw), wood = s.r.d.floor === 'wood'; g.fillStyle = grad(y0, 980, K('#B8965F', .3), K('#A17E4B', .72), K('#83623C', .95)); g.fillRect(a, y0, b - a, 1080 - y0);
    // hàng ván theo chiều sâu: khoảng cách đều ngoài đời
    const D = PR * 17, z = p => 17 - D / p, zs = wood ? .9 : 1.24, ps = []; for (let i = Math.ceil(z(pw) / zs); i * zs < 8.4; i++) ps.push(D / (17 - i * zs));
    for (const [i, p] of ps.entries()) { const y = Y(0, p); line(K('rgba(84,58,32,.34)', .8), .7 + p / 260, a, y, b, y); line(K('rgba(236,208,158,.30)', .8), .6 + p / 400, a, y + 1 + p / 300, b, y + 1 + p / 300);
      const q = ps[i + 1] || p * 1.06, st = wood ? 2.3 : 1.24, o = wood ? (i * .83) % st : 0, c = []; for (let k = Math.floor((cam + (a - CX) / p - s.x0 - o) / st) - 1, e = cam + (b - CX) / p - s.x0; k * st + o < e + st; k++) { const x = s.x0 + o + k * st; c.push(X(x, p), y, X(x, q), Y(0, q)); if (!wood && (k + i) % 2 === 0) poly(K('rgba(110,80,46,.17)', .8), X(x, p), y, X(x + st, p), y, X(x + st, q), Y(0, q), X(x, q), Y(0, q)); } line(K('rgba(84,58,32,.30)', .8), .8 + p / 300, ...c); }
    g.fillStyle = grad(y0, y0 + 26, K('rgba(66,42,20,.26)', .3), K('rgba(66,42,20,0)', .3)); g.fillRect(a, y0, b - a, 26);
  }
  function ceiling(s, a, b) { const pw = s.r.d.planes[0].p, h = s.r.d.H, y = Y(h, pw); if (y < 40) return; g.fillStyle = grad(40, y, K('#A8854F', .62), K('#C3A26B', .15)); g.fillRect(a, 0, b - a, y + 1);
    for (let i = 0, n = Math.round(s.len / 1.9); i <= n; i++) { const x = s.x0 + i * 1.9, u = .11; poly(K('#94713F', .5), X(x - u, pw), y, X(x + u, pw), y, X(x + u, PF), Y(h, PF), X(x - u, PF), Y(h, PF)); line(K('rgba(226,196,144,.5)', .5), 1.3, X(x - u, pw), y, X(x - u, PF), Y(h, PF)); } line(K('rgba(84,58,32,.4)', .2), 2, a, y, b, y); }
  // ---- tuyết ngoài vườn: từng gợn tuyết là một mặt phẳng riêng, cuộn đúng tốc độ của độ sâu nó nằm
  const DR = [[25, '#D3B27B', .10, .21], [48, '#CDAB73', .07, .33], [95, '#C5A26A', .045, .55], [160, '#BC985F', .03, .8], [215, '#B28E57', .024, 1.05], [300, '#A27E4B', .03, 1.2], [380, '#8C6A40', .035, 1.4]];
  function drift(i, a, b, s) { const [p, c, A, f] = DR[i], y0 = Y(0, p), pt = []; for (let x = a; x <= b + 24; x += 24) { const u = cam - s.x0 + (x - CX) / p; pt.push(x, y0 - (Math.sin(u * f * 2.1 + i * 1.7) * .6 + Math.sin(u * f * 4.7 + i) * .4) * A * p - A * p * .7); }
    g.beginPath(); g.moveTo(a, 1080); for (let k = 0; k < pt.length; k += 2) g.lineTo(pt[k], pt[k + 1]); g.lineTo(b + 24, 1080); g.closePath(); g.fillStyle = K(c, [.06, .15, .28, .45, .8, .94, 1][i]); g.fill(); g.strokeStyle = K('rgba(240,216,170,.55)', .3 + i * .12); g.lineWidth = 1 + p / 220; g.beginPath(); for (let k = 0; k < pt.length; k += 2) k ? g.lineTo(pt[k], pt[k + 1] + 1) : g.moveTo(pt[k], pt[k + 1] + 1); g.stroke(); }
  function stones(s, a, b) { const st = .92, m = 15; for (let k = Math.floor((cam + (a - CX) / 238 - s.x0) / st) - 2, e = (cam + (b - CX) / 238 - s.x0) / st + 2; k < e; k++) { const h = Math.abs(Math.sin((((k % m) + m) % m + 1) * 91.7)), p = 238 + 26 * h, x = X(s.x0 + k * st + h * .2, p), y = Y(0, p), rx = (.27 + .07 * h) * p, ry = rx * .17; for (const [dy, c, r] of [[5, '#8A683F', 1], [0, '#C3A068', 1], [-1.5, '#CDAB74', .82]]) { g.fillStyle = K(c, .8); g.beginPath(); g.ellipse(x, y + dy, rx * r, ry * r, 0, 0, 6.3); g.fill(); } } }
  function snow(s, front) { const n = s.r.d.snow; if (!n) return; const t = (cam - s.x0) / V; g.fillStyle = K('#F0D9AA', 1); for (let i = front ? 0 : 4; i < (front ? 4 : n); i++) { const p = front ? 430 : 60 + 150 * ((i * 37 % 10) / 10), span = (W + 200) / p, x = ((i * 3.97 - cam + s.x0 + Math.sin(t * 1.1 + i) * .05) % span + span) % span * p - 100, y = ((i * 211.7 + 900 + t * (30 + p * .16)) % 900) + 30; g.globalAlpha = .8; g.beginPath(); g.arc(x, y, front ? 4.6 : 1.4 + p / 90, 0, 6.3); g.fill(); } g.globalAlpha = 1; }
  // ---- tường hồi giữa hai phòng: chạy từ tường sau (p nhỏ) ra sát ống kính (p = 520), có ô cửa đúng chỗ Bin & Vy chạy qua
  function side(xb, s, near) {
    const d = s.r.d, inn = d.kind === 'in', h = inn ? d.H : 4.6, a = near ? 262 : (inn ? d.planes[0].p : 150), b = near ? PF : 262, xa = X(xb, a), xe = X(xb, b); if (Math.abs(xe - xa) < .5) return;
    const q = g.createLinearGradient(X(xb, inn ? d.planes[0].p : 150), 0, X(xb, PF), 0); q.addColorStop(0, K('#BD9A62', .2)); q.addColorStop(.3, K('#A27F4C', .55)); q.addColorStop(1, K('#5B422A', 1)); poly(q, xa, Y(h, a), xe, Y(h, b), xe, Y(0, b), xa, Y(0, a));
    const rail = (y0, y1, c) => poly(c, xa, Y(y1, a), xe, Y(y1, b), xe, Y(y0, b), xa, Y(y0, a)); rail(0, .13, K('rgba(70,46,24,.34)', .7)); rail(.86, .92, K('rgba(70,46,24,.26)', .7)); if (h > 3) rail(2.62, 2.7, K('rgba(70,46,24,.22)', .7));
    for (const p of [188, 330, 420]) if (p > a && p < b) poly(K('rgba(70,46,24,.24)', .7), X(xb, p), Y(h, p), X(xb, p * 1.035), Y(h, p * 1.035), X(xb, p * 1.035), Y(0, p * 1.035), X(xb, p), Y(0, p));
    if (!near) { const p0 = 208, p1 = 262, H2 = 2.35; poly(K('#EBD19C', 1), X(xb, p0), Y(H2, p0), X(xb, p1), Y(H2, p1), X(xb, p1), Y(0, p1), X(xb, p0), Y(0, p0)); const f = p0 * .965; poly(K('#6E4F30', .7), X(xb, f), Y(H2 + .1, f), X(xb, p1), Y(H2 + .1, p1), X(xb, p1), Y(H2, p1), X(xb, p0), Y(H2, p0), X(xb, p0), Y(0, p0), X(xb, f), Y(0, f)); }
  }
  // cột đầu tường + vật lớn đứng ngay chân cột: tầng TIỀN, che trọn đường nối hai phòng
  const PW = {stone: .5, wood: .36};
  function post(s, xb) {
    const d = s.r.d, w = PW[d.post] * PF, x = X(xb, PF) - w / 2; if (x > W + 1200 || x < -1500) return; g.save(); g.shadowColor = 'rgba(40,24,10,.45)'; g.shadowBlur = 34 * S; g.shadowOffsetX = 12 * S;
    g.fillStyle = K('#231810', 1); g.fillRect(x, -20, w, 1120); g.shadowColor = 'transparent';
    if (d.post === 'stone' && d.sp.stone) { const [ax, ay, aw, ah] = d.sp.stone.r, h = w * ah / aw; for (let y = -30; y < 1080; y += h) g.drawImage(s.r.bmp, ax + 2, ay + 2, aw - 4, ah - 4, x, y, w, h + 1); }
    else { line(K('#5E452D', 1), 2, x + 14, -20, x + 14, 1100, x + w - 14, -20, x + w - 14, 1100); line(K('rgba(94,69,45,.45)', 1), 1.4, x + w * .36, -20, x + w * .34, 1100, x + w * .62, -20, x + w * .66, 1100); poly(K('#2E2016', 1), x - 16, 60, x + w + 16, 60, x + w + 16, 112, x - 16, 112); line(K('#5E452D', 1), 2, x - 16, 112, x + w + 16, 112, x - 16, 61, x + w + 16, 61); }
    g.restore(); g.save(); g.shadowColor = 'rgba(40,24,10,.4)'; g.shadowBlur = 30 * S; g.shadowOffsetX = 10 * S; put(s.r, d.obj[0], xb + d.obj[1], 0, PF, d.obj[2] || 1, 0); g.restore();
  }
  function runner(who, x, ph) { const c = M.chars[who], i = Math.floor((((T * RATE[who] / c.dur + ph) % 1) + 1) % 1 * c.n), [ax, ay] = c.at[i], k = c.k; g.drawImage(run, ax, ay, c.w, c.h, x - c.ox / k, BASE - c.oy / k - 5, c.w / k, c.h / k); }
  function shade(x) { g.save(); g.translate(x, BASE - 1); g.scale(1, .13); const q = g.createRadialGradient(0, 0, 8, 0, 0, 92); q.addColorStop(0, 'rgba(52,34,18,.42)'); q.addColorStop(1, 'rgba(52,34,18,0)'); g.fillStyle = q; g.fillRect(-95, -95, 190, 190); g.restore(); }
  // ---- lớp tĩnh vẽ một lần mỗi khi đổi cỡ
  function noise(n, amp) { const c = mk(n, n), x = c.getContext('2d'), d = x.createImageData(n, n), v = new Float32Array(n * n); let s = 9; const R = () => ((s = Math.imul(s, 48271) % 2147483647) & 0xffff) / 65535; for (let i = 0; i < v.length; i++) v[i] = R() - .5;
    for (let y = 0; y < n; y++) for (let X = 0; X < n; X++) { let f = 0; for (let k = 0; k < 7; k++) f += v[y * n + (X + k) % n]; const q = v[y * n + X] * .5 + f * .32, i = (y * n + X) * 4, on = q < 0; d.data[i] = on ? 96 : 255; d.data[i + 1] = on ? 66 : 252; d.data[i + 2] = on ? 36 : 240; d.data[i + 3] = Math.min(60, Math.abs(q) * amp); } x.putImageData(d, 0, 0); return c; }
  function statics() {
    const cw = canvas.width, ch = canvas.height, tile = noise(256, 34), scaled = () => { const c = mk(cw, ch), x = c.getContext('2d'); x.scale(S, S); return [c, x]; };
    let x; [back, x] = scaled(); let q = x.createRadialGradient(W * .47, 470, 60, W * .47, 520, Math.max(W * .62, 900)); q.addColorStop(0, Z('paper', 0, '#EFD9AC')); q.addColorStop(.5, Z('paper', 1, '#DDC08B')); q.addColorStop(1, Z('paper', 2, '#B8955F')); x.fillStyle = q; x.fillRect(0, 0, W, H);
    x.save(); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = x.createPattern(tile, 'repeat'); x.fillRect(0, 0, cw, ch); x.restore();
    CX = Math.max(620, W * .46); mist = mk(4, 270); x = mist.getContext('2d'); q = x.createLinearGradient(0, 0, 0, 270); { const [r1, g1, b1] = rgb(Z('mist', null, '#E2C896')); for (const [o, al] of [[0, 0], [.45, .35], [1, 1]]) q.addColorStop(o, `rgba(${r1},${g1},${b1},${al})`); }; x.fillStyle = q; x.fillRect(0, 0, 4, 270);
    // tờ bồi (passe-partout) cắt cửa sổ góc khoét + bóng đổ xuống cảnh + chỉ vàng + nhánh thông thật của cổng vườn
    [frame, x] = scaled(); const win = (c, o) => { const l = IN.x - o, t = IN.t - o, r = W - IN.x + o, b = H - IN.b + o, k = IN.r; c.moveTo(l + k, t); c.lineTo(r - k, t); c.arc(r, t, k, Math.PI, Math.PI / 2, true); c.lineTo(r, b - k); c.arc(r, b, k, -Math.PI / 2, Math.PI, true); c.lineTo(l + k, b); c.arc(l, b, k, 0, -Math.PI / 2, true); c.lineTo(l, t + k); c.arc(l, t, k, Math.PI / 2, 0, true); c.closePath(); };
    x.save(); x.shadowColor = 'rgba(58,36,16,.5)'; x.shadowBlur = 26 * S; x.shadowOffsetX = 5 * S; x.shadowOffsetY = 9 * S; x.fillStyle = Z('mat', 1, '#CFAF7A'); x.beginPath(); x.rect(-60, -60, W + 120, H + 120); win(x, 0); x.fill('evenodd'); x.restore();
    x.save(); x.beginPath(); x.rect(0, 0, W, H); win(x, 0); x.clip('evenodd'); q = x.createLinearGradient(0, 0, 0, H); q.addColorStop(0, Z('mat', 0, '#E3CA9A')); q.addColorStop(1, Z('mat', 1, '#CFB07B')); x.fillStyle = q; x.fillRect(0, 0, W, H); x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = x.createPattern(tile, 'repeat'); x.fillRect(0, 0, cw, ch); x.restore();
    x.lineJoin = 'round'; for (const [o, w, c] of [[1.2, TH ? 3 : 2.4, Z('edge', null, '#F0DCB2')], [9, 2.4, Z('line', null, '#7A5933')], [15.5, 1, Z('line', null, '#7A5933')]]) { x.strokeStyle = c; x.lineWidth = w; x.beginPath(); win(x, o); x.stroke(); }
    // nhánh thông của cổng vườn uốn theo gờ khung, ôm liền 4 góc (tools/loading/frame_piece.py); phải = lật gương của trái
    const F = M.frame, q2 = M.Q; for (const f of [1, -1]) { x.save(); x.translate(f > 0 ? 0 : W, 0); x.scale(f, 1); for (const [n, y] of [['tl', 0], ['bl', H - F.bl[3] / q2]]) { const [ax, ay, aw, ah] = F[n]; x.drawImage(orn, ax, ay, aw, ah, 0, y, aw / q2, ah / q2); } x.restore(); }
  }
  function resize(cssW, cssH, dpr = 1) { const h = Math.max(360, Math.min(1440, Math.round(cssH * dpr))), w = Math.max(320, Math.round(h * cssW / cssH)); if (canvas.width === w && canvas.height === h && back) return; canvas.width = w; canvas.height = h; S = h / H; W = w / S; g.imageSmoothingQuality = 'high'; statics(); }
  const xEnd = s => s.x0 + s.len;
  function step(dt) {
    dt = Math.min(dt, .1); T += dt; cam += V * dt;
    while (segs.length > 1 && X(xEnd(segs[0]), PF) < -700) { const o = segs.shift(); if (!segs.some(s => s.r === o.r)) drop([...segs.map(s => s.r.id), M.order[(idx + 1) % N]]); }
    const last = segs[segs.length - 1];
    if (X(xEnd(last), 150) < W + 80) {                                        // tường ngăn sắp vào hình: phòng kế phải sẵn sàng TRƯỚC lúc đó
      const n = kick(); if (n.bmp) { segs.push({r: n, x0: xEnd(last), len: n.d.w, prev: 1}); idx = (idx + 1) % N; kick(); }
      else { last.len += last.r.d.kind === 'in' ? last.r.d.w : 6.9; if (n.bad) rooms.delete(n.id); }   // chưa giải mã xong: phòng hiện tại nối dài thêm, vẫn chạy tiếp
    }
  }
  const each = f => { segs.forEach((s, i) => { const a = i ? Math.max(0, X(s.x0, PF)) : 0, b = i < segs.length - 1 ? Math.min(W, X(xEnd(s), PF)) : W; if (b - a < .5) return; g.save(); g.beginPath(); g.rect(a, 0, b - a, H); g.clip(); f(s, a, b, i); g.restore(); }); };
  function walls(s, a, b, i, near) { if (i < segs.length - 1 && xEnd(s) > cam) side(xEnd(s), s, near); if (s.prev && s.x0 < cam) side(s.x0, s, near); }
  function draw(cover = 0) {
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(back, 0, 0); g.setTransform(S, 0, 0, S, 0, 0);
    each((s, a, b, i) => { const d = s.r.d;
      if (d.kind === 'in') { floorIn(s, a, b); ceiling(s, a, b); plane(s, d.planes[0], a, b); veil(d.planes[1].veil, a, b, Y(0, d.planes[0].p)); walls(s, a, b, i, 0); for (const l of d.planes.slice(1)) plane(s, l, a, b); }
      else { const P = d.planes; plane(s, P[0], a, b); veil(.5, a, b, Y(0, 25)); plane(s, P[1], a, b); veil(P[2].veil, a, b, Y(0, 25)); drift(0, a, b, s); drift(1, a, b, s); plane(s, P[2], a, b); drift(2, a, b, s); veil(P[3].veil, a, b, Y(0, 95)); snow(s, 0); plane(s, P[3], a, b); drift(3, a, b, s); drift(4, a, b, s); plane(s, P[4], a, b); stones(s, a, b); walls(s, a, b, i, 0); drift(5, a, b, s); drift(6, a, b, s); }
    });
    shade(CX - 118); shade(CX + 118); runner('vy', CX - 118, .1); runner('bin', CX + 118, 0);
    each((s, a, b, i) => { walls(s, a, b, i, 1); for (const [n, x, y, sc, f] of s.r.d.front) for (let k = 0; k < Math.max(1, Math.round(s.len / s.r.d.w)); k++) put(s.r, n, s.x0 + x + k * s.r.d.w, y, PF, sc, f); snow(s, 1); });
    for (let i = 0; i < segs.length - 1; i++) post(segs[i], xEnd(segs[i]));
    g.setTransform(1, 0, 0, 1, 0, 0); g.drawImage(frame, 0, 0);
    if (cover > 0) { g.globalAlpha = cover * cover * (3 - 2 * cover); g.fillStyle = theme === 'noel' ? '#285440' : theme === 'teal' ? '#e8b767' : '#d8ba85'; g.fillRect(0, 0, canvas.width, canvas.height); g.globalAlpha = 1; }   // hiện dần từ màu nền, nhân vật vẫn đang chạy
  }
  // vào giữa chừng bằng một phòng trong nhà (đổi map): cần sẵn phòng kế vì cửa sang phòng đó đã nằm trong tầm nhìn
  { const n = kick(); if (first.d.kind === 'in') for (let i = 0; i < 150 && !n.bmp && !n.bad; i++) await new Promise(r => setTimeout(r, 16)); }
  return {resize, step, draw, M, get info() { return {T, cam, segs: segs.map(s => s.r.id + ':' + s.x0.toFixed(1) + '+' + s.len.toFixed(1)), next: segs.length > 1, idx, held: rooms.size}; }, get ready() { const n = rooms.get(M.order[(idx + 1) % N]); return !!(n && n.bmp); }, get index() { return M.order.indexOf(segs[0].r.id); },
    dispose() { dead = true; for (const r of rooms.values()) r.bmp && r.bmp.close(); rooms.clear(); run.close(); orn.close(); for (const c of [back, frame, mist]) if (c) c.width = c.height = 1; }};
}
