// DIỄN XUẤT TRÊN XE — lớp cộng thêm lên XƯƠNG sau khi clip của nhân vật đã chạy (mixer), trước khi tính mặt + skin. Không sửa mesh, weight, clip hay file nhân vật nào;
// mọi xương bị chạm được trả về nguyên giá trị ở đầu khung sau (restore) và khi xuống xe.
// Rig Auto-Rig Pro đã nướng: tay (arm_stretch, forearm_stretch) và đầu (head_scale_fix) là con của c_traj, KHÔNG là con của thân → quay thân phải quay kèm chúng.
import * as THREE from 'three';
const V = () => new THREE.Vector3(), Q = () => new THREE.Quaternion(), M = () => new THREE.Matrix4();
const m1 = M(), m2 = M(), m3 = M(), inv = M(), t1 = V(), t2 = V(), s1 = V(), q1 = Q(), q2 = Q(), ONE = new THREE.Vector3(1, 1, 1);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

export class Actor {
  constructor(c) {
    this.c = c; this.root = c.char; const b = n => c.char.getObjectByName(THREE.PropertyBinding.sanitizeNodeName(n)); this.touched = new Map(); this.b = {};
    for (const n of ['c_spine_01.x', 'c_spine_02.x', 'c_spine_03.x', 'c_neck.x', 'head_scale_fix.x', 'head.x']) this.b[n] = b(n);
    for (const s of ['l', 'r']) for (const n of ['c_shoulder', 'arm', 'forearm', 'hand', 'arm_stretch', 'forearm_stretch', 'arm_twist', 'index1_rot', 'middle1_rot', 'ring1_rot', 'thumb1_rot', 'c_index2', 'c_middle2', 'c_ring2']) this.b[n + '.' + s] = b(n + '.' + s);
    this.ok = !!(this.b['c_spine_01.x'] && this.b['head_scale_fix.x'] && this.b['arm.l'] && this.b['hand.l']); if (!this.ok) console.warn('[noel] thiếu xương diễn xuất', c.id);
  }
  _keep(o) { if (!this.touched.has(o)) this.touched.set(o, [o.position.clone(), o.quaternion.clone(), o.scale.clone()]); else { const k = this.touched.get(o); if (!k.on) { k[0].copy(o.position); k[1].copy(o.quaternion); k[2].copy(o.scale); } } this.touched.get(o).on = true; }
  /** đầu khung: trả xương về đúng như clip đã đặt */
  restore() { for (const [o, k] of this.touched) if (k.on) { o.position.copy(k[0]); o.quaternion.copy(k[1]); o.scale.copy(k[2]); k.on = false; } }
  /** nhân ma trận thế giới của xương với phép dời hình D */
  _apply(o, D) { if (!o) return; this._keep(o); m2.multiplyMatrices(D, o.matrixWorld); inv.copy(o.parent.matrixWorld).invert(); m3.multiplyMatrices(inv, m2); m3.decompose(o.position, o.quaternion, o.scale); o.updateMatrixWorld(true); }
  _rot(pivot, q, out = m1) { out.makeRotationFromQuaternion(q); t1.copy(pivot).applyMatrix4(out); out.setPosition(pivot.x - t1.x, pivot.y - t1.y, pivot.z - t1.z); return out; }
  /** gọi một lần mỗi khung sau khi đặt char.position/quaternion */
  begin() { this.root.updateMatrixWorld(true); this.rq = this.root.quaternion; }
  axis(x, y, z, a, o) { t2.set(x, y, z).applyQuaternion(this.rq); return o.setFromAxisAngle(t2, a); }
  /** thân: fwd (gập trước +), side (nghiêng về trái nhân vật +), twist (xoay sang trái +) — rad, chia cho 3 đốt */
  spine(fwd, side, twist) { const B = this.b; for (const [n, k] of [['c_spine_01.x', .34], ['c_spine_02.x', .33], ['c_spine_03.x', .33]]) { const o = B[n]; if (!o) continue; o.getWorldPosition(s1); const q = this.axis(0, 1, 0, twist * k, q1).multiply(this.axis(0, 0, 1, -side * k, q2)); q.multiply(this.axis(1, 0, 0, fwd * k, q2)); const D = this._rot(s1, q, M_S);
      this._apply(o, D); for (const x of ['head_scale_fix.x', 'arm_stretch.l', 'arm_stretch.r', 'forearm_stretch.l', 'forearm_stretch.r']) this._apply(B[x], D); } }
  /** đầu: yaw (+ sang trái nhân vật), pitch (+ cúi), roll (+ nghiêng về trái); cổ nhận 30% */
  head(yaw, pitch, roll) { const B = this.b, n = B['c_neck.x']; if (!n) return; const go = (o, k, list) => { o.getWorldPosition(s1); const q = this.axis(0, 1, 0, yaw * k, q1).multiply(this.axis(0, 0, 1, -roll * k, q2)); q.multiply(this.axis(1, 0, 0, pitch * k, q2)); const D = this._rot(s1, q, M_S); for (const x of list) this._apply(x, D); };
    go(n, .3, [n, B['head_scale_fix.x']]); go(B['head_scale_fix.x'], .7, [B['head_scale_fix.x']]); }
  headPos(o = V()) { return this.b['head.x'].getWorldPosition(o); }
  handPos(s, o = V()) { return this.b['hand.' + s].getWorldPosition(o); }
  /** tâm nắm tay THẬT (giữa lòng bàn tay và đốt ngón đã khép) → vật cầm đặt ở đây chứ không ước lượng từ cổ tay. Rig không có xương ngón → false */
  palmPos(s, o) { const M1 = this.b['middle1_rot.' + s], M2 = this.b['c_middle2.' + s], H = this.b['hand.' + s]; if (!M1 || !M2 || !H) return false; H.getWorldPosition(A0); M1.getWorldPosition(A1); M2.getWorldPosition(A2); o.copy(A0).multiplyScalar(.18).addScaledVector(A1, .32).addScaledVector(A2, .50); return true; }
  /** tay hai đốt tới đích T (thế giới), pole = hướng khuỷu (toạ độ nhân vật), w = 0..1. Tay ngắn (≈ 21 cm) → đích ngoài tầm được kẹp mềm */
  arm(s, T, w = 1, pole = [s === 'l' ? .7 : -.7, -1, -.25]) {
    if (w < .003) return; const B = this.b, S = B['arm.' + s].getWorldPosition(A0), E = B['forearm.' + s].getWorldPosition(A1), W = B['hand.' + s].getWorldPosition(A2); const a = S.distanceTo(E), b = E.distanceTo(W);
    const G = A3.copy(W).lerp(T, w), d0 = A4.subVectors(G, S), L = d0.length(), d = clamp(L, Math.abs(a - b) + .012, (a + b) * .985); d0.divideScalar(Math.max(L, 1e-5)); G.copy(S).addScaledVector(d0, d);
    const P = A5.set(pole[0], pole[1], pole[2]).applyQuaternion(this.rq); if (w < 1) { A6.subVectors(E, S).normalize(); P.normalize().lerp(A6, 1 - w); } P.addScaledVector(d0, -P.dot(d0)).normalize();
    const ca = clamp((a * a + d * d - b * b) / (2 * a * d), -1, 1), E2 = A7.copy(S).addScaledVector(d0, a * ca).addScaledVector(P, a * Math.sqrt(1 - ca * ca));
    A6.subVectors(E, S).normalize(); A8.subVectors(E2, S).normalize(); q1.setFromUnitVectors(A6, A8); let D = this._rot(S, q1, M_S); for (const n of ['arm.', 'arm_twist.', 'arm_stretch.', 'forearm_stretch.']) this._apply(B[n + s], D);
    B['forearm.' + s].getWorldPosition(E2); B['hand.' + s].getWorldPosition(W); A6.subVectors(W, E2).normalize(); A8.subVectors(G, E2).normalize(); q1.setFromUnitVectors(A6, A8); D = this._rot(E2, q1, M_S); for (const n of ['forearm.', 'forearm_stretch.']) this._apply(B[n + s], D); }
  /** xoay bàn tay quanh cổ tay (toạ độ nhân vật) */
  hand(s, rx, ry, rz) { const o = this.b['hand.' + s]; if (!o || !(rx || ry || rz)) return; o.getWorldPosition(s1); const q = this.axis(0, 1, 0, ry, q1).multiply(this.axis(0, 0, 1, rz, q2)); q.multiply(this.axis(1, 0, 0, rx, q2)); this._apply(o, this._rot(s1, q, M_S)); }
  /** xoay bàn tay cho ngón theo F và lòng bàn tay hướng N (toạ độ nhân vật), tối đa ~72° để cổ tay không bị bóp */
  aim(s, F, N, w) { const H = this.b['hand.' + s], I = this.b['index1_rot.' + s], R = this.b['ring1_rot.' + s]; if (w < .01 || !H || !I || !R) return; H.getWorldPosition(A0); I.getWorldPosition(A1); R.getWorldPosition(A2); const f = A4.addVectors(A1, A2).multiplyScalar(.5).sub(A0).normalize(), ax = A3.subVectors(A2, A1), n = A5.crossVectors(ax, f).multiplyScalar(s === 'l' ? 1 : -1).normalize(); ax.crossVectors(f, n); m2.makeBasis(f, n, ax);
    const f2 = A6.set(...F).applyQuaternion(this.rq).normalize(), n2 = A7.set(...N).applyQuaternion(this.rq); n2.addScaledVector(f2, -n2.dot(f2)).normalize(); m3.makeBasis(f2, n2, A8.crossVectors(f2, n2)); q1.setFromRotationMatrix(m2).invert().premultiply(q2.setFromRotationMatrix(m3)); q2.identity(); const an = q2.angleTo(q1); q2.slerp(q1, w * Math.min(1, 1.25 / Math.max(an, .01))); this._apply(H, this._rot(A0, q2, M_S)); }
  /** nắm tay: gập ngón quanh trục ngang bàn tay (chỉ rig có xương ngón — Bin) */
  grip(s, k) { if (k < .01) return; const H = this.b['hand.' + s], I = this.b['index1_rot.' + s], R = this.b['ring1_rot.' + s]; if (!H || !I || !R) return; H.getWorldPosition(A0); I.getWorldPosition(A1); R.getWorldPosition(A2); const ax = A3.subVectors(A2, A1).normalize(), f = A4.addVectors(A1, A2).multiplyScalar(.5).sub(A0).normalize(); /* ngón gập xuống */ const dn = A5.set(0, -1, 0).applyQuaternion(this.rq); const sg = A6.crossVectors(ax, f).dot(dn) >= 0 ? 1 : -1; q1.setFromAxisAngle(ax, sg * k * .95);
    for (const n of ['index1_rot.', 'middle1_rot.', 'ring1_rot.']) { const o = this.b[n + s]; if (o) this._apply(o, this._rot(o.getWorldPosition(s1), q1, M_S)); } for (const n of ['c_index2.', 'c_middle2.', 'c_ring2.']) { const o = this.b[n + s]; if (o) this._apply(o, this._rot(o.getWorldPosition(s1), q1, M_S)); } }
}
const M_S = M(), A0 = V(), A1 = V(), A2 = V(), A3 = V(), A4 = V(), A5 = V(), A6 = V(), A7 = V(), A8 = V(); void ONE;

/** lò xo tới hạn cho một vector tham số: phần tử theo tần số riêng (đầu nhanh hơn thân → tự có overlap) */
export class Springs {
  constructor() { this.v = {}; }
  to(k, x, dt, w = 9, z = 1) { let s = this.v[k]; if (!s) s = this.v[k] = {x, v: 0}; const n = Math.max(1, Math.ceil(dt * w / .5)), h = dt / n; for (let i = 0; i < n; i++) { const a = w * w * (x - s.x) - 2 * z * w * s.v; s.v += a * h; s.x += s.v * h; } return s.x; }
  set(k, x) { this.v[k] = {x, v: 0}; return x; }
  clear() { this.v = {}; }
}
