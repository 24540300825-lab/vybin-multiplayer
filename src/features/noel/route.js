// NOEL EXPANSE — tuyến bay C00–C05 + đồng hồ chuyến đi. THUẦN LOGIC (không three.js, không DOM) → chạy được trong node (tools/noel/survey.mjs).
// Toạ độ = Blender của Noel_Expanse_World.blend (X phải, Y tới, Z lên, mét). Điểm neo lấy từ lưới thật (tools/noel/survey.py đo khoảng hở).
export const PTS = [   // v2 (Round 2): bay THẤP — trong lòng sông giữa hai dãy nhà, sát mặt hồ băng, giữa Đại lộ Hoàng gia. Cao độ đo theo bản đồ mái (tools/noel/survey.py)
  [40, -50, 50], [48, 60, 44], [58, 170, 34], [58, 270, 24.5], [50, 350, 17], [44, 430, 13.5], [42, 510, 13.5],                        // vào thành phố → hạ xuống lòng sông phía nam
  [34, 590, 20], [22, 670, 27], [12, 745, 28], [6, 830, 24],                                                                           // vọt lên khoảng trời cạnh cây thông quảng trường (−24, 645): Gió
  [14, 920, 18], [42, 995, 14], [69, 1060, 12.5], [80, 1126, 10], [73, 1200, 8.5], [58, 1262, 8.5], [47, 1322, 8.5], [36.5, 1372, 8.5], [39.5, 1420, 8.5], [41.5, 1464, 8.6], [35.5, 1512, 9.2], [33, 1560, 10.4], [26, 1610, 11],   // Kênh: trên mặt nước, lượn trên bốn cây cầu thấp
  [13, 1668, 14], [-2, 1730, 20], [-11, 1800, 24], [-6, 1860, 23], [-2, 1920, 22],                                                      // sát mặt kính Crystal Exchange (41, 1810): Túi quà
  [-12, 2000, 23], [-48, 2090, 22], [-90, 2180, 20], [-124, 2265, 12.5], [-147, 2340, 9.6], [-151, 2400, 9.6], [-144, 2460, 8], [-128, 2530, 9],   // qua mái nhà → sà xuống mặt băng Frostmere, qua cầu Aurora
  [-104, 2600, 18.5], [-78, 2680, 22], [-62, 2760, 24], [-58, 2850, 25], [-61, 2935, 27], [-55, 3020, 26],                               // Chuông, cây thông Quận Bắc (−31, 2915)
  [-36, 3130, 24], [-14, 3250, 22], [-4, 3360, 21], [-6, 3460, 20], [-14, 3550, 18], [-23, 3612, 21], [-23, 3672, 29.5], [-7, 3738, 29], [8, 3768, 27],   // Đại lộ Hoàng gia → neo trước cây Royal (−35,6, 3815)
  [22.0, 3789.4, 28.5], [26.4, 3815.0, 30], [20.1, 3839.8, 32], [5.2, 3860.3, 36], [-15.2, 3877.8, 44], [-40.7, 3887.8, 54], [-69.4, 3884.2, 63], [-93.6, 3867.2, 70], [-117, 3836, 75], [-152, 3799, 80], [-204, 3761, 84], [-262, 3721, 87], [-320, 3681, 89]];   // R3: không đứng yên — lượn chậm một vòng quanh cây Royal (cây luôn ở bên trái, phía Vy), rồi vòng rộng dần, lên cao, quay mũi về phía trăng
export const HOVER_I = 42;                       // chỉ số điểm neo dừng
export const ORBIT_Y = 3768;                      // mốc bắt đầu vòng lượn; KEYS {h: m} = m mét sau mốc này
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
  let top = 0; S.forEach((p, i) => { if (p[1] > S[top][1]) top = i; }); const sOfY = y => { let lo = 0, hi = top;   /* chỉ dò trong đoạn bay lên phía bắc, vòng về không tính */ while (hi - lo > 1) { const m = (lo + hi) >> 1; if (S[m][1] < y) lo = m; else hi = m; } return acc[lo] + (y - S[lo][1]) / Math.max(1e-6, S[hi][1] - S[lo][1]) * (acc[hi] - acc[lo]); };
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
  const K = keys.map(([t, y]) => [t, typeof y === 'number' ? curve.sOfY(y) : y.e != null ? curve.L - y.e : y.h != null ? curve.sOfY(ORBIT_Y) + y.h : y.s]), tEnd = K.at(-1)[0], H = 1 / 60, n = Math.ceil(tEnd / H), s = new Float64Array(n + 1), v = new Float64Array(n + 1), HARD = 1e7;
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
