// npz thô → assets/noel/street.{bin,json}: node street_pack.mjs <rawDir(từ npz2raw)> <fix.json> <meshoptimizer dir>
import fs from 'fs'; import path from 'path'; const [, , IN, FIX, MO] = process.argv; const {MeshoptEncoder: E} = await import(path.resolve(MO, 'meshopt_encoder.js')); await E.ready;
const R = path.resolve(import.meta.dirname, '../../../assets/noel'), out = []; let off = 0; const put = b => { const o = off; out.push(b); off += b.length; return [o, b.length]; };
const J = {ver: 1, fix: JSON.parse(fs.readFileSync(FIX)), add: JSON.parse(fs.readFileSync(IN + '/street_add.json')), chunks: []}; let tris = 0;
const rd = (f, T) => { const b = fs.readFileSync(f); return new T(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength)); };
for (const n of fs.readdirSync(IN).filter(f => f.endsWith('.P')).map(f => f.slice(0, -2)).sort((a, b) => a.split('_')[1] - b.split('_')[1])) {
  const P = rd(`${IN}/${n}.P`, Float32Array), N = rd(`${IN}/${n}.N`, Float32Array), M = rd(`${IN}/${n}.M`, Uint8Array); let I = rd(`${IN}/${n}.I`, Uint32Array), nv = P.length / 3;
  const mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = 0; i < P.length; i++) { mn[i % 3] = Math.min(mn[i % 3], P[i]); mx[i % 3] = Math.max(mx[i % 3], P[i]); } const c = mn.map((v, i) => (v + mx[i]) / 2), s = Math.max(...mn.map((v, i) => (mx[i] - v) / 2)) * 1.0001;
  const V = new Uint8Array(nv * 12), i16 = new Int16Array(V.buffer), i8 = new Int8Array(V.buffer); for (let v = 0; v < nv; v++) { for (let k = 0; k < 3; k++) { i16[v * 6 + k] = Math.round((P[v * 3 + k] - c[k]) / s * 32767); i8[v * 12 + 8 + k] = Math.round(N[v * 3 + k] * 127); } i16[v * 6 + 3] = M[v]; }
  const [remap, uniq] = E.reorderMesh(I, true, true); const W = new Uint8Array(uniq * 12); for (let v = 0; v < nv; v++) if (remap[v] !== 0xffffffff) W.set(V.subarray(v * 12, v * 12 + 12), remap[v] * 12);
  const ev = E.encodeVertexBufferLevel(W, uniq, 12, 2, 0), idx = new Uint8Array(I.buffer, I.byteOffset, I.byteLength), ei = E.encodeIndexBuffer(idx, I.length, 4); const a = put(ev), b = put(ei); tris += I.length / 3;
  J.chunks.push({n, land: /land/.test(n), v: [...a, uniq, 12], i: [...b, I.length, 4], c: c.map(x => +x.toFixed(4)), s: +s.toFixed(5), box: [...mn, ...mx].map(x => +x.toFixed(1)), t: I.length / 3}); }
const B = fs.readFileSync(IN + '/bulbs.f32'), bn = B.length / 16; J.bulbs = [...put(E.encodeVertexBufferLevel(new Uint8Array(B), bn, 16, 2, 0)), bn, 16];
fs.writeFileSync(R + '/street.bin', Buffer.concat(out)); fs.writeFileSync(R + '/street.json', JSON.stringify(J)); console.log('chunks', J.chunks.length, 'tris', tris, 'bin KB', off >> 10, 'json KB', fs.statSync(R + '/street.json').size >> 10);
