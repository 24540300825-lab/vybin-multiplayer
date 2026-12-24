// Dò tia nhanh cho lưới tĩnh nặng — kết quả Y HỆT THREE.Mesh.raycast, chỉ bỏ qua các khối tam giác mà tia không đi qua.
// Trước đây: đứng gần điểm tương tác → cứ 8 khung dò toàn bộ tam giác căn nhà 1 lần (~45 ms trên RTX 4060 + i9 = giật đều); bấm chuột để đi cũng khựng tương tự.
// Mỗi lưới chia khối 128 tam giác liền nhau, có hộp bao riêng (tính 1 lần, rải ra nhiều khung bằng warm()).
import * as THREE from 'three';
const CH = 128, MIN = 512, boxes = new WeakMap(), base = THREE.Mesh.prototype.raycast;
const M = new THREE.Matrix4(), R = new THREE.Ray(), S = new THREE.Sphere();
function build(g, deadline = Infinity) {
  const P = g.attributes.position, I = g.index, n = Math.floor((I ? I.count : P.count) / 3); let b = boxes.get(g);
  if (!b || b.P !== P || b.v !== P.version || b.n !== n) boxes.set(g, b = {P, v: P.version, n, i: 0, a: new Float32Array(Math.ceil(n / CH) * 6)});
  for (const N = b.a.length / 6; b.i < N;) {
    let x0 = Infinity, y0 = Infinity, z0 = Infinity, x1 = -Infinity, y1 = -Infinity, z1 = -Infinity;
    for (let k = b.i * CH * 3, e = Math.min(n * 3, k + CH * 3); k < e; k++) { const v = I ? I.getX(k) : k, x = P.getX(v), y = P.getY(v), z = P.getZ(v);
      if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; if (z < z0) z0 = z; if (z > z1) z1 = z; }
    const e = 1e-5 + 1e-6 * Math.max(Math.abs(x0), Math.abs(x1), Math.abs(y0), Math.abs(y1), Math.abs(z0), Math.abs(z1)), q = b.i * 6, a = b.a;
    a[q] = x0 - e; a[q + 1] = y0 - e; a[q + 2] = z0 - e; a[q + 3] = x1 + e; a[q + 4] = y1 + e; a[q + 5] = z1 + e; b.i++;
    if ((b.i & 15) === 0 && performance.now() > deadline) return null;
  }
  return b;
}
function raycast(rc, hits) {
  const g = this.geometry, P = g && g.attributes.position, d = g && g.drawRange;
  if (!P || g.morphAttributes.position || d.start !== 0 || d.count !== Infinity) return base.call(this, rc, hits);
  if (!g.boundingSphere) g.computeBoundingSphere(); S.copy(g.boundingSphere).applyMatrix4(this.matrixWorld); if (!rc.ray.intersectsSphere(S)) return;
  const b = build(g), A = b.a, N = A.length / 6; R.copy(rc.ray).applyMatrix4(M.copy(this.matrixWorld).invert());
  const o = R.origin, v = R.direction, ix = 1 / (v.x || 1e-20), iy = 1 / (v.y || 1e-20), iz = 1 / (v.z || 1e-20); let from = -1;
  for (let c = 0; c <= N; c++) {
    let hit = false;
    if (c < N) { const q = c * 6; let l = (A[q] - o.x) * ix, h = (A[q + 3] - o.x) * ix, t; if (l > h) { t = l; l = h; h = t; }
      let l2 = (A[q + 1] - o.y) * iy, h2 = (A[q + 4] - o.y) * iy; if (l2 > h2) { t = l2; l2 = h2; h2 = t; } if (l2 > l) l = l2; if (h2 < h) h = h2;
      l2 = (A[q + 2] - o.z) * iz; h2 = (A[q + 5] - o.z) * iz; if (l2 > h2) { t = l2; l2 = h2; h2 = t; } if (l2 > l) l = l2; if (h2 < h) h = h2; hit = h >= 0 && l <= h; }
    if (hit) { if (from < 0) from = c; } else if (from >= 0) { d.start = from * CH * 3; d.count = (c - from) * CH * 3; try { base.call(this, rc, hits); } finally { d.start = 0; d.count = Infinity; } from = -1; }
  }
}
// gắn cho các lưới đủ nặng; trả hàm warm(ms): gọi mỗi khung, chuẩn bị dần, true khi xong
export function fastRaycast(meshes) {
  const L = meshes.filter(o => o.isMesh && !o.isSkinnedMesh && !o.isInstancedMesh && o.raycast === base && o.geometry && o.geometry.attributes.position && (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 >= MIN);
  L.forEach(o => { o.raycast = raycast; }); let i = 0;
  return (ms = 1) => { const end = performance.now() + ms; while (i < L.length) { if (L[i].geometry.attributes.position && !build(L[i].geometry, end)) return false; i++; if (performance.now() > end) return false; } return true; };
}
