// STUDIO PHOTOBOOTH — scene riêng (renderer riêng, phủ lên game), dựng từ file của bạn (handoff BIN_VY_MAP1_FULL):
//   assets/photobooth/studio_chars.glb  (rig Bin rig.004 + Vy rig.003, clip gom AnimationFlow, giấy UNROLL_RIG + CTRL_UnrollAction, 4 camera)
//   assets/photobooth/studio_flow.json  (từ AnimationFlow_Links: clip gom → thời lượng Action chính, miệng runtime, asset hiện theo nhóm)
//   assets/photobooth/studio_set.glb    (MAP1_CURTAIN: 'CURTAIN' 8 biến thể rèm + Spot)
//   assets/photobooth/LazyRig_*.json    (runtime mặt: mắt, chớp, miệng, lông mày)
//   assets/photobooth/video/<map>_intro.mp4 + <map>_idle.mp4 (nền concept; intro rồi idle lặp, nối mượt)
//   assets/photobooth/hana/*  (texture ảnh của graph HANA)
// Chỉ điều khiển hình ảnh; luồng chụp / UI / mạng ở photobooth.js.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {AnimePass} from './anime-post.js';
import {graphMaterial, liteMaterial, flatMaterial, SU, makeNoise3D, dqTexture, dequantMorphs, setupDeformNormals, deformNormals, deformNormalsAsync, onDeformNormals} from './hana-char.js';
import {LITE} from './hana-lite.js';
import {LazyRigThree} from './lazyrig-three.js';
import {FaceExpr} from './face-expr.js';
import {BL_MATS} from './npr-graphs.js';

const BASE = 'assets/photobooth/';
export const MAPS = {
  woodland: {name: 'Woodland room', fill: {pos: [1.9, 0.9, 4.2], col: [1.0, 0.55, 0.25], k: 0.55}, grade: {lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1.0, 0.965, 0.78], sat: 1.0, rim: [1, 1, 1], rimK: 1}},
  emerald: {name: 'Emerald arch', fill: {pos: [-1.9, 0.9, 4.2], col: [1.0, 0.7, 0.35], k: 0.4}, grade: {lift: [0.006, 0.003, 0], gamma: [0.97, 0.98, 1], gain: [1.02, 0.95, 0.78], sat: 1.05, rim: [1, 0.9, 0.7], rimK: 1}},
  ginger: {name: 'Gingerbread room', fill: {pos: [1.8, 1.0, 4.2], col: [1.0, 0.6, 0.55], k: 0.45}, grade: {lift: [0.035, 0.012, 0.02], gamma: [0.98, 1, 1], gain: [1.0, 0.92, 0.86], sat: 1.05, rim: [1, 0.85, 0.85], rimK: 1}},
  winter: {name: 'Winter lounge', fill: {pos: [1.8, 1.4, 4.4], col: [0.6, 0.78, 1.0], k: 0.5}, grade: {lift: [0.025, 0.035, 0.055], gamma: [1, 1, 1.02], gain: [0.93, 0.98, 1.04], sat: 0.86, rim: [0.85, 0.95, 1.1], rimK: 1}},
};
// rèm: đúng 8 object trong collection CURTAIN của file (bật 1, ẩn 7 — không đổi transform)
// fab: chất vải của rèm (shader toon): sheen = dải bóng satin/lụa, aniso = độ gọn của dải, velvet = viền sáng nhung, glit = kim tuyến
export const FABRICS = {
  linen: {sheen: 0.05, aniso: 6, velvet: 0.04, glit: 0},
  silk: {sheen: 0.32, aniso: 22, velvet: 0.02, glit: 0},
  satin: {sheen: 0.55, aniso: 46, velvet: 0, glit: 0},
  velvet: {sheen: 0.1, aniso: 8, velvet: 0.5, glit: 0},
  lame: {sheen: 0.6, aniso: 30, velvet: 0.05, glit: 1},
  // nhung đậm bóng (kiểu rèm nhung photobooth): thân vải tối sâu, vệt bóng sáng mượt trên sống nếp
  deepvelvet: {sheen: 0.75, aniso: 20, velvet: 0.45, glit: 0.5, ceil: 2.6, sheenTint: 1, stars: 0.32, starSize: 0.2, starCells: 9},
};
export const CURTAINS = [
  {id: 'CREAMY', col: '#efe2c8', name: 'Creamy', fab: 'linen'},
  {id: 'CREAMY PINK - TINT', col: '#f2c9c4', name: 'Creamy pink', fab: 'silk'},
  {id: 'PINK', col: '#e59a9a', name: 'Pink', fab: 'satin', glit: 0.45},
  {id: 'RED', col: '#a8242c', name: 'Red', fab: 'velvet'},
  {id: 'YELLOW', col: '#e6c179', name: 'Yellow', fab: 'lame'},
  {id: 'PURPLE', col: '#a98cc8', name: 'Purple', fab: 'silk', glit: 0.7},
  {id: 'TEAL', col: '#3f8078', name: 'Teal', fab: 'satin'},
  {id: 'COBAN', col: '#2c3a64', name: 'Coban', fab: 'velvet', glit: 0.8},
  {id: 'WINE STAR', col: '#5c0a1d', name: 'Wine star', fab: 'deepvelvet'},
  {id: 'NIGHT STAR', col: '#131a42', name: 'Night star', fab: 'deepvelvet'},
  {id: 'EMERALD STAR', col: '#0a3a30', name: 'Emerald star', fab: 'deepvelvet', starCol: '#f3e2b0'},
];
// clip theo nhóm AnimationFlow (owner|master → clip gom 'AnimationFlow | owner | master' trong GLB); '=' = clip lẻ (không có nhóm)
// vào / ra khung: đôi lần đầu = INTRO (gồm INTRO_VY), còn lại RUNIN / RUNOUT (gồm VY_IN AGAIN / VY_RUN OUT); một mình = bản SHOOTALONE
const RUN = {
  intro: {both: 'rig.004|INTRO'},
  in2: {both: 'rig.004|RUNIN'}, out2: {both: 'rig.004|RUNOUT'},
  in1: {bin: '=RUNIN ( SHOOTALONE)', vy: 'rig.003|VY_INAGAIN (SHOOTALONE)'},
  out1: {bin: 'rig.004|RUNOUT ( SHOOTALONE)', vy: 'rig.003|VY_RUN OUT (SHOOTAGAIN)'},
};
// dáng: đôi = BIN_CP_n (gồm VY_CP_n + mắt / chớp / tim…), một mình = PTB_BIN_n / PTB_VY_n (tên lỗi '.001' giữ nguyên như file)
const POSE_KEY = (kind, n) => kind === 'couple' ? `rig.004|BIN_CP_${n}` : kind === 'bin' ? `rig.004|PTB_BIN_${n === 7 ? '7.001' : n}` : `rig.003|PTB_VY_${n}`;
// camera chụp của file (đều nhìn thẳng -Z): PTB CAM 3 là camera render của Blender (orthographic), PTB CAM / PTB CAM 2 lệch tâm cho dáng lệch
// vải: pháp tuyến theo mặt giới hạn Subdivision (bóng mượt khi gập, không gãy) — áo / áo choàng / váy / nón
const CLOTH = /^(MESH CLOTHES|MESH CLOTHES RETOPO\.001|SKIRT|Retopo_geometry_0\.004|Retopo_mesh_node\.003|Torus)$/;
// action BrowRig theo nhóm dáng (Runtime/AnimationFlow_Links.json của handoff: owner LazyRig_BrowRig_rig_003[.001])
const POSE_BROW = {'rig.003|PTB_VY_1': {VY: 'PTB 1'}, 'rig.003|PTB_VY_5': {VY: 'BROW UP'}, 'rig.003|PTB_VY_7': {VY: 'BROW UP'}, 'rig.003|PTB_VY_8': {VY: 'ANGRY'},
  'rig.003|PTB_VY_10': {VY: 'BROW UP'}, 'rig.003|PTB_VY_11': {VY: 'BROW UP'}, 'rig.004|PTB_BIN_7.001': {BIN: 'PTB 7 EYEBROW'}};
const PHOTO_CAMS = ['PTB CAM 3', 'PTB CAM', 'PTB CAM 2'];
const ZOOM = {concept: [0.65, 1.5], photobooth: [0.65, 1.5]};
// thời điểm clip thật sự hết chuyển động (sau đó chỉ là key giữ nguyên) → nối bước kế ngay, không chờ đuôi clip đứng yên
function motionEnd(clip, eps = 2e-4) {
  let end = 0;
  for (const t of clip.tracks) {
    const n = t.getValueSize(), v = t.values, T = t.times, K = T.length; if (K < 2) continue;
    const last = (K - 1) * n; let j = -1;
    for (let i = K - 2; i >= 0 && j < 0; i--) for (let c = 0; c < n; c++) if (Math.abs(v[i * n + c] - v[last + c]) > eps) { j = i; break; }
    if (j >= 0) end = Math.max(end, T[j + 1]);
  }
  return Math.min(end || clip.duration, clip.duration);
}
// HSV (cho đổi màu rèm kiểu chuyển hue)
const _hsvUnused = hex => { const c = new THREE.Color(hex), r = c.r, g = c.g, b = c.b, mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
  let h = 0; if (d > 1e-6) h = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; h = (h / 6 + 1) % 1; return [h, mx > 0 ? d / mx : 0, mx]; };   // giới hạn thanh thu phóng (không cho kéo lố)
const SHOT_ASPECT = 16 / 9;                                  // mọi ảnh chụp cùng 1 khổ
const KEY = {bin: 'BIN', vy: 'VY'};
// HANA_NPR_Surface (nhóm G0: da/BLACK, G2: Material.013–016): ô uGI của 'Pattern A Enable' / 'Pattern B Enable' (thứ tự input của group trong report)
const NPR_PATTERN = {G0: [70, 83], G2: [70, 83]};
const BAKE = /[?&]pbbake/.test(location.search);   // bản nướng: đo trên GPU phần mềm không nhanh hơn, biên dịch lâu gấp đôi → mặc định tắt
const DEPTH_PUSH = {'Retopo_geometry_0.003': 0.012};
const NO_RECV_SHADOW = new Set(['mesh_node.013', 'CHAR_GEO_Retopo_Object_2.001']);   // râu, ria của Bin
const EYE_MAT = 'EYE.003';   // vật liệu mắt dùng chung cho Bin + Vy (EYE.004 chỉ khác màu bóng)
// Blender: ảnh trong graph HANA → file trong hana/
const IMG_FILE = {'SKIN.002_tex': 'SKIN.002_tex.png', 'Material.013_tex': 'Material.013_tex.png'};

const src = o => (o.userData && (o.userData.sourceName || o.userData.sourceCollection)) || o.name;
const findSrc = (root, n) => { let f = null; root.traverse(o => { if (!f && src(o) === n) f = o; }); return f; };
function tick(fn) { let raf = 0, last = performance.now(); const loop = t => { raf = requestAnimationFrame(loop); const dt = Math.max(0, Math.min(document.hidden ? 0.25 : 0.1, (t - last) / 1000)); /* khung chậm (≥10 fps) vẫn đúng tốc độ thật, không slow-mo */ last = Math.max(last, t); fn(dt, t / 1000); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }
const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error('Cannot load ' + u); return r.json(); });
// cùng hàm băm với bộ nướng (uObjRand cố định theo tên mesh → phần tĩnh đã nướng khớp phần động)
const hashStr = s => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return ((h >>> 0) % 10000) / 10000; };
const hanaName = n => n.replace(/^PBR_(Custom|Metal|Fabric)\./, 'HANA_$1.');   // PBR_Custom.N ↔ HANA_Custom.N (material_conversions của report)

const PAPER_FRONT = {
  vertexShader: `#include <common>\n#include <morphtarget_pars_vertex>\nvarying vec2 vUv;varying vec3 vP;void main(){vUv=uv;\n#include <begin_vertex>\n#include <morphtarget_vertex>\nvP=transformed;\n#include <project_vertex>\n}`,
  fragmentShader: `uniform sampler2D uA,uB;uniform float uMix,uFade,uFlipU;varying vec2 vUv;varying vec3 vP;void main(){\n#ifdef ROLL_AXIS\nif(abs(vP[ROLL_AXIS]-ROLL_C)>=ROLL_EPS)discard;\n#endif\nvec2 u=vec2(mix(vUv.x,1.0-vUv.x,uFlipU),vUv.y);vec3 c=mix(texture2D(uA,u).rgb,texture2D(uB,u).rgb,uMix)*uFade;c=mix(c/12.92,pow((c+0.055)/1.055,vec3(2.4)),step(0.04045,c));gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}`,
};


// ---------------------------------------------------------------------------- Studio
export class Studio {
  constructor({assetUrl = u => u} = {}) {
    this.url = assetUrl;
    this.ready = false;
    this.layer = document.createElement('div'); this.layer.id = 'pbStage';
    const R = this.renderer = new THREE.WebGLRenderer({antialias: false, alpha: false, powerPreference: 'high-performance'});   // MSAA nằm ở RT của composer
    R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; if (this.onLost) this.onLost(); });
    R.setPixelRatio(1);   // xem trực tiếp ở 1x cho nhẹ; ảnh chụp render riêng ở độ phân giải ảnh
    R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NoToneMapping;   // = View "Standard" của Blender
    R.setClearColor(0x000000, 1);
    this.layer.appendChild(R.domElement);
    this.scene = new THREE.Scene();
    // 2 camera: phối cảnh (intro / concept, cảm giác không gian) và trực giao (dáng chụp, không méo); _applyCam chọn cái đang dùng
    this.pcam = new THREE.PerspectiveCamera(22.9, 16 / 9, 0.05, 200);
    this.ocam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 300);
    this.cam = this.pcam;
    this.ZS = 3.05;                                   // mặt phẳng chủ thể (độ sâu mặt nhân vật) — đo lại lúc tải
    this.cams = {};
    this.camA = null; this.camB = null; this.camT = 1; this.camDur = 1;
    this.zoom = 1; this._zoom = 1;
    this.view = {full: true, ppH: 1, ppA: innerWidth / innerHeight};   // khung ngắm (passepartout) trên màn hình: tỉ lệ cao so với màn hình + aspect
    this.anim = {cur: null, state: 'none'};
    this.who = [];
    this.layers = []; this.bgTop = null;
    this._raf = null; this.aoOn = false;
    this._dirty = 2;
    addEventListener('resize', () => this.resize());
  }

  // ------------------------------------------------------------------ tải
  async load(onProgress = () => {}) {
    if (this.ready) return;
    if (!SU.uNoise3D.value) makeNoise3D(this.renderer);
    const L = new GLTFLoader();
    const T = new THREE.TextureLoader();
    let done = 0; const total = 5;
    const step = () => onProgress(++done / total);
    const gl = u => new Promise((res, rej) => L.load(this.url(BASE + u), g => { step(); res(g); }, undefined, rej));
    const texCache = {};
    const getTex = f => (texCache[f] ||= new Promise(res => T.load(this.url(BASE + 'hana/' + f), t => { t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.anisotropy = 8; res(t); }, undefined, () => res(null))));
    // texture dữ liệu nướng HANA (tuyến tính, không sRGB)
    const getBk = f => (texCache['bk:' + f] ||= new Promise(res => T.load(this.url(BASE + 'lite/' + f), t => { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; res(t); }, undefined, () => res(null))));
    const [C, S, lzData, lzCtrl, lzDrv, flow, skW, skB] = await Promise.all([gl('studio_chars.glb'), gl('studio_set.glb'),
      getJSON(this.url(BASE + 'LazyRig_Data.json')), getJSON(this.url(BASE + 'LazyRig_Controls.json')), getJSON(this.url(BASE + 'LazyRig_ShapeDrivers.json')),
      getJSON(this.url(BASE + 'studio_flow.json')),
      getJSON(this.url(BASE + 'studio_weights.json')).catch(() => null), fetch(this.url(BASE + 'studio_weights.bin')).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)]);
    step();
    this.flow = flow;
    const root = this.root = C.scene;
    dequantMorphs(root);
    this.scene.add(root);
    root.updateMatrixWorld(true);
    // ---- camera của file: UnrollCam (phối cảnh 50 mm) + PTB CAM / PTB CAM 2 (phối cảnh) + PTB CAM 3 (trực giao) — đều nhìn thẳng -Z
    root.traverse(o => { if (!o.isCamera) return; const n = src(o) || (o.parent && src(o.parent)); const p = o.getWorldPosition(new THREE.Vector3());
      this.cams[n] = o.isOrthographicCamera ? {pos: p, ortho: true, ymag: (o.top - o.bottom) / 2} : {pos: p, ortho: false, fov: o.fov}; });
    if (!this.cams.UnrollCam) this.cams.UnrollCam = {pos: new THREE.Vector3(-0.2778, 1.098, 6.3673), ortho: false, fov: 22.9};
    // helper của LazyRig / rail giấy: không render
    // chỉ ẩn MESH helper (armature ẩn render như "HAIR PHYSIC'" / BrowRig vẫn chứa tóc, lông mày của Vy → không được ẩn cả node cha)
    const isHelper = o => o.userData.engineHelper || o.userData.sourceHiddenInRender || /^LazyRig_(WGT_|EyeShapes)/.test(src(o)) || src(o) === 'MOUTH TARGET';
    // asset do link bật/tắt (tim HEART 1/2, kính đen…) có cờ ẩn render trong file nhưng KHÔNG phải helper — _assets() quản lý
    const assetNames = new Set(Object.values(flow.asset_groups || {}).flat());
    const isAsset = o => { for (let p = o; p; p = p.parent) if (assetNames.has(src(p))) return true; return false; };
    const helpers = o => { if (!o.isMesh || isAsset(o)) return; const holder = o.userData.sourceName ? o : o.parent; if (isHelper(o) || (holder && isHelper(holder))) o.visible = false; };
    root.traverse(helpers); S.scene.traverse(helpers);
    // đèn: LGT_Light (nhân vật) + Spot (set) → uniform capture (đèn three ẩn: shader tự tính)
    const lights = []; [root, S.scene].forEach(r => r.traverse(o => { if (o.isLight) lights.push(o); }));
    S.scene.updateMatrixWorld(true); lights.forEach(l => { l.updateMatrixWorld(true); l.visible = false; });
    this.lights = lights;
    // giấy cuộn (UNROLL_RIG của file mới, CTRL_UnrollAction 25 frame) tách khỏi nhân vật → 2 lớp xen kẽ
    const unrollNode = findSrc(root, 'UNROLL_RIG'); if (unrollNode) unrollNode.parent.remove(unrollNode);
    // ---- vật liệu nhân vật: graph HANA theo report (PBR_X.N → HANA_X.N); LazyRig_* do runtime LazyRig lo
    const jobs = [];
    // lớp sáng-tối anime cho nhân vật: mặt dùng pháp tuyến cầu quanh đầu; mắt / mi / miệng không nhận
    const ANIME_FACE = {'GEO_Retopo_Object_2.002': 'vy', 'CHAR_GEO_Retopo_Object_2': 'bin'};
    this._animeFace = [];
    const animeMat = (g, o, bn) => {
      let p = o; while (p && !p.userData.sourceName) p = p.parent; const sname = p ? src(p) : '';
      const face = ANIME_FACE[sname] && !/014|BLACK/.test(bn) ? ANIME_FACE[sname] : null;
      const eye = /Nurbs_Curve|Plane_02|^Sphere/.test(sname) || /^EYE|Mouth/i.test(bn) || (ANIME_FACE[sname] && !face);   // mắt, mi, lông mày, miệng
      const hair = /toufa|^HAIR_/.test(sname) ? (/toufa/.test(sname) ? 'vy' : 'bin') : null;
      g.defines = {...(g.defines || {}), HANA_ANIME: 1};
      // tóc: ranh sáng-tối đẩy cao (≥ nửa đầu chìm trong tối), theo khối cầu của đầu cho mảng tối gọn
      g.uniforms.uAK = {value: eye ? 0 : hair ? 1.45 : 1}; g.uniforms.uAFace = {value: face ? 0.8 : hair ? 0.7 : 0}; g.uniforms.uAThrAdd = {value: hair ? 0.5 : 0};
      g.uniforms.uAHead = {value: new THREE.Vector3()};
      if (face || hair) this._animeFace.push([g, face || hair, !!face]);
    };
    const applyGraph = (o, set) => {
      const m = o.material; if (!m || /^LazyRig_/.test(m.name)) return;
      let bn = hanaName(m.name.replace(/@.*$/, '')), def = BL_MATS[bn];
      if (def && !/^FX_/.test(bn)) {
        if (/^EYE\./.test(bn) && BL_MATS[EYE_MAT]) { bn = EYE_MAT; def = BL_MATS[bn]; }   // mắt Bin + Vy chung 1 vật liệu
        const L = LITE[bn], lite = L && (o.geometry.attributes._bakeuv || !L.files.pos.length) && !/[?&]pbgraph/.test(location.search);
        jobs.push(Promise.all([Promise.all(def.images.map(([, img]) => IMG_FILE[img] ? getTex(IMG_FILE[img]).then(t => [img, t]) : Promise.resolve([img, null]))),
          lite ? Promise.all([...L.files.pos, ...L.files.uv].map(getBk)) : null]).then(([list, bk]) => {
          const tx = Object.fromEntries(list); tx.eye = tx.eye || m.map || null;
          if (lite) {
            const g = liteMaterial(bn, L, tx, bk); if (set) g.uniforms.uNoGrade.value = 1;
            g.uniforms.uObjRand.value = hashStr(o.name); o.material = g; if (!set) animeMat(g, o, bn);
            { let p = o; while (p && !p.userData.sourceName) p = p.parent; if (p && NO_RECV_SHADOW.has(src(p))) g.uniforms.uShOn = {value: 0}; }
            { let p = o; while (p && !p.userData.sourceName) p = p.parent; if (p && DEPTH_PUSH[src(p)]) g.defines = {...g.defines, HANA_DPUSH: DEPTH_PUSH[src(p)].toFixed(4)}; }
            const prev = o.onBeforeRender; o.onBeforeRender = (...a) => { g.uniforms.uModel.value.copy(o.matrixWorld); if (prev) prev.apply(o, a); };
            return;
          }
          // shader bản nướng: thông số graph thành hằng → trình biên dịch gập hằng, bỏ hẳn các nhánh tắt (pattern, nét cọ…) — cùng hình, nhẹ hơn nhiều mỗi pixel
          // bỏ hatch (Pattern A/B của HANA_NPR_Surface) trên vùng tối của da / tóc / mặt Bin, Vy (chỉ nhân vật)
          const g = graphMaterial(bn, tx, BAKE ? {bake: true, zero: set ? null : NPR_PATTERN[def.group]} : null); if (!g) return;
          if (set) g.uniforms.uNoGrade.value = 1;
          if (!BAKE && !set && NPR_PATTERN[def.group]) for (const k of NPR_PATTERN[def.group]) g.uniforms.uGI.value[k].set(0, 0, 0, 0);
          g.uniforms.uObjRand.value = Math.random(); o.material = g; if (!set) animeMat(g, o, bn);
          // râu + ria của Bin: bóng đổ (shadow map) tự đổ lên nhau sát mép miệng thành vệt xám răng cưa → không nhận bóng đổ (vẫn shading HANA)
          { let p = o; while (p && !p.userData.sourceName) p = p.parent; if (p && NO_RECV_SHADOW.has(src(p))) g.uniforms.uShOn = {value: 0}; }
          // thân trong của Bin (Retopo_geometry_0.003, hiện khi tụt quần ở intro) nằm sát dưới quần / belt vài mm → lùi độ sâu để quần luôn phủ lên như Blender
          { let p = o; while (p && !p.userData.sourceName) p = p.parent; if (p && DEPTH_PUSH[src(p)]) g.defines = {...(g.defines || {}), HANA_DPUSH: DEPTH_PUSH[src(p)].toFixed(4)}; }
          const prev = o.onBeforeRender; o.onBeforeRender = (...a) => { g.uniforms.uModel.value.copy(o.matrixWorld); if (prev) prev.apply(o, a); };
        }));
        return;
      }
      const c = m.color ? [m.color.r, m.color.g, m.color.b] : [1, 1, 1];
      o.material = flatMaterial({tex: m.map || null, color: c, litMix: 0.5, transparent: !!m.transparent, alphaTest: m.alphaTest || 0, name: m.name});
    };
    root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; applyGraph(o, false); });
    // ---- nhân vật
    this.chars = {bin: {root: findSrc(root, 'rig.004')}, vy: {root: findSrc(root, 'rig.003')}};
    for (const c of Object.values(this.chars)) if (c.root) c.root.traverse(o => { if (!c.head && src(o) === 'head.x') c.head = o; });   // điểm mặt = xương đầu + 10 cm dọc xương
    this.mixer = new THREE.AnimationMixer(root);
    for (const c of Object.values(this.chars)) if (c.root) c.rootDef = c.root.position.clone();
    // tim HEART 1 / 2: armature đặt theo toạ độ world, dựng trong Blender khi Bin đứng ở chỗ mặc định (rig.004 x −0.553).
    // Chụp một mình Bin chạy vào giữa khung (RUNIN ( SHOOTALONE) → x −0.303) → tim dời theo đúng độ lệch đó của rig để vẫn nằm trên tay.
    this.heartFollow = new THREE.Group(); this.heartFollow.name = '__heartFollow'; root.add(this.heartFollow);
    for (const n of ['HEART 1', 'HEART 2']) { const h = findSrc(root, n); if (h) this.heartFollow.add(h); }
    // PTB_BIN_11: kính đỏ (GLASSES, mesh skin) thu nhỏ về 0 = tháo ra; three bỏ qua transform node của mesh skin → áp riêng scale quanh tâm kính (trước skin).
    // Kính đen đeo lên mặt Bin: đặt đúng chỗ kính đỏ trên mặt (2 kính cùng cỡ, cùng trục), bám xương đầu; scale theo action (hiện dần frame 5–10).
    this.glassFit = null;
    { const red = findSrc(root, 'GLASSES'), bg = findSrc(root, 'black_mesh_black_0');
      const redMeshes = []; if (red) red.traverse(o => { if (o.isSkinnedMesh) redMeshes.push(o); });
      if (red && bg && redMeshes.length) {
        const rb = new THREE.Box3(); for (const m of redMeshes) { m.geometry.computeBoundingBox(); rb.union(m.geometry.boundingBox); }   // toạ độ nghỉ (world, IBM)
        const bb = new THREE.Box3(); bg.traverse(o => { if (o.isMesh) { o.geometry.computeBoundingBox(); bb.union(o.geometry.boundingBox); } });
        const rc = rb.getCenter(new THREE.Vector3()), bc = bb.getCenter(new THREE.Vector3());
        const t0 = new THREE.Vector3(rc.x - bc.x, rc.y - bc.y, rb.max.z - bb.max.z);   // giữa theo ngang / dọc, mặt kính trùng mặt kính
        const sk = redMeshes[0].skeleton, hi = sk.bones.findIndex(b => src(b) === 'head.x');
        const redDef = red.scale.clone();
        this.glassFit = {red, redMeshes, rc, redDef, bg, t0, sk, hi};
        bg.matrixAutoUpdate = false;
      } }
    this.clips = new Map(C.animations.map(c => [c.name, c]));
    // kênh "đứng yên đúng giá trị mặc định" của clip gom không ghi trong GLB (JSON nhỏ) → dựng lại y hệt: 1 key = giá trị mặc định của node.
    // Clip vẫn biết mình có key kênh đó (quan trọng cho off_frame khi đổi nhóm)
    const byIdx = []; for (const [o, a] of C.parser.associations) if (a && a.nodes !== undefined && o.isObject3D) byIdx[a.nodes] = o;
    // chế độ tắt link của file (off_mode 1 = rest, 5 = shape key về Basis) → bảng giá trị khi object không còn action (dùng trong _offFor)
    this._offOv = {};
    for (const [gk, gd] of Object.entries(flow.groups)) {
      const ov = new Map();
      for (const [i, k, v] of gd.off || []) {
        const o = byIdx[i]; if (!o) continue;
        if (k === 'w' || k === 'k') { o.traverse(m => { if (m.morphTargetInfluences && (m === o || !m.userData.sourceName)) ov.set((m.name || m.uuid) + '.morphTargetInfluences', k === 'w' ? {full: v} : {zero: v}); }); }
        else ov.set((o.name || o.uuid) + '.' + {t: 'position', r: 'quaternion', s: 'scale'}[k], {full: v});
      }
      this._offOv[gk] = ov;
    }
    if (flow.rest) {
      const P = {t: ['position', THREE.VectorKeyframeTrack], r: ['quaternion', THREE.QuaternionKeyframeTrack], s: ['scale', THREE.VectorKeyframeTrack]};
      for (const [cn, list] of Object.entries(flow.rest)) {
        const clip = this.clips.get(cn); if (!clip) continue;
        for (const [i, k] of list) { const o = byIdx[i]; if (!o) continue; const [prop, T] = P[k]; clip.tracks.push(new T((o.name || o.uuid) + '.' + prop, [0], o[prop].toArray())); }
      }
    }
    // props FX bay lên lúc Bin té (ghép từ bản cũ): chỉ hiện + chạy trong intro đôi
    this.fx = []; root.traverse(o => { if (/^FX_(Coin|Star|Ball)_/.test(src(o))) { this.fx.push(o); o.visible = false; } });
    this.fxClips = C.animations.filter(c => /^FX_/.test(c.name)).map(c => c.name);
    // asset gắn theo nhóm (AnimationFlow asset_groups): tim HEART 1 / HEART 2, kính đen của Bin — chỉ hiện khi nhóm đang phát có gọi
    this.assets = {};
    for (const [a, members] of Object.entries(flow.asset_groups || {})) this.assets[a] = members.map(n => findSrc(root, n)).filter(Boolean);
    // tim luôn hiện trước tay — vẽ sau cùng trên nền depth đã xoá (chỉ lượt vẽ chính)
    for (const a of ['HEART 1', 'HEART 2']) for (const h of this.assets[a] || []) h.traverse(o => {
      if (!o.isMesh) return;
      o.renderOrder = 1e6; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.transparent = true; m.depthWrite = true; });
      const prev = o.onBeforeRender;
      o.onBeforeRender = (r, sc, cam, ...x) => { if (prev) prev.call(o, r, sc, cam, ...x); if (cam === this.cam && this._hClr !== r.info.render.frame) { this._hClr = r.info.render.frame; r.clearDepth(); } };
    });
    // giọt nước của Vy (Cube.002 trên armature Cube.002_Rig): chỉ chạy clip in/out Cube.002_RigAction trong intro đôi
    // (frame 190–224 của timeline intro → bắt đầu 6.3 s), out xong là tắt hẳn; mọi clip khác: ẩn
    this.drops = [findSrc(root, 'Cube.002_Rig')].filter(Boolean);
    this._drop(false);
    // ---- mặt: runtime LazyRig (mắt nhìn EyeTarget, chớp qua FaceBoard Blink, atlas + pin miệng, lông mày)
    this.face = new LazyRigThree(root, lzData, lzCtrl, lzDrv);
    // decal miệng cách mặt ~2.5 cm (nằm trước râu, đúng file) → khi mặt 2 người áp sát (CP6 hôn má) decal của người này lòi ra trên má người kia.
    // Stencil: bề mặt trước nhất của Bin ghi 1, của Vy ghi 2; decal miệng chỉ vẽ nơi bề mặt trước nhất không phải người kia.
    { const decals = new Set(); for (const k of ['BIN', 'VY']) for (const m of this.face.parts[k].materials) decals.add(m.mesh);
      const own = {bin: 1, vy: 2};
      for (const [k, ref] of Object.entries(own)) { const c = this.chars[k]; if (!c.root) continue;
        c.root.traverse(o => { if (!o.isMesh || decals.has(o)) return; const prev = o.onBeforeRender;
          o.onBeforeRender = (...x) => { if (prev) prev.apply(o, x); for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
            m.stencilWrite = true; m.stencilRef = ref; m.stencilFunc = THREE.AlwaysStencilFunc; m.stencilZPass = THREE.ReplaceStencilOp; m.stencilFail = m.stencilZFail = THREE.KeepStencilOp; } }; }); }
      for (const [k, other] of [['BIN', 2], ['VY', 1]]) for (const {material: m} of this.face.parts[k].materials) {
        m.stencilWrite = true; m.stencilRef = other; m.stencilFunc = THREE.NotEqualStencilFunc; m.stencilZPass = m.stencilFail = m.stencilZFail = THREE.KeepStencilOp; } }
    for (const k of ['BIN', 'VY']) { const p = this.face.parts[k]; p.rnd = {next: 1.5 + Math.random() * 2, t0: -9, dbl: false}; }
    // biểu cảm chọn được (mày + mắt + miệng); 'pose' = biểu cảm gốc của dáng (action BrowRig của dáng + miệng / mắt của clip)
    this.expr = {BIN: new FaceExpr(this.face, 'BIN'), VY: new FaceExpr(this.face, 'VY')};
    // file lưu lúc đang bật BIN_CP_6 → miệng ở trạng thái "CP6 vừa tắt" (frame 1 của action miệng của nhóm đó), như phần thân đã nướng sẵn trong GLB
    this._mouthSwitch([this._grp('rig.004|BIN_CP_6')].filter(Boolean), []);
    this._ft = 0;
    // mắt: 2 quả cầu chạy chung shape key (clip có thể chỉ key 1 bên)
    this.eyePairs = [['Sphere', 'Sphere.001'], ['Sphere.002', 'Sphere.003']].map(p => p.map(n => { const o = findSrc(root, n); let m = null; if (o) o.traverse(x => { if (!m && x.isMesh && x.morphTargetInfluences) m = x; }); return m; }).filter(Boolean)).filter(p => p.length === 2);
    // ---- bối cảnh concept: 2 lớp giấy xen kẽ (lớp mới cuộn ra đè lên lớp cũ đang chạy idle)
    const unroll = this.clips.get('CTRL_UnrollAction');
    if (unrollNode) { for (const n of [unrollNode, unrollNode.clone(true)]) this.layers.push(this._makeLayer(n, unroll)); }
    // ---- rèm (photobooth): giữ nguyên vị trí mặc định trong file, chỉ bật/tắt biến thể
    this.curtain = findSrc(S.scene, 'CURTAIN'); this.scene.add(this.curtain); this.curtain.visible = false;
    this.curtainVariants = {};
    this.curtain.traverse(o => {
      if (o.isMesh) { o.frustumCulled = false; applyGraph(o, true); }
      if (o.parent === this.curtain && CURTAINS.some(c => c.id === src(o))) this.curtainVariants[src(o)] = o;
    });
    // vùng rèm (khung chụp phải nằm trọn trong rèm ở mọi dáng / mọi mức zoom)
    { this.curtain.updateMatrixWorld(true); const bb = new THREE.Box3(), v0 = this.curtain.visible; this.curtain.visible = true;
      const first = Object.values(this.curtainVariants)[0]; if (first) bb.setFromObject(first, true); this.curtain.visible = v0;
      this.curtainBox = bb.isEmpty() ? null : bb; }
    await Promise.all(jobs); step(); this.face.layerBrows();
    // rèm: 1 tấm gốc (CREAMY, đã nướng) + đổi màu kiểu chuyển hue / bão hoà / độ sáng theo màu chọn → màu đúng ý (bản HANA cũ: chọn hồng ra cam…)
    { const base = this.curtainVariants[window.__pbCurBase || 'TEAL'] || Object.values(this.curtainVariants)[0];   // tấm gốc tối vừa: giữ rõ nếp / bóng (CREAMY quá sáng, gần trắng → mất chi tiết)
      this.curtainBase = base;
      if (base && base.material && base.material.uniforms) { const m = base.material; m.defines = {...(m.defines || {}), HANA_TINT: 1}; m.uniforms.uTint = {value: new THREE.Vector4(1, 1, 1, 1)}; m.uniforms.uTintK = {value: 0};
        Object.assign(m.uniforms, {uFabShC: {value: new THREE.Color()}, uFabHiC: {value: new THREE.Color()}, uFabSheenC: {value: new THREE.Color()},
          uFabT: {value: new THREE.Vector4(0.7, 1.35, 0.2, 0.45)}, uFabS: {value: new THREE.Vector4()}, uFabGlitScale: {value: 160}, uFabX: {value: new THREE.Vector4(1.45, 0, 0.2, 9)}, uFabStarC: {value: new THREE.Color(0.9, 0.9, 0.92)}});
        m.needsUpdate = true; }
      // khung trực giao phóng rèm (ở sau xa) to như chủ thể → nếp rèm phình to, mất chi tiết: thu rèm quanh tâm khung theo độ cận (luôn phủ kín khung)
      this.curtainWrap = new THREE.Group(); this.curtainWrap.matrixAutoUpdate = false; this.scene.add(this.curtainWrap); this.curtainWrap.add(this.curtain); }
    // nền concept (giấy + video) gắn theo camera: camera đi theo nhân vật như photobooth, nền luôn hiện đủ như ở UnrollCam
    { this.bgWrap = new THREE.Group(); this.bgWrap.matrixAutoUpdate = false; this.scene.add(this.bgWrap); for (const l of this.layers) this.bgWrap.add(l.node); }
    // skinning Preserve Volume (DQ kiểu Blender) + trọng số skin ĐẦY ĐỦ lấy thẳng từ .blend (studio_weights.*, tools/photobooth/weights.py):
    // glTF cắt còn 4 influence/đỉnh, cape / cổ áo lông của Vy có đỉnh tới 14 xương. Chỉ mesh bật Preserve Volume mới dùng DQ.
    this.dqSk = new Set(); const skByKey = new Map();
    const useDQ = !(window.__pbLBS || /[?&]pblbs/.test(location.search));
    const ownerOf = o => { let r = o; while (r && r !== this.chars.bin.root && r !== this.chars.vy.root) r = r.parent; return r; };
    root.traverse(o => {
      if (!o.isSkinnedMesh || !o.material || !o.material.uniforms) return;
      const holder = o.userData.sourceName ? o : o.parent, name = src(holder), info = skW && skW.meshes[name];
      const pi = holder === o ? 0 : holder.children.filter(c => c.isMesh).indexOf(o);
      const pr = info && info.prims[pi];
      const dq = useDQ && (!info || info.dq);
      if (pr && skB && pr.count === o.geometry.attributes.position.count && dq) {
        const J = new Uint16Array(skB, pr.j, pr.count * pr.k), Wt = new Float32Array(skB, pr.w, pr.count * pr.k);
        for (let s4 = 0; s4 < 4; s4++) {
          const ji = new Uint16Array(pr.count * 4), wi = new Float32Array(pr.count * 4);
          if (s4 * 4 < pr.k) for (let v = 0; v < pr.count; v++) for (let c = 0; c < 4; c++) { ji[v * 4 + c] = J[v * pr.k + s4 * 4 + c]; wi[v * 4 + c] = Wt[v * pr.k + s4 * 4 + c]; }
          o.geometry.setAttribute(s4 ? 'skinIndex' + s4 : 'skinIndex', new THREE.Uint16BufferAttribute(ji, 4));
          o.geometry.setAttribute(s4 ? 'skinWeight' + s4 : 'skinWeight', new THREE.Float32BufferAttribute(wi, 4));
        }
      } else if (dq) {   // không có dữ liệu .blend: 4 influence của glTF, 3 bộ còn lại = 0
        for (let s4 = 1; s4 < 4; s4++) { o.geometry.setAttribute('skinIndex' + s4, new THREE.Uint16BufferAttribute(new Uint16Array(o.geometry.attributes.position.count * 4), 4)); o.geometry.setAttribute('skinWeight' + s4, new THREE.Float32BufferAttribute(new Float32Array(o.geometry.attributes.position.count * 4), 4)); }
      }
      if (!dq) return;
      // mỗi SkinnedMesh có Skeleton riêng nhưng chung bộ xương → gộp: tính DQ 1 lần / bộ xương
      const key = o.skeleton.bones.map(b => b.id).join(',');
      let sk = skByKey.get(key); if (!sk) { sk = o.skeleton; skByKey.set(key, sk); this.dqSk.add(sk); sk.userData = sk.userData || {}; sk.userData.owner = ownerOf(o); }
      const m = o.material; m.defines = {...(m.defines || {}), HANA_DQ: 1, HANA_SKIN_K: 4}; m.uniforms.uDQTex = {value: dqTexture(sk)}; m.needsUpdate = true;
    });
    // normal tính lại từ hình đã biến dạng (như Blender) cho mesh DQ (trừ tóc nhiều đỉnh: card tóc gần như cứng, xoay normal theo xương là đủ) — vật liệu dùng chung: chỉ bật khi MỌI mesh dùng nó đều dựng được
    { const byMat = new Map(); root.traverse(o => { if (o.isMesh && o.material && !Array.isArray(o.material)) { const L = byMat.get(o.material) || []; L.push(o); byMat.set(o.material, L); } });
      for (const [m, L] of byMat) { if (!m.defines || !m.defines.HANA_DQ || /[?&]pbnodn/.test(location.search)) continue;
        if (L.every(o => o.isSkinnedMesh && o.geometry.attributes.skinIndex3 && o.geometry.attributes.normal && o.geometry.attributes.position.count <= 12000) && L.every(o => setupDeformNormals(o, 4, !window.__pbNoLimit && CLOTH.test(o.userData.sourceName || o.parent?.userData.sourceName || '')))) { m.defines = {...m.defines, HANA_DNRM: 1}; m.needsUpdate = true; } } }
    onDeformNormals(() => { this._dirty = Math.max(this._dirty, 1); this._shDirty = true; });
    this._shRT = new THREE.WebGLRenderTarget(2048, 2048, {depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType)});
    this._shCam = new THREE.PerspectiveCamera(18, 1, 2, 20);
    this._depthMat = new THREE.MeshDepthMaterial({side: THREE.DoubleSide});
    this._measure();
    this._applyLights(MAPS.woodland.fill);
    this.setChars([]);
    this.camA = this.camB = this._camState('UnrollCam'); this.camT = 1;
    // hậu kỳ dùng chung cho cả khung (nền video + nhân vật): glare / bloom nhẹ; RT MSAA 4x
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, {type: THREE.HalfFloatType, samples: 4, stencilBuffer: true}));
    this.renderPass = new RenderPass(this.scene, this.cam);
    this.composer.addPass(this.renderPass);
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.1, 0.55, 0.9);   // bloom rất nhẹ, chỉ highlight (anime không chói)
    this.composer.addPass(this.bloom);
    this.anime = new AnimePass(); if (/[?&]pbnopost/.test(location.search)) this.anime.enabled = false;
    this.composer.addPass(this.anime);
    this.composer.addPass(new OutputPass());
    this.ready = true;
    step();
  }

  // điểm mặt (xương LazyRig_EyeAim) ở cuối mỗi dáng → chọn camera chụp; độ sâu mặt → mặt phẳng chủ thể của camera
  _facesAt(key, atEnd = true) {
    const g = this._grp(key); if (!g) return null;
    this.mixer.stopAllAction();
    g.act.reset(); g.act.setLoop(THREE.LoopOnce, 1); g.act.clampWhenFinished = true; g.act.play(); g.act.time = atEnd ? g.act.getClip().duration : 0;
    this.mixer.update(0); this.root.updateMatrixWorld(true);
    // lưu theo vị trí gốc rig mặc định (camFocus cộng lại độ lệch thật của rig lúc đó)
    const out = {}; for (const k of ['bin', 'vy']) { const p = this._facePt(k), c = this.chars[k]; out[k] = p && c.rootDef ? p.sub(c.root.position).add(c.rootDef) : p; }
    g.act.stop(); return out;
  }
  _facePt(k) {
    const h = this.chars[k].head; if (!h) return null;
    const p = h.getWorldPosition(new THREE.Vector3()), y = new THREE.Vector3().setFromMatrixColumn(h.matrixWorld, 1).normalize();
    return p.addScaledVector(y, 0.1);
  }
  _measure() {
    this.poseFaces = {};
    const runEnd = this._facesAt(RUN.in2.both);
    if (runEnd && runEnd.bin && runEnd.vy) this.ZS = (runEnd.bin.z + runEnd.vy.z) / 2;
    this.poseFaces.run2 = runEnd;
    this.poseFaces.run1 = {bin: (this._facesAt(RUN.in1.bin) || {}).bin, vy: (this._facesAt(RUN.in1.vy) || {}).vy};
    for (const kind of ['couple', 'bin', 'vy']) for (const n of this.poses(kind)) this.poseFaces[kind + n] = this._facesAt(POSE_KEY(kind, n));
    this.mixer.stopAllAction(); this.mixer.update(0); this.root.updateMatrixWorld(true);
  }
  // dáng có trong file (theo nhóm AnimationFlow)
  poses(kind) {
    const max = kind === 'couple' ? 6 : 11, out = [];
    for (let n = 1; n <= max; n++) if (this._grp(POSE_KEY(kind, n))) out.push(n);
    return out;
  }

  // một lớp giấy: mesh Paper (morph cuộn) + mặt sau Paper_Mat (HANA) + 2 video (intro → idle) + mixer riêng
  _makeLayer(node, clip) {
    this.scene.add(node); node.visible = false;
    let paper = null; node.traverse(o => { if (o.isMesh && src(o) === 'Paper') paper = o; if (src(o) === 'CTRL_Rail') o.visible = false; });
    const vid = {a: this._video(), b: this._video()};
    const vtex = {a: new THREE.VideoTexture(vid.a), b: new THREE.VideoTexture(vid.b)};
    for (const t of Object.values(vtex)) { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; }
    const mat = new THREE.ShaderMaterial({uniforms: {uA: {value: vtex.a}, uB: {value: vtex.b}, uMix: {value: 0}, uFade: {value: 1}, uFlipU: {value: 0}}, ...PAPER_FRONT, side: THREE.FrontSide});
    const mats = [mat];
    let back = null;
    if (paper) {
      paper.frustumCulled = false; paper.material = mat;
      // mặt trước = video. Mặt sau + phần cuộn = nhánh giấy HANA của Paper_Mat (texture giấy của HANA, giữ nguyên graph),
      // bỏ phần trộn trong suốt (Mix với Transparent) và luôn lấy nhánh mặt sau → không còn lẫn video / bị trong
      if (!BL_MATS.Paper_Mat__paper && BL_MATS.Paper_Mat) {
        const d = BL_MATS.Paper_Mat; let s = d.inline;
        const m1 = s.match(/vec4 (t\d+) = mix\(t\d+,(t\d+),clamp\(bBack,0\.0,1\.0\)\);/); let r = m1 ? m1[2] : null;
        const m2 = r && s.match(new RegExp('vec4 ' + r + ' = mix\\(vec4\\(0\\.0\\),(t\\d+),')); if (m2) r = m2[1];
        if (r) s = s.replace(/return t\d+;\s*}\s*$/, 'return vec4(' + r + '.rgb, 1.0);\n}');
        BL_MATS.Paper_Mat__paper = {...d, inline: s};
      }
      // bản nướng (phần tĩnh của nhánh giấy ra texture) nếu có — nhẹ hơn nhiều khi tờ giấy phủ cả màn hình ở intro
      const PL = LITE.Paper_Mat, useL = PL && paper.geometry.attributes._bakeuv && !/[?&]pbgraph/.test(location.search);
      const bkT = useL ? [...PL.files.pos, ...PL.files.uv].map(f => { const t = new THREE.TextureLoader().load(this.url(BASE + 'lite/' + f)); t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.anisotropy = 4; return t; }) : null;
      const g = useL ? liteMaterial('Paper_Mat', PL, {video: vtex.a}, bkT) : graphMaterial(BL_MATS.Paper_Mat__paper ? 'Paper_Mat__paper' : 'Paper_Mat', {video: vtex.a});
      if (useL) g.uniforms.uObjRand.value = hashStr(paper.name);
      g.side = THREE.DoubleSide; g.defines = {...(g.defines || {}), NO_CLIP: 1}; g.uniforms.uNoGrade.value = 1;
      back = new THREE.Mesh(paper.geometry, g); back.name = 'Paper__back'; back.frustumCulled = false;
      back.morphTargetInfluences = paper.morphTargetInfluences; back.morphTargetDictionary = paper.morphTargetDictionary;   // chung morph cuộn
      back.position.copy(paper.position); back.quaternion.copy(paper.quaternion); back.scale.copy(paper.scale);
      back.onBeforeRender = () => { g.uniforms.uModel.value.copy(back.matrixWorld); };
      paper.parent.add(back); mats.push(g);
    }
    const mixer = new THREE.AnimationMixer(node), act = clip ? mixer.clipAction(clip) : null;
    if (act) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
    // mặt phẳng của tờ giấy khi đã mở hết (frame cuối) → phần lệch khỏi mặt phẳng = cuộn giấy: vẽ bằng chất liệu giấy HANA, không phải video
    if (paper && act) {
      act.reset(); act.play(); act.time = clip.duration; mixer.update(0); node.updateMatrixWorld(true);
      const bb = new THREE.Box3(), v = new THREE.Vector3(), n = paper.geometry.attributes.position.count;
      for (let i = 0; i < n; i += 3) bb.expandByPoint(paper.getVertexPosition(i, v));
      const sz = bb.getSize(new THREE.Vector3()), ax = sz.x <= sz.y && sz.x <= sz.z ? 0 : sz.y <= sz.z ? 1 : 2;
      const c = bb.getCenter(new THREE.Vector3()).getComponent(ax), eps = Math.max(sz.getComponent(ax) * 0.5, Math.max(sz.x, sz.y, sz.z) * 0.002);
      const def = {ROLL_AXIS: ax, ROLL_C: c.toFixed(6), ROLL_EPS: eps.toFixed(6)};
      for (const m of mats) { m.defines = {...(m.defines || {}), ...def}; m.needsUpdate = true; }
      { const wb = new THREE.Box3().setFromObject(paper, true); this._bgZ = wb.isEmpty() ? null : wb.getCenter(new THREE.Vector3()).z; }
      act.stop(); mixer.update(0);
    }
    const L = {node, paper, back, vid, vtex, mat, mats, mixer, act, clip, map: null, vf: false, rollEnd: clip ? motionEnd(clip) : 0};
    // video có khung mới → vẽ lại (chỉ vẽ khi có gì thay đổi)
    for (const v of [vid.a, vid.b]) {
      if (v.requestVideoFrameCallback) { const cb = () => { L.vf = true; v.requestVideoFrameCallback(cb); }; v.requestVideoFrameCallback(cb); }
    }
    return L;
  }
  _setTop(Ly) {
    // lớp mới đè lớp cũ: cùng mặt phẳng → polygonOffset cho lớp trên (thắng z-fight), vẽ sau
    for (const l of this.layers) {
      const top = l === Ly;
      for (const m of l.mats) { m.polygonOffset = top; m.polygonOffsetFactor = top ? -2 : 0; m.polygonOffsetUnits = top ? -8 : 0; m.needsUpdate = true; }
      l.node.traverse(o => { if (o.isMesh) o.renderOrder = top ? -1 : -2; });
    }
    this.bgTop = Ly; this._dirty = 2;
  }
  _bgNodes() { return [...this.layers.map(l => l.node), this.curtain].filter(Boolean); }

  _video() { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; return v; }

  // ------------------------------------------------------------------ nhân vật hiện trong khung
  setChars(list) {
    this.who = list.slice();
    for (const k in this.chars) { const c = this.chars[k]; if (c.root) c.root.visible = list.includes(k); }
    this._assets([]);
    this._dirty = 2; this._shDirty = true;
  }
  // asset theo nhóm đang phát (applyLinkedAssetVisibility của AnimationFlow)
  _assets(groups) {
    const on = new Set(); for (const g of groups) for (const a of g.assets || []) on.add(a);
    for (const [a, nodes] of Object.entries(this.assets || {})) for (const o of nodes) o.visible = on.has(a) && this.who.length > 0;
  }
  _drop(on) { for (const o of this.drops || []) o.visible = !!on; }

  // ------------------------------------------------------------------ nền
  setMode(mode, {map = 'woodland', curtain = CURTAINS[0].id} = {}) {
    if (this.mode && this.mode !== mode) this.pulse(1, 520);
    this.mode = mode;
    const pb = mode === 'photobooth';
    this.keyPos = [-2.4, 2.6, 6.2];
    if (this.anime) { const U = this.anime.uniforms; U.uLeak.value = pb ? 0.12 : 0.08; U.uRamp.value = 1; if (pb) U.uFx.value = 1;
      else { const f = (MAPS[map] || MAPS.woodland).fill.col, L = 0.2126 * f[0] + 0.7152 * f[1] + 0.0722 * f[2]; const k = 0.5; U.uMidT.value.set(1 + (Math.min(2, f[0] / L) - 1) * k, 1 + (Math.min(2, f[1] / L) - 1) * k, 1 + (Math.min(2, f[2] / L) - 1) * k); } }   // đèn chính chéo trên-trái 3/4 (khối mặt kiểu anime) thay Spot chính diện
    this.curtain.visible = pb;
    if (pb) { for (const l of this.layers) { l.node.visible = false; this._pauseLayer(l); } this.bgTop = null; this.setCurtain(curtain); }
    this._applyLights(pb ? {pos: [1.6, 1.3, 4.4], col: [1.0, 0.85, 0.7], k: 0.3} : MAPS[map].fill);
    // photobooth: Spot của set chiếu rèm; nhân vật vẫn theo Spot + LGT_Light như concept, grade ấm nhẹ cho khớp rèm
    this.setGrade(pb ? {lift: [0.006, 0.003, 0.003], gamma: [1, 1, 1.01], gain: [1.0, 0.96, 0.9], sat: 1.02, rim: [1, 0.9, 0.8], rimK: 1.0} : MAPS[map].grade);
    this.map = map;
    this.camHome(true); this.setZoom(1);
    this._dirty = 2; this._shDirty = true;
  }
  setCurtain(id) {
    const c = CURTAINS.find(x => x.id === id) || CURTAINS[0];
    if (this.curtainId && this.curtainId !== c.id && this.mode === 'photobooth') this.pulse(0.7);
    const base = this.curtainBase, U = base && base.material && base.material.uniforms && base.material.uniforms.uTint;
    if (U) {
      for (const o of Object.values(this.curtainVariants)) o.visible = o === base;
      const lin = hex => new THREE.Color(hex), lum = c => 0.2126 * c.r + 0.7152 * c.g + 0.0722 * c.b;
      const bc = lin(CURTAINS.find(x => x.id === base.userData.sourceName)?.col || CURTAINS[0].col), tc = lin(c.col);
      const own = c.id === base.userData.sourceName, Lt = lum(tc), sat = 1.15;   // màu rõ hơn một chút (bão hoà quanh độ sáng)
      const t = own ? tc : new THREE.Color(Math.max(0, Lt + (tc.r - Lt) * sat), Math.max(0, Lt + (tc.g - Lt) * sat), Math.max(0, Lt + (tc.b - Lt) * sat));
      // tấm gốc dưới đèn studio sáng ≈ 3.4× màu albedo của nó (đo); chia 2.7 → vùng sáng trung bình ≈ màu ô chọn, sáng hơn chút cho rõ màu
      U.value.set(t.r, t.g, t.b, lum(bc) * 2.7); base.material.uniforms.uTintK.value = 1;
      // ramp toon: tối = màu chọn đậm hơn, ngả tím-lạnh và bão hoà hơn (không xám); sáng = nhạt ấm
      const M = base.material.uniforms, hsl = {}; t.getHSL(hsl);
      M.uFabShC.value.setHSL((hsl.h + (hsl.h >= 0.04 && hsl.h < 0.2 ? -0.035 : hsl.h >= 0.2 && hsl.h < 0.78 ? 0.035 : -0.02) + 1) % 1, Math.min(1, hsl.s * 1.15 + 0.06), hsl.l * 0.72);
      M.uFabHiC.value.copy(t).lerp(new THREE.Color(1, 0.95, 0.86), 0.2).multiplyScalar(1.08);
      const F = {...FABRICS[c.fab || 'satin']}; if (c.glit != null) F.glit = c.glit;
      if (F.sheenTint) M.uFabSheenC.value.copy(t).multiplyScalar(2.4 / Math.max(0.2, Math.max(t.r, t.g, t.b) * 3)).lerp(new THREE.Color(1, 0.9, 0.9), 0.08);   // vải đậm: bóng cùng màu, đậm-bão hoà (không phủ trắng mờ)
      else M.uFabSheenC.value.copy(new THREE.Color(1, 0.97, 0.92)).lerp(t, 0.35).multiplyScalar(1.1 * (1 - 0.65 * Math.min(1, lum(t) * 1.4)));
      M.uFabS.value.set(F.sheen, F.aniso, F.velvet, F.glit);
      M.uFabX.value.set(F.ceil || 1.45, F.stars || 0, F.starSize || 0.2, F.starCells || 9);
      M.uFabStarC.value.set(c.starCol || '#e8e8ee');
      if (window.__pbFab) Object.assign(M.uFabS.value, window.__pbFab);
      this.glitter = F.glit > 0;
      if (this.anime) { const e = this.anime.uniforms.uMidT.value, L = Math.max(1e-3, lum(t)), k = 0.35; e.set(1 + (Math.min(2, t.r / L) - 1) * k, 1 + (Math.min(2, t.g / L) - 1) * k, 1 + (Math.min(2, t.b / L) - 1) * k); }   // midtone ngả theo màu rèm
    } else for (const [k, o] of Object.entries(this.curtainVariants)) o.visible = k === c.id;   // bật ngay, không animation
    this.curtainId = c.id; this._dirty = 2;
  }
  setGrade(g) {
    // grade nhân vật cho khớp nền (lift / gamma / gain + bão hoà + màu rim) — thực hiện ở pass cuối chỉ cho lớp nhân vật
    SU.uGLift.value.fromArray(g.lift); SU.uGGamma.value.fromArray(g.gamma); SU.uGGain.value.fromArray(g.gain); SU.uGSat.value = g.sat;
    SU.uRimTint.value.setRGB(g.rim[0], g.rim[1], g.rim[2]); SU.uRimBoost.value = g.rimK;
    this._dirty = 2;
  }
  // video nền phải luôn chạy khi đang hiện: tab ẩn / tiết kiệm pin có thể làm trình duyệt dừng video (hoặc play() bị từ chối)
  // → video idle đứng yên không có khung mới = texture đen. Kiểm mỗi khung (rẻ) + khi quay lại tab.
  _videoGuard() {
    if (document.hidden || this.mode !== 'concept') return;
    const now = performance.now(); if (this._vgT && now - this._vgT < 500) return; this._vgT = now;
    for (const l of this.layers) {
      if (!l.node.visible || !l.state) continue;
      const v = l.state === 'idle' ? l.vid.b : l.vid.a;
      if (l.state === 'intro' && v.ended) { if (v.onended) v.onended(); continue; }
      if (v.paused && v.readyState >= 1) { const p = v.play(); if (p && p.catch) p.catch(() => {}); }
    }
  }
  _pauseLayer(l) { l.state = null; try { l.vid.a.pause(); l.vid.b.pause(); } catch (e) {} }
  async _loadVideos(l, map) {
    const s = n => this.url(BASE + 'video/' + map + '_' + n + '.mp4');
    if (l.map !== map) {
      const A = l.vid.a, B = l.vid.b; A.pause(); B.pause(); A.src = s('intro'); B.src = s('idle'); B.loop = true;
      await Promise.all([A, B].map(v => new Promise(r => { if (v.readyState >= 2) return r(); v.onloadeddata = () => r(); v.onerror = () => r(); v.load(); setTimeout(r, 20000); })));
      l.map = map;
    }
  }
  // nạp sẵn video của bối cảnh kế tiếp vào lớp giấy chưa hiện (chạy song song lúc nhân vật đang chạy ra)
  preloadBackground(map) {
    const cur = this.bgTop && this.bgTop.node.visible ? this.bgTop : null;
    const l = this.layers.find(x => x !== cur) || this.layers[0];
    return this._loadVideos(l, map).catch(() => {});
  }
  // lớp giấy kế tiếp (không phải lớp đang hiện): nạp video, đặt ở frame đầu của CTRL_UnrollAction (cuộn tròn), video đứng ở frame 0, nằm trên lớp cũ
  async prepBackground(map) {
    const cur = this.bgTop && this.bgTop.node.visible ? this.bgTop : null;
    const l = this.layers.find(x => x !== cur) || this.layers[0];
    await this._loadVideos(l, map);
    const A = l.vid.a; A.pause(); l.state = null; try { A.currentTime = 0; } catch (e) {}
    l.mat.uniforms.uMix.value = 0; l.mat.uniforms.uFade.value = 1;
    if (l.act) { l.act.reset(); l.act.play(); l.act.paused = true; l.mixer.update(0); }
    l.node.visible = true; this._setTop(l); this._next = l; this._prev = cur;
    if (!cur && this.anime) this.anime.uniforms.uFx.value = 0;   // nền còn đen lúc đầu: chưa bật quầng sáng / grade (khỏi lộ trên nền đen)
    return l;
  }
  // cuộn giấy ra HẾT rồi mới chạy video intro (trong lúc cuộn video đứng ở frame đầu); xong intro → idle lặp (nối mượt)
  async playBackground(map) {
    let l = this._next;
    if (!l || l.map !== map) l = await this.prepBackground(map);
    this._next = null;
    if (l.act) { l.act.paused = false; const tEnd = Math.min(l.clip.duration, l.rollEnd || l.clip.duration) - 1e-3;
      await new Promise(r => { const iv = setInterval(() => { if (l.act.time >= tEnd || !l.act.isRunning()) { clearInterval(iv); r(); } }, 16); }); }
    this._fxIn();   // giấy cuộn xong → hậu kỳ (quầng sáng, ramp, vignette) hiện dần
    // lớp cũ đã bị phủ kín → ẩn, dừng video
    const old = this._prev; this._prev = null;
    if (old && old !== l) { old.node.visible = false; this._pauseLayer(old); }
    const A = l.vid.a, B = l.vid.b, um = l.mat.uniforms;
    l.state = 'intro'; A.currentTime = 0; try { await A.play(); } catch (e) {}
    return new Promise(res => {
      // tab ẩn: trình duyệt tự dừng video không tiếng → 'ended' không tới → bỏ qua intro để trình tự đi tiếp
      const hv = setInterval(() => { if (document.hidden && A.paused) end(); }, 400);
      const end = () => {
        clearInterval(hv);
        A.onended = null; l.state = 'idle';
        try { B.currentTime = 0; B.play(); } catch (e) {}
        const t0 = performance.now(), D = 180;
        const f = () => { const k = Math.min(1, (performance.now() - t0) / D); um.uMix.value = k; this._dirty = 1; if (k < 1) requestAnimationFrame(f); };
        requestAnimationFrame(f); res();
      };
      A.onended = end; if (A.ended || A.error) end();
    });
  }

  // ------------------------------------------------------------------ animation (nhóm AnimationFlow)
  // nhóm: clip gom + thời lượng Action chính (lúc đó mới coi là xong) + miệng runtime + asset
  _grp(key) {
    this._gc = this._gc || {};
    if (key in this._gc) return this._gc[key];
    let g = null;
    if (key[0] === '=') { const c = this.clips.get(key.slice(1)); if (c) g = {key, clip: c, dur: c.duration, mouth: [], assets: [], objs: ['rig.004']}; }
    else { const f = this.flow.groups[key], c = f && this.clips.get(f.clip); if (c) g = {key, clip: c, dur: Math.min(c.duration, f.dur), mouth: f.mouth || [], assets: f.assets || [], objs: f.objs || []}; }
    if (g) g.act = this.mixer.clipAction(g.clip);
    return (this._gc[key] = g);
  }
  stopAll() { this.mixer.stopAllAction(); this.anim.cur = null; this._off = new Map(); this._offAct = null; this._mouthOff = {}; }
  // Đổi nhóm như AnimationFlow trong Blender, theo từng OBJECT:
  //  • object vẫn có action trong nhóm mới (vd rig.004 từ RUNIN sang dáng chụp): kênh action mới không key → GIỮ giá trị hiện tại (Blender không ghi = giữ)
  //  • object không còn action nào (link tắt, off_mode 0 / off_frame 1) → về frame 1 của action vừa tắt (đầu clip gom)
  // Trả về action '__OFF' (1 key / kênh) phát cùng nhóm mới.
  _trackObj(name) {
    this._tObj = this._tObj || new Map();
    if (this._tObj.has(name)) return this._tObj.get(name);
    if (!this._owners) { this._owners = new Set(); for (const g of Object.values(this.flow.groups)) for (const o of g.objs || []) this._owners.add(o); }
    let obj = null;
    try { const pn = THREE.PropertyBinding.parseTrackName(name), node = THREE.PropertyBinding.findNode(this.root, pn.nodeName);
      for (let o = node; o; o = o.parent) if (this._owners.has(src(o))) { obj = src(o); break; } } catch (e) {}
    this._tObj.set(name, obj); return obj;
  }
  _curValue(name, size) {
    try { const pn = THREE.PropertyBinding.parseTrackName(name), node = THREE.PropertyBinding.findNode(this.root, pn.nodeName), v = node[pn.propertyName];
      if (pn.propertyName === 'morphTargetInfluences') return Array.from(v).slice(0, size); return v.toArray(); } catch (e) { return null; }
  }
  _offFor(prevGroups, nextGroups) {
    this._off = this._off || new Map();
    const next = new Set(), nextObjs = new Set();
    for (const g of nextGroups) { for (const t of g.clip.tracks) next.add(t.name); for (const o of g.objs || []) nextObjs.add(o); }
    for (const g of prevGroups) for (const t of g.clip.tracks) {
      if (next.has(t.name)) continue;
      const obj = this._trackObj(t.name), n = t.getValueSize();
      let v = obj && nextObjs.has(obj) ? this._curValue(t.name, n) : null;   // object vẫn được animate → giữ
      if (!v) {   // tắt link: frame 1 (off_mode 0) / rest (1) / shape key về Basis (5)
        v = Array.from(t.values.slice(0, n));
        const ov = this._offOv && this._offOv[g.key] && this._offOv[g.key].get(t.name);
        if (ov && ov.full && ov.full.length === n) v = ov.full.slice(); else if (ov && ov.zero) for (const j of ov.zero) if (j < n) v[j] = 0;
      }
      this._off.set(t.name, {T: t.constructor, v});
    }
    for (const n of next) this._off.delete(n);
    // clip __OFF cũ còn đang tan ra trong lúc chuyển dáng → bỏ khỏi bộ nhớ sau khi tan xong
    const old = this._offClip; if (old) setTimeout(() => { if (this._offClip !== old) this.mixer.uncacheClip(old); }, 1500);
    if (!this._off.size) { this._offClip = null; return null; }
    const tracks = []; for (const [n, {T, v}] of this._off) tracks.push(new T(n, [0], v));
    const c = this._offClip = new THREE.AnimationClip('__OFF' + (this._offN = (this._offN || 0) + 1), 0, tracks);
    const a = this.mixer.clipAction(c); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    return a;
  }
  // miệng (Action custom property của LazyRig): nhóm mới không gọi miệng của nhân vật đó → về frame 1 của action miệng vừa tắt; chưa từng gọi → giữ
  _mouthSwitch(prevGroups, nextGroups) {
    this._mouthOff = this._mouthOff || {};
    const has = new Set(), objs = new Set(); for (const g of nextGroups) { for (const m of g.mouth) has.add(m.c); for (const o of g.objs || []) objs.add(o); }
    const target = {VY: 'LazyRig_MouthTarget_rig.001', BIN: 'LazyRig_MouthTarget_rig.002'};
    // object miệng vẫn có action trong nhóm mới → giữ; không còn → frame 1 của action miệng vừa tắt
    for (const g of prevGroups) for (const m of g.mouth) if (!has.has(m.c) && !objs.has(target[m.c])) this._mouthOff[m.c] = m.a;
    for (const k of has) delete this._mouthOff[k];
    for (const [k, a] of Object.entries(this._mouthOff)) { try { this.face.applyMouthAction(k, a, 0); } catch (e) {} }
  }
  // phát 1 lần các nhóm (đủ kênh: kênh không có trong clip tự về tư thế gốc), xong khi Action chính dài nhất chạy hết
  _playOnce(keys, fade = 0, skip = 0, early = null) {
    const gs = keys.map(k => this._grp(k)).filter(Boolean);
    const prevGroups0 = this.anim.cur ? this.anim.cur.groups : [];
    const acts = gs.map(g => g.act);
    if (this.expr) for (const k of ['BIN', 'VY']) this.expr[k].setBase(null);
    const fxOn = keys.includes(RUN.intro.both);
    const fxActs = fxOn ? this.fxClips.map(n => this.mixer.clipAction(this.clips.get(n))) : [];
    this.fx.forEach(o => { o.visible = fxOn; });
    const prev = this.anim.cur ? this.anim.cur.acts : [];
    const off = this._offFor(this.anim.cur ? this.anim.cur.groups : [], gs); if (off) acts.push(off);
    for (const a of [...acts, ...fxActs]) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.enabled = true; a.setEffectiveTimeScale(1); a.setEffectiveWeight(1); a.play(); if (skip) a.time = skip; if (fade) a.fadeIn(fade); }
    for (const a of prev) if (!acts.includes(a) && !fxActs.includes(a)) { if (fade) a.fadeOut(fade); else a.stop(); }
    clearTimeout(this._pt);
    // áp frame đầu của clip mới NGAY (mixer + mặt + DQ) — không để lộ 1 khung dáng cũ khi nhân vật vừa hiện lại
    this.mixer.update(0); this.scene.updateMatrixWorld(true); try { this.face.update(); } catch (e) {} this._dqDirty = true; this._shDirty = true; this._dirty = 2;
    this.anim.cur = {acts: [...acts, ...fxActs], groups: gs, kind: 'run'}; this.anim.state = 'run';
    this._assets(gs);
    this._drop(false);
    if (this._dropAct) { this._dropAct.stop(); this._dropAct = null; }
    const da = fxOn && this.clips.get('Cube.002_RigAction') && this.mixer.clipAction(this.clips.get('Cube.002_RigAction'));
    if (da) { da.reset(); da.setLoop(THREE.LoopOnce, 1); da.clampWhenFinished = false; da.startAt(this.mixer.time + (189 / 30)); da.play(); this._dropAct = da; }
    this._mouthSwitch(prevGroups0, gs);
    let main = null; for (const g of gs) if (!main || g.dur > main.dur) main = g;
    // xong = hết chuyển động thật (bỏ đuôi key đứng yên) hoặc điều kiện sớm (vd nhân vật đã ra khỏi khung)
    const tEnd = main ? Math.min(main.dur, (main.mEnd ??= motionEnd(main.clip)) + 0.05) - 1e-3 : 0;
    return new Promise(r => { const iv = setInterval(() => { if (!main || main.act.time >= tEnd || !main.act.isRunning() || (early && early())) { clearInterval(iv); this.anim.state = 'held'; if (fxOn && !(main && main.act.isRunning())) this.fx.forEach(o => { o.visible = false; }); r(); } }, 16); });
  }
  _runKeys(set, who) { return set.both ? [set.both] : who.map(k => set[k]); }
  // nhân vật vào khung: đôi + lần đầu = INTRO; đôi còn lại = RUNIN; một mình = bản SHOOTALONE. Camera: phối cảnh UnrollCam (cảm giác không gian)
  runIn({intro = false, who = this.who} = {}) {
    const set = who.length === 2 ? (intro ? RUN.intro : RUN.in2) : RUN.in1;
    this.who = who.slice();
    const p = this._playOnce(this._runKeys(set, who));   // tư thế đầu (ngoài khung) đã áp xong
    this.setChars(who); this._assets(this.anim.cur ? this.anim.cur.groups : []);
    return p;
  }
  runOut() {
    if (!this.who.length) return Promise.resolve();
    const set = this.who.length === 2 ? RUN.out2 : RUN.out1;
    // ra khỏi khung là xong (không chờ đuôi clip) → cảnh kế tiếp nối ngay
    const v = new THREE.Vector3(), out = () => this.cam && this.who.every(k => { const c = this.chars[k]; if (!c || !c.head) return true; c.head.getWorldPosition(v).project(this.cam); return Math.abs(v.x) > 1.25 || v.z > 1; });
    return this._playOnce(this._runKeys(set, this.who), 0, 0, () => { this.scene.updateMatrixWorld(true); return out(); });
  }
  // pose: A → neutral (frame đầu của clip pose) → B; kênh clip mới không có thì tan về tư thế gốc
  pose(kind, n, {fast = false} = {}) {
    this.pulse(0.35, 360);   // đổi dáng: loé + nhoè rất nhẹ
    const g = this._grp(POSE_KEY(kind, n)); if (!g) return false;
    const next = [g.act];
    const prev = this.anim.cur ? this.anim.cur.acts : [], prevGroups0 = this.anim.cur ? this.anim.cur.groups : [];
    const off = this._offFor(prevGroups0, [g]);
    const first = !this.anim.cur || this.anim.cur.kind === 'run';
    const T1 = fast ? 0.14 : first ? 0.3 : 0.22;
    for (const a of next) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.enabled = true; a.setEffectiveTimeScale(first ? 1 : 0); a.setEffectiveWeight(1); a.play(); }
    if (off) { off.reset(); off.enabled = true; off.setEffectiveWeight(1); off.play(); off.fadeIn(T1); }
    for (const a of prev) if (!next.includes(a) && a !== off) a.fadeOut(T1);
    for (const a of next) a.fadeIn(T1);
    clearTimeout(this._pt);
    if (!first) this._pt = setTimeout(() => { for (const a of next) a.setEffectiveTimeScale(1); }, T1 * 1000);   // giữ B ở neutral trong lúc A tan về
    this.anim.cur = {acts: off ? [...next, off] : next, groups: [g], kind: 'pose'}; this.anim.state = 'pose';
    if (this._dropAct) { this._dropAct.stop(); this._dropAct = null; } this._drop(false);
    this.fx.forEach(o => { o.visible = false; });
    this._assets([g]);
    this._mouthSwitch(prevGroups0, [g]);
    // lông mày gốc của dáng (action BrowRig mà AnimationFlow gắn cho nhóm này — giữ key cuối)
    if (this.expr) for (const k of ['BIN', 'VY']) this.expr[k].setBase((POSE_BROW[POSE_KEY(kind, n)] || {})[k] || null);
    // photobooth: camera chụp hợp nhất cho dáng này (mặt cân giữa khung), chuyển mượt
    this.camFocus(this.poseFaces[kind + n]);   // cả concept: camera theo trọng tâm nhân vật, nền gắn camera
    this._dirty = 2;
    return true;
  }


  // ------------------------------------------------------------------ camera
  // trạng thái camera = khung 16:9 trên mặt phẳng chủ thể (z = ZS): tâm (cx, cy), nửa chiều cao h (m), k = 1/khoảng cách (0 = trực giao).
  // Mọi camera của file nhìn thẳng -Z → chuyển giữa 2 trạng thái = trượt tâm + co khung + dolly (k → 0: phối cảnh phẳng dần thành trực giao).
  _camState(name, ortho = false) {
    const c = this.cams[name]; if (!c) return null;
    if (c.ortho) return {name, cx: c.pos.x, cy: c.pos.y, h: c.ymag, k: 0};
    const d = Math.max(0.3, c.pos.z - this.ZS), h = d * Math.tan(c.fov * Math.PI / 360);
    return {name, cx: c.pos.x, cy: c.pos.y, h, k: ortho ? 0 : 1 / d};
  }
  _camCur() {
    const A = this.camA, B = this.camB; if (!A || !B) return A || B;
    const t = this.camT >= 1 ? 1 : this.camT, e = t * t * t * (t * (t * 6 - 15) + 10);   // smootherstep
    // k nội suy theo khoảng cách nghịch đảo → dolly đều mắt; tâm + khung nội suy tuyến tính
    return {cx: A.cx + (B.cx - A.cx) * e, cy: A.cy + (B.cy - A.cy) * e, h: A.h + (B.h - A.h) * e, k: A.k + (B.k - A.k) * e};
  }
  camTo(state, dur = 1.2) {
    if (!state) return;
    const cur = this._camCur() || state;
    if (this.camB && Math.abs(cur.cx - state.cx) + Math.abs(cur.cy - state.cy) + Math.abs(cur.h - state.h) + Math.abs(cur.k - state.k) < 1e-4) { this.camA = this.camB = state; this.camT = 1; return; }
    this.camA = cur; this.camB = state; this.camT = dur > 0 ? 0 : 1; this.camDur = Math.max(1e-3, dur); this._dirty = 2;
    this.setZoom(this.zoom);   // giới hạn zoom theo camera mới
  }
  // về UnrollCam phối cảnh (intro / concept / lúc chạy vào)
  camHome(now = false) { this.camTo(this._camState('UnrollCam'), now ? 0 : 1.0); }
  // camera chụp hợp nhất cho các điểm mặt: trong PTB CAM 3 / PTB CAM / PTB CAM 2 (dạng trực giao, không méo), mặt gần vị trí đẹp nhất
  bestCam(faces) {
    const pts = Object.entries(faces || {}).filter(([k, p]) => p && this.who.includes(k)).map(([, p]) => p);
    const base = this._camState(PHOTO_CAMS[0], true); if (!base) return null;
    let best;
    if (!pts.length) best = base;
    else {
      // khung cận mặt (bán thân): ôm mọi mặt + chừa mũ / vai, mắt hơi trên tâm; trực giao → không méo
      const xs = pts.map(p => p.x), ys = pts.map(p => p.y), x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
      const h = Math.min(base.h, Math.max(0.36, (x1 - x0 + 0.66) / (2 * SHOT_ASPECT), (y1 - y0 + 0.76) / 2));
      best = {name: 'face', cx: (x0 + x1) / 2, cy: (y0 - 0.36 + y1 + 0.4) / 2, h, k: 0};
      // gần camera của file → dùng đúng vị trí camera đó (giữ bố cục bạn đặt)
      for (const n of PHOTO_CAMS) { const c = this._camState(n, true); if (c && Math.hypot(c.cx - best.cx, c.cy - best.cy) < 0.07) { best = {...best, name: n, cx: c.cx, cy: c.cy}; break; } }
    }
    // khung (zoom 1) luôn nằm trong rèm
    const B = this.mode === 'photobooth' ? this.curtainBox : null;
    if (best && B) { best = {...best}; const m = 0.03, w = best.h * SHOT_ASPECT;
      best.cx = Math.min(B.max.x - w - m, Math.max(B.min.x + w + m, best.cx)); best.cy = Math.min(B.max.y - best.h - m, Math.max(B.min.y + best.h + m, best.cy)); }
    return best;
  }
  camFocus(faces, dur = 1.1) {
    if (!faces) { const k = this.who.length === 2 ? 'run2' : 'run1'; faces = this.poseFaces[k]; }
    // dáng không key vị trí object rig → rig giữ chỗ đứng sau khi chạy vào (vd Bin một mình lệch 0.25 m) → dời điểm mặt theo
    if (faces) { const f2 = {}; for (const [k, p] of Object.entries(faces)) { const c = this.chars[k]; f2[k] = p && c && c.rootDef ? p.clone().add(c.root.position).sub(c.rootDef) : p; } faces = f2; }
    this.camTo(this.bestCam(faces), dur);
  }
  // thu phóng (thanh trượt): concept = cắt khung UnrollCam (không ra ngoài tờ giấy); photobooth = khung trong rèm ở mọi dáng
  zoomRange() {
    const [z0, z1] = ZOOM[this.mode] || ZOOM.concept;
    let lo = z0;
    const s = this.camB || this._camCur(), B = this.curtainBox;
    if (this.mode === 'photobooth' && s && B) {
      const zc = B.min.z, grow = 1 + Math.max(0, this.ZS - zc) * s.k, m = 0.02;
      const hy = Math.min(s.cy - B.min.y, B.max.y - s.cy) - m, hx = Math.min(s.cx - B.min.x, B.max.x - s.cx) - m;
      if (hy > 0 && hx > 0) lo = Math.max(lo, s.h * grow / hy, s.h * SHOT_ASPECT * grow / hx);
      else lo = Math.max(lo, 1);
    }
    return [Math.min(lo, z1), z1];
  }
  setZoom(z) { const [a, b] = this.zoomRange(); this.zoom = Math.min(b, Math.max(a, z)); this._dirty = 2; return this.zoom; }
  // khung ngắm trên màn hình (passepartout ở giữa): cao = ppH × chiều cao màn hình, aspect ppA
  setFrame(ppH, ppA) { if (this.view.full || Math.abs(ppH - this.view.ppH) > 1e-4 || Math.abs(ppA - this.view.ppA) > 1e-4) { this.view.full = false; this.view.ppH = ppH; this.view.ppA = ppA; this._dirty = 2; } }
  // không có khung ngắm (intro, đổi cảnh, chọn ảnh…): khung = cả màn hình, phủ kín (không còn dính kích thước khung cũ → màn hình thu nhỏ)
  setFullFrame() { if (!this.view.full) { this.view.full = true; this._dirty = 2; } }
  frameRect() {   // ô ngắm 16:9 giữa màn hình (= đúng ảnh sẽ chụp)
    const W = innerWidth, H = innerHeight, a = SHOT_ASPECT;
    let h = Math.max(120, Math.min(H * 0.72, H - 2 * 128)), w = h * a; const mw = Math.max(200, W - 2 * 180); if (w > mw) { w = mw; h = w / a; }
    return {x: (W - w) / 2, y: (H - h) / 2, w, h};
  }
  // áp trạng thái camera hiện tại vào camera three (phối cảnh hoặc trực giao) cho màn hình W×H với khung ngắm ppH/ppA
  _applyCam(W = innerWidth, H = innerHeight, ppH = this.view.full ? 1 : this.view.ppH, ppA = this.view.full ? innerWidth / innerHeight : this.view.ppA) {
    const s = this._camCur(); if (!s) return;
    let h = s.h / this._zoom; if (ppA > SHOT_ASPECT) h *= SHOT_ASPECT / ppA;   // khung rộng hơn 16:9: cắt trên dưới (luôn nằm trong khung chụp)
    const hs = h / Math.max(1e-3, ppH), asp = W / H;
    let cam;
    if (s.k < 2e-3) {
      cam = this.ocam; cam.left = -hs * asp; cam.right = hs * asp; cam.top = hs; cam.bottom = -hs;
      cam.position.set(s.cx, s.cy, this.ZS + 60); cam.near = 40; cam.far = 80;
    } else {
      cam = this.pcam; const d = 1 / s.k;
      cam.position.set(s.cx, s.cy, this.ZS + d); cam.fov = 2 * Math.atan(hs / d) * 180 / Math.PI; cam.aspect = asp;
      // clip start 0.1 m như camera Blender (znear của file) — nhân vật có lúc đứng sát UnrollCam (intro); chỉ nới khi camera đã lùi xa (dolly)
      cam.near = Math.max(0.1, d - 3.6); cam.far = d + 40;
    }
    cam.quaternion.identity(); cam.updateProjectionMatrix(); cam.updateMatrixWorld(true);
    // rèm: thu quanh tâm khung (ống kính trực giao không còn phóng nếp rèm to bằng chủ thể), luôn phủ kín khung
    const B = this.curtainBox, CW = this.curtainWrap;
    if (CW && B && this.mode === 'photobooth') {
      const zc = B.min.z, hy = s.k < 2e-3 ? hs : (cam.position.z - zc) * Math.tan(cam.fov * Math.PI / 360), hx = hy * asp, H0 = (B.max.y - B.min.y) / 2;
      const den = [s.cy - B.min.y, B.max.y - s.cy, s.cx - B.min.x, B.max.x - s.cx];
      const cov = den.every(d => d > 1e-3) ? 1.03 * Math.max(hy / den[0], hy / den[1], hx / den[2], hx / den[3]) : 1;
      const k = Math.min(1, Math.max(cov, Math.pow(Math.min(1, hy / H0), 0.55), 0.3));
      const M = new THREE.Matrix4().makeTranslation(s.cx, s.cy, 0).multiply(new THREE.Matrix4().makeScale(k, k, 1)).multiply(new THREE.Matrix4().makeTranslation(-s.cx, -s.cy, 0));
      if (!CW.matrix.equals(M)) { CW.matrix.copy(M); CW.matrixWorldNeedsUpdate = true; this._shDirty = true; }
    }
    // nền concept: giữ đúng vị trí trên khung như ở UnrollCam (zoom 1) dù camera đi theo nhân vật / zoom / chuyển trực giao
    const BW = this.bgWrap, Hh = this._homeState || (this._homeState = this._camState('UnrollCam'));
    if (BW && Hh && this._bgZ != null) {
      const zp = this._bgZ, f = (s.h / this._zoom * (1 + (this.ZS - zp) * s.k)) / (Hh.h * (1 + (this.ZS - zp) * Hh.k));
      const M = new THREE.Matrix4().makeTranslation(s.cx, s.cy, 0).multiply(new THREE.Matrix4().makeScale(f, f, 1)).multiply(new THREE.Matrix4().makeTranslation(-Hh.cx, -Hh.cy, 0));
      if (!BW.matrix.equals(M)) { BW.matrix.copy(M); BW.matrixWorldNeedsUpdate = true; }
    }
    if (this.cam !== cam) { this.cam = cam; if (this.renderPass) this.renderPass.camera = cam; }
    const sig = cam.projectionMatrix.elements.join() + cam.position.toArray().join();
    if (sig !== this._camSig) { this._camSig = sig; return true; }
    return false;
  }
  // ------------------------------------------------------------------ đèn / bóng
  // chỉ đèn của scene (Spot + Point, cùng hệ số → đúng tỉ lệ W như Blender), World đen như file; Spot đổ bóng
  _applyLights(fill = null) {
    const P = SU.uLPos.value, Cc = SU.uLCol.value; let i = 0;
    const ls = this.lights.slice().sort((a, b) => (b.isSpotLight ? 1 : 0) - (a.isSpotLight ? 1 : 0));   // đèn chính (Spot) ở ô 0 → có bóng đổ
    for (const l of ls) { if (i > 1) break; l.getWorldPosition(P[i]); const k = 1 / 4000; Cc[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * k); i++; }
    const KP = window.__pbKey || this.keyPos; if (KP) P[0].fromArray(KP);
    SU.uKeyIdx.value = 0;
    { // đèn anime: hướng từ đầu nhân vật tới đèn chính
      const h = new THREE.Vector3(-0.07, 0.95, 2.95), d = P[0].clone().sub(h).normalize(); const A = SU.uAKey.value; A.set(d.x, d.y, d.z, window.__pbAnime != null ? window.__pbAnime : (this.animeK != null ? this.animeK : 0.6)); }
    for (; i < 3; i++) Cc[i].set(0, 0, 0);
    this._fill = fill;
    const key = ls[0];
    if (key) { const p = new THREE.Vector3(); key.getWorldPosition(p); if (KP) p.fromArray(KP); SU.uKeyDir.value.copy(p).sub(new THREE.Vector3(0, 1, 3)).normalize(); }
    // hiệu chỉnh: mặt nhìn thẳng camera ở ngang đầu nhân vật ~ sáng gần đủ (như ảnh mẫu Material Preview)
    const head = new THREE.Vector3(-0.3, 1.05, 3.1), n = (this.cams.UnrollCam ? this.cams.UnrollCam.pos : new THREE.Vector3(-0.28, 1.1, 6.37)).clone().sub(head).normalize();
    let s = SU.uLAmb.value * (0.62 + 0.38 * n.y); for (let j = 0; j < 3; j++) { const d = P[j].clone().sub(head), r2 = Math.max(d.lengthSq(), 0.05); s += Math.max(n.dot(d.normalize()), 0) * (0.2126 * Cc[j].x + 0.7152 * Cc[j].y + 0.0722 * Cc[j].z) / r2; }
    SU.uCapGain.value = (window.__pbGain || 1.6) / Math.max(s, 1e-3);   // ~ mức Shader to RGB của EEVEE dưới Spot 14481 W (mặt chính diện sáng gần trọn)
    // bóng đổ: camera đặt tại đèn chính, nhìn vào nhân vật
    if (key) { const kp = new THREE.Vector3(); key.getWorldPosition(kp); if (KP) kp.fromArray(KP); this._shCam.position.copy(kp); this._shCam.lookAt(-0.3, 0.75, 3.0); this._shCam.updateMatrixWorld(true);
      SU.uShMat.value.multiplyMatrices(this._shCam.projectionMatrix, this._shCam.matrixWorldInverse); }
  }
  // AO màn hình (thay cho node Ambient Occlusion của EEVEE): độ sâu + pháp tuyến của nhân vật → che khuất trong bán kính ~0.35 m
  _renderAO(cam = this.cam, w = null, h = null) {
    if (!this.aoOn) { SU.uAOOn.value = 0; return; }
    const R = this.renderer, sz = R.getDrawingBufferSize(new THREE.Vector2());
    const W = Math.max(2, Math.round((w || sz.x) * 0.5)), H = Math.max(2, Math.round((h || sz.y) * 0.5));
    if (!this._aoN || this._aoN.width !== W || this._aoN.height !== H) {
      this._aoN && this._aoN.dispose(); this._aoT && this._aoT.dispose();
      this._aoN = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType, depthTexture: new THREE.DepthTexture(W, H, THREE.UnsignedIntType)});
      this._aoT = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType});
      this._aoB && this._aoB.dispose(); this._aoB = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType});
      this._blurMat = this._blurMat || new THREE.ShaderMaterial({uniforms: {tA: {value: null}, tD: {value: null}, uTx: {value: new THREE.Vector2()}},
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
        fragmentShader: 'uniform sampler2D tA,tD;uniform vec2 uTx;varying vec2 vUv;void main(){float d0=texture2D(tD,vUv).r;float s=0.0,w=0.0;for(int j=-3;j<=3;j++)for(int i=-3;i<=3;i++){vec2 o=vec2(i,j)*uTx*1.5;float d=texture2D(tD,vUv+o).r;float k=exp(-abs(d-d0)*4000.0);s+=texture2D(tA,vUv+o).r*k;w+=k;}float o=1.0-s/max(w,1e-4);o=smoothstep(0.14,0.7,o);gl_FragColor=vec4(vec3(1.0-o),1.0);}',
        depthTest: false, depthWrite: false});
      this._aoMat = this._aoMat || new THREE.ShaderMaterial({uniforms: {tN: {value: null}, tD: {value: null}, uP: {value: new THREE.Matrix4()}, uPi: {value: new THREE.Matrix4()}, uR: {value: 0.35}},
        vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
        fragmentShader: `uniform sampler2D tN,tD;uniform mat4 uP,uPi;uniform float uR;varying vec2 vUv;
          vec3 vp(vec2 uv){float d=texture2D(tD,uv).r;vec4 c=vec4(uv*2.0-1.0,d*2.0-1.0,1.0);vec4 v=uPi*c;return v.xyz/v.w;}
          float h1(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
          void main(){float d=texture2D(tD,vUv).r;if(d>=1.0){gl_FragColor=vec4(1.0);return;}
            vec3 N=normalize(texture2D(tN,vUv).xyz*2.0-1.0);vec3 P=vp(vUv)+N*0.012;float occ=0.0;vec2 ip=mod(floor(gl_FragCoord.xy),4.0);float a0=(ip.x*4.0+ip.y)/16.0*6.2831;
            vec3 T=normalize(cross(N,abs(N.y)<0.9?vec3(0,1,0):vec3(1,0,0))),B=cross(N,T);
            for(int i=0;i<16;i++){float fi=float(i);float r=uR*(0.15+0.85*fract(fi*0.618+fract(fi*0.7548+(ip.x+ip.y*4.0)*0.0625)));float a=a0+fi*2.399;float z=fract(fi*0.37+0.13);
              vec3 dir=normalize(T*cos(a)*sqrt(1.0-z*z)+B*sin(a)*sqrt(1.0-z*z)+N*z);vec3 S=P+dir*r;vec4 c=uP*vec4(S,1.0);vec2 su=c.xy/c.w*0.5+0.5;
              if(su.x<0.0||su.y<0.0||su.x>1.0||su.y>1.0)continue;float sd=vp(su).z;float rc=smoothstep(0.0,1.0,uR/abs(P.z-sd));occ+=(sd>=S.z+0.03?1.0:0.0)*rc;}
            gl_FragColor=vec4(vec3(1.0-occ/16.0),1.0);}`, depthTest: false, depthWrite: false});
      this._aoQuad = this._aoQuad || new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this._aoMat);
      this._aoScene = this._aoScene || new THREE.Scene(); this._aoScene.add(this._aoQuad);
      this._aoCam = this._aoCam || new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
      this._nMat = this._nMat || new THREE.MeshNormalMaterial({side: THREE.DoubleSide});
    }
    const hide = this._bgNodes(), vis = hide.map(o => o.visible);
    hide.forEach(o => { o.visible = false; });
    const back = this._auxSwap('n', this._nMat);
    const bg = R.getClearColor(new THREE.Color()), ba = R.getClearAlpha(); R.setClearColor(0x8080ff, 1);
    R.setRenderTarget(this._aoN); R.clear(); R.render(this.scene, cam);
    back(); hide.forEach((o, i) => { o.visible = vis[i]; }); R.setClearColor(bg, ba);
    const u = this._aoMat.uniforms; u.tN.value = this._aoN.texture; u.tD.value = this._aoN.depthTexture; u.uP.value.copy(cam.projectionMatrix); u.uPi.value.copy(cam.projectionMatrixInverse);
    R.setRenderTarget(this._aoT); R.render(this._aoScene, this._aoCam);
    this._aoQuad.material = this._blurMat; const bu = this._blurMat.uniforms; bu.tA.value = this._aoT.texture; bu.tD.value = this._aoN.depthTexture; bu.uTx.value.set(1 / W, 1 / H);
    R.setRenderTarget(this._aoB); R.render(this._aoScene, this._aoCam); R.setRenderTarget(null); this._aoQuad.material = this._aoMat;
    SU.uAOTex.value = this._aoB.texture; SU.uAOOn.value = this.aoOn ? 1 : 0; SU.uRes.value.set(w || sz.x, h || sz.y);
  }
  // pass phụ (normal cho AO, độ sâu cho bóng): mesh skin DQ phải biến dạng Y HỆT lúc vẽ (DQ + 16 influence + shape key).
  // overrideMaterial chung (MeshNormal / MeshDepth) skin LBS 4 influence → cape / cổ áo lông lệch hình ở pass phụ → bóng tự đổ + AO nát bậc thang.
  _dnUpdate() { deformNormals(); }
  // nhịp chuyển cảnh: nhoè toả tâm + loé sáng nhẹ, lên nhanh xuống chậm (đổi chế độ / rèm / dáng)
  pulse(k = 1, D = 420) {
    const U = this.anime && this.anime.uniforms.uTr; if (!U || window.__pbNoPulse) return;
    const t0 = performance.now(); this._pulseId = (this._pulseId || 0) + 1; const id = this._pulseId;
    const f = () => { if (id !== this._pulseId) return; const x = Math.min(1, (performance.now() - t0) / D);
      U.value = k * (x < 0.25 ? x / 0.25 : Math.pow(1 - (x - 0.25) / 0.75, 2)); this._dirty = Math.max(this._dirty, 1); if (x < 1) requestAnimationFrame(f); else U.value = 0; };
    requestAnimationFrame(f);
  }
  _fxIn(D = 700) {
    const U = this.anime && this.anime.uniforms.uFx; if (!U || U.value >= 1) return;
    const v0 = U.value, t0 = performance.now();
    const f = () => { const k = Math.min(1, (performance.now() - t0) / D); U.value = v0 + (1 - v0) * k * k * (3 - 2 * k); this._dirty = Math.max(this._dirty, 1); if (k < 1) requestAnimationFrame(f); };
    requestAnimationFrame(f);
  }
  // motion blur camera: ánh xạ affine NDC khung này → khung trước trên mặt phẳng lấy nét (tâm nhân vật) → shader nhoè theo vận tốc mỗi pixel
  _motionBlur() {
    const A = this.anime; if (!A || !A.enabled) return;
    const cam = this.cam; cam.updateMatrixWorld(); const vp = new THREE.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
    const prev = this._vpPrev; this._vpPrev = vp.clone();
    const U = A.uniforms; U.uMBOn.value = 0; if (!prev || window.__pbNoMB) return;
    const inv = vp.clone().invert(), z = new THREE.Vector3(-0.25, 0.8, 3.0).applyMatrix4(vp).z;
    const P = [[0, 0], [1, 0], [0, 1]].map(([x, y]) => new THREE.Vector3(x, y, z).applyMatrix4(inv).applyMatrix4(prev));
    const M = U.uMBA.value; M.set(P[1].x - P[0].x, P[2].x - P[0].x, P[0].x, P[1].y - P[0].y, P[2].y - P[0].y, P[0].y, 0, 0, 1);
    // độ dời lớn nhất ở góc khung; quá nhỏ = đứng yên, quá lớn = cắt cảnh (không blur)
    let mx = 0; for (const [x, y] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) { const q = new THREE.Vector3(x, y, 1).applyMatrix3(M); mx = Math.max(mx, Math.hypot(q.x - x, q.y - y)); }
    if (mx > 0.004 && mx < 0.6) { U.uMBOn.value = 1; this._dirty = Math.max(this._dirty, 1); }
  }
  // tâm đầu (cho pháp tuyến cầu của mặt): tâm khối mặt lúc bind, gắn theo xương đầu
  _animeHead() {
    if (!this._animeFace || !this._animeFace.length) return;
    if (!this._aHead) { this._aHead = {};
      for (const [g, who, isFace] of this._animeFace) { if (!isFace || this._aHead[who]) continue; const c = this.chars[who]; if (!c || !c.head) continue;
        let mesh = null; c.root.traverse(o => { if (!mesh && o.isSkinnedMesh && o.material === g) mesh = o; });
        if (!mesh) continue; mesh.geometry.computeBoundingBox(); const ctr = mesh.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(mesh.bindMatrix);
        const hi = mesh.skeleton.bones.indexOf(c.head); if (hi < 0) continue;
        this._aHead[who] = {bone: c.head, off: ctr.applyMatrix4(mesh.skeleton.boneInverses[hi])}; } }
    for (const [g, who] of this._animeFace) { const h = this._aHead[who]; if (!h) continue; h.bone.updateWorldMatrix(true, false); g.uniforms.uAHead.value.copy(h.off).applyMatrix4(h.bone.matrixWorld); }
  }

  _auxSwap(kind, generic) {
    const sw = [];
    this.scene.traverse(o => {
      if (!o.isMesh || !o.material || Array.isArray(o.material)) return;
      const m = o.material; let a = generic;
      // decal miệng (quad trong suốt): không vào pass normal / depth / bóng → không có quầng AO hay vệt bóng quanh miệng
      if (o.userData.noAux) { sw.push(o, m); o.material = (this._noneMat ||= new THREE.MeshBasicMaterial({visible: false})); return; }
      if (m.defines && m.defines.HANA_DQ) {
        const k = 'aux_' + kind; a = m.userData[k];
        if (!a) a = m.userData[k] = new THREE.ShaderMaterial({name: m.name + '_' + kind, uniforms: m.uniforms, vertexShader: m.vertexShader, defines: {...m.defines}, side: THREE.DoubleSide,
          fragmentShader: kind === 'n' ? 'varying vec3 vWN;\nvoid main(){ vec3 n = normalize( ( viewMatrix * vec4( vWN, 0.0 ) ).xyz ); if ( !gl_FrontFacing ) n = -n; gl_FragColor = vec4( n * 0.5 + 0.5, 1.0 ); }'
            : 'void main(){ gl_FragColor = vec4( 1.0 ); }'});
      }
      sw.push(o, m); o.material = a;
    });
    return () => { for (let i = 0; i < sw.length; i += 2) sw[i].material = sw[i + 1]; };
  }

  _renderShadow() {
    const R = this.renderer, hide = this._bgNodes(), vis = hide.map(o => o.visible);
    hide.forEach(o => { o.visible = false; });
    // khung bóng ôm sát nhân vật đang hiện → mỗi texel bóng nhỏ, hết vỡ khối
    { const bb = new THREE.Box3(); for (const k of this.who) bb.expandByObject(this.chars[k].root);
      if (!bb.isEmpty()) { const sp = bb.getBoundingSphere(new THREE.Sphere()), c = this._shCam, d = c.position.distanceTo(sp.center);
        c.lookAt(sp.center); c.fov = THREE.MathUtils.radToDeg(2 * Math.asin(Math.min(0.99, sp.radius * 1.08 / d))); c.near = Math.max(0.1, d - sp.radius * 1.5); c.far = d + sp.radius * 1.5; c.updateProjectionMatrix(); } }
    this._shCam.updateMatrixWorld(true); SU.uShMat.value.multiplyMatrices(this._shCam.projectionMatrix, this._shCam.matrixWorldInverse);
    const back = this._auxSwap('d', this._depthMat);
    R.setRenderTarget(this._shRT); R.clear(); R.render(this.scene, this._shCam); R.setRenderTarget(null);
    back(); hide.forEach((o, i) => { o.visible = vis[i]; });
    SU.uShMap.value = this._shRT.depthTexture; SU.uShOn.value = 1;
  }

  // ------------------------------------------------------------------ chụp: 1 khổ 16:9, đúng khung camera đang ngắm (kể cả zoom)
  capture(pxW = 1600, scale = 1) {
    const R = this.renderer, w = Math.round(pxW * scale), h = Math.round(w / SHOT_ASPECT);
    const pr = R.getPixelRatio(), sz = R.getSize(new THREE.Vector2());
    R.setPixelRatio(1); R.setSize(w, h, false); if (this.composer) { this.composer.setPixelRatio(1); this.composer.setSize(w, h); }
    this._applyCam(w, h, 1, SHOT_ASPECT);
    const trv = this.anime ? this.anime.uniforms.uTr.value : 0; if (this.anime) { this.anime.uniforms.uMBOn.value = 0; this.anime.uniforms.uTr.value = 0; }   // ảnh chụp: không blur / loé
    this._follow(); this.scene.updateMatrixWorld(true); for (const sk of this.dqSk) { sk.update(); dqTexture(sk); } deformNormals(); this._renderShadow(); this._renderAO(this.cam, w, h);
    if (this.composer) this.composer.render(); else R.render(this.scene, this.cam);
    if (this.anime) this.anime.uniforms.uTr.value = trv;
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(R.domElement, 0, 0, w, h);
    R.setPixelRatio(pr); R.setSize(sz.x, sz.y, false); if (this.composer) { this.composer.setPixelRatio(pr); this.composer.setSize(sz.x, sz.y); }
    this._camSig = null; this._dirty = 2;
    return cv;
  }

  // ------------------------------------------------------------------ vòng lặp
  // biên dịch shader lúc màn hình tải — CHỈ phần cần cho cảnh đầu (nhân vật + nền của chế độ đang vào), chỉ cho RT của composer.
  // Không biên dịch trong lúc cảnh đang chạy: trên D3D11 việc đó gây khựng / tụt khung nặng.
  async warm(mode = 'concept', onProgress = () => {}) {
    const ks = ['chars', mode === 'photobooth' ? 'curtain' : 'paper'];
    for (let i = 0; i < ks.length; i++) { onProgress(i / ks.length); await this.warmGroup(ks[i]); }
    this._prebind();
    onProgress(1);
    try { this._renderShadow(); if (this.composer) this.composer.render(); } catch (e) { console.warn('[studio] warm frame', e); }
    // vẽ thử 1 khung CÓ nhân vật (bóng + AO + hình chính) ngoài màn hình: GPU / driver chỉ thật sự dựng shader ở lần vẽ đầu
    // → không để lần vẽ đầu rơi vào lúc intro (trước đây khựng vài giây sau khi giấy cuộn xong)
    try {
      const roots = Object.values(this.chars).map(c => c.root).filter(Boolean), vis = roots.map(r => r.visible);
      roots.forEach(r => { r.visible = true; }); this.scene.updateMatrixWorld(true);
      for (const sk of this.dqSk) { sk.update(); dqTexture(sk); }
      this._renderShadow(); this._renderAO(); if (this.composer) this.composer.render();
      roots.forEach((r, i) => { r.visible = vis[i]; }); this._dirty = 2; this._shDirty = true;
    } catch (e) { console.warn('[studio] warm chars frame', e); }
  }
  // gắn sẵn binding của mọi clip gom (PropertyBinding tìm node theo tên trên cả cây ~750 node × ~700 kênh / clip):
  // làm 1 lần lúc chuẩn bị thay vì ở lần bấm dáng đầu tiên (khựng 30–80 ms mỗi dáng lần đầu)
  _prebind() {
    if (this._prebound || this.anim.cur) return; this._prebound = true;
    const acts = []; for (const g of Object.values(this.flow.groups)) { const c = this.clips.get(g.clip); if (!c) continue; const a = this.mixer.clipAction(c); a.setEffectiveWeight(0); a.play(); acts.push(a); }
    this.mixer.update(0); for (const a of acts) { a.stop(); a.setEffectiveWeight(1); }
    this.mixer.update(0);
  }
  warmChars() { return this.warmGroup('chars'); }
  warmGroup(k) {
    this._warmP = this._warmP || {};
    const get = {chars: () => [...Object.values(this.chars).map(c => c.root), ...Object.values(this.assets || {}).flat(), ...this.fx, ...this.drops].filter(Boolean),
      paper: () => this.layers.map(l => l.node), curtain: () => [this.curtain]}[k];
    return (this._warmP[k] ||= this._compile(get()));
  }
  async _compile(nodes) {
    const keep = [];
    const vis = o => { keep.push([o, o.visible]); o.visible = true; };
    // chỉ bật đúng nhóm cần biên dịch; ẩn các nhóm khác để không biên dịch thừa
    const all = [...Object.values(this.chars).map(c => c.root), ...this.layers.map(l => l.node), this.curtain, ...Object.values(this.assets || {}).flat(), ...this.fx, ...this.drops].filter(Boolean);
    all.filter(o => !nodes.includes(o)).forEach(o => { keep.push([o, o.visible]); o.visible = false; });
    const helper = o => o.userData.engineHelper || o.userData.sourceHiddenInRender || /^LazyRig_(WGT_|EyeShapes)/.test(src(o)) || src(o) === 'MOUTH TARGET' || src(o) === 'CTRL_Rail';
    nodes.forEach(n => n.traverse(o => { if (!o.visible && !helper(o)) vis(o); }));
    this.scene.updateMatrixWorld(true);
    const R = this.renderer, prevRT = R.getRenderTarget();
    let p = null;
    try { R.setRenderTarget(this.composer ? this.composer.readBuffer : null); p = R.compileAsync ? R.compileAsync(this.scene, this.cam) : (R.compile(this.scene, this.cam), null); }
    catch (e) { console.warn('[studio] compile', e); }
    // biến thể pass phụ (normal cho AO, độ sâu cho bóng) của mesh DQ: không biên dịch sẵn → lần đầu nhân vật hiện khựng vài giây
    const ps = [p];
    this._nMat = this._nMat || new THREE.MeshNormalMaterial({side: THREE.DoubleSide});
    for (const [k, gm] of [['n', this._nMat], ['d', this._depthMat]]) {
      if (!gm) continue; const back = this._auxSwap(k, gm);
      try { ps.push(R.compileAsync ? R.compileAsync(this.scene, this.cam) : (R.compile(this.scene, this.cam), null)); } catch (e) { console.warn('[studio] compile aux', e); }
      back();
    }
    p = Promise.all(ps.filter(Boolean));
    R.setRenderTarget(prevRT);
    keep.reverse().forEach(([o, v]) => { o.visible = v; });   // khôi phục ngay (lệnh biên dịch đã gửi xong) → không lộ ra màn hình
    if (p) { try { await p; } catch (e) {} }
  }

  start() {
    if (this._raf) return;
    document.body.appendChild(this.layer);
    this.resize();
    this._raf = tick((dt, t) => this.frame(dt, t));
  }
  stop() { if (this._raf) { this._raf(); this._raf = null; } this.layer.remove(); for (const l of this.layers) this._pauseLayer(l); }
  resize() {
    const W = innerWidth, H = innerHeight;
    this.renderer.setSize(W, H); if (this.composer) { this.composer.setSize(W, H); }
    this._camSig = null; this._dirty = 2;
  }
  // ------------------------------------------------------------------ mặt (LazyRig runtime) + chớp ngẫu nhiên
  // Chớp ngẫu nhiên CHỈ khi không còn clip nào đang chạy (intro / chạy vào / pose — clip gom đều hết duration).
  // Trong lúc clip chạy: chớp do bạn key trong clip, không chen vào.
  _updateFace(dt) {
    const F = this.face; if (!F) return;
    const t = this._ft += dt;
    const authored = this.mixer._actions.some(a => a.isRunning() && a.getEffectiveWeight() > 0);
    const blinkAt = x => { const k = (t - x) / 0.16; return k < 0 || k > 1 ? 0 : k < 0.4 ? k / 0.4 : k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45; };
    for (const k of ['BIN', 'VY']) {
      const p = F.parts[k], c = p.rnd;
      if (authored) { c.t0 = -9; c.next = Math.max(c.next, t + 1.2 + Math.random() * 2); }
      else if (t >= c.next) { c.t0 = t; c.dbl = Math.random() < 0.18; c.next = t + 2.2 + Math.random() * 3.5; }
      const r = Math.max(blinkAt(c.t0), c.dbl ? blinkAt(c.t0 + 0.24) : 0);
      // giá trị Blink do clip đặt (nếu không clip nào ghi slider thì giữ base cũ, không dính giá trị mình đã ghi)
      const cur = p.slider.position.x - p.blinkRest; if (cur !== c.w) c.base = cur;
      const X = this.expr && this.expr[k]; if (X) X.update(dt);
      c.w = Math.min(1, Math.max(c.base || 0, r, X ? X.eyeBase() : 0)); F.setBlink(k, c.w); c.w = p.slider.position.x - p.blinkRest;
    }
    // miệng theo Action custom property (LazyRig_Data) của nhóm đang phát, cùng đồng hồ với clip gom
    const cur = this.anim.cur;
    if (cur && cur.groups) for (const g of cur.groups) for (const m of g.mouth) { try { F.applyMouthAction(m.c, m.a, Math.max(0, g.act.time - m.o)); } catch (e) {} }
    if (this.expr) for (const k of ['BIN', 'VY']) this.expr[k].applyMouth();
  }
  // biểu cảm người chơi chọn (giữ qua các dáng) · who: 'bin' | 'vy'
  setEmote(who, id) { const X = this.expr && this.expr[who.toUpperCase()]; if (!X) return; X.set(id, 0.22); if (id !== 'pose') this.pulse(0.18, 220); this._dirty = 2; }
  emote(who) { const X = this.expr && this.expr[who.toUpperCase()]; return X ? X.id : 'pose'; }
  _follow() {
    this._animeHead();
    { const c = this.chars.bin; if (this.heartFollow && c && c.root && c.rootDef) this.heartFollow.position.copy(c.root.position).sub(c.rootDef); }
    const G = this.glassFit; if (!G) return;
    // kính đỏ: scale của node (action) quanh tâm kính, trước skin
    const k = G.red.scale.x / (G.redDef.x || 1), M = new THREE.Matrix4();
    if (Math.abs(k - 1) > 1e-4) M.makeTranslation(G.rc.x, G.rc.y, G.rc.z).multiply(new THREE.Matrix4().makeScale(k, k, k)).multiply(new THREE.Matrix4().makeTranslation(-G.rc.x, -G.rc.y, -G.rc.z));
    for (const m of G.redMeshes) { m.bindMatrix.copy(M); m.visible = k > 1e-3; }
    // kính đen: ma trận skin của xương đầu · dời về chỗ kính đỏ · scale của action
    if (G.hi >= 0 && G.bg.visible) {
      const b = G.sk.bones[G.hi]; b.updateWorldMatrix(true, false);
      const H = new THREE.Matrix4().multiplyMatrices(b.matrixWorld, G.sk.boneInverses[G.hi]);
      const s = G.bg.scale.x;
      G.bg.matrix.copy(H).multiply(new THREE.Matrix4().makeTranslation(G.t0.x, G.t0.y, G.t0.z)).multiply(new THREE.Matrix4().makeScale(s, s, s));
      if (G.bg.parent) G.bg.matrix.premultiply(new THREE.Matrix4().copy(G.bg.parent.matrixWorld).invert());
      G.bg.matrixWorldNeedsUpdate = true;
    }
  }
  _syncEyes() {
    for (const [a, b] of this.eyePairs) { const n = Math.min(a.morphTargetInfluences.length, b.morphTargetInfluences.length);
      for (let i = 0; i < n; i++) { const v = Math.max(a.morphTargetInfluences[i], b.morphTargetInfluences[i]); a.morphTargetInfluences[i] = b.morphTargetInfluences[i] = v; } }
  }

  // độ phân giải động: khi nhân vật áp sát camera (shader HANA phủ cả màn hình) fps tụt → hạ pixel ratio, khi nhẹ lại thì nâng dần
  _adapt(dt) {
    if (!(dt > 0) || dt > 0.25) return;
    this._ema = this._ema ? this._ema * 0.9 + dt * 0.1 : dt; this._adT = (this._adT || 0) + dt;
    // đổi độ phân giải = cấp phát lại RT MSAA (khựng 1 nhịp) → chỉ đổi khi chậm/nhanh kéo dài, tối đa 1 lần / 3 s, không dao động lên xuống
    if (this._adT < 3) return; this._adT = 0;
    const R = this.renderer, pr = R.getPixelRatio(); let np = pr;
    if (this._ema > 1 / 32 && pr > 0.6) np = Math.max(0.6, +(pr - 0.15).toFixed(2));
    else if (this._ema < 1 / 58 && pr < 1 && (this._adUp = (this._adUp || 0) + 1) >= 2) { np = Math.min(1, +(pr + 0.1).toFixed(2)); this._adUp = 0; }
    if (np !== pr && !window.__pbFixedRes) { R.setPixelRatio(np); if (this.composer) this.composer.setPixelRatio(np); this.resize(); }
  }
  // chỉ vẽ khi có gì đổi: nhân vật bước (24 fps), camera / khung ngắm đổi, giấy đang cuộn, video có khung mới, mờ chuyển video…
  // (trước đây vẽ lại toàn bộ HANA + bloom ở mọi khung màn hình, kể cả 120–144 Hz, dù hình không đổi)
  frame(dt, t) {
    if (!document.hidden) this._adapt(dt);   // tab ẩn chạy 10 nhịp/giây: không phải máy yếu → đừng hạ chất lượng
    dt *= window.__pbTimeScale || 1;
    SU.uTime.value = t;
    dt = Math.max(0, dt || 0); this._acc = Math.max(0, this._acc || 0) + dt; let cdt = 0;
    // nhân vật bước đúng fps của file Blender (30): mỗi lần vẽ = 1 frame của timeline như khi play trong Blender
    // (trước đây 24 fps → lấy mẫu lệch nhịp với key 30 fps, frame bị nhảy cóc → giật)
    const FPS = (this.flow && this.flow.fps) || 30;
    if (this._acc >= 1 / FPS - 1e-4) { cdt = Math.max(1, Math.floor(this._acc * FPS + 1e-3)) / FPS; this._acc = Math.max(0, this._acc - cdt); }
    let draw = this._dirty > 0 || window.__pbAlwaysDraw;
    if (cdt > 0) {
      this.mixer.update(cdt);
      if (this._dropAct) { const on = this._dropAct.isRunning(); this._drop(on); if (!on && this._dropAct.time > 0) this._dropAct = null; }
      this._updateFace(cdt);
      try { this.face.update(); } catch (e) { if (!this._fe) { this._fe = 1; console.warn('[studio] face', e); } }
      this._syncEyes();
      if (this.who.length) { draw = true; this._shDirty = true; }
    }
    this._videoGuard();
    for (const l of this.layers) if (l.node.visible) {
      if (l.act && l.act.isRunning()) { l.mixer.update(dt); draw = true; }
      const v = l.vid.a.paused ? l.vid.b : l.vid.a;
      if (l.vf || (!v.requestVideoFrameCallback && !v.paused)) { l.vf = false; draw = true; }
    }
    // camera: chuyển cảnh + zoom mượt
    if (this.camT < 1) { this.camT = Math.min(1, this.camT + dt / this.camDur); draw = true; }
    if (Math.abs(this.zoom - this._zoom) > 1e-4) { this._zoom += (this.zoom - this._zoom) * Math.min(1, dt * 10); draw = true; } else this._zoom = this.zoom;
    if (this._applyCam()) draw = true;
    if (this.glitter && this.mode === 'photobooth' && this.curtain && this.curtain.visible) { const n = performance.now(); if (n - (this._glitT || 0) > 1000 / 24) { this._glitT = n; draw = true; } }   // kim tuyến nhấp nháy
    if (!draw) return;
    // tab ẩn: hoạt ảnh / trình tự vẫn chạy, KHÔNG vẽ (trừ lúc đang ghi clip) → không tốn GPU; quay lại tab vẽ ngay khung đúng thời điểm
    if (document.hidden && !(this.onFrame && this.onFrame.rec && this.onFrame.rec())) { this._dirty = Math.max(this._dirty, 1); if (cdt > 0) this._shDirty = this._dqDirty = true; return; }
    // trần 60 lần vẽ / giây: màn 120–144 Hz không vẽ lại toàn bộ HANA + bóng + MSAA mỗi khung (GPU quá tải → tụt khung, giật khi nhân vật sát camera)
    const now = performance.now();
    if (this._lastDraw && now - this._lastDraw < 1000 / 62 && !window.__pbAlwaysDraw) { this._dirty = Math.max(this._dirty, 1); if (cdt > 0) this._shDirty = this._dqDirty = true; return; }
    this._lastDraw = now;
    if (this._dirty > 0) this._dirty--;
    this._motionBlur();
    this._follow();
    this.scene.updateMatrixWorld(true);
    if (cdt > 0 || !this._dqInit || this._dqDirty) { this._dqInit = true; this._dqDirty = false; for (const sk of this.dqSk) { const ow = sk.userData.owner; if (ow && !ow.visible) continue; sk.update(); dqTexture(sk); } deformNormalsAsync(); }
    if (this._shDirty) { this._shDirty = false; this._renderShadow(); }
    this._renderAO();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.cam);
    if (this.onFrame) try { this.onFrame(this.renderer.domElement); } catch (e) {}   // recap photobooth: lấy khung ngay sau khi vẽ
  }
}
