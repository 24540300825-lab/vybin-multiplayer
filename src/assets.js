// Asset registry: manifest + tải theo yêu cầu + đếm tham chiếu + giải phóng GPU/RAM.
// Mỗi asset: {id, url, type, owner(map|null), deps, size, priority, refs, state}
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {KTX2Loader} from 'three/addons/loaders/KTX2Loader.js';
import {FILES} from './manifest.js';

const REG = new Map();
const def = (id, o = {}) => {
  const f = FILES[id];
  if (!f) throw new Error('asset không có trong manifest: ' + id);
  REG.set(id, {id, url: `assets/${f.file}?v=${f.v}`, type: 'glb', owner: null, deps: [], priority: 5, cache: 'immutable',
    size: f.size, refs: 0, state: 'unloaded', value: null, promise: null, ...o});
};
// owner = map sở hữu; null = dùng chung (nhân vật). priority nhỏ = nạp trước.
def('map-living', {owner: 'living', priority: 1});
def('map-vy', {owner: 'vy', priority: 1});
def('map-bin', {owner: 'bin', priority: 1});
def('map-exterior-l2', {owner: null, priority: 1});  // nhà L2: = map-exterior bản chính (vườn giữ nguyên), chỉ thay phần nhà bằng nhà L2
def('map-game', {owner: 'game', priority: 1});
def('map-workshop', {owner: 'workshop', priority: 1});
def('map-memory', {owner: 'memory', priority: 1});
def('map-greenhouse', {owner: 'greenhouse', priority: 1});
if (FILES['map-xmasin']) def('map-xmasin', {owner: 'xmasin', priority: 1});       // mùa Giáng sinh, nhà L2: trong Nhà Giáng sinh (tầng sân thượng)
if (FILES['map-xmasdeck']) def('map-xmasdeck', {owner: 'xmasdeck', priority: 1}); // mùa Giáng sinh, nhà L2: ban công / sân thượng quanh nhà
def('char-vy', {owner: null, priority: 2});
def('char-bin', {owner: null, priority: 2});
def('flora-hana', {owner: null, priority: 2});
def('ground-hana', {owner: null, priority: 2});  // mặt đất HANA Moss (tấm plane 21.5 m của bạn, lặp theo toạ độ thế giới)   // cây cỏ HANA (tools/hana_kit.py): cây/bụi/cỏ/hoa/đá/đá dẫn lối/chậu — dùng chung mọi map

// mùa lễ: đồ trang trí (season-<mùa>.glb) + trang phục (costume-<vy|bin>-<id>.glb) — tự đăng ký mọi file có trong manifest
for (const id of Object.keys(FILES)) if (/^(season|costume)-/.test(id) && FILES[id].file.endsWith('.glb') && !REG.has(id)) def(id, {owner: null, priority: 3});
export const hasAsset = id => REG.has(id);
export const fileUrl = id => (FILES[id] ? `assets/${FILES[id].file}?v=${FILES[id].v}` : null);   // ảnh khung chụp (png) …
export const assetInfo = id => REG.get(id);
export const listAssets = () => [...REG.values()].map(({id, state, refs, size, owner}) => ({id, state, refs, size, owner}));

// parse GLB từ ArrayBuffer. createImageBitmap tạm tắt để texture không bị premultiply/flip lệch (giữ hành vi demo gốc).
// giữ lại thẻ ảnh đang tải để huỷ được khi treo (tab nền chỉ được vài kết nối cùng lúc: ảnh treo không huỷ sẽ chiếm chỗ của lượt tải lại)
{ const L = THREE.ImageLoader.prototype, load = L.load; L.load = function (...a) { const im = load.apply(this, a); if (im && this.manager.vlImgs) this.manager.vlImgs.add(im); return im; }; }
// onImg(k 0..1): tiến độ ảnh vật liệu (phòng L1/L2 có hơn 60 ảnh rời — trước đây không tính vào thanh % nên trông như đứng máy).
// 30 giây đang chạy mà không ảnh nào xong → kết nối ảnh bị treo: dựng lại với địa chỉ khác (&r=) (chỉ những ảnh chưa xong) để không xếp hàng sau kết nối treo.
const hasKtx = b => { try { const n = new DataView(b).getUint32(12, true); return new TextDecoder().decode(new Uint8Array(b, 20, n)).includes('KHR_texture_basisu'); } catch (e) { return false; } };
let shim = null; const probe = () => shim ||= (() => { const c = document.createElement('canvas'); c.width = c.height = 1; const gl = c.getContext('webgl2'); return {capabilities: {isWebGL2: true}, extensions: {has: n => !!gl && !!gl.getExtension(n)}}; })();
const parseOnce = (b, onImg, round, got) => new Promise((res, rej) => {
  let quiet = 0, tot = 0, n = 0; const mgr = new THREE.LoadingManager(); mgr.vlImgs = new Set();
  mgr.itemStart = () => { tot++; }; mgr.itemEnd = u => { n++; quiet = 0; got.add(String(u).split(/[?&]r=\d/)[0]); onImg && tot && onImg(n / tot); };
  if (round) mgr.setURLModifier(u => (/^(blob|data):/.test(u) || got.has(u) ? u : u + (u.includes('?') ? '&' : '?') + 'r=' + round));
  const iv = setInterval(() => { if (round < 2 && ++quiet >= 30) { clearInterval(iv); mgr.vlImgs.forEach(im => { if (im.removeAttribute && !im.complete) im.removeAttribute('src'); }); rej(Object.assign(new Error('ảnh vật liệu tải bị treo'), {stalled: true})); } }, 1000);
  const ok = g => { clearInterval(iv); mgr.vlImgs.clear(); res(g); }, no = e => { clearInterval(iv); rej(e); };
  const c = window.createImageBitmap; window.createImageBitmap = undefined;
  // phòng có ảnh nén KTX2 (atlas đồ bày biện) mới cần bộ giải nén; mọi tệp khác (nhân vật…) đi đúng đường cũ
  const L = new GLTFLoader(mgr); let kt = null; const done = f => x => { kt && kt.dispose(); f(x); };
  if (hasKtx(b)) { kt = new KTX2Loader().setTranscoderPath(new URL('../assets/basis/', import.meta.url).href).detectSupport(probe()); kt.setWorkerLimit(2); L.setKTX2Loader(kt); }
  try { L.parse(b, '', done(ok), done(no)); } catch (e) { done(no)(e); } finally { window.createImageBitmap = c; }
});
async function parse(b, onImg) {
  const got = new Set();
  for (let r = 0; ; r++) try { return await parseOnce(b, onImg, r, got); } catch (e) { if (!e.stalled) throw e; console.warn('[assets] tải lại ảnh vật liệu (kết nối bị treo)'); }
}

// Tải byte, tự nối lại khi luồng tải bị treo (đổi mạng, máy ngủ rồi thức, trình duyệt treo kết nối của tab nền): không nhận thêm byte nào
// trong ~20 / 45 / 90 giây ĐANG CHẠY (đếm nhịp, không đếm giờ → máy ngủ không bị tính oan) → huỷ, tải lại. Lần cuối chờ không giới hạn.
// Lần tải lại đi thẳng ra mạng (no-store): bộ nhớ đệm chỉ cho 1 kết nối ghi mỗi file, bản tải sẵn bị treo sẽ chặn mọi lượt xếp hàng sau nó.
const STALL = [20, 45, 90, 0];
export async function fetchBuf(url, onBytes) {
  for (let i = 0; ; i++) {
    const lim = STALL[i], ac = new AbortController(); let quiet = 0, stalled = false;
    const iv = lim ? setInterval(() => { if (++quiet >= lim) { stalled = true; ac.abort(); } }, 1000) : 0;
    try { return await fetchOnce(url, onBytes, ac.signal, () => { quiet = 0; }, i ? 'no-store' : 'default'); }
    catch (e) {
      const net = e instanceof TypeError;   // rớt mạng giữa chừng
      if (!(stalled || net) || i >= STALL.length - 1) throw e;
      console.warn('[assets] tải lại (' + (stalled ? 'luồng tải bị treo' : 'mất kết nối') + ')', url);
      if (net) await new Promise(r => setTimeout(r, 1500 * (i + 1)));
    } finally { clearInterval(iv); }
  }
}
async function fetchOnce(url, onBytes, signal, alive, cache) {
  const r = await fetch(url, {cache, signal}); alive();
  if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
  const total = +r.headers.get('content-length') || 0;
  if (!r.body || !r.body.getReader) { const b = await r.arrayBuffer(); onBytes && onBytes(b.byteLength, b.byteLength); return b; }
  const rd = r.body.getReader(), parts = []; let got = 0;
  for (;;) { const {done, value} = await rd.read(); alive(); if (done) break; parts.push(value); got += value.length; onBytes && onBytes(got, total); }
  const out = new Uint8Array(got); let o = 0; for (const p of parts) { out.set(p, o); o += p.length; }
  return out.buffer;
}

// file đã qua tools/quantize_normals.py lưu NORMAL dạng int8 (xen kẽ, stride 4) cho nhẹ lúc tải → đổi lại Float32 thường ngay sau parse,
// để mọi chỗ dùng geometry (mergeGeometries, raycast, shader, tính toán CPU) hoạt động y như trước.
function toFloatNormals(g) {
  const seen = new Set();
  g.scene.traverse(o => {
    const geo = o.geometry; if (!geo || seen.has(geo)) return; seen.add(geo);
    const Q = geo.userData && geo.userData.vyQ;   // tools/quantize_attrs.py: POSITION/TEXCOORD int16 → Float32 (v = q·s + c)
    if (Q) {
      for (const tag in Q) {
        const name = tag === 'p' ? 'position' : (tag === 'uv0' ? 'uv' : tag), a = geo.attributes[name], m = Q[tag]; if (!a) continue;
        const k = a.itemSize, f = new Float32Array(a.count * k), c = m.slice(0, k), sc = tag === 'p' ? [m[3], m[3], m[3]] : m.slice(k);
        const G = [a.getX.bind(a), a.getY.bind(a), a.getZ.bind(a)];
        for (let i = 0; i < a.count; i++) for (let j = 0; j < k; j++) f[i * k + j] = G[j](i) * sc[j] + c[j];
        geo.setAttribute(name, new THREE.BufferAttribute(f, k));
      }
      delete geo.userData.vyQ; geo.computeBoundingBox(); geo.computeBoundingSphere();
    }
    const n = geo.attributes.normal;
    if (!n || (!n.isInterleavedBufferAttribute && !n.normalized && n.array instanceof Float32Array)) return;
    const f = new Float32Array(n.count * 3);
    for (let i = 0; i < n.count; i++) { f[i * 3] = n.getX(i); f[i * 3 + 1] = n.getY(i); f[i * 3 + 2] = n.getZ(i); }
    geo.setAttribute('normal', new THREE.BufferAttribute(f, 3));
  });
}

// Gói L1/L2: texture nằm ở assets/vl/<md5>.* dùng chung cho mọi phòng + ngoại thất. Cùng file → dùng chung MỘT Source
// → three chỉ đẩy lên GPU một lần (khoá theo source), dù phòng và ngoại thất là hai GLB khác nhau.
const SRC = new Map();
function shareTextures(g) {
  const P = g.parser, J = P && P.json; if (!J || !J.images || !J.images.some(i => i.uri)) return;
  const seen = new Set();
  g.scene.traverse(o => { for (const m of [].concat(o.material || [])) { if (!m || seen.has(m)) continue; seen.add(m);
    for (const k in m) { const t = m[k]; if (!t || !t.isTexture || seen.has(t)) continue; seen.add(t);
      const im = t.image, u = im && (im.currentSrc || im.src) || '', q = u.match(/assets\/vl\/[^?#]+/); if (!q) continue;
      if (SRC.has(q[0])) t.source = SRC.get(q[0]); else SRC.set(q[0], t.source);
      if (k === 'aoMap' && m.metalnessMap !== t && t.channel === 1) { t.format = THREE.RedFormat; t.needsUpdate = true; } } } });   // AO nướng 4K chỉ có 1 kênh → R8 (89 MB → 22 MB, giá trị y hệt)
}

// load: trả về gltf (cache trong bộ nhớ). onProgress(frac 0..1)
export function load(id, onProgress) {
  const a = REG.get(id); if (!a) return Promise.reject(new Error('unknown asset ' + id));
  if (a.value) { onProgress && onProgress(1); return Promise.resolve(a.value); }
  if (a.promise) return a.promise;
  a.state = 'loading';
  const B = /^map-/.test(id) ? 0.5 : 0.85;   // phần của file GLB; còn lại là ảnh vật liệu (map L1/L2: ảnh rời nặng hơn cả GLB)
  a.promise = (async () => {
    const buf = await fetchBuf(a.url, (g, t) => onProgress && onProgress(Math.min(0.99, g / (t || a.size)) * B));
    let top = B; onProgress && onProgress(top);
    const g = await parse(buf, k => { top = Math.max(top, B + (0.99 - B) * k); onProgress && onProgress(top); });
    toFloatNormals(g); shareTextures(g);
    a.value = g; a.state = 'loaded'; onProgress && onProgress(1);
    return g;
  })().catch(e => { a.state = 'error'; a.promise = null; throw e; });
  return a.promise;
}

// retain/release: asset chỉ bị dispose khi không còn ai tham chiếu
export function retain(id) { const a = REG.get(id); if (a) a.refs++; return id; }
export function release(id) {
  const a = REG.get(id); if (!a) return;
  a.refs = Math.max(0, a.refs - 1);
  if (a.refs === 0 && a.value) disposeAsset(id);
}
export function disposeAsset(id) {
  const a = REG.get(id); if (!a || !a.value || a.refs > 0) return;
  const seen = new Set();
  a.value.scene.traverse(o => {
    if (o.geometry && !seen.has(o.geometry)) { seen.add(o.geometry); o.geometry.dispose(); }
    const ms = Array.isArray(o.material) ? o.material : o.material ? [o.material] : [];
    for (const m of ms) {
      if (seen.has(m)) continue; seen.add(m);
      for (const k in m) { const t = m[k]; if (t && t.isTexture && !seen.has(t)) { seen.add(t); t.dispose(); if (t.image && t.image.close) try { t.image.close(); } catch (e) {} } }
      m.dispose();
    }
  });
  a.value = null; a.promise = null; a.state = 'unloaded';
}

// nạp 1 nhóm theo thứ tự ưu tiên với tiến trình tổng (theo byte). Trả về {id: gltf}
export async function loadGroup(ids, onProgress) {
  const all = [...new Set(ids.flatMap(i => [i, ...(REG.get(i)?.deps || [])]))].sort((x, y) => REG.get(x).priority - REG.get(y).priority);
  const tot = all.reduce((s, i) => s + REG.get(i).size, 0), prog = {};
  const rep = () => onProgress && onProgress(all.reduce((s, i) => s + (prog[i] || 0) * REG.get(i).size, 0) / tot);
  const out = {};
  await Promise.all(all.map(async i => { out[i] = await load(i, p => { prog[i] = p; rep(); }); retain(i); }));
  return out;
}
