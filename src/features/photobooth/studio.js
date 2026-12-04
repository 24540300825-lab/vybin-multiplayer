// STUDIO PHOTOBOOTH — scene riêng (renderer riêng, phủ lên game), dựng từ file của bạn:
//   assets/photobooth/studio_chars.glb  (rig Roll Paper đầy đủ + pose PTB_* + camera UnrollCam + đèn Spot / LGT_Light)
//   assets/photobooth/studio_set.glb    (rèm HANA)      assets/photobooth/studio_paper.glb (giấy cuộn: morph 17 frame)
//   assets/photobooth/video/<map>_intro.mp4 + <map>_idle.mp4 (nền concept; intro rồi idle lặp, nối mượt)
//   assets/photobooth/hana/*  (pigment + data HANA, texture da mặt đã nhân)
// Chỉ điều khiển hình ảnh; luồng chụp / UI / mạng ở index.js.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {nprMaterial, graphMaterial, hanaSurfaceMaterial, flatMaterial, SU, makeNoise3D} from './hana-char.js';
import {LazyMouth} from './lazyrig.js';
import {BLINK_DRIVERS, EYE_AIMS, BROW_WEIGHTS} from './face-rig.js';
import {BL_MATS} from './npr-graphs.js';
const BL_MATS_HAS = n => !!BL_MATS[n] && !!(BL_MATS[n].group);
import {applyLazyRigExpression} from './lazyrig-af.js';

const BASE = 'assets/photobooth/';
export const MAPS = {
  woodland: {name: 'Woodland room', fill: {pos: [1.9, 0.9, 4.2], col: [1.0, 0.55, 0.25], k: 0.55}, grade: {lift: [0, 0, 0], gamma: [1, 1, 1], gain: [1.0, 0.965, 0.78], sat: 1.0, rim: [1, 1, 1], rimK: 1}},
  emerald: {name: 'Emerald arch', fill: {pos: [-1.9, 0.9, 4.2], col: [1.0, 0.7, 0.35], k: 0.4}, grade: {lift: [0.006, 0.003, 0], gamma: [0.97, 0.98, 1], gain: [1.02, 0.95, 0.78], sat: 1.05, rim: [1, 0.9, 0.7], rimK: 1}},
  ginger: {name: 'Gingerbread room', fill: {pos: [1.8, 1.0, 4.2], col: [1.0, 0.6, 0.55], k: 0.45}, grade: {lift: [0.035, 0.012, 0.02], gamma: [0.98, 1, 1], gain: [1.0, 0.92, 0.86], sat: 1.05, rim: [1, 0.85, 0.85], rimK: 1}},
  winter: {name: 'Winter lounge', fill: {pos: [1.8, 1.4, 4.4], col: [0.6, 0.78, 1.0], k: 0.5}, grade: {lift: [0.025, 0.035, 0.055], gamma: [1, 1, 1.02], gain: [0.93, 0.98, 1.04], sat: 0.86, rim: [0.85, 0.95, 1.1], rimK: 1}},
};
export const CURTAINS = [   // preset rèm: xoay hue / bão hoà / sáng của pigment rèm gốc (COBAN = xanh coban)
  {id: 'cream', col: '#efe2c8', name: 'Kem sữa', pal: [0.13, 0.18, 1.7]},
  {id: 'blush', col: '#f2c9c4', name: 'Hồng phấn', pal: [-0.37, 0.35, 1.65]},
  {id: 'rose', col: '#e59a9a', name: 'Hồng đào', pal: [-0.42, 0.75, 1.35]},
  {id: 'red', col: '#a8242c', name: 'Đỏ nhung', pal: [-0.6, 1.1, 0.95]},
  {id: 'emerald', col: '#3f7d62', name: 'Lục bảo', pal: [-0.27, 0.9, 0.8]},
  {id: 'navy', col: '#2c3a64', name: 'Xanh đêm', pal: [0.0, 0.95, 0.62]},
  {id: 'lavender', col: '#cdbfe0', name: 'Oải hương', pal: [0.12, 0.5, 1.25]},
  {id: 'gold', col: '#e6c179', name: 'Vàng mật', pal: [-0.51, 0.85, 1.4]},
];
// clip đi kèm (AnimationFlow: "Clips that play together" + Action Parts trong report) — clip không có trong GLB thì bỏ qua
const LINK = {
  INTRO: ['INTRO', 'INTRO__RIG', 'Baked_Layer_FaceBoard_CHAR_GEO_Retopo_Object_2', 'Baked_Layer_LazyRig_EyeTarget'],
  INTRO_VY: ['INTRO_VY', 'INTRO_VY__RIG', 'INTRO_VY_FaceBoard_GEO_Retopo_Object_2.002', 'INTRO_VY_LazyRig_EyeTarget_rig', 'INTRO_VY_LazyRig_BrowRig_rig_003.001', 'INTRO_VY_GLASSES', 'Base_Layer'],
  INTRO_FX: ['geometry_0.001Action', 'mesh.034Action', 'Retopo_geometry_0.003Action', /^FX_(Coin|Star)_\d+Action/],
  CP: n => [`BIN_CP_${n}`, `VY_CP_${n}`, n <= 2 ? `Eye_CP_${n}` : `BIN_CP_${n}_LazyRig_EyeTarget`, `BIN_CP_${n}_Vyeye`, `BIN_CP_${n}_vyblink`, `BIN_CP_${n}_binblink`,
    `BIN_CP_${n}_vy_exp`, ...(n === 3 ? ['HEART_CP_3'] : []), ...(n === 4 ? ['BEARD_3', 'TARGET_CP_3'] : []), ...(n === 6 ? ['bin_eyebrow', 'vy_exp', 'BIN_CP_6_SphereKeys', 'BIN_CP_6_SphereKeys.001', 'Blink_CP6'] : [])],
  PTB_BIN: n => [`PTB_BIN_${n}`, ...(n === 11 ? ['Glass_PTB_11', 'BLACKGLASS_PTB_11'] : [])],
  PTB_VY: n => [`PTB_VY_${n}`, ...(n === 3 ? ['Heart_PTB_Vy_3'] : []), ...(n === 11 ? ['CAPE_11'] : [])],
};
// (giấy video: giá trị video đi thẳng ra màn hình — giải mã sRGB→linear đúng 1 lần, pass cuối mã lại → màu y như file)
// clip chỉ chạy kèm intro (trang trí lúc Bin té) — sau intro dừng & ẩn
const FX_NODES = /^FX_(Coin|Star)_/;

const nm = n => THREE.PropertyBinding.sanitizeNodeName(n);
const byName = (root, n) => root.getObjectByName(nm(n)) || root.getObjectByName(n);
function tick(fn) { let raf = 0, last = performance.now(); const loop = t => { raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (t - last) / 1000); last = t; fn(dt, t / 1000); }; raf = requestAnimationFrame(loop); return () => cancelAnimationFrame(raf); }
const ease = k => (k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);

// ---------------------------------------------------------------------------- tóc: lò xo nhẹ cho chuỗi xương (sau intro)
class HairSpring {
  constructor(bones, {stiff = 70, damp = 9, gravity = 0.25, amount = 0.6} = {}) {
    // chỉ xương tóc con (bỏ xương gốc gắn đầu — xoay nó là xoay cả mảng tóc — và xương collider)
    this.items = bones.filter(b => b.parent && b.parent.isBone && !/collider/i.test(b.name) && b.children.some(c => c.isBone && !/collider/i.test(c.name))).map(b => ({b, child: b.children.find(c => c.isBone), pos: null, vel: new THREE.Vector3()}));
    Object.assign(this, {stiff, damp, gravity, amount, on: false, w: 0});
    this._a = new THREE.Vector3(); this._t = new THREE.Vector3(); this._q = new THREE.Quaternion(); this._qi = new THREE.Quaternion(); this._m = new THREE.Matrix4();
  }
  reset() { for (const it of this.items) { it.pos = null; it.vel.set(0, 0, 0); } }
  // gọi SAU mixer.update + updateMatrixWorld: xoay xương từ hướng animation về hướng mô phỏng (đầu xương con lắc theo quán tính)
  update(dt) {
    const target = this.on ? 1 : 0; this.w += (target - this.w) * Math.min(1, dt * 3);
    if (this.w < 0.002) { this.reset(); return; }
    dt = Math.min(dt, 1 / 30);
    for (const it of this.items) {
      const {b, child} = it;
      b.updateMatrixWorld(true);
      const root = this._a.setFromMatrixPosition(b.matrixWorld);
      const tip = this._t.setFromMatrixPosition(child.matrixWorld);
      if (!it.pos) { it.pos = tip.clone(); continue; }
      const len = root.distanceTo(tip) || 1e-4;
      if (it.pos.distanceTo(tip) > len * 0.8) { it.pos.copy(tip); it.vel.set(0, 0, 0); }   // nhân vật đổi dáng nhanh: bỏ trễ, không cho tóc văng
      // lò xo về vị trí animation + trọng lực nhẹ
      const f = tip.clone().sub(it.pos).multiplyScalar(this.stiff);
      f.y -= this.gravity * 9.8 * 0.05;
      it.vel.addScaledVector(f, dt).multiplyScalar(Math.exp(-this.damp * dt));
      it.pos.addScaledVector(it.vel, dt);
      // giữ chiều dài xương
      const d = it.pos.clone().sub(root).normalize(); it.pos.copy(root).addScaledVector(d, len);
      // xoay bone: từ hướng animation (tip-root) sang hướng mô phỏng, theo tỉ lệ amount * w
      const from = tip.clone().sub(root).normalize(), to = d;
      const ang = from.angleTo(to), MAX = 0.2;   // lệch tối đa ~11°: nhẹ, không overdo
      if (ang > MAX) { to.lerp(from, 1 - MAX / ang).normalize(); it.pos.copy(root).addScaledVector(to, len); }
      const qw = new THREE.Quaternion().setFromUnitVectors(from, to);
      qw.slerp(new THREE.Quaternion(), 1 - this.amount * this.w);
      // đổi xoay world → local của bone
      const pw = new THREE.Quaternion(); b.parent.getWorldQuaternion(pw);
      const bw = new THREE.Quaternion(); b.getWorldQuaternion(bw);
      const nw = qw.multiply(bw);
      b.quaternion.copy(pw.invert().multiply(nw));
      b.updateMatrixWorld(true);
    }
  }
}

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
    this.grade = {lift: new THREE.Vector3(), gamma: new THREE.Vector3(1, 1, 1), gain: new THREE.Vector3(1, 1, 1), sat: 1};
    this.anim = {cur: null, state: 'none'};
    this.charY = {bin: 0, vy: 0};
    this._raf = null; this.aoOn = false;   // AO màn hình tắt: ở khe tay–thân nó thành mảng đỏ sẫm loang (HANA lấy 1−AO làm mặt nạ nét), lại tốn thêm 1 lượt vẽ cảnh
    addEventListener('resize', () => this.resize());
  }

  // ------------------------------------------------------------------ tải
  async load(onProgress = () => {}) {
    if (this.ready) return;
    if (!SU.uNoise3D.value) makeNoise3D(this.renderer);
    const L = new GLTFLoader();
    const T = new THREE.TextureLoader();
    let done = 0; const total = 4;
    const step = () => onProgress(++done / total);
    const gl = u => new Promise((res, rej) => L.load(this.url(BASE + u), g => { step(); res(g); }, undefined, rej));
    const tex = (u, srgb = true) => new Promise(res => T.load(this.url(BASE + 'hana/' + u), t => { t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.flipY = false; t.anisotropy = 8; res(t); }, undefined, () => res(null)));
    const [C, S, P] = await Promise.all([gl('studio_chars.glb'), gl('studio_set.glb'), gl('studio_paper.glb')]);
    this.gC = C; this.gS = S; this.gP = P;
    const root = this.root = C.scene;
    this.scene.add(root);
    // camera của file (UnrollCam 50 mm, 16:9)
    const uc = byName(root, 'UnrollCam');
    if (uc) { uc.updateMatrixWorld(true); const c = uc.isCamera ? uc : uc.children.find(o => o.isCamera); const src = c || uc;
      src.getWorldPosition(this.cam.position); src.getWorldQuaternion(this.cam.quaternion); if (c) { this.baseFov = c.fov; } }
    this.cam0 = {p: this.cam.position.clone(), q: this.cam.quaternion.clone()};
    // đèn studio → uniform capture (ẩn đèn three: shader tự tính)
    const lights = []; root.traverse(o => { if (o.isLight) lights.push(o); });
    lights.forEach(l => { l.updateMatrixWorld(true); l.visible = false; });
    this.lights = lights;
    // vật liệu
    const jobs = [];
    const texCache = {};
    const getTex = (f, srgb) => (texCache[f + srgb] ||= tex(f, srgb));
    root.traverse(o => {
      if (!o.isMesh) return;
      o.frustumCulled = false;
      const m = o.material, ex = (m && m.userData) || {};
      if (/LazyRig_MouthDecal/.test(m.name)) {   // decal miệng: atlas, giữ nguyên màu
        const b = new THREE.MeshBasicMaterial({map: m.map, transparent: true, depthWrite: false, name: m.name, side: THREE.DoubleSide}); b.map && (b.map.colorSpace = THREE.SRGBColorSpace);
        o.material = b; o.renderOrder = 2; return;
      }
      // mọi vật liệu HANA (da, tóc, lông mày, áo, váy, râu, kính, mắt…): chạy nguyên graph shader của Blender
      const bname = m.name.replace(/@.*$/, '');
      if (BL_MATS_HAS(bname)) {
        jobs.push((ex.hana_npr_tex ? getTex(ex.hana_npr_tex, true) : Promise.resolve(null)).then(t => {
          const g = graphMaterial(bname, {[String(ex.hana_npr_tex || '').replace(/\.png$/, '')]: t, eye: m.map || null});
          const u = g.uniforms; u.uObjRand.value = Math.random(); o.material = g; o.onBeforeRender = () => { u.uModel.value.copy(o.matrixWorld); };
        }));
        return;
      }
      if (ex.hana_params_json) {
        let p = {}; try { p = JSON.parse(ex.hana_params_json); } catch (e) {}
        if (ex.hana_rim_color) Object.assign(p, {'Rim Color': ex.hana_rim_color, 'Rim Intensity': ex.hana_rim_intensity, 'Rim Width': ex.hana_rim_width, 'Rim Softness': ex.hana_rim_softness, 'Rim Light Aware': ex.hana_rim_light_aware});
        jobs.push(Promise.all([ex.hana_pig ? getTex(ex.hana_pig, true) : null, ex.hana_data ? getTex(ex.hana_data, false) : null]).then(([pg, dt]) => {
          o.material = hanaSurfaceMaterial(p, {pig: pg, data: dt, base: ex.hana_flat || null, name: m.name}); }));
        return;
      }
      if (/^EYE/.test(m.name)) { o.material = flatMaterial({tex: m.map, litMix: 0.25, name: m.name}); return; }
      if (m.name === 'black') { o.material = flatMaterial({color: [0.02, 0.02, 0.025], litMix: 0, name: 'black'}); return; }
      if (m.name === 'white') { o.material = flatMaterial({color: [0.95, 0.95, 0.95], litMix: 0.3, name: 'white'}); return; }
      const c = m.color ? [m.color.r, m.color.g, m.color.b] : [1, 1, 1];
      const e = m.emissive && m.emissive.getHex() ? [m.emissive.r, m.emissive.g, m.emissive.b] : null;
      o.material = flatMaterial({tex: m.map || null, color: e || c, litMix: e ? 0 : 0.5, transparent: !!m.transparent, alphaTest: m.alphaTest || 0, name: m.name});
    });
    await Promise.all(jobs); step();
    // nhân vật: gốc + node đi kèm
    this.chars = {
      bin: {root: byName(root, 'char_grp.001'), extra: ['GLASSES', 'black_mesh_black_0', 'POPCORN_idle', 'POPCORN_in', 'POPCORN_out']},
      vy: {root: byName(root, 'char_grp'), extra: ['Cube_Material_0_Rig', 'Cube_Material_0']},
    };
    for (const k in this.chars) this.chars[k].y0 = this.chars[k].root.position.y;
    this.fx = []; root.traverse(o => { if (FX_NODES.test(o.name)) this.fx.push(o); });
    // mixer + clip
    this.mixer = new THREE.AnimationMixer(root);
    this.clips = new Map(C.animations.map(c => [c.name, c]));
    // INTRO dời cả armature (object-level, vd rig.004 từ sau lưng camera vào chỗ đứng). Clip pose không có track này → khi intro tan,
    // armature bật về vị trí gốc (sát camera). Tách các track đó ra clip "__RIG" giữ nguyên frame cuối suốt phiên.
    // Mặc định của node trong GLB = dáng lúc export (vd xương tóc Vy lệch hẳn khỏi đầu). Đặt mặc định = frame cuối của intro
    // cho mọi track intro → thứ gì clip pose không điều khiển (tóc bake, face board…) sẽ giữ đúng dáng cuối intro.
    for (const cn of [...LINK.INTRO, ...LINK.INTRO_VY]) {
      const c = typeof cn === 'string' && this.clips.get(cn); if (!c) continue;
      for (const t of c.tracks) {
        const m = t.name.match(/^(.*)\.(position|quaternion|scale)$/); if (!m) continue;
        const o = root.getObjectByName(m[1]); if (!o) continue;
        const n = t.getValueSize(), v = t.values.slice(t.values.length - n);
        if (m[2] === 'quaternion') o.quaternion.fromArray(v).normalize(); else o[m[2]].fromArray(v);
      }
    }
    this._setupFace(root);
    // trái tim (HEART_CP_3 / Heart_PTB_Vy_3): luôn hiện trước tay, không bị lồng vào — vẽ sau cùng trên nền depth đã xoá (chỉ lượt vẽ chính)
    root.traverse(o => {
      if (!o.isMesh || !(/^Cube_Material_0/.test(o.name) || /heart/i.test(o.name) || (o.parent && /heart|Cube_Material_0/i.test(o.parent.name)))) return;
      o.renderOrder = 1e6; const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach(m => { m.transparent = true; m.depthWrite = true; });
      const prev = o.onBeforeRender;
      o.onBeforeRender = (r, sc, cam, ...a) => { if (prev) prev.call(o, r, sc, cam, ...a); if (cam === this.cam && this._hClr !== r.info.render.frame) { this._hClr = r.info.render.frame; r.clearDepth(); } };
    });
    this.rigHold = [];
    for (const nmc of ['INTRO', 'INTRO_VY']) {
      const c = this.clips.get(nmc); if (!c) continue;
      const keep = [], rig = [];
      for (const t of c.tracks) { const m = t.name.match(/^(.*)\.(position|quaternion|scale)$/); const o = m && root.getObjectByName(m[1]); (o && !o.isBone && m[2] !== 'morphTargetInfluences' ? rig : keep).push(t); }
      if (rig.length) { c.tracks = keep; const rc = new THREE.AnimationClip(nmc + '__RIG', c.duration, rig); this.clips.set(rc.name, rc); this.rigHold.push(rc.name); }
    }
    // miệng LazyRig
    this.mouths = []; this.mouth = {};
    for (const ch of LazyMouth.characters ? LazyMouth.characters(root) : []) { try { const m = new LazyMouth(root, {character: ch}); this.mouths.push(m); this.mouth[ch === 'rig.004' ? 'bin' : 'vy'] = m; } catch (e) {} }
    // tóc Vy: xương của armature HAIR PHYSIC'
    const hairArm = byName(root, "HAIR PHYSIC'");
    const hb = []; (hairArm || root).traverse(o => { if (o.isBone && hairArm && /^Bone/.test(o.name)) hb.push(o); });
    this.hair = new HairSpring(hb, {stiff: 60, damp: 8, gravity: 0.2, amount: 0.55});
    // bối cảnh: giấy video + rèm
    this.paper = P.scene; this.scene.add(this.paper);
    this.paperMesh = null; this.paper.traverse(o => { if (o.isMesh) { this.paperMesh = o; o.frustumCulled = false; } });
    this.paperMix = new THREE.AnimationMixer(this.paper); this.paperClip = P.animations[0] || null;
    this.vid = {a: this._video(), b: this._video()};
    this.vtex = {a: new THREE.VideoTexture(this.vid.a), b: new THREE.VideoTexture(this.vid.b)};
    for (const t of Object.values(this.vtex)) { t.colorSpace = THREE.NoColorSpace; t.flipY = false; t.minFilter = THREE.LinearFilter; t.generateMipmaps = false; }
    this.paperMat = new THREE.ShaderMaterial({
      uniforms: {uA: {value: this.vtex.a}, uB: {value: this.vtex.b}, uMix: {value: 0}, uFade: {value: 0}, uFlipU: {value: 0}},
      vertexShader: `#include <common>\n#include <morphtarget_pars_vertex>\nvarying vec2 vUv;void main(){vUv=uv;\n#include <begin_vertex>\n#include <morphtarget_vertex>\n#include <project_vertex>\n}`,
      fragmentShader: `uniform sampler2D uA,uB;uniform float uMix,uFade,uFlipU;varying vec2 vUv;void main(){vec2 u=vec2(mix(vUv.x,1.0-vUv.x,uFlipU),vUv.y);vec3 c=mix(texture2D(uA,u).rgb,texture2D(uB,u).rgb,uMix)*uFade;c=mix(c/12.92,pow((c+0.055)/1.055,vec3(2.4)),step(0.04045,c));gl_FragColor=vec4(c,1.0);\n#include <colorspace_fragment>\n}`,
      side: THREE.DoubleSide});
    if (this.paperMesh) {
      // Paper_Mat của Blender: mặt trước (Backfacing = 0) = Emission video, mặt sau = HANA Surface (giấy). Mặt trước giữ shader video
      // (phát thẳng màu video + crossfade intro→idle), mặt sau là graph HANA dịch nguyên văn trên bản sao dùng chung morph cuộn giấy
      this.paperMat.side = THREE.FrontSide; this.paperMesh.material = this.paperMat;
      const g = graphMaterial('Paper_Mat', {video: this.vtex.a});
      if (g) {
        const back = this.paperMesh.clone(); back.material = g; g.side = THREE.BackSide; g.defines = {...(g.defines || {}), NO_CLIP: 1}; back.morphTargetInfluences = this.paperMesh.morphTargetInfluences;
        back.onBeforeRender = () => { g.uniforms.uModel.value.copy(back.matrixWorld); };
        this.paperMesh.parent.add(back); this.paperBack = back;
      }
    }
    // rèm
    this.curtain = S.scene; this.scene.add(this.curtain); this.curtain.visible = false;
    this.curtainMats = [];
    const cjobs = [];
    this.curtain.traverse(o => { if (!o.isMesh) return; o.frustumCulled = false; { const ga = o.geometry.attributes; if (!ga._hana_uv && ga.uv) o.geometry.setAttribute('_hana_uv', ga.uv); } const m = o.material, ex = m.userData || {};
      let p = {}; try { p = JSON.parse(ex.hana_params_json || '{}'); } catch (e) {}
      cjobs.push(Promise.all([getTex('COBAN_pig.webp', true), getTex('COBAN_data.png', false)]).then(([pg, dt]) => { o.material = hanaSurfaceMaterial(p, {pig: pg || m.map, data: dt, name: 'Curtain'}); o.material.side = THREE.DoubleSide; this.curtainMats.push(o.material); })); });
    await Promise.all(cjobs);
    // phông + sàn cho chế độ rèm: gradient theo màu rèm (không để nền đen trống)
    {
      this.root.updateMatrixWorld(true); this.curtain.updateMatrixWorld(true);
      const cb = new THREE.Box3().setFromObject(this.curtain), cc = cb.getCenter(new THREE.Vector3());
      const fy = this.chars.bin ? new THREE.Box3().setFromObject(this.chars.bin.root).min.y : cb.min.y;
      const mk = () => { const c = document.createElement('canvas'); c.width = c.height = 256; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; };
      this._pbTex = {bg: mk(), fl: mk()};
      const bg = new THREE.Mesh(new THREE.PlaneGeometry(30, 16), new THREE.MeshBasicMaterial({map: this._pbTex.bg, toneMapped: false}));
      bg.position.set(cc.x, fy + 6, cb.min.z - 0.4);
      const fl = new THREE.Mesh(new THREE.PlaneGeometry(14, 10), new THREE.MeshBasicMaterial({map: this._pbTex.fl, toneMapped: false}));
      fl.rotation.x = -Math.PI / 2; fl.position.set(cc.x, fy - 0.005, cb.min.z + 4.6);
      this.pbSet = new THREE.Group(); this.pbSet.add(bg, fl); this.pbSet.visible = false; this.scene.add(this.pbSet);
    }
    this._shRT = new THREE.WebGLRenderTarget(2048, 2048, {depthTexture: new THREE.DepthTexture(2048, 2048, THREE.UnsignedIntType)});
    this._shCam = new THREE.PerspectiveCamera(18, 1, 2, 20);
    this._depthMat = new THREE.MeshDepthMaterial({side: THREE.DoubleSide});
    this._applyLights(MAPS.woodland.fill);
    this.setChars(['bin', 'vy']);
    // hậu kỳ dùng chung cho cả khung (nền video + nhân vật): glare / bloom nhẹ
    // render target có MSAA 4x: vẽ qua composer thì antialias của canvas không còn tác dụng → viền tóc, viền lông, mép rèm bị răng cưa
    this.composer = new EffectComposer(this.renderer, new THREE.WebGLRenderTarget(innerWidth, innerHeight, {type: THREE.HalfFloatType, samples: 4}));
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth, innerHeight), 0.16, 0.45, 0.93);
    this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.ready = true;
    step();
  }
  setMouth(who, cell) { const m = this.mouth[who]; if (m) { try { m.setExpression(cell); } catch (e) {} } }

  _video() { const v = document.createElement('video'); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.crossOrigin = 'anonymous'; return v; }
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
    const hide = [this.paper, this.curtain, this.pbSet].filter(Boolean), vis = hide.map(o => o.visible);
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
    const R = this.renderer, hide = [this.paper, this.curtain, this.pbSet].filter(Boolean), vis = hide.map(o => o.visible);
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

  // ------------------------------------------------------------------ nhân vật hiện trong khung
  setChars(list) {
    this.who = list.slice();
    for (const k in this.chars) {
      const on = list.includes(k), c = this.chars[k];
      c.root.visible = on; for (const n of c.extra) { const o = byName(this.root, n); if (o) o.visible = on; }
    }
    // một mình: dời nhân vật vào giữa khung
    const solo = list.length === 1 ? list[0] : null;
    for (const k in this.chars) { const r = this.chars[k].root; r.userData.x0 ??= r.position.x; r.position.x = r.userData.x0 + (solo === k ? (k === 'bin' ? 0.277 : -0.285) : 0); }
  }
  setCharDrop(k01) {   // 0 = đứng đúng chỗ, 1 = chìm hẳn dưới khung (đổi map tạm: kéo position)
    for (const k in this.chars) { const c = this.chars[k]; c.root.position.y = c.y0 - ease(Math.min(1, Math.max(0, k01))) * 1.6; }
  }

  // ------------------------------------------------------------------ nền
  setMode(mode, {map = 'woodland', curtain = 'cream'} = {}) {
    this.mode = mode;
    const pb = mode === 'photobooth';
    this.curtain.visible = pb; if (this.paper) this.paper.visible = !pb; if (this.pbSet) this.pbSet.visible = pb;
    if (pb) this.setCurtain(curtain);
    this._applyLights(pb ? {pos: [1.6, 1.3, 4.4], col: [1.0, 0.85, 0.7], k: 0.3} : MAPS[map].fill);
    this.setGrade(pb ? {lift: [0.008, 0.004, 0.004], gamma: [1, 1.01, 1.02], gain: [0.96, 0.92, 0.86], sat: 1.04, rim: [1, 0.86, 0.72], rimK: 1.0} : MAPS[map].grade);
    this.map = map;
  }
  setCurtain(id) {
    const c = CURTAINS.find(x => x.id === id) || CURTAINS[0];
    for (const m of this.curtainMats) { m.uniforms.uPalOn.value = 1; m.uniforms.uPalC.value.set(c.col); }   // Color.set(hex) → linear
    this.curtainId = c.id;
    if (this._pbTex) {
      const col = new THREE.Color(c.col), hex = k => '#' + col.clone().multiplyScalar(k).getHexString();
      const paint = (t, f) => { const g = t.image.getContext('2d'); f(g); t.needsUpdate = true; };
      paint(this._pbTex.bg, g => { const r = g.createRadialGradient(128, 150, 10, 128, 150, 180); r.addColorStop(0, hex(0.42)); r.addColorStop(1, hex(0.08)); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
      paint(this._pbTex.fl, g => { const r = g.createRadialGradient(128, 128, 6, 128, 128, 128); r.addColorStop(0, hex(0.55)); r.addColorStop(0.55, hex(0.22)); r.addColorStop(1, hex(0.05)); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
    }
  }
  setGrade(g) {
    // grade nhân vật cho khớp nền (lift / gamma / gain + bão hoà + màu rim) — thực hiện ở pass cuối chỉ cho lớp nhân vật
    SU.uGLift.value.fromArray(g.lift); SU.uGGamma.value.fromArray(g.gamma); SU.uGGain.value.fromArray(g.gain); SU.uGSat.value = g.sat;
    SU.uRimTint.value.setRGB(g.rim[0], g.rim[1], g.rim[2]); SU.uRimBoost.value = g.rimK;
  }
  // nạp video + đặt giấy ở trạng thái cuộn tròn (frame đầu của CTRL_Unroll), video đứng ở frame đầu
  async prepBackground(map) {
    const A = this.vid.a, B = this.vid.b, um = this.paperMat.uniforms;
    const src = n => this.url(BASE + 'video/' + map + '_' + n + '.mp4');
    if (this._bgMap !== map) {
      A.pause(); A.src = src('intro'); B.src = src('idle'); B.loop = true;
      await Promise.all([A, B].map(v => new Promise(r => { if (v.readyState >= 2) return r(); v.onloadeddata = () => r(); v.onerror = () => r(); v.load(); })));
      this._bgMap = map;
    }
    A.pause(); try { A.currentTime = 0; } catch (e) {}
    um.uMix.value = 0; um.uFade.value = 1;
    if (this.paperClip) { const a = this.paperMix.clipAction(this.paperClip); a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.play(); a.paused = true; this.paperMix.update(0); }
  }
  async playBackground(map, {unroll = true} = {}) {
    const A = this.vid.a, B = this.vid.b, um = this.paperMat.uniforms;
    if (this._bgMap !== map || !this.paperClip || this.paperMix.clipAction(this.paperClip).time > 0.001) await this.prepBackground(map);
    // giấy cuộn ra HẾT rồi mới chạy video intro (trong lúc cuộn, video đứng ở frame đầu)
    if (unroll && this.paperClip) { const a = this.paperMix.clipAction(this.paperClip); a.paused = false; await new Promise(r => { const iv = setInterval(() => { if (a.time >= this.paperClip.duration - 1e-3 || !a.isRunning()) { clearInterval(iv); r(); } }, 30); }); }
    else if (this.paperClip) { const a = this.paperMix.clipAction(this.paperClip); a.paused = false; a.time = this.paperClip.duration; this.paperMix.update(0); }
    A.currentTime = 0; try { await A.play(); } catch (e) {}
    return new Promise(res => {
      A.onended = () => {
        try { B.currentTime = 0; B.play(); } catch (e) {}
        const t0 = performance.now(), D = 180;
        const f = () => { const k = Math.min(1, (performance.now() - t0) / D); um.uMix.value = k; if (k < 1) requestAnimationFrame(f); };
        requestAnimationFrame(f);
        res();
      };
    });
  }

  // ------------------------------------------------------------------ animation
  _act(name) { const c = this.clips.get(name); return c ? this.mixer.clipAction(c) : null; }
  _group(list) { const out = []; for (const n of list) { if (n instanceof RegExp) { for (const [k] of this.clips) if (n.test(k)) out.push(this._act(k)); } else { const a = this._act(n); if (a) out.push(a); } } return out.filter(Boolean); }
  stopAll() { this.mixer.stopAllAction(); this.anim.cur = null; }
  // intro: Bin + Vy (hoặc 1 người) + hiệu ứng sao/xu; xong thì giữ frame cuối
  playIntro() {
    this.stopAll(); this.hair.on = false; this.hair.reset();
    const acts = [];
    if (this.who.includes('bin')) acts.push(...this._group(LINK.INTRO));
    if (this.who.includes('vy')) acts.push(...this._group(LINK.INTRO_VY));
    if (this.who.length === 2) acts.push(...this._group(LINK.INTRO_FX));
    this.fx.forEach(o => { o.visible = this.who.length === 2; });
    let dur = 0, main = null;
    for (const a of acts) { a.reset(); a.setLoop(THREE.LoopOnce, 1); a.clampWhenFinished = true; a.enabled = true; a.setEffectiveWeight(1); a.play(); if (/^(INTRO|INTRO_VY)$/.test(a.getClip().name) && a.getClip().duration > dur) { dur = a.getClip().duration; main = a; } }
    this.anim.cur = {acts, name: 'INTRO'}; this.anim.state = 'intro';
    this.setMouth('bin', 0); this.setMouth('vy', 0);
    // xong khi clip intro chạy hết (theo thời gian animation, không theo đồng hồ — máy chậm vẫn khớp)
    const doneP = new Promise(r => { const iv = setInterval(() => { if (!main || main.time >= dur - 1e-3 || !main.isRunning()) { clearInterval(iv); r(); } }, 50); });
    return doneP.then(() => new Promise(res => (() => { this.anim.state = 'held'; this.setMouth('bin', 6); this.setMouth('vy', 4); this.fx.forEach(o => { o.visible = false; }); this.hair.on = false; res(); })()));
  }
  // pose: lần đầu blend thẳng từ frame cuối intro; các lần sau A → neutral (frame đầu của clip pose) → B
  pose(kind, n, {fast = false} = {}) {
    const list = kind === 'couple' ? LINK.CP(n) : kind === 'bin' ? LINK.PTB_BIN(n) : LINK.PTB_VY(n);
    const next = this._group(list);
    if (!next.length) return false;
    const prev = this.anim.cur ? this.anim.cur.acts : [];
    const first = !this.anim.cur || this.anim.cur.name === 'INTRO';
    const T1 = fast ? 0.14 : first ? 0.38 : 0.22, T2 = fast ? 0.16 : 0.26;
    for (const a of next) { a.reset(); const lp = false; a.setLoop(lp ? THREE.LoopRepeat : THREE.LoopOnce, lp ? Infinity : 1); a.clampWhenFinished = true; a.enabled = true; a.setEffectiveTimeScale(first ? 1 : 0); a.setEffectiveWeight(1); a.play(); }
    for (const a of prev) if (!next.includes(a) && !/__RIG$/.test(a.getClip().name)) a.fadeOut(T1);
    for (const a of next) a.fadeIn(T1);
    if (!first) {
      // giữ B ở frame 0 (= neutral) trong lúc A tan về, rồi chạy B từ neutral tới dáng
      clearTimeout(this._pt);
      this._pt = setTimeout(() => { for (const a of next) a.setEffectiveTimeScale(1); }, T1 * 1000);
    }
    this.anim.cur = {acts: next.concat(prev.filter(a => /__RIG$/.test(a.getClip().name))), name: list[0]}; this.anim.state = 'pose';
    this.hair.on = false;
    return true;
  }

  // ------------------------------------------------------------------ khung ngắm
  // aspect của ô ảnh; fov dọc tự nới cho khung hẹp để 2 nhân vật vẫn vừa (bề ngang tối thiểu ~ 70% khung 16:9 gốc)
  fovFor(aspect) {
    const base = this.baseFov * Math.PI / 180, hHalf = Math.atan(Math.tan(base / 2) * (16 / 9)) * (this.who && this.who.length === 1 ? 0.52 : 0.74);
    const need = 2 * Math.atan(Math.tan(hHalf) / aspect);
    return Math.max(base, need) * 180 / Math.PI;
  }
  frameFor(aspect, k = 1) { // trả về {fov, rect} cho màn hình hiện tại
    const W = innerWidth, H = innerHeight;
    let h = Math.max(120, Math.min(H * 0.72, H - 2 * 128)), w = h * aspect; const mw = Math.max(200, W - 2 * 180); if (w > mw) { w = mw; h = w / aspect; }
    // ô ngắm nằm giữa màn hình: fov màn hình sao cho phần trong ô = đúng ảnh sẽ chụp (fovFor của ô)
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
  // biên dịch trước toàn bộ shader (song song nếu GPU hỗ trợ) lúc màn hình tải — tránh khựng/treo khi nhân vật xuất hiện
  async warm() {
    if (this._warm) return; this._warm = true;
    const keep = [];
    const vis = o => { keep.push([o, o.visible]); o.visible = true; };
    for (const k in this.chars) vis(this.chars[k].root);
    [this.paper, this.curtain, this.pbSet].filter(Boolean).forEach(vis);
    this.fx.forEach(vis);
    this.root.updateMatrixWorld(true);
    // QUAN TRỌNG: tham số chương trình shader phụ thuộc render target đang gắn (màu ra tuyến tính khi vẽ qua EffectComposer).
    // Biên dịch sẵn đúng với RT của composer, nếu không lúc nhân vật xuất hiện sẽ biên dịch lại đồng bộ → treo trang.
    const R = this.renderer, prevRT = R.getRenderTarget();
    try {
      for (const rt of [this.composer ? this.composer.readBuffer : null, null]) {
        R.setRenderTarget(rt);
        if (R.compileAsync) await R.compileAsync(this.scene, this.cam); else R.compile(this.scene, this.cam);
      }
    } catch (e) { console.warn('[studio] warm', e); }
    R.setRenderTarget(prevRT);
    // 1 khung thật (ẩn) để mọi pass phụ (bóng, AO, bloom) cũng được biên dịch lúc đang ở màn hình tải
    try { this._renderShadow(); this._renderAO && this._renderAO(); if (this.composer) this.composer.render(); } catch (e) { console.warn('[studio] warm frame', e); }
    keep.forEach(([o, v]) => { o.visible = v; });
  }
  start() {
    if (this._raf) return;
    document.body.appendChild(this.layer);
    this.resize();
    this._raf = tick((dt, t) => this.frame(dt, t));
  }
  stop() { if (this._raf) { this._raf(); this._raf = null; } this.layer.remove(); try { this.vid.a.pause(); this.vid.b.pause(); } catch (e) {} }
  resize() {
    const W = innerWidth, H = innerHeight;
    this.renderer.setSize(W, H); if (this.composer) { this.composer.setSize(W, H); }
    this.cam.aspect = W / H; this.cam.updateProjectionMatrix();
  }
  setView(fov) { this.view.fov = fov; }
  // ------------------------------------------------------------------ mặt: dịch nguyên văn từ RIG_LINK_REPORT (face-rig.js)
  //  · driver shape key:  value = p0 + clamp(<FaceBoard>.Blink LOC_X local, 0, 1)   (+ chớp ngẫu nhiên như người thật)
  //  · mắt: Damped Track (-Y Blender = +Z glTF) tới LazyRig_EyeAim_<mắt>; điểm aim nằm trên tia giữa 2 mắt → EyeTarget, cách 'dist',
  //    2 điểm aim cách nhau gain × khoảng cách 2 mắt (EyeGain của LazyRig)
  //  · chân mày: Armature modifier thứ hai (LazyRig BrowRig) — trọng số thật lấy từ Blender, phần còn lại theo đầu
  _setupFace(root) {
    root.updateMatrixWorld(true);
    const W = o => o.getWorldPosition(new THREE.Vector3());
    const F = this.face = {chars: [], eyes: []};
    const byName = n => root.getObjectByName(n);
    const boards = new Map();
    for (const d of BLINK_DRIVERS) {
      const board = byName(d.board); if (!board) continue;
      let ctrl = null; board.traverse(o => { if (!ctrl && o.name.replace(/_\d+$/, '') === d.ctrl) ctrl = o; });
      if (!ctrl) continue;
      if (!boards.has(d.board)) boards.set(d.board, {ctrl, axis: d.axis, meshes: [], next: 1 + Math.random() * 2, t0: -9, dbl: false});
      const ch = boards.get(d.board);
      for (const mn of d.meshes) { const o = byName(mn); if (!o) continue;
        o.traverse(m => { if (m.isMesh && m.morphTargetDictionary && m.morphTargetDictionary[d.key] !== undefined) { const k = m.morphTargetDictionary[d.key]; m.morphTargetInfluences[k] = 0; ch.meshes.push([m, k]); } }); }
    }
    F.chars = [...boards.values()];
    // mắt
    for (const g of EYE_AIMS) {
      const tg = byName(g.target), eyes = g.eyes.map(byName).filter(Boolean); if (!tg || !eyes.length) continue;
      const sc = root.getWorldScale(new THREE.Vector3()).x;
      F.eyes.push({tg, dist: g.dist * sc, gain: g.gain, eyes: eyes.map(o => ({o, q0: o.quaternion.clone()}))});
    }
    // chân mày: skin lại vào xương LZB (trọng số Blender), phần trọng số còn thiếu gắn vào xương đầu để vẫn theo đầu
    for (const [mn, data] of Object.entries(BROW_WEIGHTS)) {
      const o = byName(mn); const rig = byName(data.rig);
      let mesh = null; if (o) o.traverse(m => { if (!mesh && m.isSkinnedMesh) mesh = m; });
      if (!mesh || !rig) continue;
      try {
        const bones = []; rig.traverse(b => { if (b.isBone && /^LZB_/.test(b.name)) bones.push(b); });
        let head = rig.parent; while (head && !/^c_headx/.test(head.name)) head = head.parent;
        if (!bones.length || !head) continue;
        const all = [...bones, head], idx = new Map(bones.map((b, i) => [b.name, i])), H = bones.length;
        mesh.skeleton.update();
        const g = mesh.geometry.clone(), n = g.attributes.position.count;
        if (n !== data.n) { console.warn('[studio] brow: số đỉnh khác Blender', mn, n, data.n); continue; }
        const inv = mesh.matrixWorld.clone().invert(), pos = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), v = new THREE.Vector3();
        for (let i = 0; i < n; i++) {
          mesh.getVertexPosition(i, v); v.applyMatrix4(mesh.matrixWorld).applyMatrix4(inv); pos.set([v.x, v.y, v.z], i * 3);
          const ws = data.w[i].filter(([b]) => idx.has(b)).sort((x, y) => y[1] - x[1]).slice(0, 3); let sum = 0;
          ws.forEach(([b, w], k) => { si[i * 4 + k] = idx.get(b); sw[i * 4 + k] = w; sum += w; });
          if (sum > 1) { for (let k = 0; k < ws.length; k++) sw[i * 4 + k] /= sum; sum = 1; }
          si[i * 4 + 3] = H; sw[i * 4 + 3] = 1 - sum;
        }
        g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
        g.morphAttributes = {}; g.computeVertexNormals(); g.computeBoundingSphere();
        mesh.geometry = g; mesh.morphTargetInfluences = undefined; mesh.morphTargetDictionary = undefined;
        const sk = new THREE.Skeleton(all); sk.calculateInverses(); mesh.bind(sk, mesh.matrixWorld.clone());
      } catch (e) { console.warn('[studio] brow', mn, e); }
    }
  }
  _updateFace(dt) {
    const F = this.face; if (!F) return; const t = this._ft = (this._ft || 0) + dt;
    // clip chớp mắt của dáng / intro đang chạy → không chen chớp ngẫu nhiên; chờ clip chạy hết rồi mới hẹn lần chớp kế
    const authored = this.mixer._actions.some(a => a.isRunning() && a.getEffectiveWeight() > 0 && /blink|FaceBoard|EYE_(OPEN|CLOSE)|SphereKeys/i.test(a.getClip().name));
    for (const c of F.chars) {
      if (authored) { c.next = Math.max(c.next, t + 1.5 + Math.random() * 2.5); if (t - c.t0 > 0.4) c.t0 = -9; }
      else if (t >= c.next) { c.t0 = t; c.dbl = Math.random() < 0.18; c.next = t + 2 + Math.random() * 3.5; }
      const blinkAt = x => { const k = (t - x) / 0.16; return k < 0 || k > 1 ? 0 : k < 0.4 ? k / 0.4 : k < 0.55 ? 1 : 1 - (k - 0.55) / 0.45; };
      const r = Math.max(blinkAt(c.t0), c.dbl ? blinkAt(c.t0 + 0.24) : 0);
      const drv = THREE.MathUtils.clamp(c.ctrl.position.getComponent(c.axis), 0, 1);   // p0 (custom prop "Blink" của Key) = 0
      for (const [m, k] of c.meshes) m.morphTargetInfluences[k] = Math.min(1, Math.max(r, drv, m.userData._blA || 0));
    }
    // 2 mắt chạy chung shape key (Blink, Key 1…): action có thể chỉ key 1 bên (BIN_CP_6_SphereKeys) → đồng bộ theo giá trị lớn hơn
    for (const g of F.eyes) {
      const ms = []; for (const e of g.eyes) e.o.traverse(m => { if (m.isMesh && m.morphTargetInfluences) ms.push(m); });
      if (ms.length < 2) continue; const n = Math.min(...ms.map(m => m.morphTargetInfluences.length));
      for (let k = 0; k < n; k++) { let v = 0; for (const m of ms) v = Math.max(v, m.morphTargetInfluences[k]); for (const m of ms) m.morphTargetInfluences[k] = v; }
    }
    const T = new THREE.Vector3(), M = new THREE.Vector3(), P = new THREE.Vector3(), A = new THREE.Vector3(), pq = new THREE.Quaternion(), wq = new THREE.Quaternion(), d0 = new THREE.Vector3(), q = new THREE.Quaternion();
    for (const g of F.eyes) {
      g.tg.getWorldPosition(T); M.set(0, 0, 0);
      for (const e of g.eyes) { e.o.quaternion.copy(e.q0); e.o.updateMatrixWorld(); M.add(e.o.getWorldPosition(P)); }
      M.multiplyScalar(1 / g.eyes.length);
      const dir = T.clone().sub(M).normalize(), aimMid = M.clone().addScaledVector(dir, g.dist);
      for (const e of g.eyes) {
        const p = e.o.getWorldPosition(P);
        A.copy(aimMid).addScaledVector(p.clone().sub(M), g.gain);            // EyeAim_<mắt>
        e.o.parent.getWorldQuaternion(pq); wq.copy(pq).multiply(e.q0);
        d0.set(0, 0, 1).applyQuaternion(wq);                                  // trục -Y của Blender
        q.setFromUnitVectors(d0, A.sub(p).normalize());                       // Damped Track = xoay ngắn nhất
        e.o.quaternion.copy(pq.invert().multiply(q).multiply(wq));
      }
    }
  }
  _faceBeforeMixer() {   // trọng số Blink do action đặt (nếu có) ghi nhận riêng, không cộng dồn với chớp ngẫu nhiên
    const F = this.face; if (!F) return;
    for (const c of F.chars) for (const [m, k] of c.meshes) m.morphTargetInfluences[k] = 0;
  }
  _faceAfterMixer() {
    const F = this.face; if (!F) return;
    for (const c of F.chars) for (const [m, k] of c.meshes) m.userData._blA = m.morphTargetInfluences[k];
  }

  frame(dt, t) {
    dt *= window.__pbTimeScale || 1;
    SU.uTime.value = t;
    // nhân vật chuyển động 24 fps (giật khung như hoạt hình); giấy cuộn, video, hậu kỳ vẫn chạy theo khung hình màn hình
    this._acc = (this._acc || 0) + dt; let cdt = 0;
    if (this._acc >= 1 / 24) { cdt = Math.floor(this._acc * 24) / 24; this._acc -= cdt; }
    if (cdt > 0) { this._faceBeforeMixer(); this.mixer.update(cdt); this._faceAfterMixer(); }
    this.paperMix.update(dt);
    this.root.updateMatrixWorld(true); if (cdt > 0) { this._updateFace(cdt); this.root.updateMatrixWorld(true); }
    // physic tóc tắt: tóc chạy theo key animation (người dùng tự key)
    this._renderShadow(); this._renderAO();
    const ae = this.anim.cur && this.anim.cur.acts.some(a => /vy_exp/.test(a.getClip().name));
    for (const m of this.mouths) { try { if (ae && m === this.mouth.vy) applyLazyRigExpression(m); m.update(dt); } catch (e) {} }
    // fov tiến dần về khung đang ngắm ("ống kính thu lại")
    this.cam.fov += (this.view.fov - this.cam.fov) * Math.min(1, dt * 7); this.cam.updateProjectionMatrix();
    if (this.composer) this.composer.render(); else this.renderer.render(this.scene, this.cam);
  }
}
