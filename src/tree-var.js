// BIẾN THỂ CÂY HANA: từ 2 cây gốc (tree1, tree2) dựng thêm nhiều dáng tán khác nhau ngay lúc tải — không thêm file tải về.
// Mỗi biến thể = 1 hàm biến dạng TẤT ĐỊNH (cùng tham số → cùng kết quả) áp lên vị trí từng lá + cành của CẢ 3 cấp LOD:
//   1) tán thành CỤM lồi lõm (noise theo hướng từ tâm tán) → silhouette không còn tròn đều như kẹo mút
//   2) khoét KHE hở ở rìa tán (lá bị xoá = thu về 1 điểm, giữ nguyên chỉ số → dùng chung index/uv/màu với cây gốc, tiết kiệm bộ nhớ)
//   3) dáng tổng: bè ra / cao gầy / thấp, nghiêng theo hướng gió, đỉnh tán dẹt hoặc nhọn
// Cành biến dạng cùng hàm (phần trong tán) → thân/cành không lòi ra ngoài lá. Decal xa: tools/tree_var_decal.py áp đúng hàm này lên ảnh decal gốc.
import * as THREE from 'three';

// ---- noise số nguyên (port y hệt sang Python: tools/tree_var_decal.py) ----
function h3(x, y, z, s) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(z | 0, 1274126177) ^ Math.imul(s | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
  return (h >>> 0) / 4294967295;
}
const sm = t => t * t * (3 - 2 * t);
export function vnoise(x, y, z, s) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), fx = sm(x - ix), fy = sm(y - iy), fz = sm(z - iz);
  const L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(ix, iy, iz, s), h3(ix + 1, iy, iz, s), fx), L(h3(ix, iy + 1, iz, s), h3(ix + 1, iy + 1, iz, s), fx), fy),
           L(L(h3(ix, iy, iz + 1, s), h3(ix + 1, iy, iz + 1, s), fx), L(h3(ix, iy + 1, iz + 1, s), h3(ix + 1, iy + 1, iz + 1, s), fx), fy), fz);
}

// ---- tham số từng biến thể (v0 = cây gốc) ----
// Dáng tán như cây thật: tán = hợp của vài CỤM CÀNH tròn (như cây lá rộng nhìn xa: mép tán gợn tròn kiểu mây, không méo/vuông),
// khe giữa các cụm hơi thưa lá (lọt trời). seed quyết định vị trí cụm; n: số cụm lớn; sx/sy/sz: dáng tổng nhẹ; lx/lz: nghiêng nhẹ theo gió
export const TREE_VARS = {
  tree1: [
    {seed: 11, n: 5, sx: 1.20, sy: 0.92, sz: 1.14, lx: 0.03, lz: -0.01},
    {seed: 23, n: 4, sx: 0.84, sy: 1.10, sz: 0.86, lx: -0.04, lz: 0.02},
    {seed: 37, n: 6, sx: 1.06, sy: 1.00, sz: 1.10, lx: 0.00, lz: 0.05},
    {seed: 41, n: 3, sx: 1.28, sy: 0.88, sz: 1.20, lx: 0.00, lz: 0.00},
    {seed: 53, n: 5, sx: 0.95, sy: 1.05, sz: 1.00, lx: 0.06, lz: 0.02},
  ],
  tree2: [
    {seed: 61, n: 5, sx: 1.08, sy: 1.0, sz: 1.12, lx: -0.02, lz: -0.04},
    {seed: 73, n: 4, sx: 0.86, sy: 1.10, sz: 0.88, lx: 0.05, lz: 0.00},
    {seed: 89, n: 6, sx: 1.0, sy: 1.04, sz: 0.98, lx: 0.00, lz: 0.06},
    {seed: 97, n: 3, sx: 1.12, sy: 0.97, sz: 1.08, lx: 0.03, lz: 0.03},
    {seed: 101, n: 5, sx: 0.98, sy: 1.04, sz: 1.04, lx: -0.06, lz: 0.02},
  ],
};

// cụm cành (toạ độ chuẩn hoá theo khung tán: tán gốc ≈ quả cầu bán kính 1)
export function clumps(q) {
  if (q._c) return q._c;
  const C = [{x: 0, y: -0.02, z: 0, r: 0.9}];             // lõi tán: giữ khối chung, không để thủng giữa
  const a0 = h3(1, 2, 3, q.seed) * 6.283;
  for (let i = 0; i < q.n; i++) {
    const a = a0 + i / q.n * 6.283 + (h3(i, 7, 1, q.seed) - 0.5) * 1.1;
    const el = 0.12 + h3(i, 3, 9, q.seed) * 0.6;          // chỉ nửa trên: mép đỉnh/vai tán gợn vòm, đáy tán giữ như cây gốc          // độ cao cụm: từ ngang thân tới gần ngọn
    const d = 0.42 + h3(i, 5, 2, q.seed) * 0.14, ce = Math.cos(Math.asin(Math.min(0.95, el)));
    C.push({x: Math.cos(a) * ce * d, y: el * d * 0.95, z: Math.sin(a) * ce * d, r: 0.5 + h3(i, 9, 4, q.seed) * 0.12});
  }
  C.push({x: (h3(5, 5, 5, q.seed) - 0.5) * 0.2, y: 0.25, z: (h3(6, 6, 6, q.seed) - 0.5) * 0.2, r: 0.7});   // ngọn tròn
  return (q._c = C);
}
// bán kính tán (chuẩn hoá) theo hướng d: điểm ra khỏi hợp các cụm, làm mượt nhẹ (log-sum-exp) → mép gợn tròn tự nhiên
export function shellR(nx, ny, nz, q) {
  let acc = 0; const K = 14;
  for (const c of clumps(q)) {
    const b = nx * c.x + ny * c.y + nz * c.z, disc = b * b - (c.x * c.x + c.y * c.y + c.z * c.z - c.r * c.r);
    if (disc <= 0) continue;
    acc += Math.exp(K * (b + Math.sqrt(disc)));
  }
  return acc > 0 ? Math.log(acc) / K : 0.7;
}

// khung tán (đo từ cuống lá LOD0 của cây gốc) — dùng chung cho mọi LOD để các cấp khớp nhau
function crownFrame(kit) {
  const b = new THREE.Box3(), v = new THREE.Vector3();
  for (const p of kit.lods[0].parts) { const lc = p.geometry.attributes._lc; if (!lc) continue;
    for (let i = 0; i < lc.count; i++) { v.fromBufferAttribute(lc, i).applyMatrix4(p.matrix); b.expandByPoint(v); } }
  const c = b.getCenter(new THREE.Vector3()), r = b.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  return {c, r, H: kit.lods[0].max.y, y0: b.min.y};
}

// hệ số co giãn bán kính tán theo hướng (tán gốc gần cầu → đo tỉ lệ shell / 1, giữ đáy tán gần như cũ)
function radialF(nx, ny, nz, q) {
  let f = shellR(nx, ny, nz, q) / 0.97;
  f = Math.min(1.22, Math.max(0.85, f));
  let k = Math.max(0, Math.min(1, (0.2 - ny) / 0.55)); k = k * k * (3 - 2 * k);   // nửa dưới tán: chuyển mượt về dáng gốc (không tạo gờ/cánh)
  return f + (1 - f) * k;
}
// p (toạ độ cây) → điểm mới. w: mức áp dáng tán (lá 1, cành theo độ cao)
export function deform(P, fr, q, w, out) {
  const H = fr.H;
  let x = P.x, y = P.y, z = P.z;
  if (w > 0) {
    const dx = (x - fr.c.x) / fr.r.x, dy = (y - fr.c.y) / fr.r.y, dz = (z - fr.c.z) / fr.r.z, L = Math.hypot(dx, dy, dz) || 1e-6;
    const f = radialF(dx / L, dy / L, dz / L, q), g = 1 + (f - 1) * w * Math.min(1, L * 1.2);
    x = fr.c.x + (x - fr.c.x) * g; y = fr.c.y + (y - fr.c.y) * g; z = fr.c.z + (z - fr.c.z) * g;
  }
  const t = Math.max(0, y / H), lean = Math.pow(t, 1.8) * H;
  out.set(x * q.sx + q.lx * lean, y * q.sy, z * q.sz + q.lz * lean);
  return out;
}
// lá bị bỏ: rìa tán ở khe giữa 2 cụm thưa bớt (lọt trời như tán thật) + mép tán hơi lác đác
export function carved(P, fr, q) {
  const dx = (P.x - fr.c.x) / fr.r.x, dy = (P.y - fr.c.y) / fr.r.y, dz = (P.z - fr.c.z) / fr.r.z, L = Math.hypot(dx, dy, dz) || 1e-6;
  if (L < 0.7) return false;
  const f = shellR(dx / L, dy / L, dz / L, q) / 0.97, hh = h3(Math.round(P.x * 1000), Math.round(P.y * 1000), Math.round(P.z * 1000), q.seed + 3);
  const gap = Math.max(0, 0.95 - f) * 2.2;                  // khe giữa cụm
  return hh < Math.min(0.55, gap + 0.06) * Math.min(1, (L - 0.7) / 0.25);
}

const IDENT = new THREE.Matrix4();
function variantGeometry(src, M, fr, q, kind) {
  const g = new THREE.BufferGeometry(), pos = src.attributes.position, n = pos.count;
  for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);     // dùng chung uv / màu lá / pháp tuyến khối
  g.setIndex(src.index);
  const P = new Float32Array(n * 3), v = new THREE.Vector3(), c = new THREE.Vector3(), o = new THREE.Vector3(), nc = new THREE.Vector3();
  const lcA = src.attributes._lc, ident = M.equals(IDENT);
  if (kind === 'leaf' && lcA) {
    const LC = new Float32Array(n * 3);
    const memo = new Map();
    for (let i = 0; i < n; i++) {
      c.fromBufferAttribute(lcA, i); if (!ident) c.applyMatrix4(M);
      const key = c.x.toFixed(4) + ',' + c.y.toFixed(4) + ',' + c.z.toFixed(4);
      let r = memo.get(key);
      if (!r) { const cut = carved(c, fr, q); deform(c, fr, q, 1, nc); r = {x: nc.x, y: nc.y, z: nc.z, cut}; memo.set(key, r); }
      v.fromBufferAttribute(pos, i); if (!ident) v.applyMatrix4(M);
      o.subVectors(v, c);
      const s = r.cut ? 0 : 1;
      P[i * 3] = r.x + o.x * s * q.sx; P[i * 3 + 1] = r.y + o.y * s * q.sy; P[i * 3 + 2] = r.z + o.z * s * q.sz;
      LC[i * 3] = r.x; LC[i * 3 + 1] = r.y; LC[i * 3 + 2] = r.z;
    }
    g.setAttribute('_lc', new THREE.BufferAttribute(LC, 3));
  } else {
    // cành/thân: phần thấp hơn gốc tán chỉ nhận dáng tổng; phần trong tán nhận cả cụm tán (để ngọn cành đi theo lá)
    const y0 = fr.y0 + fr.r.y * 0.25, y1 = fr.c.y;
    for (let i = 0; i < n; i++) {
      v.fromBufferAttribute(pos, i); if (!ident) v.applyMatrix4(M);
      const w = Math.min(1, Math.max(0, (v.y - y0) / Math.max(0.01, y1 - y0)));
      deform(v, fr, q, w * w * (3 - 2 * w), o);
      P[i * 3] = o.x; P[i * 3 + 1] = o.y; P[i * 3 + 2] = o.z;
    }
    if (src.attributes.normal && !ident) g.setAttribute('normal', src.attributes.normal);   // pháp tuyến: biến dạng nhẹ → giữ
  }
  g.setAttribute('position', new THREE.BufferAttribute(P, 3));
  g.computeBoundingBox(); g.computeBoundingSphere();
  return g;
}

// thêm biến thể vào kits (kits.tree1_v1 …). Trả danh sách id cây (gốc + biến thể)
export function addTreeVariants(kits) {
  const ids = [];
  for (const base of Object.keys(TREE_VARS)) {
    const K = kits[base]; if (!K) continue;
    ids.push(base);
    const fr = crownFrame(K);
    TREE_VARS[base].forEach((q, vi) => {
      const id = base + '_v' + (vi + 1);
      const lods = K.lods.map(L => {
        const parts = L.parts.map(p => ({geometry: variantGeometry(p.geometry, p.matrix, fr, q, p.leaf === 'leaf' ? 'leaf' : 'solid'), material: p.material, matrix: IDENT, leaf: p.leaf}));
        const b = new THREE.Box3(); parts.forEach(p => b.union(p.geometry.boundingBox));
        return {parts, size: b.getSize(new THREE.Vector3()), min: b.min.clone(), max: b.max.clone()};
      });
      kits[id] = {kind: K.kind, lods, base};
      ids.push(id);
    });
  }
  return ids;
}
