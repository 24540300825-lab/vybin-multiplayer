// Giải nén assets/noel/world.{json,bin} → thư mục thô cho Python: node world_dump.mjs <outDir> <meshopt_decoder.module.js>
import fs from 'fs'; import path from 'path'; const OUT = process.argv[2], {MeshoptDecoder} = await import(path.resolve(process.argv[3])); await MeshoptDecoder.ready;
const R = path.resolve(import.meta.dirname, '../../../assets/noel'), jb = JSON.parse(fs.readFileSync(R + '/world.json')), u8 = new Uint8Array(fs.readFileSync(R + '/world.bin'));
const dec = ([o, l, n, s], idx) => { const t = new Uint8Array(n * s); (idx ? MeshoptDecoder.decodeIndexBuffer : MeshoptDecoder.decodeVertexBuffer)(t, n, s, u8.subarray(o, o + l)); return t; };
const meta = []; const mesh = (L, big) => { const raw = dec(L.v), st = L.v[3], n = L.v[2], P = new Float32Array(n * 3), N = new Float32Array(n * 3), M = new Uint8Array(n);
  const i8 = new Int8Array(raw.buffer), i16 = new Int16Array(raw.buffer), f = new Float32Array(raw.buffer, 0, big ? raw.length >> 2 : 0);
  for (let v = 0; v < n; v++) if (big) { for (let c = 0; c < 3; c++) { P[v * 3 + c] = f[v * st / 4 + c]; N[v * 3 + c] = i8[v * st + 12 + c] / 127; } M[v] = i16[(v * st + 16) / 2]; }
    else { for (let c = 0; c < 3; c++) { P[v * 3 + c] = i16[v * st / 2 + c] / 32767 * L.s + L.c[c]; N[v * 3 + c] = i8[v * st + 8 + c] / 127; } M[v] = i16[v * st / 2 + 3]; }
  return {P, N, M, I: new Uint32Array(dec(L.i, true).buffer)}; };
const w = (n, a) => fs.writeFileSync(`${OUT}/${n}`, Buffer.from(a.buffer, a.byteOffset, a.byteLength));
const one = (id, L, big, tag) => { const m = mesh(L, big); w(`${id}${tag}.P.f32`, m.P); w(`${id}${tag}.N.f32`, m.N); w(`${id}${tag}.M.u8`, m.M); w(`${id}${tag}.I.u32`, m.I); };
for (const a of jb.assets) { one(a.id, a.lods[0], a.big, ''); if (a.lods.length > 1) one(a.id, a.lods[a.lods.length - 1], a.big, 'x'); w(`${a.id}.X.f32`, new Float32Array(dec(a.inst).buffer)); meta.push({id: a.id, n: a.n, k: a.k, big: a.big, ni: a.inst[2], t: a.lods.map(l => l.t)}); }
one('terrain', jb.terrain, true, ''); fs.writeFileSync(OUT + '/meta.json', JSON.stringify({assets: meta, materials: jb.materials})); console.log('ok', meta.length);
