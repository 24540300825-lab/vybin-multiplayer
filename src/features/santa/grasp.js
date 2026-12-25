// SECRET SANTA — CẦM ĐỒ THẬT. Trước đây vật được đặt vào GIỮA hai cổ tay nên bàn tay nằm trong vật (đo được 9–13 cm). Từ nay:
//   1. VẬT quyết định trước: đứng trước ngực, cách mặt trước áo / râu một khoảng thật (số đo từ mesh từng người).
//   2. BÀN TAY đi tới vật: lòng bàn tay áp đúng mặt vật theo pháp tuyến, ngón cái ở mép ngoài, rồi mới giải khuỷu và vai (vai được đưa ra trước tối đa 3,5 cm khi với).
//   3. Vật chỉ rời mặt bàn khi hai tay đã áp vào, chỉ rời tay khi đã nằm yên.
// Số đo bàn tay lấy từ đỉnh mesh trong hệ xương bàn tay (y = hướng ngón, −z = phía lòng, x = phía ngón cái, tay phải soi gương). Không sửa file nhân vật: chỉ xoay xương, trả lại sau mỗi khung.
import * as THREE from 'three';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a, b) => Math.max(a, Math.min(b, x)), sm = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, mix = (a, b, k) => a + (b - a) * k;
/** t: độ gập để gót tay và đầu ngón cùng chạm mặt phẳng · c: [ngón cái, dọc ngón, lòng] điểm tiếp xúc trong hệ xương bàn tay */
export const PALM = {
  bin: {flat: {t: .20, c: [0, .088, .0395]}, tall: {t: .20, c: [0, .088, .0395]}, web: {t: 0, c: [.030, .056, .0405]}, pinch: {t: 0, c: [0, .076, .012]}, over: 0},
  vy: {flat: {t: .46, c: [0, .070, .0315]}, tall: {t: .70, c: [.030, .060, .064]}, web: {t: .20, c: [.018, .052, .0460]}, pinch: {t: 0, c: [0, .064, .0175]}, over: .021},   // over: ngón cái của Vy chìa ra 3 cm → cạnh trên của vật phải thấp hơn tâm bàn tay chừng này để ngón cái gác lên trên
};
/** item.y: cao hơn vách sau của hộp quà đã mở (0,785 m) → tay và món quà không đi xuyên vách.
    thân trước: hộp đứng cách ngực. z = mặt trước xa nhất ở cao độ cầm, y = đáy vật khi ôm, (từ mesh, đứng thẳng) */
export const BODY = {bin: {mid: [.874, -.032], box: {y: .640, z: .186}, item: {y: .800, z: .205}, book: {y: .730, z: .176}}, vy: {mid: [.813, .007], box: {y: .615, z: .186}, item: {y: .796, z: .170}, book: {y: .690, z: .184}}};
const mA = new THREE.Matrix4(), mB = new THREE.Matrix4(), qA = new THREE.Quaternion(), qW = new THREE.Quaternion(), a1 = V(), a2 = V(), a3 = V(), W = V(), S = V(), C = V();
/** hướng bàn tay: ngón theo F, lòng úp vào −N (N = pháp tuyến ngoài của mặt vật) */
function orient(g, N, F, out) { const n = a1.copy(N).negate().normalize(), f = a2.copy(F).addScaledVector(n, -F.dot(n)).normalize(); mA.makeBasis(f, n, a3.crossVectors(f, n)); const c = Math.cos(g.t), s = Math.sin(g.t); mB.makeBasis(W.set(0, c, s), S.set(0, s, -c), C.crossVectors(W, S)); return out.setFromRotationMatrix(mA.multiply(mB.transpose())); }
/** đặt một bàn tay: h = {P, N, F, g: 'flat'…, k}. free = vị trí cổ tay tự do để hoà vào. Trả về sai số tầm với (m) */
export function placeHand(A, who, s, h, free, w, pole) {
  const g = PALM[who][h.g], q = orient(g, h.N, h.F, qW).clone(), sg = s === 'l' ? 1 : -1, c = V(sg * (h.x ?? g.c[0]), g.c[1], -g.c[2]).applyQuaternion(q); if (h.follow) h.P = V().copy(free).add(c); const T = V().copy(h.P).sub(c); if (w < 1) { T.lerp(free, 1 - w); T.addScaledVector(h.N, Math.sin(Math.PI * w) * (h.bulge ?? .028)); }
  const miss = reach(A, s, T, w); A.arm(s, T, 1, pole); const H = A.b['hand.' + s]; H.getWorldQuaternion(qA); const dq = q.clone().multiply(qA.invert()); if (w < 1) dq.slerp(new THREE.Quaternion(), 1 - w); A._apply(H, A._rot(H.getWorldPosition(V()), dq, new THREE.Matrix4())); return miss; }
/** với xa: đưa bả vai ra trước / xuống theo hướng tay, tối đa 3,5 cm (người thật cũng làm vậy) */
function reach(A, s, T, w) { const B = A.b, a = B['arm.' + s].getWorldPosition(a1), e = B['forearm.' + s].getWorldPosition(a2), h = B['hand.' + s].getWorldPosition(a3), L = a.distanceTo(e) + e.distanceTo(h), d = V().subVectors(T, a), n = d.length(), over = n - L * .975; if (over <= 0) return 0; const m = Math.min(.035, over) * w; d.multiplyScalar(m / n); const D = new THREE.Matrix4().makeTranslation(d.x, d.y, d.z); for (const n2 of ['arm.', 'arm_twist.', 'arm_stretch.', 'forearm_stretch.']) A._apply(B[n2 + s], D); return Math.max(0, over - m); }

/** góc cổ tay (rad): giữa hướng cẳng tay và hướng bàn tay; góc khuỷu: 0 = duỗi thẳng */
export function bend(A, s) { const B = A.b, u = B['arm.' + s].getWorldPosition(a1), e = B['forearm.' + s].getWorldPosition(a2), h = B['hand.' + s].getWorldPosition(a3), f = V().subVectors(h, e).normalize(); return {wrist: f.angleTo(V(0, 1, 0).applyQuaternion(B['hand.' + s].getWorldQuaternion(qA))), elbow: V().subVectors(e, u).angleTo(f)}; }
/** tay tự do: cổ tay không bao giờ gập quá góc tự nhiên. Quá thì xoay bàn tay về phía cẳng tay đúng phần dư (giữ hướng lòng bàn tay) */
export function easeWrist(A, s, max = .38) { const B = A.b, H = B['hand.' + s], h = H.getWorldPosition(a3), f = V().subVectors(h, B['forearm.' + s].getWorldPosition(a2)).normalize(), d = V(0, 1, 0).applyQuaternion(H.getWorldQuaternion(qA)), g = d.angleTo(f); if (g <= max) return; const q = new THREE.Quaternion().slerp(new THREE.Quaternion().setFromUnitVectors(d, f), (g - max) / g); A._apply(H, A._rot(h.clone(), q, new THREE.Matrix4())); }

/** THÂN NGƯỜI (đo từ mesh, bỏ tóc và tay áo): mỗi 5 cm chiều cao một lát [nửa bề ngang, mặt trước, mặt sau], từ y = 0,325 m */
const ROW0 = .325, TORSO = {bin: [[.206, .119, .099], [.191, .133, .092], [.175, .140, .086], [.168, .167, .124], [.180, .211, .115], [.188, .210, .131], [.161, .182, .122], [.146, .184, .110], [.133, .174, .101], [.127, .158, .100], [.111, .182, .091], [.092, .214, .077], [.134, .210, .093], [.145, .202, .095], [.182, .204, .166], [.206, .185, .193], [.197, .188, .211], [.189, .192, .219], [.183, .191, .216]],
  vy: [[.223, .180, .151], [.229, .177, .156], [.173, .146, .102], [.152, .154, .108], [.157, .173, .124], [.151, .167, .119], [.123, .150, .129], [.123, .181, .122], [.117, .170, .112], [.100, .147, .114], [.092, .100, .112], [.092, .078, .111], [.116, .134, .103], [.175, .163, .175], [.199, .164, .201], [.191, .173, .219], [.185, .180, .227], [.181, .182, .225], [.166, .163, .212]]};
/** bàn tay = bốn quả cầu: cổ tay áo, lòng, đầu ngón, ngón cái (toạ độ xương bàn tay) */
const BALL = [[0, 0, 0, .040], [0, .060, 0, .033], [0, .100, 0, .016], [.034, .058, -.046, .010]];
/** tay tự do không bao giờ nằm trong thân, râu hay mặt: phần nào lún thì đẩy cả bàn tay ra đúng mặt ngoài rồi giải lại khuỷu. T = đích cổ tay đang dùng (được sửa tại chỗ) */
export function clearBody(A, c, s, T, w, pole) {
  const R = TORSO[c.id], H = A.b['hand.' + s], o = c.char.position, y0 = c.char.rotation.y, sn = Math.sin(y0), cs = Math.cos(y0), sg = s === 'l' ? 1 : -1; if (!R || w < .05) return; const mid = V().addVectors(A.b['arm.l'].getWorldPosition(a1), A.b['arm.r'].getWorldPosition(a2)).multiplyScalar(.5), fz = (mid.x - o.x) * sn + (mid.z - o.z) * cs - BODY[c.id].mid[1], fx = (mid.x - o.x) * cs - (mid.z - o.z) * sn;
  for (let it = 0; it < 3; it++) { let best = 0, bx = 0, bz = 0; for (const [x, y, z, r] of BALL) { const p = V(sg * x, y, z).applyMatrix4(H.matrixWorld).sub(o), h = (p.y - ROW0) / .05, i = Math.floor(h); if (i < 0 || i >= R.length - 1) continue; const k = h - i, q = [0, 1, 2].map(j => R[i][j] * (1 - k) + R[i + 1][j] * k), up = cl((p.y - .42) / .42, 0, 1.25), lx = p.x * cs - p.z * sn - fx * up, lz = p.x * sn + p.z * cs - fz * up, a = q[0] + r, b = (lz >= 0 ? q[1] : q[2]) + r, t = Math.pow(Math.pow(Math.abs(lx) / a, 2.5) + Math.pow(Math.abs(lz) / b, 2.5), .4); if (t >= 1) continue; const e = Math.min(4, 1 / Math.max(t, .05)) - 1, dx = lx * e, dz = lz * e, L = Math.hypot(dx, dz); if (L > best) { best = L; bx = dx; bz = dz; } }
    if (best < .0015) return; const m = Math.min(best, .14) / best * w; T.x += (bx * cs + bz * sn) * m; T.z += (-bx * sn + bz * cs) * m; A.arm(s, T, 1, pole); } }

/** bề ngang thật của món đồ theo chiều cao (món quà không phải cái hộp): nửa bề ngang ở phần đáy, sâu, cao; toạ độ riêng của o (đã nhân tỉ lệ thế giới) */
export function measure(o) {
  o.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), sc = V().setFromMatrixScale(o.matrixWorld).x, P = [], v = V(); o.traverse(m => { if (!m.isMesh || !m.visible || !m.geometry.attributes.position) return; const g = m.geometry.attributes.position, M = new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld), st = Math.max(1, Math.floor(g.count / 1500)); for (let i = 0; i < g.count; i += st) { v.fromBufferAttribute(g, i).applyMatrix4(M).multiplyScalar(sc); P.push([v.x, v.y, v.z]); } });
  if (!P.length) return {w: .06, h: .1, d: .1, y0: 0, cx: 0, cz: 0, at: () => .06}; let x0 = 9, x1 = -9, y0 = 9, y1 = -9, z0 = 9, z1 = -9; for (const [x, y, z] of P) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const h = y1 - y0, cx = (x0 + x1) / 2, at = (a, b) => { let m = 0; for (const [x, y] of P) if (y >= y0 + a && y <= y0 + b) m = Math.max(m, Math.abs(x - cx)); return m || (x1 - x0) / 2; };
  return {w: (x1 - x0) / 2, h, d: z1 - z0, y0, cx, cz: (z0 + z1) / 2, at};
}
/** đồ trang trí dán bên hông hộp nhô ra bao xa (để phong bì áp ra ngoài nó, không bị chuông / nơ đâm xuyên) */
export function sideOut(o, sg, n, half) { o.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(o.matrixWorld).invert(), sc = V().setFromMatrixScale(o.matrixWorld).x, v = V(), M = new THREE.Matrix4(), ax = V(0, 1, 0); let m = half; o.traverse(q => { if (!q.isMesh || !q.visible || !q.geometry.attributes.position) return; const g = q.geometry.attributes.position; M.multiplyMatrices(inv, q.matrixWorld); const st = Math.max(1, Math.floor(g.count / 1200)); for (let i = 0; i < g.count; i += st) { v.fromBufferAttribute(g, i).applyMatrix4(M).multiplyScalar(sc).applyAxisAngle(ax, -n); if (v.y > .01 && v.y < .160 && Math.abs(v.z) < .10) m = Math.max(m, v.x * sg); } }); return Math.min(m, half + .040); }
/** VẬT TRÊN TAY. kind: 'box' (ôm hai bên) · 'item' (đỡ dưới đáy) · 'book' (cầm thiệp mở). k: 0 nằm ở chỗ đặt (at, yaw) · 1 trên tay. g: 0 tay còn tự do · 1 tay đã áp */
export class Held {
  constructor(who, o, {kind = 'box', w = .1075, h = .172, d = .215, at = V(), yaw = 0, k = 1, y0 = 0, cx = 0, cz = 0, base = null, pad = null, grip = .085} = {}) { Object.assign(this, {who, o, kind, w, h, d, at: at.clone(), yaw, k, y0, cx, cz, base: base ?? w, pad, grip, g: k ? 1 : 0, dy: 0, dz: 0, tilt: 0, t: 0, miss: 0, near: 0}); }
  /** gọi trong lúc dựng dáng: thân + đầu đã xong, hai tay chưa */
  solve(A, c, dt) {
    const B = BODY[this.who], K = B[this.kind], y = c.char.rotation.y, sn = Math.sin(y), cs = Math.cos(y), k = this.k; this.t += dt; const mid = V().addVectors(A.b['arm.l'].getWorldPosition(a1), A.b['arm.r'].getWorldPosition(a2)).multiplyScalar(.5), root = c.char.position, fz = (mid.x - root.x) * sn + (mid.z - root.z) * cs - B.mid[1], fy = mid.y - root.y - B.mid[0];
    if (this.kind === 'book') { // thiệp mở: mép dưới gần ngực, mặt ngả về phía mắt như đọc sách
      const f = V(sn, 0, cs), be = this.lay ?? .86, zc = K.z + .010 + this.near + Math.max(0, fz) * .85; this.lf = V(cs, 0, -sn); this.up = V(0, Math.cos(be), 0).addScaledVector(f, Math.sin(be)); this.norm = V(0, Math.sin(be), 0).addScaledVector(f, -Math.cos(be)); this.bc = V(root.x + sn * zc, root.y + K.y + fy * .9 + this.dy + Math.sin(this.t * 1.7) * .002, root.z + cs * zc);
      const rt = this.lf.clone().negate(); this.o.position.copy(this.bc).addScaledVector(this.up, this.h / 2).addScaledVector(rt, this.cx); this.o.quaternion.setFromRotationMatrix(mA.makeBasis(rt, this.norm, this.up.clone().negate())); this.o.updateMatrixWorld(true); return; }
    // tâm đáy vật khi ở trên tay: theo ngực (thở, bước chân), không bao giờ chạm mặt trước áo
    const zc = K.z + .008 + this.near + this.d / 2 + Math.max(0, fz) * .85 + this.dz, yb = root.y + K.y + fy * .9 + this.dy + Math.sin(this.t * 1.7) * .002; const hx = root.x + sn * zc, hz = root.z + cs * zc; const o = this.o, hold = V(hx, yb, hz); const e = k; o.position.lerpVectors(this.at, hold, e); o.position.y += Math.sin(Math.PI * e) * (this.arc ?? .045);
    if (this.n === undefined || k <= 0) { const a = Math.atan2(Math.sin(y - this.yaw), Math.cos(y - this.yaw)); this.n = this.k > .5 ? 0 : Math.round(a / (Math.PI / 2)) * Math.PI / 2; }   /* hộp vuông: ôm theo mặt gần nhất, không xoay cả hộp trên tay */ const a = y - this.n - this.yaw, dy = Math.atan2(Math.sin(a), Math.cos(a)); o.rotation.set(0, this.yaw + dy * e, 0); o.position.addScaledVector(V(this.cx, this.y0, this.cz).applyQuaternion(o.quaternion), -e); o.updateMatrixWorld(true); if (this.after) this.after(); }
  /** hệ trục cầm: hệ của vật, xoay về phía người cầm */ q() { return this.o.quaternion.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), this.n || 0)); }
  /** điểm áp tay s trong thế giới */
  hand(s) {
    const sg = s === 'l' ? 1 : -1, o = this.o, q = this.q(), p = V(), P = PALM[this.who], u = V(0, 1, 0).applyQuaternion(q), r = V(1, 0, 0).applyQuaternion(q), f = V(0, 0, 1).applyQuaternion(q), at = (x, y, z) => p.copy(o.position).addScaledVector(r, x).addScaledVector(u, y).addScaledVector(f, z).clone();
    if (this.kind === 'box') { const th = this.pad && this.pad.s === s ? this.pad.t : 0; return {g: 'flat', P: at(sg * (this.w + th), P.over ? this.h - P.over : this.h * .62, -this.d / 2 + (this.who === 'bin' ? .056 : .044)), N: r.clone().multiplyScalar(sg), F: f.clone().addScaledVector(u, this.who === 'bin' ? .10 : -.12)}; }
    if (this.kind === 'item') { // trong lúc nhấc khỏi mặt bàn: áp hai bên hông; lên cao rồi: lật xuống đỡ đáy
      const m = this.cradle ? sm((this.k - .25) / .55) : 0, hs = Math.min(this.h * .55, .062), ws = this.at_ ? this.at_(Math.max(0, hs - .03), hs + .03) : this.w, low = this.h < .095, x = mix(ws, this.base, m), y = mix(low && P.over ? this.h - P.over : hs, 0, m), ph = mix(Math.PI / 2, .42, m); const n = r.clone().multiplyScalar(sg * Math.sin(ph)).addScaledVector(u, -Math.cos(ph)), side = {g: low ? 'flat' : 'tall'}; const zz = this.cz - Math.min(.045, this.d * .28);
      const Q0 = P[side.g], Q1 = P.web, gg = {t: mix(Q0.t, Q1.t, m), c: [0, 1, 2].map(i => mix(Q0.c[i], Q1.c[i], m))}; P.mix = gg; return {g: 'mix', P: at(this.cx + sg * x, this.y0 + y, zz), N: n, F: f.clone().addScaledVector(r, -sg * .22 * m)}; }
    // thiệp mở: hai tay kẹp mép dưới, ngón đỡ phía sau, lòng tay hướng về người đọc
    return {g: 'pinch', P: this.bc.clone().addScaledVector(this.lf, sg * this.grip), N: this.norm.clone().negate(), F: this.up.clone().addScaledVector(this.lf, sg * -.18), bulge: 0};
  }
}
