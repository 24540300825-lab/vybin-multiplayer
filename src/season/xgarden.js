// ĐỒ GIÁNG SINH NGOÀI VƯỜN + trên sân tuần lộc (chỉ mùa Giáng sinh, nhà L2). Cây cối sẵn có của vườn GIỮ NGUYÊN — đây là lớp trang trí thêm.
//  • lưới + texture KTX2: assets/xmas-garden/kit.glb (tools/xmas/build_garden_kit.mjs, từ thư viện VibeLab FINAL)
//  • vị trí: xmas-garden-data.js (tools/xmas/garden_layout.py — xếp tay theo cụm; sân tuần lộc = kit_placements.json, không đổi)
// Hiệu năng: 1 InstancedMesh / vật liệu / mức LOD cho CẢ vườn; mỗi ~0.12 s lọc lại theo khung nhìn, khoảng cách và cỡ trên màn hình (có trễ → không nhấp nháy).
// Đèn: KHÔNG thêm PointLight (shader toon không dùng + phải biên dịch lại mọi vật liệu) → mượn 10 "vũng sáng" uLP có sẵn của shader, chọn nguồn gần nhất.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {vurl} from '../manifest.js';
import {fetchBuf} from '../assets.js';
import {GARDEN, TERRACE, COL_R, CLEAR} from './xmas-garden-data.js';
import {HOUSE, WASH} from './xmas-house-data.js';
import {PARK, PARK_R, PATHS, PLAZAS, PARK_CLEAR} from './park-data.js';   // quy hoạch công viên: đường dạo, quảng trường, chòi, đài phun, ghế… (tools/xmas/park_layout.py)

const BASIS = new URL('../../assets/basis/', import.meta.url).href;   // tự chứa bộ giải nén, không phụ thuộc máy chủ ngoài
// 4 chậu dọc tường ban công (toạ độ xmasdeck, đúng chỗ chậu cũ): thông có châu + sao của kit, đứng trong chậu đất sẵn có
const POTS = [[9.12, .12, -4.01, 1, .4], [20.02, .12, -4.01, 1, 2.2], [.91, .1, -6.06, .86, 3.9], [7.25, .1, -6.03, .86, 5.3]].map(([x, y, z, k, a]) => ['WG_01_Grand_Christmas_Fir', x, y, z, [.2 * k, .27 * k, .2 * k], a]);
const TER = [-9.6, 13.06, 2.0];                                            // toạ độ xmasdeck → toạ độ vườn
// cỡ trên màn hình (px, đường kính) để dùng L0 / L1; nhỏ hơn → L2; nhỏ hơn `min` → ẩn. Theo preset đồ hoạ của game.
const LV = {low: {a: 520, b: 170, min: 9, far: 55, shadow: 0, lights: 0}, medium: {a: 380, b: 125, min: 7, far: 75, shadow: 12, lights: 4}, high: {a: 270, b: 95, min: 5, far: 110, shadow: 16, lights: 8}, ultra: {a: 190, b: 70, min: 4, far: 150, shadow: 20, lights: 10}};
// nguồn sáng của mỗi món: [cao, bán kính vũng sáng, độ ưu tiên]
const LIGHT = {WG_01_Grand_Christmas_Fir: [1.7, 4.6, 2], WG_04_Twin_Lantern_Post: [1.9, 4.2, 1.5], WG_05_Snow_Path_Lantern: [.7, 2.6, 1], WG_10_Illuminated_Reindeer: [1.1, 2.4, .8], WG_02_Winter_Gateway: [2.6, 4.2, 1.6], WG_14_Starlight_Stake: [.95, 1.4, .5], PK_Campfire: [.55, 4.4, 1.9], PK_Gazebo: [1.9, 3.6, 1.3], PK_Fountain: [1.2, 3.4, .9]};
// đèn trên sân thượng (toạ độ xmasdeck; map-xmasdeck_lighting.json của bản FINAL + 8 đèn lồng sân tuần lộc)
const DECK = [[14.55, 2.5, -3.0, 4.6, 2], [4.05, 2.9, -6.2, 4.4, 2], [14.6, 1.2, -.2, 3.6, 1], [3, 1.3, -4.6, 3.4, 1], [10.4, 2.6, -3.7, 3.4, 1], [18.8, 2.6, -3.7, 3.4, 1],
  [23.0, 1.95, -4.65, 3.4, 1.4], [28.4, 1.95, -4.65, 3.4, 1.2], [23.0, 1.95, -12.9, 3.4, 1.2], [28.4, 1.95, -12.9, 3.4, 1.2], [30.1, 3.4, -10.9, 4.2, 1.7], [30.1, 3.4, -6.7, 4.2, 1.7], [21.0, 1.6, -8.6, 3.0, 1]];

/** nạp + giải nén sớm, trước khi có renderer của game: chỉ cần biết card hỗ trợ kiểu nén nào */
let shim = null;
const probe = () => shim ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 1; const gl = c.getContext('webgl2'); const r = {capabilities: {isWebGL2: true}, extensions: {has: n => !!gl && !!gl.getExtension(n)}}; return r; })();
export async function loadXGarden(renderer, kit = 'kit') {
  renderer = renderer || probe();
  const ktx = new KTX2Loader().setTranscoderPath(BASIS).detectSupport(renderer); ktx.setWorkerLimit(2);
  try { const g = await new GLTFLoader().setKTX2Loader(ktx).setMeshoptDecoder(MeshoptDecoder).parseAsync(await fetchBuf(vurl('assets/xmas-garden/' + kit + '.glb')), ''); return g; } finally { ktx.dispose(); }
}

// đồ Noel nhỏ trong phòng: đứng đúng chỗ (mặt bàn / kệ / sàn) của chậu cây cũ → không lơ lửng, không chắn lối đi
export function mountIndoor({gltf, list, toonMat}) {
  const root = new THREE.Group(); root.name = 'XGARDEN_IN'; gltf.scene.updateMatrixWorld(true);
  const T3 = ['WL_05_Candle_Cluster', 'WL_03_Poinsettia_Planter', 'WL_06_Gingerbread_Cottage'], by = new Map(), Y = new THREE.Vector3(0, 1, 0), b = new THREE.Box3(), done = new Set();
  for (const p of list) { const id = p.floor || p.tight ? T3[1] : T3[(p.n + 2) % 3]; (by.get(id) || by.set(id, []).get(id)).push(p); }
  for (const [id, L] of by) { const n = gltf.scene.getObjectByName(id + '__L0'); if (!n) { L.forEach(p => p.place()); continue; } b.setFromObject(n); const h = b.max.y - b.min.y, w = Math.max(b.max.x - b.min.x, b.max.z - b.min.z);
    const M = L.map(p => { const s = p.floor ? Math.min(1.3, p.h * .82 / h) : Math.min(1, p.h * 1.1 / h, Math.max(p.tight ? .24 : .2, p.w * 1.05) / w); return new THREE.Matrix4().compose(new THREE.Vector3(p.x, p.y - b.min.y * s, p.z), new THREE.Quaternion().setFromAxisAngle(Y, id === T3[2] ? 0 : (p.x * 7.3 + p.z * 3.1) % 6.28), new THREE.Vector3(s, s, s)); });
    n.traverse(m => { if (!m.isMesh || m.material.transparent) return; if (!done.has(m.material)) { done.add(m.material); m.material.userData.noSty = true; if (/flame/.test(m.material.name)) { m.material.map = null; m.material.color.set(0xffb45a); m.material.emissive.setRGB(1, .55, .18); } toonMat(m.material); }
      const im = new THREE.InstancedMesh(m.geometry, m.material, M.length), q = new THREE.Matrix4(); M.forEach((x, i) => im.setMatrixAt(i, q.multiplyMatrices(x, m.matrixWorld))); im.castShadow = im.receiveShadow = true; im.computeBoundingSphere(); root.add(im); }); }
  return root;
}

// va chạm chân món đồ (map vườn) — gọi TRƯỚC khi dựng lưới đi lại
export const gardenColliders = () => GARDEN.filter(p => COL_R[p[0]]).map(([k, x, y, z, s]) => ({x, z, r: COL_R[k] * (Array.isArray(s) ? s[0] : s), h: 99}))
  .concat(PARK.map(([k, x, y, z, s]) => ({x, z, r: PARK_R[k] * s, h: k === 'PK_Hedge' ? .55 : k === 'PK_Bench' ? .8 : 99})))
  .concat([-1, 1].map(s => ({x: 5 + s * 1.62, z: 12.35, r: .3, h: 99})));   // 2 chân cổng đèn: lối giữa ~2,6 m

// mặt nạ "tuyết đã dọn": quanh từng cụm đồ cỏ rạp xuống, đất phủ tuyết trắng → món đồ đứng trên tuyết, không chìm trong cỏ
function clearMask(TU, off, park) {
  const x0 = -26, z0 = -27, W = 256, H = 184, c = .25, d = new Uint8Array(W * H * 4), h = (x, z) => { const s = Math.sin(x * 12.99 + z * 78.23) * 43758.5; return s - Math.floor(s); };
  const n = (x, z) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, a = u * u * (3 - 2 * u), b = v * v * (3 - 2 * v); return (h(i, j) * (1 - a) + h(i + 1, j) * a) * (1 - b) + (h(i, j + 1) * (1 - a) + h(i + 1, j + 1) * a) * b; };
  // bãi cỏ cắt: phía trong đường dạo cỏ thấp còn ~nửa (giá trị nhỏ: chỉ hạ cỏ, chưa hiện tuyết), mềm dần ra ngoài
  const RP = park ? PATHS[0][0] : null, inR = (x, z) => { let c_ = false; for (let i = 0, j = RP.length - 1; i < RP.length; j = i++) { const [ax, az] = RP[i], [bx, bz] = RP[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) c_ = !c_; } return c_; };
  const CL = park ? CLEAR.concat(PARK_CLEAR, PLAZAS.map(p => [p[0], p[1], p[2] + .12])) : CLEAR;
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = x0 + (i + .5) * c, z = z0 + (j + .5) * c, w = (n(x * .9, z * .9) - .5) * .9 + (n(x * 2.7, z * 2.7) - .5) * .35; let m = RP && inR(x, z) ? .326 : 0;
    for (const [cx, cz, r] of CL) { const q = Math.hypot(x - cx, z - cz) + w * Math.min(1, r * .5); if (q < r + .45) m = Math.max(m, Math.min(1, (r + .45 - q) / .7)); }
    d[(j * W + i) * 4] = m * m * (3 - 2 * m) * 255; }
  if (park) for (const [pts, w] of PATHS) { const r = w / 2 + .1, R = Math.ceil((r + .4) / c);      // dọc đường đi: đóng dấu từng điểm (nhanh hơn duyệt cả bản đồ)
    for (const [px, pz] of pts) { const a = Math.round((px - x0) / c - .5), b = Math.round((pz - z0) / c - .5); for (let j = Math.max(0, b - R); j <= Math.min(H - 1, b + R); j++) for (let i = Math.max(0, a - R); i <= Math.min(W - 1, a + R); i++) { const q = Math.hypot(x0 + (i + .5) * c - px, z0 + (j + .5) * c - pz), m = Math.min(1, Math.max(0, (r + .35 - q) / .3)), k = (j * W + i) * 4; d[k] = Math.max(d[k], m * m * (3 - 2 * m) * 255); } } }
  const t = new THREE.DataTexture(d, W, H); t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; TU.uXgM.value = t; TU.uXgY.value = off.dy + 1.5; TU.uXgB.value.set(x0 + off.dx, z0 + off.dz, 1 / (W * c), 1 / (H * c));
}

export function mountXGarden({scene, gltf, house = null, park = null, hideStones = null, on = null, TU, toonMat, off = {dx: 0, dy: 0, dz: 0}, terrace = true, deck = false, indoor = false, front = null}) {
  const root = new THREE.Group(); root.name = 'XGARDEN'; scene.add(root); root.matrixAutoUpdate = false;
  clearMask(TU, off, park); park && park.scene.updateMatrixWorld(true); gltf.scene.updateMatrixWorld(true); house && house.scene.updateMatrixWorld(true);
  const T = new THREE.Vector3(), Qt = new THREE.Quaternion(), Sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), kinds = new Map(), mats = new Set();
  const parts = (id, l) => { const n = gltf.scene.getObjectByName(id + '__L' + l) || house && house.scene.getObjectByName(id + '__L' + l) || park && park.scene.getObjectByName(id + '__L' + l), o = []; n && n.traverse(m => { if (m.isMesh) o.push({g: m.geometry, m: m.material, L: m.matrixWorld.clone()}); }); return o; };
  const list = GARDEN.map(p => [p, 0]).concat(park ? PARK.map(p => [p, 0]) : []).concat(terrace ? TERRACE.concat(POTS).map(p => [p, 1]) : []).concat(house && on ? HOUSE.filter(p => on(p[6])).map(p => [p, 0]) : []), lamps = [];
  for (const [[id, x, y, z, s, yaw, anchor], t] of list) {
    let K = kinds.get(id);
    if (!K) { K = {id, items: [], lv: [0, 1, 2].map(l => parts(id, l))}; if (!K.lv[0].length) { console.warn('[xgarden] thiếu', id); continue; }
      const b = new THREE.Box3(), bb = new THREE.Box3(); K.lv[0].forEach(p => { p.g.computeBoundingBox(); b.union(bb.copy(p.g.boundingBox).applyMatrix4(p.L)); }); K.sph = b.getBoundingSphere(new THREE.Sphere()); kinds.set(id, K); }
    T.set(x + off.dx + (t ? TER[0] : 0), y + off.dy + (t ? TER[1] : 0), z + off.dz + (t ? TER[2] : 0)); Qt.setFromAxisAngle(Y, yaw); Array.isArray(s) ? Sc.fromArray(s) : Sc.setScalar(s);
    const M = new THREE.Matrix4().compose(T, Qt, Sc);
    // nhìn từ trong phòng: món cao đứng ngay trước mặt cắt của phòng sẽ che phòng → không dựng ở map đó
    if (front && !anchor) { const q = K.sph.clone().applyMatrix4(M); if (q.center.x + q.radius * .6 > front.x0 && q.center.x - q.radius * .6 < front.x1 && q.center.z > front.z && q.center.z < front.z + 14 && q.center.y + q.radius * .8 > (front.y0 || 0) + 1.9) continue; }
    K.items.push({M, s: K.sph.clone().applyMatrix4(M), l: -1});
    const li = LIGHT[id]; if (li && Sc.y > .3) lamps.push({p: new THREE.Vector3(T.x, T.y + li[0] * Sc.y, T.z), r: li[1] * Math.min(1, .55 + Sc.y * .45), w: li[2]});
  }
  DECK.forEach(d => lamps.push({p: new THREE.Vector3(d[0] + TER[0] + off.dx, d[1] + TER[1] + off.dy, d[2] + TER[2] + off.dz), r: d[3], w: d[4]}));
  if (house) WASH.forEach(d => lamps.push({p: new THREE.Vector3(d[0] + off.dx, d[1] + off.dy, d[2] + off.dz), r: d[3], w: d[4]}));
  for (const K of kinds.values()) K.draw = K.lv.map((ps, l) => ps.map(p => {
    if (!mats.has(p.m)) { mats.add(p.m); p.m.userData.noSty = true; for (const k of ['map', 'normalMap', 'roughnessMap']) if (p.m[k]) p.m[k].anisotropy = 4; toonMat(p.m); }
    const im = new THREE.InstancedMesh(p.g, p.m, K.items.length); im.name = K.id + '_L' + l; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.count = 0; im.frustumCulled = false; im.receiveShadow = l < 2; im.castShadow = l < 2; im.matrixAutoUpdate = false; root.add(im); return {im, L: p.L}; }));

  // mặt đường + quảng trường: 1 lưới, 1 lượt vẽ; đá lót cũ nằm dưới → ẩn
  const pm = park && park.scene.getObjectByName('PARK_Path');
  if (pm) { const g = pm.geometry, m = pm.material; m.polygonOffset = true; m.polygonOffsetFactor = -1; m.polygonOffsetUnits = -2; for (const k of ['map', 'normalMap', 'roughnessMap']) if (m[k]) m[k].anisotropy = 8; toonMat(m); const q = new THREE.Mesh(g, m); q.name = 'PARK_Path'; q.matrixAutoUpdate = false; q.matrix.makeTranslation(off.dx, off.dy, off.dz).multiply(pm.matrixWorld); q.receiveShadow = true; q.castShadow = false; root.add(q); hideStones && hideStones((x, z, y) => { if (y - off.dy > 1.5) return false; x -= off.dx; z -= off.dz; if (x < -21.5 || x > 31.5 || z < -21.5 || z > 14.5) return false; for (const [a, b, r] of PLAZAS) if (Math.hypot(x - a, z - b) < r + .12) return true;
      for (const q of PARK) if (q[0] === 'PK_Hedge' && Math.hypot(x - q[1], z - q[3]) < 1.15) return true;
      for (const [pts, w] of PATHS) for (const [a, b] of pts) if (Math.abs(x - a) < 1.7 && Math.hypot(x - a, z - b) < w / 2 + .12) return true; return false; }); }
  const fr = new THREE.Frustum(), pv = new THREE.Matrix4(), m = new THREE.Matrix4(), c = new THREE.Vector3(), sp = new THREE.Sphere(), lastP = new THREE.Vector3(1e9, 0, 0), lastQ = new THREE.Quaternion(); let acc = 1e9, last = '';
  function update(cam, focus, h, dt, level) {
    const q = LV[level] || LV.high; acc += dt; const moved = lastP.distanceToSquared(cam.position) > .02 || Math.abs(lastQ.dot(cam.quaternion)) < .99995;
    if (last === level && (!moved || acc < .12) && acc < 1) return; acc = 0; last = level; lastP.copy(cam.position); lastQ.copy(cam.quaternion);
    cam.updateMatrixWorld(); pv.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse); fr.setFromProjectionMatrix(pv); cam.getWorldPosition(c);
    const k = h / (2 * Math.tan(cam.fov * Math.PI / 360));
    for (const K of kinds.values()) { const n = [0, 0, 0];
      for (const it of K.items) { sp.copy(it.s); const d = Math.max(.1, sp.center.distanceTo(c) - sp.radius * .5), px = 2 * sp.radius * k / d; sp.radius += 1.5;
        if (px < q.min || d > q.far || !fr.intersectsSphere(sp)) { it.l = -1; continue; }
        const A = q.a, B = indoor ? q.b * 1.3 : q.b, up = 1.12, dn = .88; let l = it.l; if (l < 0) l = px > A ? 0 : px > B ? 1 : 2; else { if (l === 0 && px < A * dn) l = 1; if (l === 1 && px < B * dn) l = 2; if (l === 2 && px > B * up) l = 1; if (l === 1 && px > A * up) l = 0; } it.l = l;
        const i = n[l]++; for (const p of K.draw[l]) p.im.setMatrixAt(i, m.multiplyMatrices(it.M, p.L)); }
      K.draw.forEach((ps, l) => ps.forEach(p => { p.im.count = n[l]; p.im.visible = n[l] > 0; if (n[l]) p.im.instanceMatrix.needsUpdate = true; p.im.castShadow = q.shadow > 0 && l < 2; })); }
  }
  // vũng sáng: chọn N nguồn gần (có trọng số), mờ dần ở rìa danh sách → không bật tắt đột ngột khi đi
  const rank = lamps.map(l => ({l, d: 0}));
  function lights(TU, focus, level, on) {
    const N = on > .02 ? (LV[level] || LV.high).lights : 0; if (!N) { TU.uLN.value = 0; return; }
    for (const r of rank) r.d = r.l.p.distanceTo(focus) / (.6 + .4 * r.l.w); rank.sort((a, b) => a.d - b.d); const cut = rank[N] ? rank[N].d : 1e9;
    for (let i = 0; i < N; i++) { const r = rank[i]; const f = Math.min(1, Math.max(0, (cut - r.d) / (cut * .14 + .01))); TU.uLP.value[i].set(r.l.p.x, r.l.p.y, r.l.p.z, Math.max(.05, r.l.r * f)); } TU.uLN.value = N;
  }
  console.log('[xgarden] ' + list.length + ' món · ' + kinds.size + ' loại · ' + root.children.length + ' InstancedMesh · ' + lamps.length + ' nguồn sáng');
  return {root, update, lights, kinds, count: () => root.children.reduce((s, o) => s + (o.visible ? (o.count ?? 1) * (o.geometry.index.count / 3) : 0), 0)};
}
