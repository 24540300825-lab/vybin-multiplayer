// STUDIO PHOTOBOOTH — scene riêng (renderer riêng, phủ lên game), dựng từ file của bạn:
//   assets/photobooth/studio_chars.glb  (ROLL_PAPER_2_FULL_RIG: rig Bin rig.004 + Vy rig.003, clip, LazyRig + pose PTB_*)
//   assets/photobooth/studio_set.glb    (MAP1_CURTAIN_FULL: 'MAP 1' giấy cuộn CTRL_UnrollAction + 'CURTAIN' 8 biến thể rèm + Spot + UnrollCam)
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
import {graphMaterial, flatMaterial, SU, makeNoise3D, dqTexture} from './hana-char.js';
import {LazyRigThree} from './lazyrig-three.js';
import {BL_MATS} from './npr-graphs.js';

const BASE = 'assets/photobooth/';
export const MAPS = {
  woodland: {name: 'Woodland room', fill: {pos: [1.9, 0.9, 4.2], col: [1.0, 0.55, 0.25], k: 0.55}, grade: {lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1.0, 0.965, 0.78], sat: 1.0, rim: [1, 1, 1], rimK: 1}},
  emerald: {name: 'Emerald arch', fill: {pos: [-1.9, 0.9, 4.2], col: [1.0, 0.7, 0.35], k: 0.4}, grade: {lift: [0.006, 0.003, 0], gamma: [0.97, 0.98, 1], gain: [1.02, 0.95, 0.78], sat: 1.05, rim: [1, 0.9, 0.7], rimK: 1}},
  ginger: {name: 'Gingerbread room', fill: {pos: [1.8, 1.0, 4.2], col: [1.0, 0.6, 0.55], k: 0.45}, grade: {lift: [0.035, 0.012, 0.02], gamma: [0.98, 1, 1], gain: [1.0, 0.92, 0.86], sat: 1.05, rim: [1, 0.85, 0.85], rimK: 1}},
  winter: {name: 'Winter lounge', fill: {pos: [1.8, 1.4, 4.4], col: [0.6, 0.78, 1.0], k: 0.5}, grade: {lift: [0.025, 0.035, 0.055], gamma: [1, 1, 1.02], gain: [0.93, 0.98, 1.04], sat: 0.86, rim: [0.85, 0.95, 1.1], rimK: 1}},
};
// rèm: đúng 8 object trong collection CURTAIN của file (bật 1, ẩn 7 — không đổi transform)
export const CURTAINS = [
  {id: 'CREAMY', col: '#efe2c8', name: 'Creamy'},
  {id: 'CREAMY PINK - TINT', col: '#f2c9c4', name: 'Creamy pink'},
  {id: 'PINK', col: '#e59a9a', name: 'Pink'},
  {id: 'RED', col: '#a8242c', name: 'Red'},
  {id: 'YELLOW', col: '#e6c179', name: 'Yellow'},
  {id: 'PURPLE', col: '#a98cc8', name: 'Purple'},
  {id: 'TEAL', col: '#3f8078', name: 'Teal'},
  {id: 'COBAN', col: '#2c3a64', name: 'Coban'},
];
// clip đi kèm theo Animation Flow report (flow_groups) — clip không có trong GLB thì bỏ qua
const COMP = {
  INTRO: ['INTRO_FaceBoard_CHAR_GEO_Retopo_Object_2', 'INTRO_LazyRig_EyeTarget', 'INTRO_VY_GLASSES', 'geometry_0.001Action', 'mesh.034Action', 'Retopo_geometry_0.003Action'],
  INTRO_VY: ['INTRO_VY_FaceBoard_GEO_Retopo_Object_2.002', 'INTRO_VY_LazyRig_BrowRig_rig_003.001', 'INTRO_VY_LazyRig_EyeTarget_rig'],
  'RUNOUT ( SHOOTALONE)': ['RUNOUT ( SHOOTALONE)_FaceBoard_CHAR_GEO_Retopo_Object_2'],
  'VY_IN AGAIN': ['VY_IN AGAIN_FaceBoard_GEO_Retopo_Object_2.002'],
  'VY_RUN OUT': ['VY_RUN OUT_FaceBoard_GEO_Retopo_Object_2.002'],
  'VY_RUN OUT (SHOOTAGAIN)': ['VY_RUN OUT (SHOOTAGAIN)_FaceBoard_GEO_Retopo_Object_2.002', 'VY_RUN OUT (SHOOTAGAIN)_LazyRig_EyeTarget_rig'],
};
// vào / ra khung (đôi: intro lần đầu ở concept, còn lại RUNIN + VY_IN AGAIN; một mình: bản SHOOTALONE — kết thúc ở giữa khung, nhìn thẳng cam)
const RUN = {
  intro: {bin: 'INTRO', vy: 'INTRO_VY'},
  in2: {bin: 'RUNIN', vy: 'VY_IN AGAIN'}, out2: {bin: 'RUNOUT', vy: 'VY_RUN OUT'},
  in1: {bin: 'RUNIN ( SHOOTALONE).001', vy: 'VY_INAGAIN (SHOOTALONE)'}, out1: {bin: 'RUNOUT ( SHOOTALONE)', vy: 'VY_RUN OUT (SHOOTAGAIN)'},
};
const POSE = {
  CP: n => [`BIN_CP_${n}`, `VY_CP_${n}`, `BIN_CP_${n}_vyblink`, `BIN_CP_${n}_Vyeye`, `BIN_CP_${n}_binblink`, `Eye_CP_${n}`, `BIN_CP_${n}_LazyRig_EyeTarget`,
    ...(n === 3 ? ['HEART_CP_3'] : []), ...(n === 4 ? ['BEARD_3', 'TARGET_CP_3'] : []), ...(n === 6 ? ['HEART_CP_6', 'bin_eyebrow', 'BIN_CP_6_SphereKeys', 'BIN_CP_6_SphereKeys.001', 'Blink_CP6'] : [])],
  PTB_BIN: n => [`PTB_BIN_${n}`, ...(n === 11 ? ['Glass_PTB_11', 'BLACKGLASS_PTB_11'] : [])],
  PTB_VY: n => [`PTB_VY_${n}`, ...(n === 3 ? ['Heart_PTB_Vy_3'] : []), ...(n === 11 ? ['CAPE_11'] : [])],
};
const MOUTH_ACT = {1: 'BIN_CP_1_vy_exp', 2: 'BIN_CP_2_vy_exp', 3: 'BIN_CP_3_vy_exp', 4: 'BIN_CP_4_vy_exp', 5: 'BIN_CP_5_vy_exp', 6: 'vy_exp'};
const KEY = {bin: 'BIN', vy: 'VY'};
// HANA_NPR_Surface (nhóm G0: da/BLACK, G2: Material.013–016): ô uGI của 'Pattern A Enable' / 'Pattern B Enable' (thứ tự input của group trong report)
const NPR_PATTERN = {G0: [70, 83], G2: [70, 83]};
const EYE_MAT = 'EYE.003';   // vật liệu mắt dùng chung cho Bin + Vy (EYE.004 chỉ khác màu bóng)
// Blender: ảnh trong graph HANA → file trong hana/
const IMG_FILE = {'SKIN.002_tex': 'SKIN.002_tex.png', 'Material.013_tex': 'Material.013_tex.png'};

const src = o => (o.userData && (o.userData.sourceName || o.userData.sourceCollection)) || o.name;
const findSrc = (root, n) => { let f = null; root.traverse(o => { if (!f && src(o) === n) f = o; }); return f; };
function tick(fn) { let raf = 0, last = performance.now(); const loop = t => { raf = requestAnimationFrame(loop); const dt = Math.max(0, Math.min(0.1, (t - last) / 1000)); /* khung chậm (≥10 fps) vẫn đúng tốc độ thật, không slow-mo */ last = Math.max(last, t); fn(dt, t / 1000); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }
const getJSON = u => fetch(u).then(r => { if (!r.ok) throw new Error('Cannot load ' + u); return r.json(); });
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
    const R = this.renderer = new THREE.WebGLRenderer({antialias: true, alpha: false, powerPreference: 'high-performance'});
    R.domElement.addEventListener('webglcontextlost', e => { e.preventDefault(); this.lost = true; if (this.onLost) this.onLost(); });
    R.setPixelRatio(1);   // xem trực tiếp ở 1x cho nhẹ; ảnh chụp render riêng ở độ phân giải ô ảnh
    R.outputColorSpace = THREE.SRGBColorSpace; R.toneMapping = THREE.NoToneMapping;   // = View "Standard" của Blender
    R.setClearColor(0x000000, 1);
    this.layer.appendChild(R.domElement);
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(22.9, 16 / 9, 0.05, 200);
    this.baseFov = 22.9;
    this.view = {fov: 22.9, aspect: 16 / 9, rect: null};   // khung đang ngắm (passepartout)
    this.anim = {cur: null, state: 'none'};
    this.who = [];
    this.layers = []; this.bgTop = null;
    this._raf = null; this.aoOn = false;   // AO màn hình tắt (mảng loang ở khe tay–thân + thêm 1 lượt vẽ)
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
    const [C, S, lzData, lzCtrl, lzDrv, skW, skB] = await Promise.all([gl('studio_chars.glb'), gl('studio_set.glb'),
      getJSON(this.url(BASE + 'LazyRig_Data.json')), getJSON(this.url(BASE + 'LazyRig_Controls.json')), getJSON(this.url(BASE + 'LazyRig_ShapeDrivers.json')),
      getJSON(this.url(BASE + 'studio_weights.json')).catch(() => null), fetch(this.url(BASE + 'studio_weights.bin')).then(r => r.ok ? r.arrayBuffer() : null).catch(() => null)]);
    step();
    const root = this.root = C.scene;
    this.scene.add(root);
    // camera của file (UnrollCam 50 mm, 16:9)
    const uc = findSrc(S.scene, 'UnrollCam') || findSrc(root, 'UnrollCam');
    if (uc) { uc.updateMatrixWorld(true); const c = uc.isCamera ? uc : uc.children.find(o => o.isCamera); const s = c || uc;
      s.getWorldPosition(this.cam.position); s.getWorldQuaternion(this.cam.quaternion); if (c) this.baseFov = c.fov; }
    // helper của LazyRig / rail giấy: không render
    const helpers = o => { if (o.userData.engineHelper || o.userData.sourceHiddenInRender || (/^LazyRig_(WGT_|EyeShapes)/.test(src(o)) || src(o) === 'MOUTH TARGET')) o.visible = false; };
    root.traverse(helpers); S.scene.traverse(helpers);
    // đèn: LGT_Light (nhân vật) + Spot (set) → uniform capture (đèn three ẩn: shader tự tính)
    const lights = []; [root, S.scene].forEach(r => r.traverse(o => { if (o.isLight) lights.push(o); }));
    S.scene.updateMatrixWorld(true); lights.forEach(l => { l.updateMatrixWorld(true); l.visible = false; });
    this.lights = lights;
    // ---- vật liệu nhân vật: graph HANA theo report (PBR_X.N → HANA_X.N); LazyRig_* do runtime LazyRig lo
    const jobs = [];
    const applyGraph = (o, set) => {
      const m = o.material; if (!m || /^LazyRig_/.test(m.name)) return;
      let bn = hanaName(m.name.replace(/@.*$/, '')), def = BL_MATS[bn];
      if (def && !/^FX_/.test(bn)) {
        if (/^EYE\./.test(bn) && BL_MATS[EYE_MAT]) { bn = EYE_MAT; def = BL_MATS[bn]; }   // mắt Bin + Vy chung 1 vật liệu
        jobs.push(Promise.all(def.images.map(([, img]) => IMG_FILE[img] ? getTex(IMG_FILE[img]).then(t => [img, t]) : Promise.resolve([img, null]))).then(list => {
          const tx = Object.fromEntries(list); tx.eye = tx.eye || m.map || null;
          const g = graphMaterial(bn, tx); if (!g) return;
          if (set) g.uniforms.uNoGrade.value = 1;
          // bỏ hatch (Pattern A/B của HANA_NPR_Surface) trên vùng tối của da / tóc / mặt Bin, Vy
          if (!set && NPR_PATTERN[def.group]) for (const k of NPR_PATTERN[def.group]) g.uniforms.uGI.value[k].set(0, 0, 0, 0);   // grade màu chỉ cho nhân vật
          g.uniforms.uObjRand.value = Math.random(); o.material = g;
          const prev = o.onBeforeRender; o.onBeforeRender = (...a) => { g.uniforms.uModel.value.copy(o.matrixWorld); if (prev) prev.apply(o, a); };
        }));
        return;
      }
      const c = m.color ? [m.color.r, m.color.g, m.color.b] : [1, 1, 1];
      o.material = flatMaterial({tex: m.map || null, color: c, litMix: 0.5, transparent: !!m.transparent, alphaTest: m.alphaTest || 0, name: m.name});
    };
    root.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; applyGraph(o, false); });
    // ---- nhân vật
    this.chars = {
      bin: {root: findSrc(root, 'rig.004'), extra: ['black_mesh_black_0']},
      vy: {root: findSrc(root, 'rig.003'), extra: []},
    };
    this.mixer = new THREE.AnimationMixer(root);
    this.clips = new Map(C.animations.map(c => [c.name, c]));
    // VY_IN AGAIN (bản export): key ở frame 1 là Vy đứng GIỮA khung (frame 0 và 2 đều ở ngoài khung) → nháy 1 khung trước khi chạy vào.
    // Sửa dữ liệu: thay key frame 1 bằng nội suy giữa frame 0 và 2 cho mọi track của clip.
    for (const name of ['VY_IN AGAIN']) {
      const c = this.clips.get(name); if (!c) continue;
      for (const t of c.tracks) {
        const T = t.times, V = t.values, n = V.length / T.length, i = T.findIndex(x => Math.abs(x - 1 / 30) < 0.004);
        if (i < 1 || i + 1 >= T.length) continue;
        const k = (T[i] - T[i - 1]) / (T[i + 1] - T[i - 1]);
        for (let j = 0; j < n; j++) V[i * n + j] = V[(i - 1) * n + j] * (1 - k) + V[(i + 1) * n + j] * k;
        if (t.ValueTypeName === 'quaternion') { let l = 0; for (let j = 0; j < 4; j++) l += V[i * 4 + j] ** 2; l = Math.sqrt(l) || 1; for (let j = 0; j < 4; j++) V[i * 4 + j] /= l; }
      }
    }
    // "đủ kênh" = mọi track của clip thân (RUNIN / VY_IN AGAIN). Clip PTB_* cũ thiếu track (gốc rig…) → giữ giá trị hiện tại cho phần thiếu
    // props FX bay lên lúc Bin té (ghép từ bản cũ): chỉ hiện + chạy trong intro đôi
    this.fx = []; root.traverse(o => { if (/^FX_(Coin|Star|Ball)_/.test(src(o))) { this.fx.push(o); o.visible = false; } });
    this.fxClips = C.animations.filter(c => /^FX_/.test(c.name)).map(c => c.name);
    this.fullTracks = {bin: (this.clips.get('RUNIN') || {tracks: []}).tracks.map(t => t.name), vy: (this.clips.get('VY_IN AGAIN') || {tracks: []}).tracks.map(t => t.name)};
    // trái tim (HEART_CP_3/6, Heart_PTB_Vy_3): luôn hiện trước tay — vẽ sau cùng trên nền depth đã xoá (chỉ lượt vẽ chính)
    const heart = this.heart = findSrc(root, 'Cube_Material_0_Rig');
    // trái tim chỉ hiện khi clip đang phát có điều khiển nó (HEART_CP_3 / HEART_CP_6); ở vị trí mặc định nó nằm ngay mũi Vy
    { const hn = new Set(); if (heart) heart.traverse(o => hn.add(o.name)); hn.add('root');
      this.heartClips = new Set(C.animations.filter(c => /heart/i.test(c.name) || c.tracks.some(t => hn.has(t.name.split('.')[0]) && t.name.split('.')[0] !== 'root')).map(c => c.name)); }
    if (heart) heart.traverse(o => {
      if (!o.isMesh) return;
      o.renderOrder = 1e6; (Array.isArray(o.material) ? o.material : [o.material]).forEach(m => { m.transparent = true; m.depthWrite = true; });
      const prev = o.onBeforeRender;
      o.onBeforeRender = (r, sc, cam, ...a) => { if (prev) prev.call(o, r, sc, cam, ...a); if (cam === this.cam && this._hClr !== r.info.render.frame) { this._hClr = r.info.render.frame; r.clearDepth(); } };
    });
    // giọt nước của Vy (Cube.002 trên armature Cube.002_Rig): chỉ chạy clip in/out Cube.002_RigAction trong intro đôi
    // (action frame 190–224 của timeline intro → bắt đầu 6.3 s), out xong là tắt hẳn; mọi clip khác: ẩn
    this.drops = [findSrc(root, 'Cube.002_Rig')].filter(Boolean);
    this._drop(false);
    // ---- mặt: runtime LazyRig (mắt nhìn EyeTarget, chớp qua FaceBoard Blink, atlas + pin miệng, lông mày)
    this.face = new LazyRigThree(root, lzData, lzCtrl, lzDrv);
    for (const k of ['BIN', 'VY']) { const p = this.face.parts[k]; p.rnd = {next: 1.5 + Math.random() * 2, t0: -9, dbl: false}; }
    this._ft = 0;
    // mắt: 2 quả cầu chạy chung shape key (clip có thể chỉ key 1 bên, vd BIN_CP_6_SphereKeys)
    this.eyePairs = [['Sphere', 'Sphere.001'], ['Sphere.002', 'Sphere.003']].map(p => p.map(n => { const o = findSrc(root, n); let m = null; if (o) o.traverse(x => { if (!m && x.isMesh && x.morphTargetInfluences) m = x; }); return m; }).filter(Boolean)).filter(p => p.length === 2);
    // ---- bối cảnh concept: 2 lớp giấy 'MAP 1' xen kẽ (lớp mới cuộn ra đè lên lớp cũ đang chạy idle)
    const map1 = findSrc(S.scene, 'MAP 1'), unroll = S.animations.find(a => a.name === 'CTRL_UnrollAction') || S.animations[0];
    if (map1) { map1.parent.remove(map1); const copies = [map1, map1.clone(true)]; for (const n of copies) this.layers.push(this._makeLayer(n, unroll)); }
    // ---- rèm (photobooth): giữ nguyên vị trí mặc định trong file, chỉ bật/tắt biến thể
    this.curtain = findSrc(S.scene, 'CURTAIN'); this.scene.add(this.curtain); this.curtain.visible = false;
    this.curtainVariants = {};
    this.curtain.traverse(o => {
      if (o.isMesh) { o.frustumCulled = false; applyGraph(o, true); }
      if (o.parent === this.curtain && CURTAINS.some(c => c.id === src(o))) this.curtainVariants[src(o)] = o;
    });
    await Promise.all(jobs); step();
    // skinning Preserve Volume (DQ kiểu Blender) cho mọi mesh skin của nhân vật — LBS thường làm cổ áo lông / cape của Vy bị lẹm, răng cưa
    // + trọng số skin ĐẦY ĐỦ lấy thẳng từ .blend (studio_weights.*, tools/photobooth/weights.py): glTF cắt còn 4 influence/đỉnh,
    //   cape / cổ áo lông của Vy có đỉnh tới 14 xương → mất tới 40% trọng số → lẹm, răng cưa khi gập. Chỉ mesh bật Preserve Volume mới dùng DQ.
    this.dqSk = new Set(); const skByKey = new Map();
    const useDQ = !(window.__pbLBS || /[?&]pblbs/.test(location.search));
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
      // mỗi SkinnedMesh có Skeleton riêng nhưng chung bộ xương của skin → gộp: tính DQ 1 lần / bộ xương (trước đây ~37 lần/khung → game lag)
      const key = o.skeleton.bones.map(b => b.id).join(',');
      let sk = skByKey.get(key); if (!sk) { sk = o.skeleton; skByKey.set(key, sk); this.dqSk.add(sk); sk.userData = sk.userData || {}; sk.userData.owner = this.chars.bin.root && (() => { let r = o; while (r && r !== this.chars.bin.root && r !== this.chars.vy.root) r = r.parent; return r; })(); }
      const m = o.material; m.defines = {...(m.defines || {}), HANA_DQ: 1, HANA_SKIN_K: 4}; m.uniforms.uDQTex = {value: dqTexture(sk)}; m.needsUpdate = true;
    });
    this._shRT = new THREE.WebGLRenderTarget(2048, 2048, {depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType)});
    this._shCam = new THREE.PerspectiveCamera(18, 1, 2, 20);
    this._depthMat = new THREE.MeshDepthMaterial({side: THREE.DoubleSide});
    this._applyLights(MAPS.woodland.fill);
    this.setChars([]);
    // hậu kỳ dùng chung cho cả khung (nền video + nhân vật): glare / bloom nhẹ
    // render target MSAA 4x: vẽ qua composer thì antialias của canvas không còn tác dụng
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, {type: THREE.HalfFloatType, samples: 4}));
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.16, 0.45, 0.93);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.ready = true;
    step();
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
        const d = BL_MATS.Paper_Mat; let src = d.inline;
        const m1 = src.match(/vec4 (t\d+) = mix\(t\d+,(t\d+),clamp\(bBack,0\.0,1\.0\)\);/); let r = m1 ? m1[2] : null;
        const m2 = r && src.match(new RegExp('vec4 ' + r + ' = mix\\(vec4\\(0\\.0\\),(t\\d+),')); if (m2) r = m2[1];
        if (r) src = src.replace(/return t\d+;\s*}\s*$/, 'return vec4(' + r + '.rgb, 1.0);\n}');
        BL_MATS.Paper_Mat__paper = {...d, inline: src};
      }
      const g = graphMaterial(BL_MATS.Paper_Mat__paper ? 'Paper_Mat__paper' : 'Paper_Mat', {video: vtex.a});
      g.side = THREE.DoubleSide; g.defines = {...(g.defines || {}), NO_CLIP: 1}; g.uniforms.uNoGrade.value = 1;
      back = new THREE.Mesh(paper.geometry, g); back.name = 'Paper__back'; back.frustumCulled = false;
      back.morphTargetInfluences = paper.morphTargetInfluences; back.morphTargetDictionary = paper.morphTargetDictionary;   // chung morph cuộn
      back.position.copy(paper.position); back.quaternion.copy(paper.quaternion); back.scale.copy(paper.scale);
      back.onBeforeRender = () => { g.uniforms.uModel.value.copy(back.matrixWorld); };
      paper.parent.add(back); mats.push(g);
    }
    const mixer = new THREE.AnimationMixer(node), act = clip ? mixer.clipAction(clip) : null;
    if (act) { act.setLoop(THREE.LoopOnce, 1); act.clampWhenFinished = true; }
    // mặt phẳng của tờ giấy khi đã mở hết (frame cuối) → phần lệch khỏi mặt phẳng = cuộn giấy: vẽ bằng chất liệu giấy trắng HANA (có bóng), không phải video
    if (paper && act) {
      act.reset(); act.play(); act.time = clip.duration; mixer.update(0); node.updateMatrixWorld(true);
      const bb = new THREE.Box3(), v = new THREE.Vector3(), n = paper.geometry.attributes.position.count;
      for (let i = 0; i < n; i += 3) bb.expandByPoint(paper.getVertexPosition(i, v));
      const sz = bb.getSize(new THREE.Vector3()), ax = sz.x <= sz.y && sz.x <= sz.z ? 0 : sz.y <= sz.z ? 1 : 2;
      const c = bb.getCenter(new THREE.Vector3()).getComponent(ax), eps = Math.max(sz.getComponent(ax) * 0.5, Math.max(sz.x, sz.y, sz.z) * 0.002);
      const def = {ROLL_AXIS: ax, ROLL_C: c.toFixed(6), ROLL_EPS: eps.toFixed(6)};
      for (const m of mats) { m.defines = {...(m.defines || {}), ...def}; m.needsUpdate = true; }
      act.stop(); mixer.update(0);
    }
    return {node, paper, back, vid, vtex, mat, mats, mixer, act, clip, map: null};
  }
  _setTop(Ly) {
    // lớp mới đè lớp cũ: cùng mặt phẳng → polygonOffset cho lớp trên (thắng z-fight), vẽ sau
    for (const l of this.layers) {
      const top = l === Ly;
      for (const m of l.mats) { m.polygonOffset = top; m.polygonOffsetFactor = top ? -2 : 0; m.polygonOffsetUnits = top ? -8 : 0; m.needsUpdate = true; }
      l.node.traverse(o => { if (o.isMesh) o.renderOrder = top ? -1 : -2; });
    }
    this.bgTop = Ly;
  }
  _bgNodes() { return [...this.layers.map(l => l.node), this.curtain].filter(Boolean); }

  _video() { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; return v; }


  // ------------------------------------------------------------------ nhân vật hiện trong khung
  setChars(list) {
    this.who = list.slice();
    this._heart(false);
    for (const k in this.chars) {
      const on = list.includes(k), c = this.chars[k];
      if (c.root) c.root.visible = on;
      for (const n of c.extra) { const o = findSrc(this.root, n); if (o) o.visible = on; }
    }
  }

  _drop(on) { for (const o of this.drops || []) o.visible = !!on; }
  _heart(on) { if (this.heart) this.heart.visible = !!on && this.who.length > 0; }

  // ------------------------------------------------------------------ nền
  setMode(mode, {map = 'woodland', curtain = CURTAINS[0].id} = {}) {
    this.mode = mode;
    const pb = mode === 'photobooth';
    this.curtain.visible = pb;
    if (pb) { for (const l of this.layers) { l.node.visible = false; this._pauseLayer(l); } this.bgTop = null; this.setCurtain(curtain); }
    this._applyLights(pb ? {pos: [1.6, 1.3, 4.4], col: [1.0, 0.85, 0.7], k: 0.3} : MAPS[map].fill);
    // photobooth: Spot của set chiếu rèm; nhân vật vẫn theo Spot + LGT_Light như concept, grade ấm nhẹ cho khớp rèm
    this.setGrade(pb ? {lift: [0.006, 0.003, 0.003], gamma: [1, 1, 1.01], gain: [1.0, 0.96, 0.9], sat: 1.02, rim: [1, 0.9, 0.8], rimK: 1.0} : MAPS[map].grade);
    this.map = map;
  }
  setCurtain(id) {
    const c = CURTAINS.find(x => x.id === id) || CURTAINS[0];
    for (const [k, o] of Object.entries(this.curtainVariants)) o.visible = k === c.id;   // bật ngay, không animation
    this.curtainId = c.id;
  }
  setGrade(g) {
    // grade nhân vật cho khớp nền (lift / gamma / gain + bão hoà + màu rim) — thực hiện ở pass cuối chỉ cho lớp nhân vật
    SU.uGLift.value.fromArray(g.lift); SU.uGGamma.value.fromArray(g.gamma); SU.uGGain.value.fromArray(g.gain); SU.uGSat.value = g.sat;
    SU.uRimTint.value.setRGB(g.rim[0], g.rim[1], g.rim[2]); SU.uRimBoost.value = g.rimK;
  }
  _pauseLayer(l) { try { l.vid.a.pause(); l.vid.b.pause(); } catch (e) {} }
  async _loadVideos(l, map) {
    const s = n => this.url(BASE + 'video/' + map + '_' + n + '.mp4');
    if (l.map !== map) {
      const A = l.vid.a, B = l.vid.b; A.pause(); B.pause(); A.src = s('intro'); B.src = s('idle'); B.loop = true;
      await Promise.all([A, B].map(v => new Promise(r => { if (v.readyState >= 2) return r(); v.onloadeddata = () => r(); v.onerror = () => r(); v.load(); })));
      l.map = map;
    }
  }
  // lớp giấy kế tiếp (không phải lớp đang hiện): nạp video, đặt ở frame đầu của CTRL_UnrollAction (cuộn tròn), video đứng ở frame 0, nằm trên lớp cũ
  async prepBackground(map) {
    const cur = this.bgTop && this.bgTop.node.visible ? this.bgTop : null;
    const l = this.layers.find(x => x !== cur) || this.layers[0];
    await this._loadVideos(l, map);
    const A = l.vid.a; A.pause(); try { A.currentTime = 0; } catch (e) {}
    l.mat.uniforms.uMix.value = 0; l.mat.uniforms.uFade.value = 1;
    if (l.act) { l.act.reset(); l.act.play(); l.act.paused = true; l.mixer.update(0); }
    l.node.visible = true; this._setTop(l); this._next = l; this._prev = cur;
    return l;
  }
  // cuộn giấy ra HẾT rồi mới chạy video intro (trong lúc cuộn video đứng ở frame đầu); xong intro → idle lặp (nối mượt)
  async playBackground(map) {
    let l = this._next;
    if (!l || l.map !== map) l = await this.prepBackground(map);
    this._next = null;
    if (l.act) { l.act.paused = false; await new Promise(r => { const iv = setInterval(() => { if (l.act.time >= l.clip.duration - 1e-3 || !l.act.isRunning()) { clearInterval(iv); r(); } }, 30); }); }
    // lớp cũ đã bị phủ kín → ẩn, dừng video
    const old = this._prev; this._prev = null;
    if (old && old !== l) { old.node.visible = false; this._pauseLayer(old); }
    const A = l.vid.a, B = l.vid.b, um = l.mat.uniforms;
    A.currentTime = 0; try { await A.play(); } catch (e) {}
    return new Promise(res => {
      const end = () => {
        A.onended = null;
        try { B.currentTime = 0; B.play(); } catch (e) {}
        const t0 = performance.now(), D = 180;
        const f = () => { const k = Math.min(1, (performance.now() - t0) / D); um.uMix.value = k; if (k < 1) requestAnimationFrame(f); };
        requestAnimationFrame(f); res();
      };
      A.onended = end; if (A.ended || A.error) end();
    });
  }

  // ------------------------------------------------------------------ animation
  _act(name) { const c = this.clips.get(name); return c ? this.mixer.clipAction(c) : null; }
  _group(list) { return list.map(n => this._act(n)).filter(Boolean); }
  stopAll() { this.mixer.stopAllAction(); this.anim.cur = null; }
  // giữ nguyên giá trị hiện tại cho các track "đủ kênh" mà nhóm clip mới không có (vd gốc rig khi dùng PTB_* cũ) — clip 1 key, trọng số 1
  _holdFor(acts) {
    const have = new Set(); for (const a of acts) for (const t of a.getClip().tracks) have.add(t.name);
    const tracks = [];
    for (const k of this.who) for (const tn of this.fullTracks[k] || []) {
      if (have.has(tn)) continue;
      const pb = THREE.PropertyBinding.create(this.root, tn); pb.bind(); if (!pb.node) continue;
      let v;
      try {
        const pn = tn.match(/\.([^.[\]]+)$/)[1];
        if (pn === 'morphTargetInfluences') v = Array.from(pb.node.morphTargetInfluences || []);
        else { const x = pb.node[pn]; if (!x || !x.toArray) continue; v = x.toArray(); }
      } catch (e) { continue; }
      if (!v.length) continue;
      const T = /quaternion$/.test(tn) ? THREE.QuaternionKeyframeTrack : THREE.NumberKeyframeTrack;
      tracks.push(new T(tn, [0], v));
    }
    if (!tracks.length) return null;
    if (this._holdClip) { this.mixer.uncacheClip(this._holdClip); }
    const c = this._holdClip = new THREE.AnimationClip('__HOLD', 0, tracks);
    const a = this.mixer.clipAction(c); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true;
    return a;
  }
  // phát 1 lần các clip thân + clip đi kèm, chuyển thẳng (clip thân đủ kênh); xong khi clip thân dài nhất chạy hết (theo thời gian animation)
  _playOnce(bodies, fade = 0, skip = 0) {
    const names = []; for (const b of bodies) names.push(b, ...(COMP[b] || []));
    const fxOn = bodies.includes('INTRO') && bodies.includes('INTRO_VY'); if (fxOn) names.push(...this.fxClips);
    this.fx.forEach(o => { o.visible = fxOn; });
    const acts = this._group(names);
    const prev = this.anim.cur ? this.anim.cur.acts : [];
    for (const a of acts) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.enabled = true; a.setEffectiveTimeScale(1); a.setEffectiveWeight(1); a.play(); if (skip) a.time = skip; if (fade) a.fadeIn(fade); }
    for (const a of prev) if (!acts.includes(a)) { if (fade) a.fadeOut(fade); else a.stop(); }
    clearTimeout(this._pt);
    // áp frame đầu của clip mới NGAY (mixer + mặt + DQ) — không để lộ 1 khung dáng cũ khi nhân vật vừa hiện lại
    this.mixer.update(0); this.scene.updateMatrixWorld(true); try { this.face.update(); } catch (e) {} this._dqDirty = true;
    let main = null; for (const a of acts) if (bodies.includes(a.getClip().name) && (!main || a.getClip().duration > main.getClip().duration)) main = a;
    this.anim.cur = {acts, name: bodies[0], kind: 'run', t0: this._ft}; this.anim.state = 'run';
    this._heart(false);
    const drop = bodies.includes('INTRO_VY'); this._drop(false);
    if (this._dropAct) { this._dropAct.stop(); this._dropAct = null; }
    const da = drop && this._act('Cube.002_RigAction');
    if (da) { da.reset(); da.setLoop(THREE.LoopOnce, 1); da.clampWhenFinished = false; da.startAt(this.mixer.time + (189 / 30)); da.play(); this._dropAct = da; }
    this._mouthAct = null;
    const dur = main ? main.getClip().duration : 0;
    return new Promise(r => { const iv = setInterval(() => { if (!main || main.time >= dur - 1e-3 || !main.isRunning()) { clearInterval(iv); this.anim.state = 'held'; if (fxOn) this.fx.forEach(o => { o.visible = false; }); r(); } }, 40); });
  }
  // nhân vật vào khung: đôi + concept lần đầu = INTRO / INTRO_VY; đôi còn lại = RUNIN + VY_IN AGAIN; một mình = bản SHOOTALONE
  runIn({intro = false, who = this.who} = {}) {
    const set = who.length === 2 ? (intro ? RUN.intro : RUN.in2) : RUN.in1;
    this.who = who.slice();
    // frame 0 của VY_IN AGAIN (bản export) là Vy đứng giữa khung, frame 1 mới ra ngoài → bỏ frame đầu của clip chạy vào
    const p = this._playOnce(who.map(k => set[k]), 0, set === RUN.intro ? 0 : 1.5 / 30);   // tư thế đầu (ngoài khung) đã áp xong
    this.setChars(who);
    return p;
  }
  runOut() {
    if (!this.who.length) return Promise.resolve();
    const set = this.who.length === 2 ? RUN.out2 : RUN.out1;
    return this._playOnce(this.who.map(k => set[k]));
  }
  // pose: A → neutral (frame đầu của clip pose) → B; phần track clip mới thiếu thì giữ nguyên
  pose(kind, n, {fast = false} = {}) {
    const list = kind === 'couple' ? POSE.CP(n) : kind === 'bin' ? POSE.PTB_BIN(n) : POSE.PTB_VY(n);
    const next = this._group(list);
    if (!next.length) return false;
    const hold = this._holdFor(next); if (hold) next.push(hold);
    const prev = this.anim.cur ? this.anim.cur.acts : [];
    const first = !this.anim.cur || this.anim.cur.kind === 'run';
    const T1 = fast ? 0.14 : first ? 0.3 : 0.22;
    for (const a of next) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.enabled = true; a.setEffectiveTimeScale(first ? 1 : 0); a.setEffectiveWeight(1); a.play(); }
    for (const a of prev) if (!next.includes(a)) a.fadeOut(T1);
    for (const a of next) a.fadeIn(T1);
    clearTimeout(this._pt);
    if (!first) this._pt = setTimeout(() => { for (const a of next) a.setEffectiveTimeScale(1); }, T1 * 1000);   // giữ B ở neutral trong lúc A tan về
    this.anim.cur = {acts: next, name: list[0], kind: 'pose'}; this.anim.state = 'pose';
    if (this._dropAct) { this._dropAct.stop(); this._dropAct = null; } this._drop(false);
    this._heart(next.some(a => this.heartClips.has(a.getClip().name)));
    // miệng Vy theo Action custom property (LazyRig_Data) của dáng đôi
    const ma = kind === 'couple' ? MOUTH_ACT[n] : null;
    this._mouthAct = ma && this.face.parts.VY.mouthData.actions[ma] ? {name: ma, act: next[0]} : null;
    if (!this._mouthAct) for (const k of ['BIN', 'VY']) { try { const p = this.face.parts[k]; Object.assign(p.props, p.defaultProps); this.face.setExpression(k, p.defaultProps.expression); } catch (e) {} }
    return true;
  }

  // ------------------------------------------------------------------ đèn / bóng
  // chỉ đèn của scene (Spot + Point, cùng hệ số → đúng tỉ lệ W như Blender), World đen như file; Spot đổ bóng
  _applyLights(fill = null) {
    const P = SU.uLPos.value, Cc = SU.uLCol.value; let i = 0;
    const ls = this.lights.slice().sort((a, b) => (b.isSpotLight ? 1 : 0) - (a.isSpotLight ? 1 : 0));   // đèn chính (Spot) ở ô 0 → có bóng đổ
    for (const l of ls) { if (i > 1) break; l.getWorldPosition(P[i]); const k = 1 / 4000; Cc[i].set(l.color.r, l.color.g, l.color.b).multiplyScalar(l.intensity * k); i++; }
    SU.uKeyIdx.value = 0;
    for (; i < 3; i++) Cc[i].set(0, 0, 0);
    this._fill = fill;
    const key = ls[0];
    if (key) { const p = new THREE.Vector3(); key.getWorldPosition(p); SU.uKeyDir.value.copy(p).sub(new THREE.Vector3(0, 1, 3)).normalize(); }
    // hiệu chỉnh: mặt nhìn thẳng camera ở ngang đầu nhân vật ~ sáng gần đủ (như ảnh mẫu Material Preview)
    const head = new THREE.Vector3(-0.3, 1.05, 3.1), n = this.cam.position.clone().sub(head).normalize();
    let s = SU.uLAmb.value * (0.62 + 0.38 * n.y); for (let j = 0; j < 3; j++) { const d = P[j].clone().sub(head), r2 = Math.max(d.lengthSq(), 0.05); s += Math.max(n.dot(d.normalize()), 0) * (0.2126 * Cc[j].x + 0.7152 * Cc[j].y + 0.0722 * Cc[j].z) / r2; }
    SU.uCapGain.value = (window.__pbGain || 1.6) / Math.max(s, 1e-3);   // ~ mức Shader to RGB của EEVEE dưới Spot 14481 W (mặt chính diện sáng gần trọn)
    // bóng đổ: camera đặt tại đèn chính, nhìn vào nhân vật
    if (key) { const kp = new THREE.Vector3(); key.getWorldPosition(kp); this._shCam.position.copy(kp); this._shCam.lookAt(-0.3, 0.75, 3.0); this._shCam.updateMatrixWorld(true);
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
    const ov = this.scene.overrideMaterial; this.scene.overrideMaterial = this._nMat;
    const bg = R.getClearColor(new THREE.Color()), ba = R.getClearAlpha(); R.setClearColor(0x8080ff, 1);
    R.setRenderTarget(this._aoN); R.clear(); R.render(this.scene, cam);
    this.scene.overrideMaterial = ov; hide.forEach((o, i) => { o.visible = vis[i]; }); R.setClearColor(bg, ba);
    const u = this._aoMat.uniforms; u.tN.value = this._aoN.texture; u.tD.value = this._aoN.depthTexture; u.uP.value.copy(cam.projectionMatrix); u.uPi.value.copy(cam.projectionMatrixInverse);
    R.setRenderTarget(this._aoT); R.render(this._aoScene, this._aoCam);
    this._aoQuad.material = this._blurMat; const bu = this._blurMat.uniforms; bu.tA.value = this._aoT.texture; bu.tD.value = this._aoN.depthTexture; bu.uTx.value.set(1 / W, 1 / H);
    R.setRenderTarget(this._aoB); R.render(this._aoScene, this._aoCam); R.setRenderTarget(null); this._aoQuad.material = this._aoMat;
    SU.uAOTex.value = this._aoB.texture; SU.uAOOn.value = this.aoOn ? 1 : 0; SU.uRes.value.set(w || sz.x, h || sz.y);
  }
  _renderShadow() {
    const R = this.renderer, hide = this._bgNodes(), vis = hide.map(o => o.visible);
    hide.forEach(o => { o.visible = false; });
    // khung bóng ôm sát nhân vật đang hiện → mỗi texel bóng nhỏ, hết vỡ khối
    { const bb = new THREE.Box3(); for (const k of this.who) bb.expandByObject(this.chars[k].root);
      if (!bb.isEmpty()) { const sp = bb.getBoundingSphere(new THREE.Sphere()), c = this._shCam, d = c.position.distanceTo(sp.center);
        c.lookAt(sp.center); c.fov = THREE.MathUtils.radToDeg(2 * Math.asin(Math.min(0.99, sp.radius * 1.08 / d))); c.near = Math.max(0.1, d - sp.radius * 1.5); c.far = d + sp.radius * 1.5; c.updateProjectionMatrix(); } }
    this._shCam.updateMatrixWorld(true); SU.uShMat.value.multiplyMatrices(this._shCam.projectionMatrix, this._shCam.matrixWorldInverse);
    const ov = this.scene.overrideMaterial; this.scene.overrideMaterial = this._depthMat;
    R.setRenderTarget(this._shRT); R.clear(); R.render(this.scene, this._shCam); R.setRenderTarget(null);
    this.scene.overrideMaterial = ov; hide.forEach((o, i) => { o.visible = vis[i]; });
    SU.uShMap.value = this._shRT.depthTexture; SU.uShOn.value = 1;
  }

  // ------------------------------------------------------------------ khung ngắm
  // aspect của ô ảnh; fov dọc tự nới cho khung hẹp để 2 nhân vật vẫn vừa (bề ngang tối thiểu ~ 70% khung 16:9 gốc)
  // khung full màn hình: phủ kín (crop) khung 16:9 của UnrollCam → không lộ phần ngoài tờ giấy / dưới chân
  coverFov(aspect) {
    const base = this.baseFov * Math.PI / 180;
    return (aspect >= 16 / 9 ? 2 * Math.atan(Math.tan(base / 2) * (16 / 9) / aspect) : base) * 180 / Math.PI;
  }
  // góc chụp của 1 ô ảnh: luôn NẰM TRONG khung 16:9 của UnrollCam (ô dọc: cao bằng khung, cắt 2 bên; ô ngang dài: rộng bằng khung, cắt trên dưới)
  // → ảnh không bao giờ có phần ngoài tờ giấy / rèm, không lộ chân dưới mép
  fovFor(aspect) { return this.coverFov(aspect); }
  frameFor(aspect, k = 1) { // trả về {fov, rect} cho màn hình hiện tại
    // ô ngắm giữa màn hình = đúng ảnh sẽ chụp (fovFor của ô); ngoài ô là passepartout ĐẶC (như Blender, alpha 1) → không lộ ngoài giấy / chân
    const W = innerWidth, H = innerHeight;
    let h = Math.max(120, Math.min(H * 0.72, H - 2 * 128)), w = h * aspect; const mw = Math.max(200, W - 2 * 180); if (w > mw) { w = mw; h = w / aspect; }
    const fs = this.fovFor(aspect) * Math.PI / 180, fov = 2 * Math.atan(Math.tan(fs / 2) * H / h) * 180 / Math.PI;
    return {fov, rect: {x: (W - w) / 2, y: (H - h) / 2, w, h}, aspect};
  }



  // ------------------------------------------------------------------ chụp: render ô ảnh ở độ phân giải thật (×2)
  capture(aspect, pxW, pxH, scale = 2) {
    // render cả chuỗi compositing (bloom/glare dùng chung + output) ở độ phân giải ô ảnh; khung màn hình bị kéo giãn 1 frame — nằm dưới đèn flash
    const R = this.renderer, w = Math.round(pxW * scale), h = Math.round(pxH * scale);
    const pr = R.getPixelRatio(), sz = R.getSize(new THREE.Vector2()), cam = this.cam, f0 = cam.fov, a0 = cam.aspect;
    R.setPixelRatio(1); R.setSize(w, h, false); if (this.composer) { this.composer.setPixelRatio(1); this.composer.setSize(w, h); }
    cam.aspect = w / h; cam.fov = this.fovFor(w / h); cam.updateProjectionMatrix();
    this.root.updateMatrixWorld(true); this._renderShadow();
    if (this.composer) this.composer.render(); else R.render(this.scene, cam);
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; cv.getContext('2d').drawImage(R.domElement, 0, 0, w, h);
    R.setPixelRatio(pr); R.setSize(sz.x, sz.y, false); if (this.composer) { this.composer.setPixelRatio(pr); this.composer.setSize(sz.x, sz.y); }
    cam.aspect = a0; cam.fov = f0; cam.updateProjectionMatrix();
    return cv;
  }

  // ------------------------------------------------------------------ vòng lặp
  // biên dịch shader lúc màn hình tải — CHỈ phần cần cho cảnh đầu (nhân vật + nền của chế độ đang vào), chỉ cho RT của composer
  // (trước đây biên dịch cả bản cho canvas → gấp đôi số chương trình).
  async warm(mode = 'concept', onProgress = () => {}) {
    // biên dịch TRƯỚC khi vào cảnh (màn hình tải): nhân vật + nền của chế độ này, chỉ cho RT của composer.
    // Không biên dịch trong lúc cảnh đang chạy: trên D3D11 việc đó gây khựng / tụt khung nặng.
    const ks = ['chars', mode === 'photobooth' ? 'curtain' : 'paper'];
    for (let i = 0; i < ks.length; i++) { onProgress(i / ks.length); await this.warmGroup(ks[i]); }
    onProgress(1);
    try { this._renderShadow(); if (this.composer) this.composer.render(); } catch (e) { console.warn('[studio] warm frame', e); }
  }
  warmChars() { return this.warmGroup('chars'); }
  warmGroup(k) {
    this._warmP = this._warmP || {};
    const get = {chars: () => Object.values(this.chars).map(c => c.root).filter(Boolean), paper: () => this.layers.map(l => l.node),
      curtain: () => [this.curtain]}[k];
    return (this._warmP[k] ||= this._compile(get()));
  }
  async _compile(nodes) {
    const keep = [];
    const vis = o => { keep.push([o, o.visible]); o.visible = true; };
    // chỉ bật đúng nhóm cần biên dịch; ẩn các nhóm khác để không biên dịch thừa
    const others = [...Object.values(this.chars).map(c => c.root), ...this.layers.map(l => l.node), this.curtain].filter(o => o && !nodes.includes(o));
    others.forEach(o => { keep.push([o, o.visible]); o.visible = false; });
    const helper = o => o.userData.engineHelper || o.userData.sourceHiddenInRender || /^LazyRig_(WGT_|EyeShapes)/.test(src(o)) || src(o) === 'MOUTH TARGET' || src(o) === 'CTRL_Rail';
    nodes.forEach(n => n.traverse(o => { if (!o.visible && !helper(o)) vis(o); }));
    this.scene.updateMatrixWorld(true);
    const R = this.renderer, prevRT = R.getRenderTarget();
    let p = null;
    try { R.setRenderTarget(this.composer ? this.composer.readBuffer : null); p = R.compileAsync ? R.compileAsync(this.scene, this.cam) : (R.compile(this.scene, this.cam), null); }
    catch (e) { console.warn('[studio] compile', e); }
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
    this.cam.aspect = W / H; this.cam.updateProjectionMatrix();
  }
  setView(fov) { this.view.fov = fov; }
  setViewNow(fov) { this.view.fov = fov; this.cam.fov = fov; this.cam.updateProjectionMatrix(); }
  // ------------------------------------------------------------------ mặt (LazyRig runtime) + chớp ngẫu nhiên
  // Chớp ngẫu nhiên CHỈ khi không còn clip nào đang chạy (intro / chạy vào / pose + clip blink đi kèm đều hết duration).
  // Trong lúc clip chạy: chớp do bạn key trong clip, không chen vào.
  _updateFace(dt) {
    const F = this.face; if (!F) return;
    const t = this._ft += dt;
    const authored = this.mixer._actions.some(a => a.isRunning() && a.getEffectiveWeight() > 0 && a.getClip().name !== '__HOLD');
    const blinkAt = x => { const k = (t - x) / 0.16; return k < 0 || k > 1 ? 0 : k < 0.4 ? k / 0.4 : k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45; };
    for (const k of ['BIN', 'VY']) {
      const p = F.parts[k], c = p.rnd;
      if (authored) { c.t0 = -9; c.next = Math.max(c.next, t + 1.2 + Math.random() * 2); }
      else if (t >= c.next) { c.t0 = t; c.dbl = Math.random() < 0.18; c.next = t + 2.2 + Math.random() * 3.5; }
      const r = Math.max(blinkAt(c.t0), c.dbl ? blinkAt(c.t0 + 0.24) : 0);
      // giá trị Blink do clip đặt (nếu không clip nào ghi slider thì giữ base cũ, không dính giá trị mình đã ghi)
      const cur = p.slider.position.x - p.blinkRest; if (cur !== c.w) c.base = cur;
      c.w = Math.min(1, Math.max(c.base || 0, r)); F.setBlink(k, c.w); c.w = p.slider.position.x - p.blinkRest;
    }
    // miệng Vy theo Action của dáng đôi (thời gian = thời gian clip thân)
    if (this._mouthAct) { try { F.applyMouthAction('VY', this._mouthAct.name, this._mouthAct.act.time); } catch (e) {} }
  }
  _syncEyes() {
    for (const [a, b] of this.eyePairs) { const n = Math.min(a.morphTargetInfluences.length, b.morphTargetInfluences.length);
      for (let i = 0; i < n; i++) { const v = Math.max(a.morphTargetInfluences[i], b.morphTargetInfluences[i]); a.morphTargetInfluences[i] = b.morphTargetInfluences[i] = v; } }
  }

  // độ phân giải động: khi nhân vật áp sát camera (shader HANA phủ cả màn hình) fps tụt → hạ pixel ratio, khi nhẹ lại thì nâng dần
  _adapt(dt) {
    if (!(dt > 0) || dt > 0.25) return;
    this._ema = this._ema ? this._ema * 0.9 + dt * 0.1 : dt; this._adT = (this._adT || 0) + dt;
    if (this._adT < 0.5) return; this._adT = 0;
    const R = this.renderer, pr = R.getPixelRatio(); let np = pr;
    if (this._ema > 1 / 40 && pr > 0.55) np = Math.max(0.55, pr - 0.1);
    else if (this._ema < 1 / 55 && pr < 1) np = Math.min(1, pr + 0.05);
    if (np !== pr && !window.__pbFixedRes) { R.setPixelRatio(np); if (this.composer) this.composer.setPixelRatio(np); this.resize(); }
  }
  frame(dt, t) {
    this._adapt(dt);
    dt *= window.__pbTimeScale || 1;
    SU.uTime.value = t;
    // nhân vật chuyển động 24 fps (giật khung như hoạt hình); giấy cuộn, video, hậu kỳ vẫn chạy theo khung hình màn hình
    dt = Math.max(0, dt || 0); this._acc = Math.max(0, this._acc || 0) + dt; let cdt = 0;
    if (this._acc >= 1 / 24) { cdt = Math.floor(this._acc * 24) / 24; this._acc -= cdt; }
    if (cdt > 0) {
      this.mixer.update(cdt);
      if (this._dropAct) { const on = this._dropAct.isRunning(); this._drop(on); if (!on && this._dropAct.time > 0) this._dropAct = null; }
      this._updateFace(cdt);
      try { this.face.update(); } catch (e) { if (!this._fe) { this._fe = 1; console.warn('[studio] face', e); } }
      this._syncEyes();
    }
    for (const l of this.layers) if (l.node.visible) l.mixer.update(dt);
    this.scene.updateMatrixWorld(true);
    if (cdt > 0 || !this._dqInit || this._dqDirty) { this._dqInit = true; this._dqDirty = false; for (const sk of this.dqSk) { const ow = sk.userData.owner; if (ow && !ow.visible) continue; sk.update(); dqTexture(sk); } }
    this._renderShadow(); this._renderAO();
    // fov tiến dần về khung đang ngắm ("ống kính thu lại")
    this.cam.fov += (this.view.fov - this.cam.fov) * Math.min(1, dt * 7); this.cam.updateProjectionMatrix();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.cam);
  }
}
