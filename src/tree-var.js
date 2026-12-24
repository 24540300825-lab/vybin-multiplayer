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

// ---- tham số từng biến thể (v0 = cây gốc) — CÙNG LOÀI, khác TUỔI / CỠ như cây thật ----
export const TREE_VARS = {
  // KHÔNG thu nhỏ cả cây: cùng loài, cỡ gần như nhau, chỉ khác CẤU TRÚC — thân (tw: dày/mảnh, fl: gốc loe), khối tán (cw bè, ch cao, raise gốc tán),
  // cành (sp: cụm cành xoè xa tâm → cành chính lộ), độ dày lá (gap: thưa lá giữa cụm). Lá giữ đúng cỡ thật.
  tree1: [
    {seed: 11, tw: 0.58, fl: 0.0, cw: 0.84, ch: 1.0, raise: 0.08, n: 3, sp: 0.9, gap: 0.35, lx: 0.02, lz: 0.0},    // cây trẻ: thân mảnh, tán nhỏ thưa
    {seed: 23, tw: 1.1, fl: 0.15, cw: 1.18, ch: 1.0, raise: 0.02, n: 6, sp: 1.05, gap: 0.0, lx: 0.0, lz: 0.02},    // trưởng thành: tán dày nặng
    {seed: 37, tw: 1.5, fl: 0.45, cw: 1.32, ch: 0.92, raise: 0.06, n: 7, sp: 1.3, gap: 0.42, lx: 0.03, lz: -0.02},  // lâu năm: thân đồ sộ, gốc loe, cành xoè lộ
    {seed: 41, tw: 0.9, fl: 0.08, cw: 0.92, ch: 0.96, raise: 0.16, n: 5, sp: 1.0, gap: 0.12, lx: -0.03, lz: 0.02},  // thân trơn cao, tán nâng
    {seed: 53, tw: 1.3, fl: 0.3, cw: 1.26, ch: 0.9, raise: -0.06, n: 5, sp: 1.15, gap: 0.15, lx: 0.04, lz: 0.03},   // gốc to, tán thấp xoè
  ],
  tree2: [
    {seed: 61, tw: 0.6, fl: 0.0, cw: 0.86, ch: 1.0, raise: 0.08, n: 3, sp: 0.9, gap: 0.35, lx: -0.02, lz: 0.0},
    {seed: 73, tw: 1.1, fl: 0.15, cw: 1.16, ch: 1.0, raise: 0.02, n: 6, sp: 1.05, gap: 0.0, lx: 0.02, lz: 0.0},
    {seed: 89, tw: 1.45, fl: 0.45, cw: 1.3, ch: 0.93, raise: 0.06, n: 7, sp: 1.3, gap: 0.4, lx: 0.0, lz: 0.03},
    {seed: 97, tw: 0.9, fl: 0.08, cw: 0.92, ch: 0.97, raise: 0.15, n: 5, sp: 1.0, gap: 0.12, lx: 0.03, lz: -0.02},
    {seed: 101, tw: 1.28, fl: 0.3, cw: 1.14, ch: 0.96, raise: -0.04, n: 6, sp: 1.15, gap: 0.15, lx: -0.04, lz: 0.02},
  ],
};

// cụm cành (toạ độ chuẩn hoá theo khung tán: tán gốc ≈ quả cầu bán kính 1)
export function clumps(q) {
  if (q._c) return q._c;
  const C = [{x: 0, y: -0.02, z: 0, r: 0.9 - 0.12 * q.gap}];
  const a0 = h3(1, 2, 3, q.seed) * 6.283;
  for (let i = 0; i < q.n; i++) {
    const a = a0 + i / q.n * 6.283 + (h3(i, 7, 1, q.seed) - 0.5) * 1.1;
    const el = 0.05 + h3(i, 3, 9, q.seed) * 0.62;
    const d = (0.42 + h3(i, 5, 2, q.seed) * 0.14) * q.sp, ce = Math.cos(Math.asin(Math.min(0.95, el)));
    C.push({x: Math.cos(a) * ce * d, y: el * d * 0.95, z: Math.sin(a) * ce * d, r: 0.5 + h3(i, 9, 4, q.seed) * 0.12});
  }
  C.push({x: (h3(5, 5, 5, q.seed) - 0.5) * 0.2, y: 0.25, z: (h3(6, 6, 6, q.seed) - 0.5) * 0.2, r: 0.7});
  return (q._c = C);
}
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
function radialF(nx, ny, nz, q) {
  let f = shellR(nx, ny, nz, q) / 0.97;
  f = Math.min(1.22 + 0.1 * q.gap, Math.max(0.8, f));
  let k = Math.max(0, Math.min(1, (0.2 - ny) / 0.55)); k = k * k * (3 - 2 * k);
  return f + (1 - f) * k;
}
const ss = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
// p (toạ độ cây, gốc thân tại x=z=0) → điểm mới. w: mức áp dáng cụm tán (lá 1, cành theo độ cao)
export function deform(P, fr, q, w, out) {
  const H = fr.H, y0 = fr.y0, R = q.raise * H;
  let x = P.x, y = P.y, z = P.z;
  if (w > 0) {
    const dx = (x - fr.c.x) / fr.r.x, dy = (y - fr.c.y) / fr.r.y, dz = (z - fr.c.z) / fr.r.z, L = Math.hypot(dx, dy, dz) || 1e-6;
    const f = radialF(dx / L, dy / L, dz / L, q), g = 1 + (f - 1) * w * Math.min(1, L * 1.2);
    x = fr.c.x + (x - fr.c.x) * g; y = fr.c.y + (y - fr.c.y) * g; z = fr.c.z + (z - fr.c.z) * g;
    // tán bè: cành ngoài rủ xuống → mặt dưới tán cong tròn như cây thật (không phẳng kiểu cây cảnh / cái ô)
    const dr = Math.max(0, q.cw - 0.95) * 1.5, hd = Math.min(1.2, Math.hypot(dx, dz));
    if (dr > 0) y -= dr * fr.r.y * hd * hd * ss((0.7 - dy) / 0.9) * w;
  }
  const wc = ss((P.y - (y0 - 0.35 * fr.r.y)) / (0.6 * fr.r.y)), fh = Math.max(0, 1 - P.y / (0.11 * H));
  const hs = wc * q.cw + (1 - wc) * q.tw * (1 + q.fl * fh * fh * fh);   // tán bè theo cw; thân to theo tw, gốc loe theo fl
  x *= hs; z *= hs;
  y = y >= y0 ? y0 + R + (y - y0) * q.ch : y * (y0 + R) / y0;   // nâng gốc tán = thân trơn dài ra; tán cao/thấp theo ch
  const t = Math.max(0, y / H), lean = Math.pow(t, 1.8) * H;
  out.set(x + q.lx * lean, y, z + q.lz * lean);
  return out;
}
// lá bị bỏ: khe giữa các cụm cành thưa lá (lọt trời) — cây lâu năm thưa nhiều hơn; mép tán lác đác nhẹ
export function carved(P, fr, q) {
  const dx = (P.x - fr.c.x) / fr.r.x, dy = (P.y - fr.c.y) / fr.r.y, dz = (P.z - fr.c.z) / fr.r.z, L = Math.hypot(dx, dy, dz) || 1e-6;
  const L0 = 0.7 - 0.2 * q.gap; if (L < L0) return false;
  const f = shellR(dx / L, dy / L, dz / L, q) / 0.97, hh = h3(Math.round(P.x * 1000), Math.round(P.y * 1000), Math.round(P.z * 1000), q.seed + 3);
  const gap = Math.max(0, 0.98 - f) * (2.2 + 3 * q.gap);
  return hh < Math.min(0.7, gap + 0.05 + 0.12 * q.gap) * Math.min(1, (L - L0) / 0.25);
}

const IDENT = new THREE.Matrix4();
function variantGeometry(src, M, fr, q, kind) {
  const g = new THREE.BufferGeometry(), pos = src.attributes.position, n = pos.count;
  for (const k in src.attributes) g.setAttribute(k, src.attributes[k]);     // dùng chung uv / màu lá / pháp tuyến khối
  g.setIndex(src.index); g.userData.hl = src.userData.hl;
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
      const ls = s;   // lá giữ đúng cỡ thật
      P[i * 3] = r.x + o.x * ls; P[i * 3 + 1] = r.y + o.y * ls; P[i * 3 + 2] = r.z + o.z * ls;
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
      let leaf0 = null;   // lá: chỉ biến dạng LOD0 một lần; LOD xa = bớt lá của chính bộ này (relodLeaves)
      const lods = K.lods.map((L, li) => {
        const parts = L.parts.map(p => {
          if (p.leaf === 'leaf' && li > 0 && leaf0) return {geometry: leaf0, material: p.material, matrix: IDENT, leaf: p.leaf};
          const g = variantGeometry(p.geometry, p.matrix, fr, q, p.leaf === 'leaf' ? 'leaf' : 'solid'); if (p.leaf === 'leaf' && li === 0) leaf0 = g;
          return {geometry: g, material: p.material, matrix: IDENT, leaf: p.leaf}; });
        const b = new THREE.Box3(); parts.forEach(p => b.union(p.geometry.boundingBox));
        return {parts, size: b.getSize(new THREE.Vector3()), min: b.min.clone(), max: b.max.clone()};
      });
      kits[id] = {kind: K.kind, lods, base, fitH: K.lods[0].max.y};   // fitH: quy đổi scale theo cây GỐC → biến thể giữ chênh cao tự nhiên (±10%), không bị kéo về cùng cỡ
      ids.push(id);
    });
  }
  return ids;
}

// ---- LOD giữ MẬT ĐỘ TEXEL: không dùng bản LOD lá to của file — LOD xa = CÙNG bộ lá LOD0 (cùng cỡ lá, cùng shader, cùng màu) nhưng bớt lá:
// ưu tiên giữ lá ở vỏ ngoài tán (lá lõi bị che, bỏ trước), lá giữ lại chọn theo hash ổn định → không nhấp nháy. Chỉ thêm 1 index buffer / cấp.
const KEEP = {tree: [1, 0.5, 0.3], bush: [1, 0.55, 0.35]};
function subsetLeaves(g, frac, seed) {
  const hl = g.userData.hl; if (!hl || frac >= 1) return g;
  const idx = g.index.array, lc = g.attributes._lc, nU = Math.round((g.attributes.position.count - hl.nC) / hl.L);
  const b = g.boundingBox, cx = (b.min.x + b.max.x) / 2, cy = (b.min.y + b.max.y) / 2, cz = (b.min.z + b.max.z) / 2;
  const rx = (b.max.x - b.min.x) / 2 || 1, ry = (b.max.y - b.min.y) / 2 || 1, rz = (b.max.z - b.min.z) / 2 || 1;
  const keep = [];
  for (let i = 0; i < hl.L; i++) {
    const v = i * nU, x = (lc.getX(v) - cx) / rx, y = (lc.getY(v) - cy) / ry, z = (lc.getZ(v) - cz) / rz, L = Math.hypot(x, y, z);
    const shell = Math.min(1, Math.max(0, (L - 0.45) / 0.45));            // 0 lõi → 1 vỏ
    const p = Math.min(1, frac * (0.35 + 1.3 * shell));                   // vỏ giữ nhiều, lõi giữ ít
    if (h3(i, 17, 3, seed) < p) keep.push(i);
  }
  const NI = keep.length * hl.nI + hl.nC, I = new (idx.constructor)(NI);
  let o = 0; for (const i of keep) { const s0 = i * hl.nI; for (let k = 0; k < hl.nI; k++) I[o++] = idx[s0 + k]; }
  for (let k = 0; k < hl.nC; k++) I[o++] = idx[hl.L * hl.nI + k];
  const out = new THREE.BufferGeometry();
  for (const k in g.attributes) out.setAttribute(k, g.attributes[k]);
  out.setIndex(new THREE.BufferAttribute(I, 1)); out.boundingBox = g.boundingBox.clone(); out.boundingSphere = g.boundingSphere.clone(); out.userData.hl = hl;
  return out;
}
export function relodLeaves(kits) {
  for (const id in kits) {
    const K = kits[id], fr = KEEP[K.kind]; if (!fr || K.lods.length < 2 || K._relod) continue;
    const leaf0 = K.lods[0].parts.find(p => p.leaf === 'leaf'); if (!leaf0 || !leaf0.geometry.userData.hl) continue;
    let g0 = leaf0.geometry; if (!leaf0.matrix.equals(IDENT)) { g0 = g0.clone(); g0.applyMatrix4(leaf0.matrix); g0.userData.hl = leaf0.geometry.userData.hl; leaf0.geometry = g0; leaf0.matrix = IDENT; }
    for (let l = 1; l < K.lods.length; l++) {
      const L = K.lods[l], pi = L.parts.findIndex(p => p.leaf === 'leaf'); if (pi < 0) continue;
      L.parts[pi] = {geometry: subsetLeaves(g0, fr[Math.min(l, 2)], 911 + l), material: leaf0.material, matrix: IDENT, leaf: 'leaf'};
    }
    K._relod = true;
  }
}
