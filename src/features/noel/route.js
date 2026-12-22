// NOEL EXPANSE — tuyến bay C00–C05 + đồng hồ chuyến đi. THUẦN LOGIC (không three.js, không DOM) → chạy được trong node (tools/noel/survey.mjs).
// Toạ độ = Blender của Noel_Expanse_World.blend (X phải, Y tới, Z lên, mét). Điểm neo lấy từ lưới thật (tools/noel/survey.py đo khoảng hở).
export const PTS = [
  [34, -60, 66], [30, 40, 60], [20, 170, 50], [8, 300, 41], [2, 420, 35], [6, 530, 32], [9, 645, 31],               // C00 → C01: vào thành phố, lướt cạnh cây thông quảng trường (−24, 645)
  [2, 745, 29], [-3, 830, 28], [12, 920, 28], [44, 1010, 29], [68, 1090, 28],                                       // C01: Gió (trên khúc sông Y 750–950)
  [77, 1165, 24], [66, 1235, 19.5], [52, 1300, 14.5], [40, 1355, 11.4], [36, 1405, 10.4], [41, 1452, 10.4], [44, 1492, 10.6], [38, 1542, 12.2], [27, 1600, 17.5],   // C02: hạ xuống mặt sông, lượn phải rồi trái theo dòng
  [10, 1680, 27], [-9, 1765, 36], [-14, 1850, 40], [-22, 1950, 36], [-42, 2060, 31], [-68, 2180, 28],                // qua Crystal Exchange (41, 1810) → C03: túi quà
  [-92, 2300, 26], [-101, 2420, 25], [-94, 2530, 27], [-72, 2640, 30],                                               // hồ băng Frostmere + cầu Aurora (−192, 2370)
  [-58, 2750, 32], [-58, 2850, 33], [-61, 2935, 33], [-58, 3020, 34], [-38, 3130, 35], [-14, 3250, 35],              // C04: chuông, cây thông Quận Bắc (−31, 2915), North Exchange (−4, 2980)
  [-3, 3360, 34], [-4, 3460, 34], [-14, 3560, 34], [-24, 3640, 34], [-20, 3700, 32], [-6, 3742, 29], [8, 3768, 27],  // C05: Đại lộ Hoàng gia → neo an toàn trước cây Royal (−35,6, 3815)
  [30, 3796, 28.5], [62, 3838, 35], [100, 3890, 48], [142, 3950, 62], [190, 4020, 78]];                              // rời quảng trường
export const HOVER_I = 42;                       // chỉ số điểm neo dừng
export const TREE = {x: -35.6, y: 3815, z: 0, h: 48.3, r: 12.2};
export const LAND = {squareTree: [-24.8, 645], market: [-17.4, 1210], exchange: [41.2, 1810], causeway: [-192.6, 2370], lake: [-187, 2430], northTree: [-31, 2915], northExchange: [-3.7, 2980], avenueTree: [18.8, 3460], tree: [-35.6, 3815], palace: [2.7, 3910]};

// ---------- đường cong: Catmull-Rom hướng tâm, bảng theo độ dài cung
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], len = a => Math.hypot(a[0], a[1], a[2]);
function cr(p0, p1, p2, p3, t) {   // centripetal
  const d = (a, b) => Math.max(1e-4, Math.sqrt(len(sub(a, b)))), t0 = 0, t1 = d(p0, p1), t2 = t1 + d(p1, p2), t3 = t2 + d(p2, p3), u = t1 + (t2 - t1) * t, o = [0, 0, 0];
  for (let c = 0; c < 3; c++) { const A1 = (t1 - u) / (t1 - t0) * p0[c] + (u - t0) / (t1 - t0) * p1[c], A2 = (t2 - u) / (t2 - t1) * p1[c] + (u - t1) / (t2 - t1) * p2[c], A3 = (t3 - u) / (t3 - t2) * p2[c] + (u - t2) / (t3 - t2) * p3[c], B1 = (t2 - u) / (t2 - t0) * A1 + (u - t0) / (t2 - t0) * A2, B2 = (t3 - u) / (t3 - t1) * A2 + (u - t1) / (t3 - t1) * A3; o[c] = (t2 - u) / (t2 - t1) * B1 + (u - t1) / (t2 - t1) * B2; }
  return o;
}
const STEP = 1.0;   // m
export function buildCurve(P = PTS) {
  const raw = [], ext = i => i < 0 ? P[0].map((v, c) => 2 * v - P[1][c]) : i >= P.length ? P[P.length - 1].map((v, c) => 2 * v - P[P.length - 2][c]) : P[i], idx = [];
  for (let i = 0; i < P.length - 1; i++) { idx.push(raw.length); for (let k = 0; k < 64; k++) raw.push(cr(ext(i - 1), P[i], P[i + 1], ext(i + 2), k / 64)); } idx.push(raw.length); raw.push(P[P.length - 1].slice());
  // làm mượt nhẹ (3 lượt trung bình ±24 m) → độ cong liên tục, không "gấp khúc" ở điểm điều khiển
  const cum = [0]; for (let i = 1; i < raw.length; i++) cum.push(cum[i - 1] + len(sub(raw[i], raw[i - 1]))); const L0 = cum[cum.length - 1], n = Math.round(L0 / STEP); let S = [], j = 0;
  for (let k = 0; k <= n; k++) { const s = L0 * k / n; while (j < raw.length - 2 && cum[j + 1] < s) j++; const f = (s - cum[j]) / Math.max(1e-6, cum[j + 1] - cum[j]); S.push(raw[j].map((v, c) => v + (raw[j + 1][c] - v) * f)); }
  for (let it = 0; it < 4; it++) { const w = 11, Q = S.map((p, i) => { const r = Math.min(w, i, S.length - 1 - i); if (!r) return p.slice(); const o = [0, 0, 0]; for (let d = -r; d <= r; d++) for (let c = 0; c < 3; c++) o[c] += S[i + d][c]; return o.map(v => v / (2 * r + 1)); }); S = Q; }
  const acc = [0]; for (let i = 1; i < S.length; i++) acc.push(acc[i - 1] + len(sub(S[i], S[i - 1]))); const L = acc[acc.length - 1];
  const at = (s, o = [0, 0, 0]) => { s = Math.max(0, Math.min(L, s)); let lo = Math.min(S.length - 2, Math.floor(s / L * (S.length - 1))); while (lo > 0 && acc[lo] > s) lo--; while (lo < S.length - 2 && acc[lo + 1] < s) lo++; const f = (s - acc[lo]) / Math.max(1e-6, acc[lo + 1] - acc[lo]); for (let c = 0; c < 3; c++) o[c] = S[lo][c] + (S[lo + 1][c] - S[lo][c]) * f; return o; };
  const sOfY = y => { let lo = 0, hi = S.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m][1] < y) lo = m; else hi = m; } return acc[lo] + (y - S[lo][1]) / Math.max(1e-6, S[hi][1] - S[lo][1]) * (acc[hi] - acc[lo]); };
  return {S, acc, L, at, sOfY};
}

// ---------- đồng hồ quãng đường: lời giải TỐI THIỂU ĐỘ GIẬT (min ∫j² + μ∫a²) đi qua các mốc [t, y] với độ lỏng nhỏ; đứng yên thật ở neo trong hold.
function solve(n, H, pins, mu) {   // n+1 ẩn s_k, ma trận băng nửa rộng 3 → LDLᵀ
  const W = 4, A = new Float64Array((n + 1) * W), b = new Float64Array(n + 1), add = (i, j, x) => { if (j > i) [i, j] = [j, i]; A[i * W + (i - j)] += x; };
  const J = [-1, 3, -3, 1], Q = [1, -2, 1], cj = 1 / H ** 5, ca = mu / H ** 3;
  for (let k = 0; k + 3 <= n; k++) for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) add(k + i, k + j, J[i] * J[j] * cj);
  for (let k = 0; k + 2 <= n; k++) for (let i = 0; i < 3; i++) for (let j = 0; j <= i; j++) add(k + i, k + j, Q[i] * Q[j] * ca);
  for (const [k, x, w] of pins) { add(k, k, w); b[k] += w * x; }
  const D = new Float64Array(n + 1), L = new Float64Array((n + 1) * W);
  for (let i = 0; i <= n; i++) { for (let j = Math.max(0, i - 3); j <= i; j++) { let x = A[i * W + (i - j)]; for (let k = Math.max(0, i - 3); k < j; k++) if (j - k < W) x -= L[i * W + (i - k)] * L[j * W + (j - k)] * D[k]; if (j === i) D[i] = x; else L[i * W + (i - j)] = x / D[j]; } }
  const z = new Float64Array(n + 1); for (let i = 0; i <= n; i++) { let x = b[i]; for (let k = Math.max(0, i - 3); k < i; k++) x -= L[i * W + (i - k)] * z[k]; z[i] = x; } for (let i = 0; i <= n; i++) z[i] /= D[i];
  for (let i = n; i >= 0; i--) for (let k = i + 1; k <= Math.min(n, i + 3); k++) z[i] -= L[k * W + (k - i)] * z[k]; return z;
}
/** keys = [[t, y | {s}], …]; hold = [t0, t1] đứng yên ở neo. Trả s(t), v(t) (bảng 60 Hz). soft = trọng số bám mốc (nhỏ = êm hơn) */
export function buildMotion(curve, keys, hold, soft = 0.012) {
  const K = keys.map(([t, y]) => [t, typeof y === 'number' ? curve.sOfY(y) : y.s]), tEnd = K.at(-1)[0], H = 1 / 60, n = Math.ceil(tEnd / H), s = new Float64Array(n + 1), v = new Float64Array(n + 1), HARD = 1e7;
  const run = (ta, tb, stopA, stopB) => { const h = .1, m = Math.max(6, Math.round((tb - ta) / h)), hh = (tb - ta) / m, pins = [], Ks = K.filter(k => k[0] >= ta - 1e-6 && k[0] <= tb + 1e-6);
    for (const [t, x] of Ks) { const i = Math.max(0, Math.min(m, Math.round((t - ta) / hh))); pins.push([i, x, i === 0 || i === m ? HARD : soft]); }
    if (stopA) for (const i of [1, 2]) pins.push([i, Ks[0][1], HARD]); if (stopB) for (const i of [m - 1, m - 2]) pins.push([i, Ks.at(-1)[1], HARD]);
    const z = solve(m, hh, pins, .05), at = x => { const u = Math.max(0, Math.min(m, x / hh)), i = Math.min(m - 1, Math.floor(u)), f = u - i, g = q => q < 0 ? 2 * z[0] - z[-q] : q > m ? 2 * z[m] - z[2 * m - q] : z[q], B = [(1 - f) ** 3, 3 * f ** 3 - 6 * f * f + 4, -3 * f ** 3 + 3 * f * f + 3 * f + 1, f ** 3]; return (B[0] * g(i - 1) + B[1] * g(i) + B[2] * g(i + 1) + B[3] * g(i + 2)) / 6; };
    for (let k = Math.ceil(ta / H - 1e-9); k <= Math.min(n, Math.floor(tb / H + 1e-9)); k++) s[k] = at(k * H - ta); };
  if (hold) { run(0, hold[0], false, true); const x = K.find(k => Math.abs(k[0] - hold[0]) < 1e-6)[1]; run(hold[1], tEnd, true, false); for (let k = Math.ceil(hold[0] / H); k <= Math.floor(hold[1] / H); k++) s[k] = x; } else run(0, tEnd, false, false);
  for (let k = 1; k <= n; k++) if (s[k] < s[k - 1]) s[k] = s[k - 1];
  for (let k = 0; k <= n; k++) { const a = Math.max(0, k - 1), b = Math.min(n, k + 1); v[k] = (s[b] - s[a]) / ((b - a) * H); }
  const lerpAt = (A, t) => { const x = Math.max(0, Math.min(n, t / H)), i = Math.min(n - 1, Math.floor(x)); return A[i] + (A[i + 1] - A[i]) * (x - i); };
  return {s: t => lerpAt(s, t) + (t > tEnd ? (t - tEnd) * v[n] : t < 0 ? t * v[0] : 0), v: t => lerpAt(v, t), tEnd, tOfS: q => { let lo = 0, hi = n; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (s[m] < q) lo = m; else hi = m; } return (lo + (q - s[lo]) / Math.max(1e-9, s[hi] - s[lo])) * H; }, table: {s, v, H}};
}
// ---------- hướng xe: tiếp tuyến trung bình ±7 m, nghiêng theo atan(v²κ/g) kẹp ±12°, đón trước 0,35 s (tuần lộc quay đầu trước)
export function buildPose(curve, motion) {
  const a = [0, 0, 0], b = [0, 0, 0], yawS = (s, r = 7) => { curve.at(s - r, a); curve.at(s + r, b); return Math.atan2(b[0] - a[0], b[1] - a[1]); }, pitS = (s, r = 9) => { curve.at(s - r, a); curve.at(s + r, b); return Math.atan2(b[2] - a[2], Math.hypot(b[0] - a[0], b[1] - a[1])); };
  const wrap = d => Math.atan2(Math.sin(d), Math.cos(d));
  return {pos: (t, o) => curve.at(motion.s(t), o), yaw: (t, r) => yawS(motion.s(t), r), pitch: t => Math.max(-.30, Math.min(.30, pitS(motion.s(t)))) * Math.min(1, motion.v(t) / 6),
    roll: t => { const v = motion.v(t), s = motion.s(t + .35), k = wrap(yawS(s + 9) - yawS(s - 9)) / 18, r = Math.atan(v * v * k / 9.81); return Math.max(-.209, Math.min(.209, r * .75)); }};   // + = nghiêng về bên phải khi rẽ phải
}
