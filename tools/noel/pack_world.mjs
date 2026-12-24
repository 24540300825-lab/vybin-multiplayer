// dump/near.{json,bin} → assets/noel/world.{json,bin}: lượng tử hoá, 3 LOD (LOD2 = khối nhà + ô cửa sổ sáng), instance xếp theo ô 64 m. node pack_world.mjs <dump> <out>
import {readFileSync, writeFileSync, mkdirSync} from 'fs'; import {createRequire} from 'module';
const require = createRequire(process.env.MESHOPT_DIR || '/home/claude/work/'); const {MeshoptSimplifier: S, MeshoptEncoder: E} = require('meshoptimizer'); await S.ready; await E.ready;    // bộ giải mã của three r160 chỉ đọc được bản mã 0
const [,, dump, out] = process.argv, J = JSON.parse(readFileSync(dump + '/near.json')), B = readFileSync(dump + '/near.bin'); mkdirSync(out, {recursive: true});
const f32 = (o, n) => new Float32Array(B.buffer.slice(B.byteOffset + o, B.byteOffset + o + n * 4)), u8 = (o, n) => new Uint8Array(B.buffer.slice(B.byteOffset + o, B.byteOffset + o + n));
const MN = J.materials.map(m => m.n), GLASS = MN.map(n => /^(Glass|Light)\./.test(n)), CELL = 64;
const parts = []; let len = 0;
const put = (raw, cnt, stride, mode) => { const enc = mode === 'i' ? E.encodeIndexBuffer(raw, cnt, stride) : E.encodeVertexBufferLevel(raw, cnt, stride, 2, 0); const o = len; parts.push(Buffer.from(enc)); len += enc.length; return [o, enc.length, cnt, stride]; };
const bytes = a => new Uint8Array(a.buffer, a.byteOffset, a.byteLength);
function weld(P, N, M, U, useN) {   // → {idx, pos, nor, mat, uv}
  const n = P.length / 3, map = new Map(), re = new Uint32Array(n), uq = [];
  for (let v = 0; v < n; v++) { const k = Math.round(P[v * 3] * 1000) + ',' + Math.round(P[v * 3 + 1] * 1000) + ',' + Math.round(P[v * 3 + 2] * 1000) + ',' + M[(v / 3) | 0] + (useN ? ',' + Math.round(N[v * 3] * 40) + ',' + Math.round(N[v * 3 + 1] * 40) + ',' + Math.round(N[v * 3 + 2] * 40) : '') + (U ? ',' + Math.round(U[v * 2] * 4096) + ',' + Math.round(U[v * 2 + 1] * 4096) : '');
    let q = map.get(k); if (q === undefined) { q = uq.length; map.set(k, q); uq.push(v); } re[v] = q; }
  const g = {idx: re, pos: new Float32Array(uq.length * 3), nor: new Float32Array(uq.length * 3), mat: new Uint8Array(uq.length), uv: U ? new Float32Array(uq.length * 2) : null};
  uq.forEach((v, q) => { for (let c = 0; c < 3; c++) { g.pos[q * 3 + c] = P[v * 3 + c]; g.nor[q * 3 + c] = N[v * 3 + c]; } g.mat[q] = M[(v / 3) | 0]; if (U) { g.uv[q * 2] = U[v * 2]; g.uv[q * 2 + 1] = U[v * 2 + 1]; } });
  // bỏ tam giác suy biến
  const I = []; for (let t = 0; t < n; t += 3) { const a = re[t], b = re[t + 1], c = re[t + 2]; if (a !== b && b !== c && a !== c) I.push(a, b, c); } g.idx = Uint32Array.from(I); return g;
}
const compact = (g, idx) => { const re = new Map(), uq = []; const I = Uint32Array.from(idx, i => { let q = re.get(i); if (q === undefined) { q = uq.length; re.set(i, q); uq.push(i); } return q; });
  const o = {idx: I, pos: new Float32Array(uq.length * 3), nor: new Float32Array(uq.length * 3), mat: new Uint8Array(uq.length), uv: g.uv ? new Float32Array(uq.length * 2) : null};
  uq.forEach((v, q) => { for (let c = 0; c < 3; c++) { o.pos[q * 3 + c] = g.pos[v * 3 + c]; o.nor[q * 3 + c] = g.nor[v * 3 + c]; } o.mat[q] = g.mat[v]; if (g.uv) { o.uv[q * 2] = g.uv[v * 2]; o.uv[q * 2 + 1] = g.uv[v * 2 + 1]; } }); return o; };
const join = (a, b) => { const n = a.mat.length, cat = (T, x, y) => { const r = new T(x.length + y.length); r.set(x); r.set(y, x.length); return r; }; return {idx: cat(Uint32Array, a.idx, b.idx.map(i => i + n)), pos: cat(Float32Array, a.pos, b.pos), nor: cat(Float32Array, a.nor, b.nor), mat: cat(Uint8Array, a.mat, b.mat), uv: null}; };
const simp = (g, target, err) => { if (g.idx.length / 3 <= target) return g; const [r] = S.simplify(g.idx, g.pos, 3, Math.floor(target) * 3, err, ['ErrorAbsolute', 'Prune']); return compact(g, r); };
// ô kính: gom mảng liền nhau → 1 hình chữ nhật mỗi mảng (≥ 0,12 m²)
function panes(P, N, M) {
  const g = {idx: [], pos: [], nor: [], mat: []}, id = new Map(), par = []; const find = x => { while (par[x] !== x) x = par[x] = par[par[x]]; return x; };
  const T = []; for (let t = 0; t < M.length; t++) if (GLASS[M[t]]) { const v = [0, 1, 2].map(k => { const o = (t * 3 + k) * 3, key = M[t] + '|' + [0, 1, 2].map(c => Math.round(P[o + c] * 100)).join(); if (!id.has(key)) { id.set(key, par.length); par.push(par.length); } return id.get(key); }); par[find(v[0])] = find(v[1]); par[find(v[1])] = find(v[2]); T.push([t, v[0]]); }
  const C = new Map(); for (const [t, v] of T) { const r = find(v); (C.get(r) || C.set(r, []).get(r)).push(t); }
  for (const L of C.values()) { let nx = 0, ny = 0, nz = 0, ar = 0; const best = new Map();
    for (const t of L) { const o = t * 9, a = [P[o + 3] - P[o], P[o + 4] - P[o + 1], P[o + 5] - P[o + 2]], b = [P[o + 6] - P[o], P[o + 7] - P[o + 1], P[o + 8] - P[o + 2]], c = [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], A = Math.hypot(...c) / 2; const k = c.map(x => Math.round(x / (2 * A || 1) * 2)).join(); const q = best.get(k) || [0, 0, 0, 0]; q[0] += c[0]; q[1] += c[1]; q[2] += c[2]; q[3] += A; best.set(k, q); }
    // hai hướng lớn nhất (hộp kính nhìn được từ hai phía)
    for (const q of [...best.values()].sort((x, y) => y[3] - x[3]).slice(0, L.length > 12 ? 4 : 2)) { if (q[3] < 0.12) continue; const l = Math.hypot(q[0], q[1], q[2]); if (!l) continue; nx = q[0] / l; ny = q[1] / l; nz = q[2] / l;
      let u = Math.abs(nz) > 0.9 ? [1, 0, 0] : [-ny, nx, 0]; const ul = Math.hypot(...u); u = u.map(x => x / ul); const w = [ny * u[2] - nz * u[1], nz * u[0] - nx * u[2], nx * u[1] - ny * u[0]];
      let a0 = 1e9, a1 = -1e9, b0 = 1e9, b1 = -1e9, d = -1e9; for (const t of L) for (let k = 0; k < 3; k++) { const o = (t * 3 + k) * 3, x = P[o], y = P[o + 1], z = P[o + 2], a = x * u[0] + y * u[1] + z * u[2], b = x * w[0] + y * w[1] + z * w[2], e = x * nx + y * ny + z * nz; a0 = Math.min(a0, a); a1 = Math.max(a1, a); b0 = Math.min(b0, b); b1 = Math.max(b1, b); d = Math.max(d, e); }
      const s = Math.sqrt(Math.min(1, q[3] / Math.max(1e-6, (a1 - a0) * (b1 - b0)))), am = (a0 + a1) / 2, bm = (b0 + b1) / 2, ah = (a1 - a0) / 2 * s, bh = (b1 - b0) / 2 * s; d += 0.06; const base = g.mat.length;
      for (const [i, k] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const a = am + i * ah, b = bm + k * bh; g.pos.push(u[0] * a + w[0] * b + nx * d, u[1] * a + w[1] * b + ny * d, u[2] * a + w[2] * b + nz * d); g.nor.push(nx, ny, nz); g.mat.push(M[L[0]]); }
      g.idx.push(base, base + 1, base + 2, base, base + 2, base + 3); } }
  return {idx: Uint32Array.from(g.idx), pos: Float32Array.from(g.pos), nor: Float32Array.from(g.nor), mat: Uint8Array.from(g.mat), uv: null};
}
function emit(g, big) {   // → {v:[off,len,count,stride], i:[...], s, c}
  const n = g.mat.length; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let v = 0; v < n; v++) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], g.pos[v * 3 + c]); mx[c] = Math.max(mx[c], g.pos[v * 3 + c]); }
  const c0 = mn.map((x, i) => (x + mx[i]) / 2), s = Math.max(1e-3, ...mn.map((x, i) => (mx[i] - x) / 2)), stride = big ? 20 : g.uv ? 16 : 12, raw = new Uint8Array(n * stride), dv = new DataView(raw.buffer); const [rm, cnt] = E.reorderMesh(g.idx.slice(), true, true);
  const I = g.idx.map(i => rm[i]);
  for (let v = 0; v < n; v++) { const o = rm[v] * stride; if (rm[v] === 0xffffffff) continue; let p = o;
    if (big) { for (let c = 0; c < 3; c++, p += 4) dv.setFloat32(p, g.pos[v * 3 + c], true); } else { for (let c = 0; c < 3; c++, p += 2) dv.setInt16(p, Math.round((g.pos[v * 3 + c] - c0[c]) / s * 32767), true); dv.setInt16(p, g.mat[v], true); p += 2; }
    for (let c = 0; c < 3; c++) dv.setInt8(p++, Math.round(Math.max(-1, Math.min(1, g.nor[v * 3 + c])) * 127)); dv.setInt8(p++, 0); if (big) { dv.setInt16(p, g.mat[v], true); p += 4; }
    if (!big && g.uv) { dv.setUint16(p, Math.round(Math.max(0, Math.min(1, g.uv[v * 2])) * 65535), true); dv.setUint16(p + 2, Math.round(Math.max(0, Math.min(1, g.uv[v * 2 + 1])) * 65535), true); } }
  return {v: put(raw.subarray(0, cnt * stride), cnt, stride, 'v'), i: put(bytes(I), I.length, 4, 'i'), s: big ? 1 : +s.toFixed(6), c: big ? [0, 0, 0] : c0.map(x => +x.toFixed(5)), t: I.length / 3};
}
const R = {cell: CELL, materials: J.materials, assets: [], points: null, ver: 1}; let T0 = 0, T1 = 0, T2 = 0, terr = null; const pts = [];
for (const a of J.assets) {
  const P = f32(a.off, a.nv * 3), N = f32(a.off + a.nv * 12, a.nv * 3), M = u8(a.off + a.nv * 24, a.nv / 3), U = a.kind === 'far' && a.uv ? f32(a.uvoff, a.nv * 2) : null, X = f32(a.ioff, a.n * 12), roy = u8(a.royoff, a.n);
  if (a.kind === 'terr') { const g = weld(P, N, M, null, true); terr = terr ? join(terr, g) : g; continue; }
  if (/dense golden light/.test(a.obj)) { for (let i = 0; i < a.n; i++) pts.push([X[i * 12 + 3], X[i * 12 + 7], X[i * 12 + 11], roy[i]]); continue; }
  const big = a.n === 1 && Math.max(...[0, 1].map(c => { let l = 1e9, h = -1e9; for (let v = c; v < P.length; v += 3) { l = Math.min(l, P[v]); h = Math.max(h, P[v]); } return h - l; })) > 160;
  const g0 = weld(P, N, M, U, true), L = [g0];
  if (!big && a.kind === 'near' && g0.idx.length > 180) { const w = weld(P, N, M, null, false), t = g0.idx.length / 3, house = /Chalet \d|Townhouse|SRC • (brick|mansard|stepped|timber|corner|Nordic)/.test(a.obj); const l1 = simp(w, t * (house ? 0.2 : 0.3), house ? 0.09 : 0.06); L.push(l1);
    const pn = panes(P, N, M), notG = []; for (let q = 0; q < w.idx.length; q += 3) if (!GLASS[w.mat[w.idx[q]]]) notG.push(w.idx[q], w.idx[q + 1], w.idx[q + 2]); const hull = simp(compact(w, notG), house ? 130 : Math.max(12, t * 0.05), house ? 0.55 : 0.3); L.push(join(hull, pn)); }
  // hiện vật (Royal tree) tách riêng để điều khiển đèn
  const ord = [...Array(a.n).keys()], cellOf = i => { const x = Math.floor((X[i * 12 + 3] + 4096) / CELL), y = Math.floor((X[i * 12 + 7] + 4096) / CELL); return roy[i] ? -1 : a.kind === 'far' ? Math.floor(x / 8) + Math.floor(y / 8) * 1000 + 1e6 : x + y * 1000; };
  const key = ord.map(cellOf); ord.sort((p, q) => key[p] - key[q]); const Y = new Float32Array(a.n * 12), cells = []; let last = null;
  ord.forEach((i, k) => { Y.set(X.subarray(i * 12, i * 12 + 12), k * 12); if (key[i] !== last) { cells.push([key[i], k, 0]); last = key[i]; } cells[cells.length - 1][2]++; });
  const lods = L.map(g => emit(g, big)); T0 += lods[0].t * a.n; T1 += (lods[1] || lods[0]).t * a.n; T2 += (lods[2] || lods[1] || lods[0]).t * a.n;
  R.assets.push({id: a.id, n: a.obj, aid: a.aid, k: a.kind, big, lods, inst: put(bytes(Y), a.n, 48, 'v'), cells});
}
R.terrain = emit(terr, true);
const PB = new Float32Array(pts.length * 4); pts.forEach((p, i) => PB.set(p, i * 4)); R.points = put(bytes(PB), pts.length, 16, 'v');
writeFileSync(out + '/world.bin', Buffer.concat(parts)); writeFileSync(out + '/world.json', JSON.stringify(R));
console.log('bin', (len / 1048576).toFixed(2), 'MB · tổng tam giác nếu vẽ hết: LOD0', (T0 / 1e6).toFixed(1), 'tr · LOD1', (T1 / 1e6).toFixed(1), '· LOD2', (T2 / 1e6).toFixed(1), '· địa hình', R.terrain.t, '· điểm sáng', pts.length);
for (const a of R.assets.filter(a => /Chalet 0[1-3]|Townhouse 0[1-2]|SRC • (brick|mansard)|Spruce|lantern/.test(a.n))) console.log(a.n.slice(0, 40), a.lods.map(l => l.t).join('/'));
