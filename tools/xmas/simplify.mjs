// Giảm tam giác có giới hạn sai số (meshoptimizer) — silhouette gần như không đổi. node simplify.mjs in.glb out.glb <sai số tối đa (m)> [regex node bỏ qua]
// Mỗi primitive tính sai số tuyệt đối theo mét; giữ nguyên UV seam / viền hở; không đụng cổng có animation và COL_*.
import {readFileSync, writeFileSync} from 'fs'; import {createRequire} from 'module';
const require = createRequire(process.env.MESHOPT_DIR || '/home/claude/work/'); const {MeshoptSimplifier: S} = require('meshoptimizer'); await S.ready;
const [,, src, dst, errS, skipS] = process.argv, ERR = +errS, skip = skipS ? new RegExp(skipS) : null;
const b = readFileSync(src), jl = b.readUInt32LE(12), J = JSON.parse(b.subarray(20, 20 + jl)), bin = b.subarray(28 + jl); let out = [bin], len = bin.length;
const CT = {5120: Int8Array, 5121: Uint8Array, 5122: Int16Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array}, NC = {SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4};
const rd = i => { const a = J.accessors[i], v = J.bufferViews[a.bufferView], T = CT[a.componentType], n = NC[a.type], st = v.byteStride || n * T.BYTES_PER_ELEMENT, o = (v.byteOffset || 0) + (a.byteOffset || 0), r = new T(a.count * n);
  for (let k = 0; k < a.count; k++) r.set(new T(bin.buffer.slice(bin.byteOffset + o + k * st, bin.byteOffset + o + k * st + n * T.BYTES_PER_ELEMENT)), k * n); return r; };
const add = (arr, a, target) => { while (len % 4) { out.push(Buffer.alloc(1)); len++; } const raw = Buffer.from(arr.buffer, arr.byteOffset, arr.byteLength); J.bufferViews.push({buffer: 0, byteOffset: len, byteLength: raw.length, target}); out.push(raw); len += raw.length; J.accessors.push({...a, bufferView: J.bufferViews.length - 1, byteOffset: 0}); return J.accessors.length - 1; };
let t0 = 0, t1 = 0; const seen = new Set();
for (const n of J.nodes) { if (n.mesh == null || seen.has(n.mesh)) continue; seen.add(n.mesh); const keep = /^COL_|Gate_Front|^Walk_/.test(n.name) || (skip && skip.test(n.name)); const sc = n.scale ? Math.max(...n.scale) : 1;
  for (const p of J.meshes[n.mesh].primitives) { if (p.indices == null || p.targets) continue; const P = rd(p.attributes.POSITION); let I = Uint32Array.from(rd(p.indices)); t0 += I.length / 3; if (keep || I.length < 600) { t1 += I.length / 3; continue; }
    // gộp đỉnh trùng theo mọi thuộc tính để có liên kết mép
    const at = Object.entries(p.attributes).map(([k, i]) => [k, rd(i), NC[J.accessors[i].type], J.accessors[i]]), cnt = P.length / 3, map = new Map(), re = new Uint32Array(cnt), uq = [];
    for (let v = 0; v < cnt; v++) { let h = ''; for (const [, A, m] of at) for (let c = 0; c < m; c++) h += Math.round(A[v * m + c] * 20000) + ','; let q = map.get(h); if (q == null) { q = uq.length; map.set(h, q); uq.push(v); } re[v] = q; }
    I = I.map(i => re[i]); const P2 = new Float32Array(uq.length * 3), N2 = new Float32Array(uq.length * 3), N = at.find(a => a[0] === 'NORMAL')[1], U = at.find(a => a[0] === 'TEXCOORD_0'), at2 = new Float32Array(uq.length * 5);
    uq.forEach((v, q) => { for (let c = 0; c < 3; c++) { P2[q * 3 + c] = P[v * 3 + c]; at2[q * 5 + c] = N[v * 3 + c]; } if (U) { at2[q * 5 + 3] = U[1][v * 2]; at2[q * 5 + 4] = U[1][v * 2 + 1]; } });
    const [R] = S.simplifyWithAttributes(I, P2, 3, at2, 5, [ERR * 1.2, ERR * 1.2, ERR * 1.2, ERR * .6, ERR * .6].map(x => x / Math.max(1e-6, S.getScale(P2, 3))), null, 0, ERR / sc, ['ErrorAbsolute', 'LockBorder']);
    if (R.length > I.length * .94) { t1 += I.length / 3; continue; }
    const rm = new Int32Array(uq.length).fill(-1), ord = []; const R2 = R.map(i => { if (rm[i] < 0) { rm[i] = ord.length; ord.push(uq[i]); } return rm[i]; });
    for (const [k, A, m, acc] of at) { const B = new A.constructor(ord.length * m); ord.forEach((v, q) => { for (let c = 0; c < m; c++) B[q * m + c] = A[v * m + c]; }); const d = {componentType: acc.componentType, type: acc.type, count: ord.length}; if (acc.normalized) d.normalized = true;
      if (k === 'POSITION') { d.min = [9e9, 9e9, 9e9]; d.max = [-9e9, -9e9, -9e9]; for (let i = 0; i < B.length; i++) { d.min[i % 3] = Math.min(d.min[i % 3], B[i]); d.max[i % 3] = Math.max(d.max[i % 3], B[i]); } } p.attributes[k] = add(B, d, 34962); }
    const big = ord.length >= 65535; p.indices = add(big ? Uint32Array.from(R2) : Uint16Array.from(R2), {componentType: big ? 5125 : 5123, type: 'SCALAR', count: R2.length}, 34963); t1 += R2.length / 3; } }
J.buffers = [{byteLength: len}]; let js = Buffer.from(JSON.stringify(J)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); let bb = Buffer.concat(out); bb = Buffer.concat([bb, Buffer.alloc((4 - bb.length % 4) % 4)]);
const h = Buffer.alloc(12); h.write('glTF'); h.writeUInt32LE(2, 4); h.writeUInt32LE(28 + js.length + bb.length, 8); const c1 = Buffer.alloc(8); c1.writeUInt32LE(js.length); c1.write('JSON', 4); const c2 = Buffer.alloc(8); c2.writeUInt32LE(bb.length); c2.write('BIN\0', 4);
writeFileSync(dst, Buffer.concat([h, c1, js, c2, bb])); console.log(src.split('/').pop(), Math.round(t0), '→', Math.round(t1), 'tam giác');
