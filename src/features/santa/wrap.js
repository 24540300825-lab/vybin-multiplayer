// SECRET SANTA — MÔ HÌNH MÓN QUÀ: hộp + nắp + món bên trong + giấy gói gấp thật (lưới biến dạng theo tiến độ kéo) + băng keo + ruy băng + nơ + đồ trang trí.
// Cùng một lớp GiftModel dùng cho: bàn gói (kéo tới), hộp quà trong phòng, và lúc mở quà (kéo lùi) → sản phẩm lúc mở luôn đúng cái người tặng đã làm.
// Đơn vị: hộp 1.25 × 1.0 × 1.25, gốc = giữa đáy. Trong phòng thu nhỏ bằng scale.
import * as THREE from 'three';
import {paperCanvas, ribbonCanvas, artCanvas, PAPERS, C} from './paint.js';
export const BW = 1.25, BH = 1, BD = 1.25, EN = .58;
const G0 = .014, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a, b) => Math.max(a, Math.min(b, x)), sm = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, HP = Math.PI / 2;
/** vách ngả: đổ nhanh dần theo trọng lực, chạm bàn, nảy hai nhịp nhỏ rồi nằm yên */
const fallK = u => (u < .58 ? Math.pow(u / .58, 2.4) : u < .80 ? 1 - .075 * Math.sin(Math.PI * (u - .58) / .22) : 1 - .02 * Math.sin(Math.PI * (u - .80) / .20));
const FLAP = BD * .56, LS = BD / 2 + BH + FLAP;     // nửa tấm giấy tính từ giữa đáy
export const SHEET_L = LS * 2, SHEET_W = BW + EN * 2;
const tex = (c, rep = true) => { const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; };

// ---------------------------------------------------------------- GIẤY
class Paper {
  constructor(mat, back) {
    const EG = [.008, .022, .045, .08, .12, .165, .21, .26, .31, .36, .41, .46, .52, EN], xs = [...EG.slice().reverse().map(e => -BW / 2 - e)]; for (let i = 0; i <= 8; i++) xs.push(-BW / 2 + BW * i / 8); xs.push(...EG.map(e => BW / 2 + e));
    // hàng dọc: gần mép dùng đúng các mốc EG của hai đầu → nếp chéo 45° rơi đúng vào cạnh lưới (gấp sắc, không răng cưa)
    const half = [], c1 = BD / 2 + G0, c2 = BD / 2 + BH + G0; for (const e of EG.slice().reverse()) half.push(c1 - e); half.push(c1, c1 + .012, c1 + .034); for (let i = 1; i <= 14; i++) half.push(c1 + .034 + (BH - .068) * i / 14); half.push(c2 - .012, c2); for (const e of EG) half.push(c2 + e); half.push(c2 + (EN + LS - c2) / 2, LS);
    const ss = [...half.slice().reverse().map(s => -s), 0, ...half]; this.xs = xs; this.ss = ss; this.nx = xs.length; this.ns = ss.length; const n = this.nx * this.ns, idx = [], uv = new Float32Array(n * 2);
    for (let j = 0; j < this.ns; j++) for (let i = 0; i < this.nx; i++) { const k = j * this.nx + i; uv[k * 2] = xs[i] / 1.1; uv[k * 2 + 1] = -ss[j] / 1.1; if (i < this.nx - 1 && j < this.ns - 1) { const a = k, b = k + 1, c = k + this.nx, d = c + 1; const sm_ = (ss[j] + ss[j + 1]) / 2, xm = (xs[i] + xs[i + 1]) / 2, up = Math.abs(sm_) > BD / 2 + BH ? sm_ > 0 : sm_ < 0; if ((xm > 0) === up) idx.push(a, b, d, a, d, c); else idx.push(a, b, c, b, d, c); } }
    const g = this.g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(new Float32Array(n * 3), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
    this.o = new THREE.Group(); this.front = new THREE.Mesh(g, mat); this.back = new THREE.Mesh(g, back); this.front.castShadow = this.front.receiveShadow = this.back.receiveShadow = true; this.front.frustumCulled = this.back.frustumCulled = false; this.o.add(this.front, this.back); this.key = '';
  }
  /** pull 0..1 trải giấy · b, f = gập mép sau / mép trước · eL, eR = gập hai đầu */
  set(pull, b, f, eL, eR) {
    const key = [pull, b, f, eL, eR].map(x => x.toFixed(4)).join(); if (key === this.key) return; this.key = key; const P = this.g.attributes.position.array, {xs, ss, nx, ns} = this, sMax = -LS + SHEET_L * cl(pull, 0, 1), rr = .034, N = 5;
    const prof = (t, lay) => {   // đường cong mép giấy trong mặt phẳng (ra ngoài, lên): cộng dồn góc theo chiều dài
      const a1 = HP * sm(t * 1.75), a2 = HP * sm((t - .40) / .60), curl = -.95 * Math.sin(Math.PI * cl(t, 0, 1)), out = []; let r = 0, y = 0, p = 0; const M = (ns - 1) / 2; out.push([0, 0]);
      for (let j = 1; j <= M; j++) { const s = ss[M + j], h = (s - p) / N; for (let q = 0; q < N; q++) { const d = p + h * (q + .5), th = a1 * sm((d - (BD / 2 + G0 - rr)) / (2 * rr)) + a2 * sm((d - (BD / 2 + BH + G0 * 2 - rr)) / (2 * rr)) + curl * Math.pow(cl((d - BD / 2) / (LS - BD / 2), 0, 1), 1.5); r += Math.cos(th) * h; y += Math.sin(th) * h; } p = s; out.push([r, y + lay * sm((s - BD / 2 - BH + .1) / .2) * sm(t * 2 - 1)]); }
      return out; };
    const pf = prof(f, .008), pb = prof(b, 0), M = (ns - 1) / 2; const E = [eL, eR].map(e => ({c: Math.cos(HP * sm(e * 2.1)), s: Math.sin(HP * sm(e * 2.1)), t: HP * sm((e - .44) / .30), b: HP * sm((e - .70) / .30), on: e > .0005}));
    const o = [0, 0, 0];
    for (let j = 0; j < ns; j++) { const jj = Math.min(j, M * 2), s = ss[jj], sc = Math.min(s, sMax), sg = s < 0 ? -1 : 1; let q; if (sc === s) q = (s < 0 ? pb : pf)[Math.abs(jj - M)]; else q = [Math.abs(sc), .0]; const z0 = sc === s ? sg * q[0] : sc, y0 = q[1] + .002, d = Math.abs(s);
      const reg = d < BD / 2 + G0 - 1e-5 ? 0 : d < BD / 2 + BH + G0 - 1e-5 ? 1 : 2, zp = reg === 2 ? BD / 2 + G0 - (d - BD / 2 - BH - G0) : d, dd = Math.max(0, (reg === 0 ? BD / 2 + G0 - d : BD / 2 + G0 - Math.abs(zp)));
      for (let i = 0; i < nx; i++) { const x = xs[i], e = Math.abs(x) - BW / 2, sx = x < 0 ? -1 : 1, k = (j * nx + i) * 3, Q = E[x < 0 ? 0 : 1]; o[0] = x; o[1] = y0; o[2] = z0;
        if (e > 0 && Q.on) { const X0 = BW / 2 + G0 * .6; if (reg === 1) { o[0] = sx * (X0 + e * Q.c); o[2] = sg * (Math.abs(z0) - e * Q.s); }
          else { let xo = e, zi = null; if (dd < e) { const w = dd / e, cr = w * e * (1 - Q.c - Q.s); xo = e * Q.c + dd * Q.s + cr; zi = e * Q.s + dd * Q.c + cr; } const zs = reg === 2 ? Math.sign(zp) * sg : sg, bul = zi === null ? 0 : Q.s * Q.c * 2 * (dd / e) * (1 - dd / e) * e * .5; if (zi !== null) o[2] = zs * (BD / 2 + G0 - zi);
            const tuck = zi === null ? 0 : .006 * Math.min(1, e / .05) * Q.s, lay = .004 + (reg === 2 ? (sg > 0 ? .006 : .002) : .014) - tuck; if (reg === 2) { const y1 = BH + G0 * 2; o[0] = sx * (X0 + xo * Math.cos(Q.t) + lay * Math.sin(Q.t)); o[1] = (y0 - y1 - tuck) * Math.cos(Q.t) + y1 - xo * Math.sin(Q.t) - bul * Math.cos(Q.t); } else { o[0] = sx * (X0 + xo * Math.cos(Q.b) + lay * Math.sin(Q.b)); o[1] = y0 + xo * Math.sin(Q.b) + (bul + tuck) * Math.cos(Q.b); } } }
        P[k] = o[0]; P[k + 1] = o[1]; P[k + 2] = o[2]; } }
    this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
  }
}
/** VÒ GIẤY: tờ giấy đã bóc cuộn dồn lại thành một nắm nhàu rồi nằm gọn ở chỗ để giấy. k = 0 còn phẳng → 1 thành nắm tại `to` */
Paper.prototype.crumple = function (k, to) {
  if (!(k > .001)) { if (this.cr) { this.cr = 0; } return; } this.cr = k; this.key = ''; const P = this.g.attributes.position.array, {xs, ss, nx, ns} = this, g = sm(k / .62), m = sm((k - .30) / .70), cx = to.x * m, cz = to.z * m, r0 = .40, cy = r0 * .86 + Math.sin(Math.PI * m) * .55, h = (a, b) => { const q = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return q - Math.floor(q); };
  const vn = (a, b) => { const i = Math.floor(a), j = Math.floor(b), u = a - i, v = b - j; return (h(i, j) * (1 - u) + h(i + 1, j) * u) * (1 - v) + (h(i, j + 1) * (1 - u) + h(i + 1, j + 1) * u) * v; };
  for (let j = 0; j < ns; j++) for (let i = 0; i < nx; i++) { const q = (j * nx + i) * 3, u = xs[i] / SHEET_W, v = ss[j] / SHEET_L, lon = u * 6.283 * 1.12 + v * 2.1, lat = v * 3.0, n = vn(u * 9 + 3, v * 15 + 7), n2 = vn(u * 21 + 9, v * 33 + 2), rg = 1 - Math.abs(2 * vn(u * 13 + 5, v * 22 + 1) - 1), r = r0 * (.58 + .30 * n + .20 * n2 + .26 * rg * rg), cl0 = Math.cos(lat), x = Math.cos(lon) * cl0 * r * 1.06, y = Math.sin(lat) * r * .84, z = -Math.sin(lon) * cl0 * r, e = cl(g * 1.35 - .35 * (1 - Math.min(1, Math.hypot(u, v) * 2)), 0, 1); P[q] += (cx + x - P[q]) * e; P[q + 1] += (Math.max(.004, cy + y) - P[q + 1]) * e; P[q + 2] += (cz + z - P[q + 2]) * e; }
  this.g.attributes.position.needsUpdate = true; this.g.computeVertexNormals();
};
// ---------------------------------------------------------------- DẢI RUY BĂNG theo đường cong phẳng, bề rộng dọc trục cho trước
/** thớ vải: gân ngang rất mảnh + hai mép dệt nổi. Dùng chung mọi ruy băng */
let weave = null; const weaveTex = () => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const g = c.getContext('2d', {willReadFrequently: true}); g.fillStyle = '#808080'; g.fillRect(0, 0, 64, 256); for (let y = 0; y < 256; y += 4) { g.fillStyle = 'rgba(255,255,255,.20)'; g.fillRect(0, y, 64, 2); } g.fillStyle = 'rgba(255,255,255,.75)'; g.fillRect(0, 0, 4, 256); g.fillRect(60, 0, 4, 256); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t; };
const CR = 6;   // số múi ngang của dải: đủ để có lòng máng, mép cuộn, đuôi cắt chữ V
class Strip {
  constructor(n, mat) { this.n = n; const g = this.g = new THREE.BufferGeometry(), idx = [], nv = (n + 1) * (CR + 1), W = CR + 1; for (const [k, z] of [['position', 3], ['normal', 3], ['uv', 2]]) g.setAttribute(k, new THREE.BufferAttribute(new Float32Array(nv * z), z).setUsage(THREE.DynamicDrawUsage)); for (let i = 0; i < n; i++) for (let j = 0; j < CR; j++) { const a = i * W + j, b = a + W; idx.push(a, a + 1, b, a + 1, b + 1, b); } g.setIndex(idx); this.o = new THREE.Mesh(g, mat); this.o.castShadow = this.o.receiveShadow = true; this.o.frustumCulled = false; }
  /** pts: Vector3[] ; w(u) nửa bề rộng ; ax(u) trục rộng ; cup(u) độ trũng lòng (âm = phồng ra) ; notch = độ sâu chữ V ở đuôi */
  set(pts, w, ax, {notch = 0, cup = null} = {}) {
    const c = this.c || (this.c = new THREE.CatmullRomCurve3(pts, false, 'centripetal')); c.points = pts; const n = this.n, W = CR + 1, P = this.g.attributes.position.array, U = this.g.attributes.uv.array, C = this.C || (this.C = Array.from({length: n + 1}, () => V())), t = V(), nn = V(), a = V(); let L = 0; for (let i = 0; i <= n; i++) c.getPoint(i / n, C[i]);
    for (let i = 0; i <= n; i++) { const u = i / n, p = C[i]; if (i) L += p.distanceTo(C[i - 1]); t.subVectors(C[Math.min(n, i + 1)], C[Math.max(0, i - 1)]).normalize(); a.copy(ax(u)); nn.crossVectors(t, a).normalize(); const h = w(u), k = cup ? cup(u) : 0; for (let j = 0; j <= CR; j++) { const x = j / CR * 2 - 1, q = (i * W + j) * 3, z = k * (1 - x * x), back = notch && i > n * .8 ? notch * (1 - Math.abs(x)) * (i / n - .8) / .2 : 0; P[q] = p.x + a.x * h * x + nn.x * z - t.x * back; P[q + 1] = p.y + a.y * h * x + nn.y * z - t.y * back; P[q + 2] = p.z + a.z * h * x + nn.z * z - t.z * back; const v = (i * W + j) * 2; U[v] = j / CR; U[v + 1] = (L - back) * 1.6; } }
    this.g.attributes.position.needsUpdate = this.g.attributes.uv.needsUpdate = true; this.g.computeVertexNormals(); this.len = L; }
}
/** một vòng ruy băng quanh hộp: bắt đầu dưới đáy, đi lên ở phía TRÁI / SAU, qua nắp, xuống phía phải / trước (đúng chiều tay kéo). sl = độ chùng 0..1 */
const loopPts = (hw, h, r, ax, off, sl = 0) => { const L = [], push = (a, y) => L.push(ax === 'x' ? V(-a, y, 0) : V(0, y, -a)), H = h + sl * .035, w = hw + sl * .045; r += sl * .03; push(0, -off); push(hw * .5, -off); push(hw - r, -off); push(w - sl * .03, r - off); push(w + .004 + sl * .02, H * .5); push(w, H - r); push(w - r, H); push(hw * .5, H + sl * .055); push(0, H + sl * .085); push(-hw * .5, H + sl * .055); push(-w + r, H); push(-w, H - r); push(-w - .004 - sl * .02, H * .5); push(-w + sl * .03, r - off); push(-hw + r, -off); push(-hw * .5, -off); push(0, -off); return L; };
/** khung toạ độ các mặt hộp: 0 trên · 1 trước · 2 phải · 3 sau · 4 trái */
const OF = G0 + .008;
export const FACES = [
  {n: V(0, 1, 0), u: V(1, 0, 0), v: V(0, 0, -1), o: V(0, BH + OF + .006, 0), hu: BW / 2, hv: BD / 2}, {n: V(0, 0, 1), u: V(1, 0, 0), v: V(0, 1, 0), o: V(0, BH / 2, BD / 2 + OF), hu: BW / 2, hv: BH / 2}, {n: V(1, 0, 0), u: V(0, 0, -1), v: V(0, 1, 0), o: V(BW / 2 + OF + .008, BH / 2, 0), hu: BD / 2, hv: BH / 2},
  {n: V(0, 0, -1), u: V(-1, 0, 0), v: V(0, 1, 0), o: V(0, BH / 2, -BD / 2 - OF), hu: BW / 2, hv: BH / 2}, {n: V(-1, 0, 0), u: V(0, 0, 1), v: V(0, 1, 0), o: V(-BW / 2 - OF - .008, BH / 2, 0), hu: BD / 2, hv: BH / 2}];
export const DECO3D = [['sao', 'Ngôi sao'], ['trai_tim', 'Trái tim'], ['chuong', 'Chuông'], ['nho_do', 'Lá ô rô'], ['qua_thong', 'Quả thông'], ['keo_gay', 'Kẹo gậy'], ['bang_tuyet', 'Bông tuyết'], ['bong_len', 'Bông len'], ['mat_google', 'Mắt lồi'], ['ria_mep', 'Ria mép'], ['luoi', 'Lêu lêu'], ['gac', 'Gạc tuần lộc']];
export const newDraft = () => ({v: 1, item: null, voucher: '', paper: {p: 'plaid', b: null}, wrap: 0, ribbon: {m: 'satin', c: C.gold, on: 0, bow: 'M', at: 0}, deco: [], prank: {layers: 0, confetti: true, note: ''}});
export const BOWS = {S: .74, M: 1, L: 1.22};

export class GiftModel {
  /** kit: {get(tên) → Object3D} ; mk(mat) để đổi vật liệu cho hợp cảnh */
  constructor({kit = null, mk = (kit && kit.mk) || (m => m)} = {}) {
    this.kit = kit; this.mk = mk; this.o = new THREE.Group(); this.o.name = 'SANTA_GIFT'; this.P = {lid: 0, pull: 0, b: 0, f: 0, eL: 0, eR: 0, tape: 0, rA: 0, rB: 0, bow: 0, off: 0, sA: 0, sB: 0, sw: 0, bn: 0, spool: 0, fall: 0, slip: 0, cr: 0}; this.d = null; this.own = [];
    const M = (o, cls = 'paper') => { const m = new THREE.MeshStandardMaterial({roughness: .8, ...o}); this.own.push(m); return mk(m, cls); };
    const card = M({color: 0xa87d4e, roughness: .92}), inn = M({color: 0xc2a06e, roughness: .95}); this.mPaper = M({color: 0xffffff, roughness: .62, side: THREE.FrontSide}); this.mBack = M({color: 0xd9c6a2, roughness: .95, side: THREE.BackSide}); this.mRib = M({color: 0xffffff, roughness: .5, side: THREE.DoubleSide}, 'ribbon'); this.mTape = M({color: 0xfff6dc, roughness: .35, transparent: true, opacity: .62, side: THREE.DoubleSide}, 'ceramic'); this.wallK = [1, 1, 1, 1]; this.side = 1; this.ball = V(1.51, 0, 2.65);
    // ---- hộp: 4 vách + đáy + nắp
    const B = this.box = new THREE.Group(), th = .03, w = BW - .02, d = BD - .02, h = BH - .10; const add = (g, sx, sy, sz, x, y, z, m = card) => { const q = new THREE.Mesh(new THREE.BoxGeometry(sx, sy, sz), m); q.position.set(x, y, z); q.castShadow = q.receiveShadow = true; g.add(q); return q; };
    add(B, w, th, d, 0, th / 2 + .004, 0); // bốn vách có bản lề ở đáy: lúc lộ quà thì ngả ra bốn phía như cánh hoa (trước · phải · trái · sau)
    this.walls = [[0, d / 2 - th / 2, 'x', 1, w], [w / 2 - th / 2, 0, 'z', -1, d - th * 2], [-w / 2 + th / 2, 0, 'z', 1, d - th * 2], [0, -d / 2 + th / 2, 'x', -1, w]].map(([x, z, ax, sg, L]) => { const g = new THREE.Group(); g.position.set(x, .012, z); B.add(g); const X = ax === 'x', q = X ? -Math.sign(z) : -Math.sign(x); add(g, X ? L : th, h, X ? th : L, 0, h / 2, 0); add(g, X ? L - .05 : .004, h - .05, X ? .004 : L - .05, X ? 0 : q * (th / 2 + .002), h / 2, X ? q * (th / 2 + .002) : 0, inn); return {g, ax, sg}; }); add(B, w - th * 2 - .01, .012, d - th * 2 - .01, 0, th + .012, 0, inn);
    const L = this.lid = new THREE.Group(); add(L, BW, .03, BD, 0, -.018, 0); for (const s of [-1, 1]) { add(L, BW, .17, .02, 0, -.10, s * (BD / 2 - .01)); add(L, .02, .17, BD - .04, s * (BW / 2 - .01), -.10, 0); } L.position.y = BH; B.add(L);
    // vụn giấy lót
    const cr = new THREE.InstancedMesh(new THREE.TorusGeometry(.10, .012, 4, 10, 4.2), M({color: 0xe8cf9a, roughness: .9}), 70), mt = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(); let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 70; i++) { e.set(R() * 6, R() * 6, R() * 6); mt.compose(V((R() - .5) * (BW - .3), .06 + R() * .07, (R() - .5) * (BD - .3)), q.setFromEuler(e), V(1, 1, 1).multiplyScalar(.7 + R() * .7)); cr.setMatrixAt(i, mt); } cr.receiveShadow = true; B.add(cr); this.fill = cr;
    this.o.add(B); this.item = new THREE.Group(); this.item.position.y = .07; B.add(this.item);
    this.paper = new Paper(this.mPaper, this.mBack); this.o.add(this.paper.o); this.roll = new THREE.Group(); this.roll.rotation.z = HP; this.rollM = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, SHEET_W + .06, 22, 1), this.mPaper); this.rollM.castShadow = true; this.roll.add(this.rollM); this.o.add(this.roll);
    // ---- băng keo: 3 miếng
    this.tapes = [[V(0, BH + .036, BD / 2 - FLAP), V(1, 0, 0), V(0, 0, 1)], [V(-BW / 2 - .032, EN + .005, 0), V(0, 0, 1), V(0, 1, 0)], [V(BW / 2 + .032, EN + .005, 0), V(0, 0, -1), V(0, 1, 0)]].map(([p, x, y]) => { const n = 8, W = .17, H = .34, P = [], I = []; for (let i = 0; i <= n; i++) { const u = i / n - .5; P.push(u * W, -H / 2 + (i % 2) * .016, 0, u * W, H / 2 - (i % 2) * .016, 0); if (i < n) { const a = i * 2; I.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, this.mTape); m.position.copy(p); m.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, V().crossVectors(x, y))); m.renderOrder = 2; this.o.add(m); return m; });
    // ---- hai vòng ruy băng + nơ
    this.bA = new Strip(96, this.mRib); this.bB = new Strip(96, this.mRib); this.bands(); this.o.add(this.bA.o, this.bB.o);
    // cuộn ruy băng: lăn ở đầu dải khi đang quấn, để thấy dải vải từ đâu ra
    this.spool = new THREE.Group(); const sr = new THREE.Mesh(new THREE.CylinderGeometry(.145, .145, .165, 32, 1, true), this.mRib), sm1 = M({color: 0xf1e2c6, roughness: .8}); this.spool.add(sr); for (const s of [-1, 1]) { const q = new THREE.Mesh(new THREE.CylinderGeometry(.175, .175, .014, 36), sm1), z = new THREE.Mesh(new THREE.CylinderGeometry(.05, .05, .016, 20), card); q.position.y = z.position.y = s * .092; this.spool.add(q, z); } this.spool.traverse(o => { o.castShadow = true; }); this.spool.visible = false; this.o.add(this.spool);
    this.bow = new THREE.Group(); this.o.add(this.bow); this.lp = []; for (let i = 0; i < 6; i++) { const t = new Strip(30, this.mRib); this.bow.add(t.o); this.lp.push(t); } this.kn = new Strip(28, this.mRib); this.knot = this.kn.o; this.bow.add(this.knot); this.bowK = '';
    this.deco = new THREE.Group(); this.o.add(this.deco); this.apply();
  }
  /** nạp bản nháp (hoặc vỏ quà): đổi giấy, ruy băng, món, trang trí */
  setDraft(d) {
    this.d = d; const pk = JSON.stringify(d.paper); if (this._pk !== pk) { this._pk = pk; if (this.mPaper.map) this.mPaper.map.dispose(); this.mPaper.map = tex(paperCanvas(d.paper.p, d.paper.b)); this.mPaper.needsUpdate = true; } const rk = d.ribbon.m + d.ribbon.c; if (this._rk !== rk) { this._rk = rk; if (this.mRib.map) this.mRib.map.dispose(); this.mRib.map = tex(ribbonCanvas(d.ribbon.m, d.ribbon.c)); this.mRib.roughness = {satin: .36, burlap: .95, matte: .85, check: .62}[d.ribbon.m]; this.mRib.metalness = d.ribbon.m === 'satin' ? .42 : 0; if (!weave) weave = weaveTex(); this.mRib.bumpMap = weave; this.mRib.bumpScale = d.ribbon.m === 'burlap' ? 4 : d.ribbon.m === 'satin' ? .12 : .8; this.mRib.needsUpdate = true; }
    if (this._it !== d.item) this.setItem(d.item); this.setDeco(d.deco || []); this.bowK = ''; this.apply();
  }
  setItem(id) { this.item.clear(); this._it = id || null; if (!id || !this.kit) return; const n = this.kit.get(id); if (!n) return; n.scale.multiplyScalar(.88); this.item.add(n); }
  setDeco(L) { this.deco.children.slice().forEach(c => { if (!L.some(d => d.id === c.userData.id && d.a === c.userData.a)) { this.deco.remove(c); } }); for (const d of L) { let n = this.deco.children.find(c => c.userData.id === d.id); if (!n) { n = this.mkDeco(d.a); n.userData.id = d.id; n.userData.a = d.a; this.deco.add(n); } this.place(n, d, L.indexOf(d)); } }
  mkDeco(a) {
    const g = new THREE.Group(); if (a.startsWith('s:')) { const c = artCanvas(a.slice(2), 320), t = tex(c, false), m = this.mk(new THREE.MeshStandardMaterial({map: t, transparent: true, alphaTest: .35, roughness: .55, side: THREE.DoubleSide})), q = new THREE.Mesh(new THREE.PlaneGeometry(.42, .42), m); this.own.push(m); q.receiveShadow = true; q.position.z = .002; g.add(q); g.userData.flat = true; return g; }
    const n = this.kit && this.kit.get('d:' + a); if (n) { const b = new THREE.Box3().setFromObject(n), c = b.getCenter(V()), s = b.getSize(V()), k = .34 / Math.max(s.x, s.y); n.position.sub(c); const w = new THREE.Group(); w.add(n); w.scale.set(k, k, k * Math.min(1, .5 / Math.max(.2, s.z / Math.max(s.x, s.y)))); w.position.z = s.z * w.scale.z * .36; g.add(w); } return g;
  }
  place(n, d, z = 0) { const F = FACES[d.f] || FACES[0], m = new THREE.Matrix4().makeBasis(F.u, F.v, F.n); n.quaternion.setFromRotationMatrix(m).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), d.r || 0)); n.scale.setScalar(d.s || 1); n.position.copy(F.o).addScaledVector(F.u, d.u).addScaledVector(F.v, d.v).addScaledVector(F.n, n.userData.flat ? .024 + z * .0016 : .012); }
  /** đưa mọi phần về đúng tiến độ trong this.P */
  apply() {
    const P = this.P, on = P.pull > .001; this.paper.o.visible = on; this.mBack.visible = Math.min(P.b, P.f, P.eL, P.eR) < .999; if (on) { this.paper.set(P.pull, P.b, P.f, P.eL, P.eR); this.paper.crumple(P.cr, this.ball); } this.roll.visible = on && P.pull < .999; const rr = 1 - .62 * P.pull; this.rollM.scale.set(rr, 1, rr); this.rollM.rotation.y = -P.pull * 30; this.roll.position.set(0, .11 * rr, -LS + SHEET_L * P.pull + .03);
    this.box.position.y = on ? .006 + P.off : P.off; const l = P.lid; this.lid.visible = l > .002; this.lid.position.set((1 - sm(l)) * 1.55, BH + (1 - sm((l - .35) / .65)) * .85, 0); this.lid.rotation.z = -(1 - sm(l)) * .55;
    this.walls.forEach(({g, ax, sg}, i) => { g.rotation[ax] = sg * HP * .985 * this.wallK[i] * fallK(cl((P.fall - [0, .10, .17, .27][i]) / .73, 0, 1)); });
    this.tapes.forEach((t, i) => { const k = cl(P.tape - i, 0, 1); t.visible = k > .01; t.scale.set(1, Math.max(.01, k), 1); });
    for (const [b, k] of [[this.bA, P.rA], [this.bB, P.rB]]) { b.o.visible = k > .004; b.g.setDrawRange(0, Math.round(cl(k, 0, 1) * 96) * 6 * CR); } if (P.sA !== this._sA || P.sB !== this._sB || P.slip !== this._sl) this.bands(); this.rolling();
    this.bow.visible = P.bow > .004; if (this.bow.visible) this.setBow(P.bow); this.deco.visible = P.deco !== 0;
  }
  /** hai vòng quấn: sA, sB = độ chùng (1 = còn lỏng, 0 = siết sát giấy, âm nhẹ = lún vào giấy) */
  bands() {
    const P = this.P, rw = .085, off = .012, r = .05, K = cl(P.slip, 0, 1); this._sA = P.sA; this._sB = P.sB; this._sl = P.slip; const cup = k => () => -.002 - .007 * k;
    const A = loopPts(BW / 2 + G0 + .022, BH + G0 * 2 + .020, r, 'x', off, P.sA), B = loopPts(BD / 2 + G0 + .016, BH + G0 * 2 + .034, r, 'z', off + .004, P.sB); if (K <= 0) { this.bA.set(A, () => rw, () => V(0, 0, 1), {cup: cup(P.sA)}); this.bB.set(B, () => rw, () => V(-1, 0, 0), {cup: cup(P.sB)}); return; }
    // tuột ra: đầu dải đi trước, thân dải theo sau, vồng lên khỏi nắp rồi rơi thành một đống mềm trên sàn bên phải
    const go = (S, L, fl, a0) => { const n = L.length - 1, pts = L.map((p, i) => { const u = i / n, k = sm(cl(K * 1.55 - (1 - u) * .55, 0, 1)), f = fl(u), q = p.clone().lerp(f, k); q.y += Math.sin(Math.PI * k) * (.34 + .10 * Math.sin(u * 7)); q.x += Math.sin(Math.PI * k) * .18 * this.side; q.y = Math.max(.012, q.y); return q; }), t = V(), a = V(), UP = V(0, 1, 0), c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'); S.set(pts, () => rw, u => { const k = sm(cl(K * 1.55 - (1 - u) * .55, 0, 1)); t.copy(c.getPoint(Math.min(1, u + .01))).sub(c.getPoint(Math.max(0, u - .01))).normalize(); a.crossVectors(t, UP); if (a.lengthSq() < 1e-4) a.copy(a0); a.normalize(); if (a.dot(a0) < 0) a.negate(); return a0.clone().lerp(a, sm(k * 1.4)).normalize(); }, {cup: () => -.006 - .010 * K}); };
    const sd = this.side; go(this.bA, A, u => V(sd * (1.18 + u * 1.12 + .16 * Math.sin(u * 9)), .014 + .13 * Math.pow(Math.max(0, Math.sin(u * 12)), 2), 1.34 + .30 * Math.sin(u * 5.6 + .4)), V(0, 0, 1)); go(this.bB, B, u => V(sd * (1.16 + 1.10 * Math.sin(u * 1.9)), .020 + .16 * Math.pow(Math.max(0, Math.sin(u * 9 + 1)), 2), 2.02 - .62 * u + .18 * Math.cos(u * 8)), V(-1, 0, 0));
  }
  /** cuộn vải bám đầu dải đang quấn */
  rolling() { const P = this.P, b = P.rB > .004 ? this.bB : this.bA, k = b === this.bB ? P.rB : P.rA, on = P.spool > .01 && k > .1 && k < .995 && b.C; this.spool.visible = !!on; if (!on) return; const n = b.n, i = cl(Math.round(k * n), 1, n - 1), p = b.C[i], q = b.C[i - 1], t = V().subVectors(b.C[i + 1], q).normalize(), a = b === this.bB ? V(-1, 0, 0) : V(0, 0, 1), o = V().crossVectors(t, a).multiplyScalar(-1); this.spool.position.copy(p).addScaledVector(o, .15).addScaledVector(t, .05); this.spool.position.y = Math.max(.18, this.spool.position.y); this.spool.quaternion.setFromUnitVectors(V(0, 1, 0), a); this.spool.rotateY(-k * 26); this.spool.scale.setScalar(P.spool); }
  /** nơ: 0–.3 hai đầu dây dựng lên · .12–.62 hai vòng phồng ra, lỏng và lệch · .5–1 kéo hai bên, vòng gọn lại, nút siết. sw = đuôi đung đưa, bn = vòng nảy (lò xo sau khi buông) */
  setBow(t) {
    const r = (this.d && this.d.ribbon) || {bow: 'M', at: 0}, {sw, bn} = this.P, k = [t.toFixed(3), r.bow, r.at, sw.toFixed(3), bn.toFixed(3)].join(); if (k === this.bowK) return; this.bowK = k;
    const S = BOWS[r.bow] || 1, A = sm(t / .30), O = sm((t - .10) / .50), T = sm((t - .50) / .50), f = r.at === 1, lp = (a, b, k) => a + (b - a) * k, thr = {burlap: 1.05, satin: 1}[r.m] || 1;
    const loose = [[0, .05], [.10, .24], [.30, .47], [.58, .53], [.80, .35], [.70, .12], [.36, .045], [.05, .035]], tied = [[.02, .045], [.13, .145], [.30, .300], [.495, .315], [.610, .170], [.515, .036], [.26, .004], [.03, .02]];
    const loop = (s, q, sc, yaw, lift) => { const pts = loose.map((a, i) => { const x = lp(a[0], tied[i][0], T) * (1 + bn * .10), y = lp(a[1], tied[i][1], T) * (1 - bn * .16) + lift * Math.sin(Math.PI * i / 7); return V(q * x * sc * lp(.18, 1, O), y * sc * lp(.35, 1, O), 0); }); s.set(pts, u => S * thr * .122 * (.40 + .60 * Math.pow(Math.max(0, Math.sin(Math.PI * u)), .55)), u => V(Math.sin(q * .30 * Math.sin(Math.PI * 2 * u)), 0, Math.cos(.30 * Math.sin(Math.PI * 2 * u))), {cup: u => -S * .052 * Math.pow(1 - Math.sin(Math.PI * cl(u, 0, 1)), 1.4)}); s.o.rotation.set(0, yaw, 0); s.o.visible = O > .02; };
    loop(this.lp[0], 1, S * 1.03, -.17, .012); loop(this.lp[1], -1, S * .95, .13, -.004);
    // đuôi: phải rủ qua mép hộp, trái nằm cong trên nắp. Lúc đầu cả hai dựng lên theo tay kéo
    const up = [[.02, .04, 0], [.10, .22, .04], [.22, .40, .08], [.36, .54, .12], [.50, .62, .14], [.62, .64, .15]], tR = f ? [[.02, .03, .02], [.10, .055, .12], [.19, .035, .23], [.25, .06, .33], [.31, .035, .42], [.35, .05, .49]] : [[.02, .03, .02], [.13, .06, .15], [.26, .025, .32], [.35, .045, .50], [.405, -.015, .665], [.435, -.20, .715]], tL = f ? [[.02, .03, .02], [.13, .05, .10], [.24, .03, .19], [.33, .055, .27], [.40, .03, .33], [.46, .05, .38]] : [[.02, .03, .02], [.14, .055, .11], [.28, .02, .22], [.41, .05, .30], [.52, .022, .38], [.60, .055, .47]], D = sm((t - .42) / .52), z1 = V(), ts = f ? S : Math.max(.9, S);
    [[this.lp[2], 1, tR], [this.lp[3], -1, tL]].forEach(([s, q, B]) => { const pts = up.map((a, i) => { const e = i / 5, g = sw * e * e; return V(q * lp(a[0], B[i][0], D) * (f ? S : 1) * A + g * .20, lp(a[1], B[i][1], D) * (f ? S : 1) * lp(.3, 1, A) + Math.abs(g) * .10, lp(a[2], B[i][2], D) * (f ? S : 1) + g * .05 * q); }); s.set(pts, u => S * thr * (.050 + .058 * Math.min(1, u * 2.6)), u => z1.set(-q * lp(.15, .72, D), 0, lp(.99, .69, D)).normalize().clone(), {notch: .075 * ts, cup: u => -.030 * S * Math.pow(1 - u, 2.2)}); s.o.visible = A > .02; });
    // cỡ L: thêm một cặp vòng chéo phía sau
    const big = r.bow === 'L'; [1, -1].forEach((q, i) => { const s = this.lp[4 + i]; if (big && t > .3) loop(s, q, S * .80, .95 + q * .06, .02); else s.o.visible = false; if (s.o.visible) s.o.position.y = .035; });
    // nút: một đoạn vải quấn ngang qua giữa, siết nhỏ dần
    const K = lp(1.55, 1, T) * S * (1 - bn * .10), ks = sm((t - .34) / .26), ky = .092 * K, kz = .098 * K, N = 9; this.knot.visible = ks > .02; if (this.knot.visible) { const pts = []; for (let i = 0; i <= N; i++) { const a = -2.2 + (i / N) * 6.55; pts.push(V(0, .052 * S + Math.cos(a - .9) * ky * ks, Math.sin(a - .9) * kz * ks)); } this.kn.set(pts, u => .078 * S * lp(1.15, 1, T) * (1 - .10 * Math.sin(u * 9)), () => V(1, 0, 0), {cup: () => -.026 * S * ks}); this.knot.rotation.y = .13; }
    this.bow.position.copy(f ? V(0, BH / 2, BD / 2 + .062) : V(0, BH + .068, 0)); this.bow.rotation.set(f ? HP : 0, 0, 0);
  }
  /** trạng thái gói xong hoàn toàn */
  full(r = true) { Object.assign(this.P, {lid: 1, pull: 1, b: 1, f: 1, eL: 1, eR: 1, tape: 3, rA: r ? 1 : 0, rB: r ? 1 : 0, bow: r ? 1 : 0, off: 0, sA: 0, sB: 0, sw: 0, bn: 0, spool: 0, slip: 0}); this.apply(); return this; }
  dispose() { this.o.removeFromParent(); this.o.traverse(o => { if (o.isMesh && !o.userData.shared) o.geometry.dispose(); }); for (const m of this.own) { if (m.map) m.map.dispose(); m.dispose(); } }
}
/** kho model quà: nạp một lần, mỗi lần lấy là một bản sao dùng chung lưới + vật liệu */
export async function loadKit({mk = m => m, vurl}) {
  const [{GLTFLoader}, {MeshoptDecoder}] = await Promise.all([import('three/addons/loaders/GLTFLoader.js'), import('three/addons/libs/meshopt_decoder.module.js')]); const L = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), g = await L.loadAsync(vurl('assets/santa/gifts.glb')), M = new Map(), mats = new Map(), names = {};
  g.scene.updateMatrixWorld(true); for (const c of g.scene.children) { names[c.name] = c.userData; c.traverse(o => { if (!o.isMesh) return; o.userData.shared = true; o.castShadow = !/glass/.test(o.material.name); o.receiveShadow = true; let m = mats.get(o.material); if (!m) { m = o.material; if (/glow/.test(m.name)) { m.emissive = new THREE.Color(1, 1, 1); m.emissiveIntensity = 0; m.color.setRGB(1.25, 1.2, 1.15); } if (/glass/.test(m.name)) { m.depthWrite = false; } m = mk(m); mats.set(o.material, m); } o.material = m; }); M.set(c.name, c); }
  const furn = new Map(), clone = n => { const w = new THREE.Group(), q = n.clone(true); w.add(q); w.traverse(o => { if (o.isMesh) o.userData.shared = true; }); return w; };
  return {names, has: id => M.has('GIFT_' + id) || furn.has(id), get(id) { if (id.startsWith('d:')) { const n = M.get('DECO_' + id.slice(2)); return n ? clone(n) : null; } if (id.startsWith('f:')) { const n = furn.get(id); return n ? clone(n) : null; } const n = M.get('GIFT_' + id); return n ? clone(n) : null; },
    async furniture(id, url) { if (furn.has(id)) return; const f = await L.loadAsync(vurl(url)), w = new THREE.Group(), b = new THREE.Box3().setFromObject(f.scene), c = b.getCenter(V()), s = b.getSize(V()), k = 1 / Math.max(s.x, s.y, s.z); f.scene.position.set(-c.x, -b.min.y, -c.z); w.add(f.scene); w.scale.setScalar(k); const h = new THREE.Group(); h.add(w); h.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; if (o.material.metalness > .5) o.material.metalness = 0; o.material = mk(o.material); } }); furn.set(id, h); }};
}
