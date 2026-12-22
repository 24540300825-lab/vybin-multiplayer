// CẢNH QUAY S00–S15 (blocking, Director's Bible §07–11). Vị trí là HÀM THUẦN của thời gian t → hai máy cùng khung hình, test chạy lại được.
// Hệ xe: +Z = hướng chạy, +Y = lên, +X = phía máy quay đứng suốt chuyến (giữ trục 180°). Mét thật, gốc = chân xe; hướng xe đã làm mượt (không bám nhún / nghiêng).
// Trường: frame (rig | tree | pad), p/l = [đầu, cuối] vị trí máy / điểm nhìn, fov = [đầu, cuối] (dọc), arc = độ quay quanh điểm nhìn khi vào, in = giây hoà từ cảnh trước (0 = cắt), q = chỗ đặt QTE (tỉ lệ màn)
import * as THREE from 'three';

export const SHOTS = {
  S00: {frame: 'rig',  p: [[3.3, 2.4, 3.1], [3.1, 2.3, 2.6]], l: [[-0.2, 1.1, -0.1], [-0.2, 1.1, -0.2]], fov: [42, 42], in: 0},
  S01: {frame: 'rig',  p: [[6.5, 1.5, 2.5], [3.8, 2.5, -5.5]], l: [[0, 0.9, 1.5], [0, 0.9, 1.8]], fov: [44, 48], in: 0},
  S02: {frame: 'rig',  p: [[1.7, 2.7, -7.2], [1.7, 2.7, -7.2]], l: [[0, 0.8, 4], [0, 0.8, 4]], fov: [50, 50], in: 1.0},
  S03: {frame: 'rig',  p: [[5, 2, -4], [7, 4, -6]], l: [[0, 1.0, 1.5], [0, 1.0, 1.5]], fov: [50, 50], in: 0.9},
  S04: {frame: 'rig',  p: [[3.1, 2.35, 3.0], [3.1, 2.35, 3.0]], arc: -20, l: [[-0.2, 1.3, -0.6], [-0.2, 1.3, -0.6]], fov: [38, 38], in: 0},
  S05: {frame: 'rig',  p: [[2.95, 2.25, 2.7], [2.95, 2.25, 2.7]], l: [[-0.2, 1.3, -0.7], [-0.2, 1.3, -0.7]], fov: [38, 38], in: 0.3, q: [0.26, 0.66]},
  S06: {frame: 'rig',  p: [[5.4, 3.0, 2.4], [5.4, 3.0, 2.4]], l: [[0, 0.9, 0.8], [0, 0.9, 0.8]], fov: [46, 46], in: 0},
  S07: {frame: 'rig',  p: [[2.5, 1.75, -3.5], [2.4, 1.75, -3.4]], l: 'bag', fov: [32, 32], in: 0},
  S08: {frame: 'rig',  p: [[2.4, 2.15, -3.4], [2.3, 2.3, -3.6]], l: [[0, 1.3, -0.9], [-0.1, 1.35, -0.6]], fov: [36, 36], in: 0.35},
  S09: {frame: 'tree', p: 'approach', l: 'approach', fov: [48, 48], in: 0},
  S10: {frame: 'tree', p: 'p1', l: 'l1', fov: [48, 48], in: 1.2},
  S11: {frame: 'tree', p: 'p1', l: 'l1', fov: [48, 48], in: 0.01, q: [0.24, 0.62]},
  S12: {frame: 'tree', p: 'p1', l: 'l1', fov: [48, 48], in: 0.01},
  S13: {frame: 'tree', p: 'pull', l: 'pull', fov: [48, 48], in: 0.01},
  S14: {frame: 'tree', p: 'p2', l: 'l2', fov: [48, 48], in: 0.01},
  S15: {frame: 'pad',  p: [[21.8, 1.5, -11.9], [21.6, 1.3, -12.5]], l: [[33, 1.9, -8.6], [25.2, 1.0, -8.8]], fov: [46, 42], in: 0},
};
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smoother = t => { t = clamp(t, 0, 1); return t * t * t * (t * (t * 6 - 15) + 10); };

/** env = {cues, place(t, outVec3) vị trí xe không nhún, heading(t) hướng xe, bag(t,outVec3 local-m), TREE, HOVER, GROUND, pull(id,t) hệ số kéo gần khi bị chắn, lane(t) 0 = máy còn trong lòng cổng → 1 = đã ra ngoài} */
export function createDirector(env) {
  const {cues, TREE, HOVER, GROUND} = env;
  const dir = new THREE.Vector3(HOVER.x - TREE.x, 0, HOVER.z - TREE.z).normalize(), perp = new THREE.Vector3(-dir.z, 0, dir.x);
  const world = (d, s, y) => new THREE.Vector3(TREE.x + dir.x * d + perp.x * s, GROUND + y, TREE.z + dir.z * d + perp.z * s);
  const W = {p1: world(21, 9.5, 8.5), l1: world(0, 0, 7), p2: world(36, 15, 15), l2: world(0, 0, 6.5), aim: world(0, 0, 7)};
  const _r = new THREE.Vector3(), _v = new THREE.Vector3(), _a = {p: new THREE.Vector3(), l: new THREE.Vector3(), fov: 50}, _b = {p: new THREE.Vector3(), l: new THREE.Vector3(), fov: 50};
  const yawAt = t => { let sx = 0, sz = 0; for (let i = -3; i <= 3; i++) { const y = env.heading(t + i * 0.09); sx += Math.sin(y); sz += Math.cos(y); } return Math.atan2(sx, sz); };   // trung bình 0,54 s
  const mix = (o, a, b, k) => o.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
  function evalShot(id, t, t0, t1, o) {
    const s = SHOTS[id] || SHOTS.S02, k = smoother((t - t0) / Math.max(0.01, t1 - t0)); o.fov = s.fov[0] + (s.fov[1] - s.fov[0]) * k;
    if (s.frame === 'tree') {
      if (s.p === 'approach') { env.place(t, _r); o.p.copy(_r).addScaledVector(dir, 6.5 - k).addScaledVector(perp, 3.2 + 1.6 * k); o.p.y = _r.y + 1.9; o.l.copy(W.aim).lerp(_r, 0.5); }
      else if (s.p === 'pull') { const e = (x => x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2)(clamp((t - t0) / (t1 - t0), 0, 1)); o.p.lerpVectors(W.p1, W.p2, e); o.l.lerpVectors(W.l1, W.l2, e); }
      else { o.p.copy(W[s.p]); o.l.copy(W[s.l]); }
    } else if (s.frame === 'pad') { mix(o.p, s.p[0], s.p[1], k); mix(o.l, s.l[0], s.l[1], k); }
    else {
      const y = yawAt(t), sn = Math.sin(y), cs = Math.cos(y); env.place(t, _r);
      const put = (out, v) => out.set(_r.x + v.x * cs + v.z * sn, _r.y + v.y, _r.z - v.x * sn + v.z * cs);
      if (s.l === 'bag') env.bag(t, _v); else mix(_v, s.l[0], s.l[1], k);
      const lx = _v.x, lz = _v.z; put(o.l, _v);
      mix(_v, s.p[0], s.p[1], k);
      if (id === 'S02' && env.lane) { const e = env.lane(t); _v.x *= e; _v.y += (1.95 - _v.y) * (1 - e); }   // còn trong lòng cổng: máy đi chính giữa, thấp hơn → không quẹt trụ
      if (s.arc) { const a = s.arc * Math.PI / 180 * (1 - k), dx = _v.x - lx, dz = _v.z - lz, ca = Math.cos(a), sa = Math.sin(a); _v.x = lx + dx * ca + dz * sa; _v.z = lz - dx * sa + dz * ca; }
      put(o.p, _v);
    }
    const f = env.pull ? env.pull(id, t) : 1; if (f < 1) o.p.lerpVectors(o.l, o.p, f);
    return o;
  }
  // cảnh trước cảnh đang chạy (để hoà)
  const prevOf = c => cues.at(c.t0 - 0.001);
  function pose(t, out) {
    const c = cues.at(t), s = SHOTS[c.shot] || SHOTS.S02; evalShot(c.shot, t, c.t0, c.t1, _a);
    let cut = false, w = 1;
    if (s.in > 0 && c.t0 > 0) { w = smoother((t - c.t0) / s.in); if (w < 1) { const pc = prevOf(c); if (pc.shot !== c.shot) { evalShot(pc.shot, t, pc.t0, pc.t1, _b); _a.p.lerpVectors(_b.p, _a.p, w); _a.l.lerpVectors(_b.l, _a.l, w); _a.fov = _b.fov + (_a.fov - _b.fov) * w; } } }
    else cut = true;
    out.p.copy(_a.p); out.l.copy(_a.l); out.fov = _a.fov; out.cue = c; out.cut = cut; out.frame = s.frame; return out;
  }
  return {pose, evalShot, W};
}
