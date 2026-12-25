// NHÂN VẬT HANA NGOÀI MAP (Vy từ handoff Vy_Personal_FULL): cùng vật liệu graph HANA, skin Preserve Volume (DQ) + trọng số đủ từ .blend,
// mặt LazyRig (mắt / chớp / miệng / lông mày) như photobooth — nhưng shader bản "nướng" (thông số graph thành hằng, chỉ nhánh của vật liệu đó)
// và ánh sáng lấy từ mặt trời / trời / đèn đêm của game thay cho đèn studio.
import * as THREE from 'three';
import {graphMaterial, liteMaterial, SU, makeNoise3D, dqTexture, dequantMorphs} from './features/photobooth/hana-char.js';
import {LITE as LITE_VY} from './features/photobooth/hana-lite-vy.js';
import {LazyRigThree} from './features/photobooth/lazyrig-three.js';
import {FaceExpr, FaceExprAuto} from './features/photobooth/face-expr.js';
import {BL_MATS} from './features/photobooth/npr-graphs.js';
import {vurl} from './manifest.js';   // assets/ cache immutable → luôn kèm ?v=hash (trọng số .bin, LazyRig json, texture nướng…)

const PB = 'assets/photobooth/';
const NPR_PATTERN = {G0: [70, 83], G2: [70, 83]};          // tắt gạch bóng (Pattern A / B) trên da, tóc, mặt — như photobooth
const EYE_MAT = 'EYE.003';
// LỚP TRANG ĐIỂM TÁCH RIÊNG (bản thử, chủ dự án 25/12). Gốc: má / trán hồng trộn sẵn vào màu da rồi vùng bóng toon NHÂN với màu bóng hồng → đỏ chét.
// Ở đây shader toon đổ bóng trên da SẠCH (y nguyên ngưỡng, mảng, màu bóng), rồi lớp hồng phủ lên trên, chỉ tối theo độ sáng của bóng nên giữ đúng màu. Không sửa file shader / texture nào: vá chuỗi lúc dựng vật liệu.
// MAKEUP.value: x = bật (1) / tắt (0, y hệt gốc) · y = độ đậm lớp hồng · z = hồng tối theo bóng bao nhiêu (0 = không tối, 1 = tối bằng da)
export const MAKEUP = {value: new THREE.Vector3(1, .85, .85)};
// BÓNG CỦA DA (chủ dự án 25/12: "ở điều kiện nào cũng phải có bóng ít nhất 30–50% mặt"). Đèn trong game sáng hơn thang của Blender nhiều lần nên mặt không bao giờ xuống tới ngưỡng bóng gốc.
// Đèn giữ nguyên, NÂNG ngưỡng: lấy 45 hướng pháp tuyến trên nửa mặt trước, tính sáng thật từng hướng, đặt ranh bóng sao cho đúng phần `share` tối nhất nằm trong bóng. Chỉ nâng, không hạ dưới ngưỡng gốc.
// hiN / hiW: màu nhân vùng SÁNG khi trời lạnh, ban ngày (trung tính) / khi có đèn vàng (ấm) · sh: màu nhân vùng BÓNG (hồng đỏ kiểu anime) · on = 0 → y hệt gốc
export const SKIN = {on: 1, share: .54, shareBin: .46, deep: .18, high: .88, edge: .05, side: 1.1, hiN: [1.03, 1.01, .985], hiW: [1.07, .99, .83], sh: [.76, .455, .49], ball: .65, lift: 0 /* làm nhạt bóng theo cảnh (0 = như thường, 1 = không bóng), film.js đặt cho Secret Santa */, snap: 0, outdoor: () => /exterior|deck|roof|garden/.test(String((typeof window !== 'undefined' && window.MAPID) || ''))};
// lông / râu / vải trắng: màu nhân ở vùng bóng và bóng đậm (xanh tím nhẹ như tuyết, không xám chết) · on = 0 → bản cũ
export const FURL = {on: 1, mid: [.66, .635, .775], deep: [.45, .42, .575]};
const _hp = new THREE.Vector3(), _hf = new THREE.Vector3(), _hr = new THREE.Vector3(), _hu = new THREE.Vector3();
/** bộ số da của một nhân vật: đầu ở đâu, quay hướng nào → ngưỡng + độ ấm của đèn đang chiếu vào mặt. Tính một lần mỗi khung */
function skinState(root) {
  let head = null, inv = null; root.traverse(o => { if (!head && o.isSkinnedMesh) { const k = o.skeleton.bones.findIndex(b => /^(DEF-)?head(\.x|x)?$/i.test(b.name)); if (k >= 0) { head = o.skeleton.bones[k]; inv = o.skeleton.boneInverses[k]; } } });
  const st = {k: 1, w: 0, f: -1, head, bin: false, bv: new THREE.Vector3(), hc: [0, 0, 0]}; let SN = null, SW = 1, _sv = null; const hcL = new THREE.Vector3(); st.R = .22;
  // MẪU ĐO = chính các tam giác da mặt nhìn về phía trước (chỉ ĐỌC lưới, trong hệ trục của xương đầu): tâm, pháp tuyến, diện tích → ~90 mẫu. Nhờ vậy phần trăm bóng đúng với mặt thật từng người
  const sample = () => { const T = [], a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), fw = new THREE.Vector3(0, 0, 1).transformDirection(inv), up = new THREE.Vector3(0, 1, 0).transformDirection(inv); let y0 = 1e9, y1 = -1e9;
    root.traverse(o => { if (!o.isSkinnedMesh || !o.material || !o.material.uniforms || !o.material.uniforms.uSkT) return; const h = o.skeleton.bones.indexOf(head), P = o.geometry.attributes.position, I = o.geometry.index, J = o.geometry.attributes.skinIndex, W = o.geometry.attributes.skinWeight; if (h < 0 || !I || !J) return; const M = new THREE.Matrix4().multiplyMatrices(o.skeleton.boneInverses[h], o.bindMatrix);
      const on = v => { let w = 0; for (let q = 0; q < 4; q++) if (J.getComponent(v, q) === h) w += W.getComponent(v, q); return w > .5; };
      for (let t = 0; t + 2 < I.count; t += 3) { const i = I.getX(t), j = I.getX(t + 1), k = I.getX(t + 2); if (!on(i) || !on(j) || !on(k)) continue; a.fromBufferAttribute(P, i).applyMatrix4(M); b.fromBufferAttribute(P, j).applyMatrix4(M); c.fromBufferAttribute(P, k).applyMatrix4(M); n.crossVectors(b.clone().sub(a), c.clone().sub(a)); const A = n.length() / 2; if (!(A > 0)) continue; n.normalize(); const p = a.clone().add(b).add(c).divideScalar(3), y = p.dot(up); y0 = Math.min(y0, y); y1 = Math.max(y1, y); T.push([p, n.clone(), A, y]); } });
    if (T.length < 40) return false; const q = f => (T.map(f).sort((x, y) => x - y)), rt = new THREE.Vector3().crossVectors(up, fw), md = v => { const l = q(t => t[0].dot(v)); return (l[Math.floor(l.length * .02)] + l[Math.floor(l.length * .98)]) / 2; }; hcL.copy(up).multiplyScalar(md(up)).addScaledVector(fw, md(fw)).addScaledVector(rt, md(rt)); { const l = q(t => t[0].dot(rt)); st.R = (l[Math.floor(l.length * .98)] - l[Math.floor(l.length * .02)]) / 2; }
    const F = T.filter(t => t[1].dot(fw) > .12 && t[3] < y0 + (y1 - y0) * (st.bin ? .84 : .62) && (!st.bin || (t[3] > y0 + (y1 - y0) * .40 && Math.abs(t[0].dot(rt) - hcL.dot(rt)) < st.R * .55))), tot = F.reduce((x, t) => x + t[2], 0), N = 90, out = []; let acc = 0, next = tot / N / 2; for (const t of F) { acc += t[2]; while (acc >= next && out.length < N) { const nb = t[1].clone().lerp(t[0].clone().sub(hcL).normalize(), SKIN.ball).normalize(); out.push([nb, t[0], t[2], Math.max(.05, t[1].dot(fw))]); next += tot / N; } }   // trán dưới tóc không tính; Bin: chỉ trán + sống mũi + quanh mắt, vì râu, kính, tóc che phần còn lại; trọng số = diện tích nhìn thấy từ phía trước
    SN = out.map(o => [o[0].dot(rt), o[0].dot(up), o[0].dot(fw), o[3], o[0], o[1]]); SW = SN.reduce((x, o) => x + o[3], 0); _sv = SN.map(() => [0, 0]); st.n = SN.length; return SN.length > 20; };
  const _n = new THREE.Vector3(), _p = new THREE.Vector3();
  st.run = frame => {
    if (st.f === frame) return st; st.f = frame; if (!SKIN.on || !head) { st.k = 1; st.w = 0; return st; } if (!SN && !(st.bad ? false : (st.bad = !sample(), !st.bad))) return st;
    _hp.copy(hcL).applyMatrix4(head.matrixWorld); st.hc[0] = _hp.x; st.hc[1] = _hp.y; st.hc[2] = _hp.z; _hf.set(0, 0, 1).transformDirection(inv).transformDirection(head.matrixWorld); _hu.set(0, 1, 0).transformDirection(inv).transformDirection(head.matrixWorld); _hr.crossVectors(_hu, _hf).normalize();
    const S = OU.uOSunC.value, D = OU.uOSunDir.value, K = OU.uOSkyC.value, G = OU.uOGndC.value, LP = OU.uOLP.value, LC = OU.uOLC.value, n = OU.uOLN.value, BW = c => c.x * .2126 + c.y * .7152 + c.z * .0722, sL = BW(S), kL = BW(K), gL = BW(G), lL = BW(LC); let sun = 0, lamp = 0;
    SN.forEach((q, i) => { _n.copy(q[4]).transformDirection(head.matrixWorld); _p.copy(q[5]).applyMatrix4(head.matrixWorld); const x = _n.x, y = _n.y, z = _n.z, a = sL * Math.max(0, x * D.x + y * D.y + z * D.z) + gL + (kL - gL) * (.5 + .5 * y); let l = 0;
      for (let j = 0; j < n; j++) { const p = LP[j], dx = p.x - _p.x, dy = p.y - _p.y, dz = p.z - _p.z, r2 = Math.max(1e-3, dx * dx + dy * dy + dz * dz); l += lL * p.w * Math.max(0, (x * dx + y * dy + z * dz) / Math.sqrt(r2)) / r2; }
      sun += a * q[3]; lamp += l * q[3]; _sv[i][0] = a + l; _sv[i][1] = q[3]; });
    // đèn rọi THẲNG mặt hoặc từ trần xuống: bóng chỉ còn ở rìa má, máy quay không thấy → nghiêng nguồn sáng của riêng da sang một bên (bên đang sáng hơn) tới khi ranh bóng đi qua mặt. Đèn vốn đã ngang thì b = 0
    let m0 = 0, mx = 0, my = 0, mz = 0, cy = 0, vy = 0; _sv.forEach((o, i) => { const w = SN[i][3] / SW; m0 += o[0] * w; mx += SN[i][0] * w; my += SN[i][1] * w; mz += SN[i][2] * w; }); let cx = 0, vx = 0, cz = 0, vz = 0; _sv.forEach((o, i) => { const w = SN[i][3] / SW, dx = SN[i][0] - mx, dz = SN[i][2] - mz, dy = SN[i][1] - my; cy += w * dy * (o[0] - m0); vy += w * dy * dy; cx += w * dx * (o[0] - m0); vx += w * dx * dx; cz += w * dz * (o[0] - m0); vz += w * dz * dz; });
    const gx = cx / vx, gz = Math.max(0, cz / vz, Math.abs(cy / vy)), nd = SKIN.side * gz - Math.abs(gx); if (!st.sd || gx * st.sd < -.12 * gz) st.sd = gx < 0 ? -1 : 1; const bt = nd > 0 ? st.sd * SKIN.side * gz - gx : 0; st.b = st.b === undefined || SKIN.snap ? bt : st.b + (bt - st.b) * .08; if (st.b) _sv.forEach((o, i) => { o[0] += st.b * SN[i][0]; });
    st.bv.set(_hr.x, -_hr.z, _hr.y).multiplyScalar(st.b);   // sang hệ trục Blender (bN)
    const v = _sv.slice().sort((a, b) => a[0] - b[0]), pc = q => { let c = 0; for (let i = 0; i < v.length; i++) { const c1 = c + v[i][1] / SW; if (c1 >= q) { const b0 = i ? v[i - 1][0] : v[i][0]; return b0 + (v[i][0] - b0) * (q - c) / Math.max(1e-6, c1 - c); } c = c1; } return v[v.length - 1][0]; };
    const mid = pc(st.bin ? SKIN.shareBin : SKIN.share), lo = pc(SKIN.deep), hi = pc(SKIN.high), d = Math.max(.015, (pc(.9) - pc(.1)) * SKIN.edge); st.e = [Math.min(lo, mid - d * 1.5), mid, Math.max(hi, mid + d * 2.5), d];   // bóng đậm · ranh bóng · highlight · nửa bề rộng mép
    const film = OU.uORKey.value.w > 0, kc = OU.uORKeyC.value, w0 = film ? Math.max(0, Math.min(1, (kc.x / Math.max(.01, kc.z) - 1.02) / .28)) : Math.max(0, Math.min(1, (lamp / Math.max(1e-4, lamp + sun) - .06) / .34)), out = SKIN.outdoor(), day = Math.max(0, Math.min(1, (S.x - .8) / 1.1)), w = film ? w0 : out ? w0 * (1 - day) : Math.max(w0, .6);   // ngoài trời ban ngày: trung tính; trong nhà: luôn hơi ấm
    st.w = st.w0 === undefined || SKIN.snap ? w : st.w + (w - st.w) * .08; st.w0 = w; st.film = film; return st; }; return st;
}
// MÀU BÓNG CỦA BIN (bản thử, chủ dự án 25/12: "chỉnh cho giống Vy"): màu nhân ở bóng của Bin có kênh đỏ ≈ 1 nên bóng chỉ ngả cam, không tối. Dùng đúng hai màu bóng của Vy. value = 0 → màu gốc của Bin
export const BIN_SHADE = {value: 1};
const binShade = fn => fn.replace(/const vec4 bGI_7 = (vec4\([^)]*\));/, 'vec4 bGI_7 = mix($1, vec4(0.4419915,0.267508,0.267508,1.0), uBinS);').replace(/const vec4 bGI_13 = (vec4\([^)]*\));/, 'vec4 bGI_13 = mix($1, vec4(0.7627194,0.4434034,0.4434034,1.0), uBinS);');
const makeupLayer = (bn, L) => { if (!L || !/^(SKIN\.002|Material\.013)$/.test(bn) || !L.fn.includes('bGI_0 = pt1;') || !L.fn.includes('return t2866;')) return L; return {...L, mk: 1, fn: 'uniform vec3 uMk; uniform float uSkT, uBinS, uSkR; uniform vec3 uSkH, uSkS, uSkB; uniform vec4 uSkC; uniform vec4 uSkE;\n' + (/^SKIN/.test(bn) ? binShade(L.fn) : L.fn)
  // shader gốc vẽ da ở trạng thái ĐỦ SÁNG (t60, t897 = 1: tắt dải hồng ở ranh sáng–tối, thứ làm mặt tách lớp / banding khi ranh đi qua giữa mặt); bóng là MỘT ranh riêng ở dưới (skG).
  // Hướng bề mặt của mặt = nửa mesh, nửa khối cầu quanh đầu → ranh bóng liền mạch, không gãy theo lưới; tay và cổ dùng mesh nguyên
  .replace(/float t60 = bMapSmooth\(t57,t58,t59,([^;]*);/, `bool skO = uSkE.w > 0.0; vec3 skD = vWP - uSkC.xyz; float skR = length( skD ); vec3 skN = normalize( mix( bN, vec3( skD.x, -skD.z, skD.y ) / max( skR, 1e-3 ), uSkC.w * ( 1.0 - smoothstep( 1.35, 1.7, skR / max( uSkR, 1e-3 ) ) ) ) );
  float skV = skO ? bCapture( skN ) + dot( skN, uSkB ) + t56 * uSkT : 0.0; float t60 = skO ? 1.0 : bMapSmooth(t57,t58,t59,$1;`).replace(/float t897 = bMapSmooth\(t57,t894,t896,([^;]*);/, 'float t897 = skO ? 1.0 : bMapSmooth(t57,t894,t896,$1;').replace(/float t1885 = bMapSmooth\(t57,t1883,t1884,/, 'float t1885 = bMapSmooth(skO?skV:t57,skO?uSkE.z-uSkE.w*2.0:t1883,skO?uSkE.z+uSkE.w*6.0:t1884,')
  .replace('bGI_0 = pt1;', `float mkS = ( pt1.r - min( pt1.g, pt1.b ) ) / max( pt1.r, 1e-4 ), mkA = smoothstep( 0.40, 0.60, mkS ) * uMk.x, mkK = min( mkS, 0.40 ) / max( mkS, 1e-4 );
  vec3 mkC = mix( pt1.rgb, pt1.r + ( pt1.rgb - pt1.r ) * mkK, uMk.x ), mkP = mix( mkC, pt1.rgb, uMk.y );   // mkC = da sạch cùng độ sáng · mkP = màu trang điểm
  bGI_0 = vec4( mkC, pt1.a );`)
  .replace('return t2866;', `const vec3 mkW = vec3( 0.2126, 0.7152, 0.0722 ); float mkL = dot( t2866.rgb, mkW ) / max( dot( mkC, mkW ), 1e-4 );
  mkA *= 1.0 - smoothstep( 1.30, 1.70, mkL );   // mảng sáng nhất: shader gốc phủ trắng lên cả lớp hồng → giữ như gốc
  vec3 skG = vec3( 1.0 ); if ( skO ) { float fb = smoothstep( uSkE.y - uSkE.w * 1.4, uSkE.y + uSkE.w * 1.4, skV ), fa = smoothstep( uSkE.x - uSkE.w * 4.0, uSkE.y, skV ); vec3 sh = uSkS * mix( vec3( 0.86, 0.80, 0.83 ), vec3( 1.0 ), fa );   // bóng hồng đỏ, sâu dần về phía tối, không có ranh thứ hai
    sh = mix( sh, vec3( dot( sh, mkW ) ) * vec3( 1.08, 0.98, 0.98 ), 0.55 * mkA ); skG = mix( sh, uSkH, fb ); }   // má / trán hồng: bóng gần trung tính để không nhân thành đỏ chét
  vec3 skC = skG * mix( t2866.rgb, mkP * ( mkL < 1.0 ? pow( max( mkL, 1e-4 ), uMk.z ) : mkL ), mkA ); float skM = max( skC.r, max( skC.g, skC.b ) ); if ( skO && skM > 0.90 ) skC *= ( 0.90 + 0.14 * ( 1.0 - exp( -( skM - 0.90 ) / 0.14 ) ) ) / skM;   // sáng da nhưng không cháy trắng
  return vec4( skC, t2866.a );`)}; };
const IMG_FILE = {'SKIN.002_tex': 'SKIN.002_tex.png', 'Material.013_tex': 'Material.013_tex_t3.png'};
const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };   // = bộ nướng
const hanaName = n => n.replace(/^PBR_(Custom|Metal|Fabric)\./, 'HANA_$1.');
const src = o => (o.userData && o.userData.sourceName) || o.name;
const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error('Cannot load ' + u); return r.json(); });

// uniform dùng chung của mọi nhân vật HANA ngoài map (bản riêng, không đụng SU của photobooth — 2 renderer khác nhau)
export const OU = Object.fromEntries(Object.entries(SU).map(([k, v]) => {
  const x = v.value; return [k, {value: x && x.clone ? x.clone() : Array.isArray(x) ? x.map(e => (e && e.clone ? e.clone() : e)) : x}];
}));
Object.assign(OU, {
  uOSunDir: {value: new THREE.Vector3(0.4, 0.7, 0.6).normalize()}, uOSunC: {value: new THREE.Vector3(3, 3, 3)},
  uOSkyC: {value: new THREE.Vector3(0.6, 0.6, 0.6)}, uOGndC: {value: new THREE.Vector3(0.3, 0.3, 0.3)},
  uOLP: {value: Array.from({length: 6}, () => new THREE.Vector4(0, -99, 0, 0))}, uOLC: {value: new THREE.Vector3(1, 0.8, 0.6)}, uOLN: {value: 0}, uOExpo: {value: new THREE.Vector3(1, 1, 1)},
  // ánh sáng quay phim (CHỈ trong chuyến xe Noel, khi uOExpo < 1): đèn chính, vùng tối, viền
  uORKey: {value: new THREE.Vector4(0, 1, 0, 0)}, uORKeyC: {value: new THREE.Vector3(1, 1, 1)}, uORShC: {value: new THREE.Vector3(1, 1, 1)}, uORRim: {value: new THREE.Vector4(0, 1, 0, 0)}, uORRimC: {value: new THREE.Vector3(0, 0, 0)}, uORHair: {value: 0},
});
// thang giá trị: đèn KEY của studio cho capture ≈ 3.4 (độ sáng) ở mặt nhân vật, đèn phụ ≈ 1.6 → nắng trưa / trời quy về cùng thang
export const OUT_LIGHT = {sun: 3.2, sky: 1.0, gnd: 0.55, lamp: 2.5};

// who: 'VY' (char-vy.glb, rig.003) | 'BIN' (char-bin.glb, rig.004 — từ Bin_Personal_FULL, tách hẳn với Bin photobooth)
export async function setupHanaChar(root, renderer, {who = 'VY', assets = 'assets/', weights = null, url = vurl} = {}) {
  // MỐC của file (chụp ngay, trước mọi clip): mặt LazyRig phải lấy rest từ dáng gốc trong GLB. Texture tải bất đồng bộ nên lúc dựng mặt thì nhân vật đã chạy clip / nghiêng theo xe → mốc sai, mặt lệch, mắt nhắm
  const REST0 = []; root.traverse(o => { if (o !== root) REST0.push([o, o.position.clone(), o.quaternion.clone(), o.scale.clone()]); });
  const BIN = who === 'BIN';
  weights = weights || (BIN ? 'char-bin_weights' : 'char-vy_weights');
  const LITE_C = BIN ? (await import('./features/photobooth/hana-lite-bin.js')).LITE : LITE_VY, LZ = assets + (BIN ? 'bin/' : 'vy/');
  if (!OU.uNoise3D.value) makeNoise3D(renderer, OU);
  dequantMorphs(root);
  const T = new THREE.TextureLoader(), texCache = {};
  // mạng chập chờn: thử lại tới 6 lần (0,6 → 8 s) rồi mới chịu thua. Trước đây hỏng 1 lần là để trống luôn → mắt / da đen cả phiên
  const loadT = (u, cs) => { let n = 0; return new Promise(res => { const go = () => T.load(u, t => { t.colorSpace = cs; t.flipY = false; t.anisotropy = 4; res(t); }, undefined, () => { if (++n < 6) setTimeout(go, Math.min(8000, 600 * 2 ** (n - 1))); else { console.warn('[hana] không tải được', u); res(null); } }); go(); }); };
  const getTex = f => (texCache[f] ||= loadT(url(PB + 'hana/' + f), THREE.SRGBColorSpace)), getBk = f => (texCache['bk:' + f] ||= loadT(url(assets + 'lite/' + f), THREE.NoColorSpace));
  const [lzData, lzCtrl, lzDrv, skW, skB] = await Promise.all([
    getJSON(url(LZ + 'LazyRig_Data.json')), getJSON(url(LZ + 'LazyRig_Controls.json')), getJSON(url(LZ + 'LazyRig_ShapeDrivers.json')),
    getJSON(url(assets + weights + '.json')).catch(() => null), fetch(url(assets + weights + '.bin')).then(r => (r.ok ? r.arrayBuffer() : null)).catch(() => null)]);
  // helper của rig (custom shape, widget LazyRig, mặt FaceBoard…): không render
  const isHelper = o => o.userData.sourceHiddenInRender || o.userData.sourceControlWidget || o.userData.sourceType === 'FONT' || /^LazyRig_(WGT_|EyeShapes)/.test(src(o)) || src(o) === 'MOUTH TARGET' || /^cs_/.test(src(o));
  root.traverse(o => { if (o.isLine || o.isPoints) { o.visible = false; return; }   // cạnh rời / khung LazyRig: Blender không render
    if (!o.isMesh) return; const h = o.userData.sourceName ? o : o.parent; if (isHelper(o) || (h && isHelper(h))) o.visible = false; });
  // ---- vật liệu graph HANA (bản nướng, ánh sáng ngoài map)
  const jobs = [];
  root.traverse(o => {
    if (!o.isMesh || !o.visible) return;
    const m = o.material; if (!m || Array.isArray(m) || /^LazyRig_/.test(m.name)) return;
    let bn = hanaName(m.name.replace(/@.*$/, '')), def = BL_MATS[bn]; if (!def || /^FX_/.test(bn)) return;
    if (/^EYE\./.test(bn) && BL_MATS[EYE_MAT]) { bn = EYE_MAT; def = BL_MATS[bn]; }
    // HANA "lite": phần tĩnh của graph đã nướng ra texture (tools/hana-bake), phần ánh sáng / rim / gloss chạy y nguyên
    const L = makeupLayer(bn, LITE_C[bn]), lite = L && (o.geometry.attributes._bakeuv || !L.files.pos.length);
    jobs.push(Promise.all([Promise.all(def.images.map(([, img]) => (IMG_FILE[img] ? getTex(IMG_FILE[img]).then(t => [img, t]) : Promise.resolve([img, null])))),
      lite ? Promise.all([...L.files.pos, ...L.files.uv].map(getBk)) : null]).then(([list, bk]) => {
      const tx = Object.fromEntries(list); tx.eye = tx.eye || m.map || null;
      const g = lite ? liteMaterial(bn, L, tx, bk, {outdoor: true, shared: OU}) : graphMaterial(bn, tx, {bake: true, outdoor: true, shared: OU, zero: NPR_PATTERN[def.group]}); if (!g) return;
      if (lite && L.mk) { g.uniforms.uMk = MAKEUP; g.uniforms.uSkT = {value: 1}; g.uniforms.uBinS = BIN_SHADE; g.uniforms.uSkE = {value: new THREE.Vector4(0, 0, 0, 0)}; g.uniforms.uSkH = {value: new THREE.Vector3(1, 1, 1)}; g.uniforms.uSkS = {value: new THREE.Vector3(1, 1, 1)}; g.uniforms.uSkB = {value: new THREE.Vector3()}; g.uniforms.uSkC = {value: new THREE.Vector4()}; g.uniforms.uSkR = {value: 1}; }
      g.uniforms.uFur = {value: /^HANA_Custom\.0(03|14|15)$/.test(bn) ? 1 : 0};   // lông / râu trắng của bộ Santa: có đường sáng riêng (hana-char.js)
      if (g.uniforms.uFur.value) for (const [k, v] of [['uFuE', new THREE.Vector4(0, 0, 0, 0)], ['uFuB', new THREE.Vector3()], ['uFuH', new THREE.Vector3(1, 1, 1)], ['uFuM', new THREE.Vector3(1, 1, 1)], ['uFuD', new THREE.Vector3(1, 1, 1)]]) g.uniforms[k] = {value: v};
      g.toneMapped = false;   // như View "Standard" của Blender (photobooth) — không qua ACES của map
      g.uniforms.uObjRand.value = lite ? hashStr(o.name) : Math.random(); o.material = g; o.castShadow = true;
      const prev = o.onBeforeRender, skinOf = r => (root.userData.skinSt || (root.userData.skinSt = Object.assign(skinState(root), {bin: BIN}))).run(r.info.render.frame); o.onBeforeRender = (...a) => { g.uniforms.uModel.value.copy(o.matrixWorld);
        if (g.uniforms.uFuE) { const st = skinOf(a[0]), U = g.uniforms, F = FURL; if (F.on && st.e) { const e = st.e, w = st.w; U.uFuE.value.set(e[0] + .3 * (e[1] - e[0]), e[1] + .4 * (e[2] - e[1]), e[2] + .2 * (e[2] - e[1]), e[3]); U.uFuB.value.set(st.bv.x, st.bv.z, -st.bv.y); U.uFuH.value.set(1 + .03 * w, 1 - .015 * w, 1 - .13 * w); U.uFuM.value.set(...F.mid.map(v => v + (1 - v) * SKIN.lift)); U.uFuD.value.set(...F.deep.map(v => v + (1 - v) * SKIN.lift)); } else U.uFuE.value.w = 0; g.uniformsNeedUpdate = true; }
        if (g.uniforms.uSkT) { const st = skinOf(a[0]), U = g.uniforms, n = SKIN.on ? 1 : 0, f = st.film ? .97 : 1; if (n && st.e) { const e = st.e; U.uSkT.value = Math.min(1.2, .35 * e[1] / .3);   /* nét cọ ở mép bóng: theo ngưỡng, giữ nhỏ */ U.uSkE.value.set(e[0], e[1], e[2], e[3]); U.uSkB.value.copy(st.bv); U.uSkC.value.set(st.hc[0], st.hc[1], st.hc[2], SKIN.ball); U.uSkR.value = st.R; const N = SKIN.hiN, W = SKIN.hiW, w = st.w; U.uSkH.value.set((N[0] + (W[0] - N[0]) * w) * f, (N[1] + (W[1] - N[1]) * w) * f, (N[2] + (W[2] - N[2]) * w) * f); U.uSkS.value.set(...SKIN.sh.map(v => v + (1 - v) * SKIN.lift)); } else { U.uSkE.value.set(0, 0, 0, 0); U.uSkH.value.set(1, 1, 1); U.uSkS.value.set(1, 1, 1); } g.uniformsNeedUpdate = true; } if (prev) prev.apply(o, a); };
    }));
  });
  await Promise.all(jobs);
  // ---- skin Preserve Volume (DQ) + trọng số đủ (tới 16 influence) từ .blend
  const dqSk = new Set(), skByKey = new Map();
  root.traverse(o => {
    if (!o.isSkinnedMesh || !o.material || !o.material.uniforms) return;
    const holder = o.userData.sourceName ? o : o.parent, name = src(holder), info = skW && skW.meshes[name];
    const pi = holder === o ? 0 : holder.children.filter(c => c.isMesh).indexOf(o);
    const pr = info && info.prims[pi], dq = !info || info.dq;
    if (!dq) return;
    if (pr && skB && pr.count === o.geometry.attributes.position.count) {
      const J = new Uint16Array(skB, pr.j, pr.count * pr.k), Wt = new Float32Array(skB, pr.w, pr.count * pr.k);
      for (let s4 = 0; s4 < 4; s4++) {
        const ji = new Uint16Array(pr.count * 4), wi = new Float32Array(pr.count * 4);
        if (s4 * 4 < pr.k) for (let v = 0; v < pr.count; v++) for (let c = 0; c < 4; c++) { ji[v * 4 + c] = J[v * pr.k + s4 * 4 + c]; wi[v * 4 + c] = Wt[v * pr.k + s4 * 4 + c]; }
        o.geometry.setAttribute(s4 ? 'skinIndex' + s4 : 'skinIndex', new THREE.Uint16BufferAttribute(ji, 4));
        o.geometry.setAttribute(s4 ? 'skinWeight' + s4 : 'skinWeight', new THREE.Float32BufferAttribute(wi, 4));
      }
    } else for (let s4 = 1; s4 < 4; s4++) {
      o.geometry.setAttribute('skinIndex' + s4, new THREE.Uint16BufferAttribute(new Uint16Array(o.geometry.attributes.position.count * 4), 4));
      o.geometry.setAttribute('skinWeight' + s4, new THREE.Float32BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 4), 4));
    }
    const key = o.skeleton.bones.map(b => b.id).join(',');
    let sk = skByKey.get(key); if (!sk) { sk = o.skeleton; skByKey.set(key, sk); dqSk.add(sk); }
    const mt = o.material; mt.defines = {...(mt.defines || {}), HANA_DQ: 1, HANA_SKIN_K: 4}; mt.uniforms.uDQTex = {value: dqTexture(sk)}; mt.needsUpdate = true;
  });
  // ---- mặt LazyRig (mắt nhìn EyeTarget, chớp qua FaceBoard, atlas + pin miệng, lông mày)
  const now0 = REST0.map(([o, p, q, k]) => { const c = [o.position.clone(), o.quaternion.clone(), o.scale.clone()]; o.position.copy(p); o.quaternion.copy(q); o.scale.copy(k); return c; });   // về dáng gốc đúng lúc dựng mặt…
  root.updateMatrixWorld(true);
  const face = new LazyRigThree(root, lzData, lzCtrl, lzDrv);
  REST0.forEach(([o], i) => { const c = now0[i]; o.position.copy(c[0]); o.quaternion.copy(c[1]); o.scale.copy(c[2]); }); root.updateMatrixWorld(true);   // …rồi trả lại dáng đang diễn
  face.layerBrows();
  const part = face.parts[who];
  // chớp mắt / nhắm mắt của game → thanh Blink của FaceBoard (đúng như kéo trong Blender: mi, mi dưới, lông mi, mắt cùng chạy)
  const eye = {cur: 0, from: 0, to: 0, t: 1, dur: 0.1, blink: 0};
  const eyes = {
    close(d = 0.12) { Object.assign(eye, {from: eye.cur, to: 1, t: 0, dur: d, blink: 0}); },
    open(d = 0.15) { Object.assign(eye, {from: eye.cur, to: 0, t: 0, dur: d, blink: 0}); },
    blink(sp = 1) { if (eye.to > 0.5) return; eye.blink = 0.001; eye.bdur = 0.3 / sp; },
  };
  // miệng: API kiểu LazyMouth cũ (setExpression theo ô atlas, loop nhép nói) — ô atlas đặt qua runtime LazyRig
  const mouth = part ? new FaceMouth(face, who, part.atlas) : null;
  // biểu cảm ngẫu nhiên (mày + mắt + miệng) — xem features/photobooth/face-expr.js
  const expr = part ? new FaceExpr(face, who) : null, auto = expr ? new FaceExprAuto(expr) : null;
  return {
    face, mouth, eyes, dqSk, who, expr,
    // tính lại dữ liệu skin theo ma trận xương HIỆN TẠI (khi có thứ dời cả nhân vật SAU update — vd. xe tuần lộc). Không đổi xương / weight.
    skin() { for (const sk of dqSk) { sk.update(); dqTexture(sk); } },
    // gọi SAU mixer.update (clip ACT có key thanh FaceBoard) và TRƯỚC khi vẽ · ctx: 'free' | 'run' | 'work' | 'off'
    update(dt, ctx = 'free') {
      if (part) {
        if (eye.t < 1) { eye.t = Math.min(1, eye.t + dt / eye.dur); const k = eye.t * eye.t * (3 - 2 * eye.t); eye.cur = eye.from + (eye.to - eye.from) * k; }
        auto.update(dt, eye.to > 0.5 ? 'off' : ctx);
        let v = Math.max(eye.cur, expr.eyeBase());
        if (eye.blink > 0) { eye.blink += dt; const u = eye.blink / eye.bdur; if (u >= 1) eye.blink = 0; else v = Math.max(v, Math.sin(Math.PI * u)); }
        face.setBlink(who, v);
        expr.applyMouth();
        face.update();
      }
      for (const sk of dqSk) { sk.update(); dqTexture(sk); }
    },
  };
}

// ánh sáng game → uniform HANA ngoài map (gọi mỗi khung hình): hướng mặt trời, màu nắng / trời / đất, đèn đêm
const _d = new THREE.Vector3();
export function syncHanaLight({sun, TU}) {
  if (sun) { _d.copy(sun.position).sub(sun.target.position).normalize(); OU.uOSunDir.value.copy(_d); }
  if (TU) {
    const s = TU.uSunC.value, a = TU.uAmbS.value, g = TU.uAmbG.value;
    OU.uOSunC.value.set(s.x, s.y, s.z).multiplyScalar(OUT_LIGHT.sun);
    OU.uOSkyC.value.set(a.x, a.y, a.z).multiplyScalar(OUT_LIGHT.sky);
    OU.uOGndC.value.set(g.x, g.y, g.z).multiplyScalar(OUT_LIGHT.gnd);
    const lc = TU.uLampC && TU.uLampC.value; if (lc) OU.uOLC.value.set(lc.x, lc.y, lc.z).multiplyScalar(OUT_LIGHT.lamp);
    const n = Math.min(6, (TU.uLN && TU.uLN.value) || 0); OU.uOLN.value = n;
    for (let i = 0; i < n; i++) { const p = TU.uLP.value[i]; OU.uOLP.value[i].set(p.x, p.y, p.z, p.w || 1); }
  }
  OU.uTime.value = performance.now() / 1000;
}

// cùng logic LazyMouth (src/lazyrig.js) nhưng đổi ô atlas qua LazyRigThree.setExpression
class FaceMouth {
  constructor(face, who, meta) { this.face = face; this.who = who; this.meta = meta; this.expressions = meta.expressions; this.cells = meta.cells || meta.expressions; this.loops = meta.loops || []; this.current = -1; this._loop = null; this._t = 0; this.speed = 1; this.repeat = true; }
  indexOf(x) { if (typeof x === 'number') return x; const i = this.expressions.findIndex(e => e.name === x); if (i < 0) throw new Error('Unknown expression: ' + x); return i; }
  _apply(i) { if (i === this.current) return; this.current = i; try { this.face.setExpression(this.who, i); } catch (e) {} }
  setExpression(x) { this._loop = null; this._apply(this.indexOf(x)); }
  playLoop(x, {repeat = true, speed = 1} = {}) { const l = typeof x === 'number' ? this.loops[x] : this.loops.find(q => q.name === x); if (!l) throw new Error('Unknown loop: ' + x);
    this._loop = l; this._t = 0; this.repeat = repeat; this.speed = speed; this._apply(l.steps.length ? l.steps[0].e : this.meta.rest); }
  stop(toRest = false) { this._loop = null; if (toRest) this._apply(this.meta.rest); }
  get playing() { return this._loop ? this._loop.name : null; }
  update(dt) {
    const l = this._loop; if (!l) return;
    this._t += dt * this.speed; const dur = l.length / l.fps;
    if (this._t >= dur) { if (!this.repeat) { this._loop = null; this._apply(l.end ?? this.meta.rest); return; } this._t %= dur; }
    const f = this._t * l.fps; let e = l.steps.length ? l.steps[0].e : this.meta.rest;
    for (const st of l.steps) { if (st.f <= f) e = st.e; else break; }
    this._apply(e);
  }
}
