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
// NGƯỠNG BÓNG CỦA DA (bản thử, chủ dự án 25/12): đèn trong game sáng hơn thang của Blender nhiều lần nên mặt không bao giờ xuống tới ngưỡng bóng. Đèn giữ nguyên, nâng NGƯỠNG BÓNG theo khoảng sáng thật đang rơi lên đầu nhân vật:
// ranh bóng nằm ở q phần quãng từ chỗ tối nhất tới chỗ sáng nhất của mặt. Chỉ nâng, không bao giờ hạ; cảnh quay (Santa, tuần lộc) giữ ngưỡng gốc. SKIN_THR.on = 0 → y hệt gốc
export const SKIN_THR = {on: 1, q: .45};
const _hp = new THREE.Vector3(), _dn = new THREE.Vector3(), _bd = new THREE.Vector3(), lightAt = (N, P) => { const S = OU.uOSunC.value, K = OU.uOSkyC.value, G = OU.uOGndC.value, LP = OU.uOLP.value; let v = S.x * Math.max(0, N.dot(OU.uOSunDir.value)) + G.x + (K.x - G.x) * (.5 + .5 * N.y); for (let i = 0; i < OU.uOLN.value; i++) { const l = LP[i], x = l.x - P.x, y = l.y - P.y, z = l.z - P.z, r2 = Math.max(1e-3, x * x + y * y + z * z); v += OU.uOLC.value.x * l.w * Math.max(0, (N.x * x + N.y * y + N.z * z) / Math.sqrt(r2)) / r2; } return v; };
function skinThr(o, g) { if (!SKIN_THR.on || OU.uORKey.value.w > 0) return 1; _hp.setFromMatrixPosition(o.matrixWorld); _hp.y += .95; let hi = -1; const t = (x, y, z) => { _dn.set(x, y * .5, z).normalize(); const v = lightAt(_dn, _hp); if (v > hi) { hi = v; _bd.copy(_dn); } };   // y * .5: mặt chỉ nhận phần đèn ngang tầm, không tính đỉnh đầu
  const D = OU.uOSunDir.value; t(D.x, D.y, D.z); for (let i = 0; i < OU.uOLN.value; i++) { const l = OU.uOLP.value[i]; t(l.x - _hp.x, l.y - _hp.y, l.z - _hp.z); } _bd.multiplyScalar(-1); const lo = lightAt(_bd, _hp); return Math.max(1, (lo + (hi - lo) * SKIN_THR.q) * g / .213); }
// MÀU BÓNG CỦA BIN (bản thử, chủ dự án 25/12: "chỉnh cho giống Vy"): màu nhân ở bóng của Bin có kênh đỏ ≈ 1 nên bóng chỉ ngả cam, không tối. Dùng đúng hai màu bóng của Vy. value = 0 → màu gốc của Bin
export const BIN_SHADE = {value: 1};
const binShade = fn => fn.replace(/const vec4 bGI_7 = (vec4\([^)]*\));/, 'vec4 bGI_7 = mix($1, vec4(0.4419915,0.267508,0.267508,1.0), uBinS);').replace(/const vec4 bGI_13 = (vec4\([^)]*\));/, 'vec4 bGI_13 = mix($1, vec4(0.7627194,0.4434034,0.4434034,1.0), uBinS);');
const makeupLayer = (bn, L) => { if (!L || !/^(SKIN\.002|Material\.013)$/.test(bn) || !L.fn.includes('bGI_0 = pt1;') || !L.fn.includes('return t2866;')) return L; return {...L, mk: 1, fn: 'uniform vec3 uMk; uniform float uSkT, uBinS;\n' + (/^SKIN/.test(bn) ? binShade(L.fn) : L.fn)
  .replace(/float t60 = bMapSmooth\(t57,t58,t59,/, 'float t60 = bMapSmooth(t10+t56,t58*uSkT,t59*uSkT,').replace(/float t897 = bMapSmooth\(t57,t894,t896,/, 'float t897 = bMapSmooth(t10+t56,t894*uSkT,t896*uSkT,')
  .replace('bGI_0 = pt1;', `float mkS = ( pt1.r - min( pt1.g, pt1.b ) ) / max( pt1.r, 1e-4 ), mkA = smoothstep( 0.40, 0.60, mkS ) * uMk.x, mkK = min( mkS, 0.40 ) / max( mkS, 1e-4 );
  vec3 mkC = mix( pt1.rgb, pt1.r + ( pt1.rgb - pt1.r ) * mkK, uMk.x ), mkP = mix( mkC, pt1.rgb, uMk.y );   // mkC = da sạch cùng độ sáng · mkP = màu trang điểm
  bGI_0 = vec4( mkC, pt1.a );`)
  .replace('return t2866;', `const vec3 mkW = vec3( 0.2126, 0.7152, 0.0722 ); float mkL = dot( t2866.rgb, mkW ) / max( dot( mkC, mkW ), 1e-4 );
  mkA *= 1.0 - smoothstep( 1.30, 1.70, mkL );   // mảng sáng nhất: shader gốc phủ trắng lên cả lớp hồng → giữ như gốc
  return vec4( mix( t2866.rgb, mkP * ( mkL < 1.0 ? pow( max( mkL, 1e-4 ), uMk.z ) : mkL ), mkA ), t2866.a );`)}; };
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
      if (lite && L.mk) { g.uniforms.uMk = MAKEUP; g.uniforms.uSkT = {value: 1}; g.uniforms.uBinS = BIN_SHADE; }
      g.uniforms.uFur = {value: /^HANA_Custom\.0(03|14|15)$/.test(bn) ? 1 : 0};   // lông / râu trắng của bộ Santa: có đường sáng riêng (hana-char.js)
      g.toneMapped = false;   // như View "Standard" của Blender (photobooth) — không qua ACES của map
      g.uniforms.uObjRand.value = lite ? hashStr(o.name) : Math.random(); o.material = g; o.castShadow = true;
      const prev = o.onBeforeRender; o.onBeforeRender = (...a) => { g.uniforms.uModel.value.copy(o.matrixWorld); if (g.uniforms.uSkT) { g.uniforms.uSkT.value = skinThr(root, /^SKIN/.test(bn) ? .758 : .644); g.uniformsNeedUpdate = true; } if (prev) prev.apply(o, a); };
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
