// 🦌 CƯỠI TUẦN LỘC — mùa Giáng sinh, sân thượng nhà L2 (map xmasdeck), bãi bên phải.
// Ghim "Cưỡi tuần lộc" → (có người kia cùng map: mời) → lên xe → cất cánh qua cổng (+x) → bay một vòng quanh nhà + vườn VIBE LAB
// → WIND (A kéo dây, B ghì người: xe chao rồi ổn) → GIFT (túi trượt, tự chạy) → FINALE ở cây Royal festival tree sau vườn
// (A thả quà xoắn xuống gốc, B đưa sao lên đỉnh, chạm cùng một nhịp; 2/2 bấm trúng = reveal lớn, 1/2 – 0/2 vẫn tới đích, đèn thường)
// → bay về, dừng ngoài cổng, lùi vào sân. Asset: assets/xmas-ride/ (tools/xmas/export_sleigh.py, export_tree.py — từ bộ NOEL của bạn).
// Toạ độ: map xmasdeck (sàn sân thượng y = 0; vườn = glTF vườn + (9.6, −13.06, −2.0)). Mọi số chỉnh nhanh ở khối CẤU HÌNH.
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {vurl} from '../manifest.js';
import {MAP_CONFIGS} from '../map-configs.js';
import {SFX} from '../sfx.js';
import {hold, toast} from '../ui/overlay.js';
import {QTE_WIN, PRE_ARC, SETTLE, ACTIONS, buildCues, windowsOf, clockOffset, createSession} from './xmas-ride/timeline.js';
import {createDirector, SHOTS} from './xmas-ride/shots.js';
import {mountRideUi} from './xmas-ride/ride-ui.js';
import {CLIPS, checkClips} from './xmas-ride/clips.js';

// ---------------------------------------------------------------- CẤU HÌNH
const S = 1.5;                                   // tỉ lệ xe + tuần lộc (file gốc: xe dài 2.4 m → 3.6 m)
const PARK = new THREE.Vector3(24.05, 0.03, -8.78);   // gốc xe khi đậu trên sân cất cánh
const PARK_YAW = Math.PI / 2;                    // sân 90°: mũi tuần lộc hướng +x = ra cổng "Santa Departure Terminal"
// bố cục từ santa-layout.json (toạ độ xe, chưa nhân tỉ lệ, +z = hướng tới)
const LAY = {deerL: [-0.502, -0.003, 2.169], deerR: [0.268, -0.003, 2.169], hitchL: [-0.248, 0.362, 1.184], hitchR: [0.013, 0.362, 1.184]};
// hai đệm ghế (A = người bấm ghim, B = người được mời / tự chạy): tâm đệm, mặt đệm y 0.67
const SEAT = {A: [0.07, 0.67, -0.6], B: [-0.305, 0.67, -0.6]};
const GROUND = -13.06;                           // mặt vườn trong toạ độ map xmasdeck
const TREE = new THREE.Vector3(14.6, GROUND, -44); // cây Royal festival tree: ngoài hàng rào sau vườn (glTF vườn 5, 0, −42)
const TS = 0.3;                                  // cây gốc cao 48.3 m → 14.5 m
const TREE_TOP = 48.3, STAR_BASE = 44.67;        // (royal-tree.json, chưa nhân tỉ lệ)
const VC = 9;                                   // tốc độ bay hành trình (m/s)
const BEAT = 0.6;                                // 100 BPM: chạm cùng nhịp, giữ nửa nhịp
const HOVER = new THREE.Vector3(TREE.x - 11.2, GROUND + 0.5 * 14.5 - 0.6, TREE.z + 3.6);   // xe đứng trước cây, ghế ngang ~55% chiều cao cây
// lộ trình (map xmasdeck): cất cánh thẳng qua cổng (+x), vòng ra trước nhà → tây → sau → đông, vòng trước lần 2, bay ngang mái, tới cây;
// về: vòng rộng phía đông, dừng NGOÀI cổng (mũi vẫn quay ra), rồi lùi vào sân đúng theo đường cất cánh (BACK) → không quẹt tường / lan can.
// 4 điểm đầu là đường cất cánh đã quét va chạm (453 tư thế) — đừng sửa lẻ.
const OUTSIDE = [48, 0.35, -8.3];                // điểm dừng ngoài cổng trước khi lùi vào
const ROUTE = [
  [24.05, 0.03, -8.78], [26.45, 0.12, -8.78], [32.45, 0.5, -8.78], [40.45, 0.2, -7.83],
  [46, -1.2, -1.5], [42, -2.6, 7.5], [30, -3, 11.2],                                       // quành phải ra trước nhà
  [17, -3, 11], [4, -3.5, 10.5], [-10, -3.5, 6.5], [-15, -3, -6], [-12, -2.5, -19],         // lướt ngang mặt tiền, vòng sang vườn tây
  [4, -2, -21.5], [24, -2, -21.5], [40, -2.5, -17], [45, -2.5, -3],                         // vườn sau (WIND) → vườn đông (xa cổng)
  [36, 1.0, 9], [20, 5, 12], [10, 9, 5], [8, 11, -6], [9, 6, -22],                          // vòng trước lần 2 (GIFT), vút lên bay ngang qua mái nhà gỗ
  [2, -4, -31], [HOVER.x, HOVER.y, HOVER.z],                                                // hạ xuống trước cây (FINALE)
  [TREE.x - 2, GROUND + 9, TREE.z + 11], [27, -0.5, -31], [38, 0.6, -24], [42.5, 0.5, -14.5], OUTSIDE];
const BACK = [[24.05, 0.03, -8.78], [26.45, 0.12, -8.78], [32.45, 0.5, -8.78], [40.45, 0.4, -8.6], OUTSIDE];   // lùi vào sân (đi ngược từ cuối về đầu)
const T_TURN = 0.7, T_BACK = 7.5;                // giây: đứng chỉnh mũi ngoài cổng · lùi vào chỗ đậu
// điểm nút: [chỉ số trong ROUTE, tốc độ m/s]; 'H' = dừng ở cây cho FINALE
const KNOTS = [[0, 0], [3, VC * 0.62], [7, VC], [11, VC], [16, VC], [19, VC * 0.9], [22, 0, 'H'], [25, VC * 0.6], [27, 0]];
const EV_WIND = 12, EV_GIFT = 16;                // sự kiện ở điểm ROUTE nào
const OUT = {A: [24.5, -6.38], B: [23.3, -6.38]};    // chỗ đứng khi xuống xe (cạnh xe, phía lối vào sân)

const NAME = {bin: 'Bin', vy: 'Vy'};
const lerp = (a, b, t) => a + (b - a) * t, clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const smooth = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

export default {
  id: 'xmas-ride',
  async init(ctx) {
    if (ctx.mapId !== 'xmasdeck' || !MAP_CONFIGS.xmasdeck) return;
    const V = window.VY; if (!V || !V.scene) return;
    const scene = V.scene, camera = V.camera, controls = V.controls, api = V.api;
    const me = ctx.slot || 'bin', them = ctx.other || (me === 'bin' ? 'vy' : 'bin');
    const toon = m => { try { if (api.toonMat) api.toonMat(m); } catch (e) {} return m; };

    // ================================================================ ASSET
    const loader = new GLTFLoader();
    const [gS, gD, gT, binT] = await Promise.all([
      loader.loadAsync(vurl('assets/xmas-ride/santa-sleigh.glb')), loader.loadAsync(vurl('assets/xmas-ride/santa-deer.glb')),
      loader.loadAsync(vurl('assets/xmas-ride/royal-tree.glb')), fetch(vurl('assets/xmas-ride/royal-tree.bin')).then(r => r.arrayBuffer())]);
    const toonify = root => root.traverse(o => {
      if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const conv = m => { const n = new THREE.MeshStandardMaterial({color: m.color, map: m.map || null, roughness: 0.85, metalness: 0});
        if (n.map) n.map.colorSpace = THREE.SRGBColorSpace; n.name = m.name; return toon(n); };
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material);
    });

    // ---- xe + 2 tuần lộc
    const rig = new THREE.Group(); rig.name = 'XR_Rig'; scene.add(rig);
    const body = new THREE.Group(); body.scale.setScalar(S); rig.add(body);     // mọi thứ trong body dùng toạ độ file (chưa nhân tỉ lệ)
    const sleigh = gS.scene; toonify(sleigh); body.add(sleigh);
    const hitch = {L: sleigh.getObjectByName('HITCH_L'), R: sleigh.getObjectByName('HITCH_R')};
    toonify(gD.scene);
    const gallop = gD.animations[0];
    const deer = ['L', 'R'].map((s, i) => {
      const d = SkeletonUtils.clone(gD.scene); const p = LAY['deer' + s]; d.position.set(p[0], p[1], p[2]); body.add(d);
      const mx = new THREE.AnimationMixer(d), a = mx.clipAction(gallop); a.play(); a.time = i * 0.21; a.timeScale = 0;
      return {d, mx, a, collar: d.getObjectByName('COLLAR')};
    });
    // dây cương: ống mảnh từ móc xe tới vòng cổ, võng nhẹ theo tốc độ
    const ropeMat = toon(new THREE.MeshStandardMaterial({color: 0x2a0b06, roughness: 0.9}));
    const ropes = ['L', 'R'].map(() => { const m = new THREE.Mesh(new THREE.BufferGeometry(), ropeMat); m.castShadow = true; m.frustumCulled = false; scene.add(m); return m; });
    const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _m = new THREE.Vector3();
    function updRopes(sag) {
      ['L', 'R'].forEach((s, i) => {
        const h = hitch[s], c = deer[i].collar; if (!h || !c) return;
        h.getWorldPosition(_a); c.getWorldPosition(_b); _m.addVectors(_a, _b).multiplyScalar(0.5); _m.y -= sag;
        const curve = new THREE.QuadraticBezierCurve3(_a.clone(), _m.clone(), _b.clone());
        ropes[i].geometry.dispose(); ropes[i].geometry = new THREE.TubeGeometry(curve, 10, 0.022, 5, false);
      });
    }
    // túi quà (GIFT): túi đỏ sau lưng ghế
    const bagMat = toon(new THREE.MeshStandardMaterial({color: 0x9b1d22, roughness: 0.9}));
    const bag = new THREE.Mesh(new THREE.SphereGeometry(0.13, 12, 10), bagMat); bag.scale.set(1, 1.2, 1); bag.castShadow = true;
    const BAG0 = new THREE.Vector3(0.36, 0.86, -0.92); bag.position.copy(BAG0); body.add(bag);

    // ---- cây Royal festival tree
    const tree = new THREE.Group(); tree.name = 'XR_Tree'; tree.position.copy(TREE); tree.scale.setScalar(TS); scene.add(tree);
    const lit = {h: {value: -1}, on: {value: 0}, t: {value: 0}};   // h: đèn sáng tới độ cao này (đơn vị file), on: độ sáng 0..1
    const litVS = 'varying float vY;void main(){vY=position.y;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}';
    const litMat = new THREE.ShaderMaterial({uniforms: {uH: lit.h, uOn: lit.on, uT: lit.t}, vertexShader: litVS, toneMapped: false,
      fragmentShader: 'uniform float uH,uOn,uT;varying float vY;void main(){float a=smoothstep(uH+1.5,uH-1.5,vY)*uOn;float tw=0.75+0.25*sin(vY*3.1+uT*3.0);' +
        'vec3 off=vec3(0.16,0.09,0.03);vec3 on=vec3(1.0,0.72,0.32)*(1.3+0.5*tw);gl_FragColor=vec4(mix(off,on,a),1.0);}'});
    gT.scene.traverse(o => {
      if (!o.isMesh) return;
      const conv = m => (/Light|Festoon/.test(m.name) ? litMat : toon(new THREE.MeshStandardMaterial({color: m.color, roughness: 0.9})));
      o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material); o.castShadow = true; o.receiveShadow = true;
    });
    const core = gT.scene.getObjectByName('CORE'), starSrc = gT.scene.getObjectByName('STAR'), boughSrc = gT.scene.getObjectByName('BOUGH');
    if (core) tree.add(core);
    // cành: InstancedMesh theo từng mảnh vật liệu của cành mẫu (216 cành)
    const F = new Float32Array(binT), META = {bough: [0, 216], ruby: [13824, 129], gold: [22080, 129], blue: [30336, 129], fairy: [38592, 6021]};
    const mats = k => { const [off, n] = META[k], out = []; for (let i = 0; i < n; i++) out.push(new THREE.Matrix4().fromArray(F, off / 4 + i * 16)); return out; };
    if (boughSrc) {
      const M = mats('bough'), parts = []; boughSrc.traverse(o => { if (o.isMesh) parts.push(o); });
      parts.forEach(p => { const im = new THREE.InstancedMesh(p.geometry, p.material, M.length); M.forEach((m, i) => im.setMatrixAt(i, m)); im.castShadow = true; tree.add(im); });
    }
    // quả châu: cầu nhỏ instanced (3 màu)
    [['ruby', 0x9c1420], ['gold', 0xd6a43a], ['blue', 0x2346a8]].forEach(([k, c]) => {
      const M = mats(k), g = new THREE.SphereGeometry(0.42, 10, 8), im = new THREE.InstancedMesh(g, toon(new THREE.MeshStandardMaterial({color: c, roughness: 0.35, metalness: 0.2})), M.length);
      const p = new THREE.Vector3(), q = new THREE.Quaternion(), s = new THREE.Vector3();
      M.forEach((m, i) => { m.decompose(p, q, s); const k2 = Math.max(s.x, s.y, s.z); im.setMatrixAt(i, new THREE.Matrix4().compose(p, q, new THREE.Vector3(k2, k2, k2))); });
      tree.add(im);
    });
    // đèn tiên: 6021 điểm sáng, sáng theo tầng từ dưới lên
    {
      const [off, n] = META.fairy, pos = new Float32Array(n * 3); pos.set(F.subarray(off / 4, off / 4 + n * 3));
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
      const pm = new THREE.ShaderMaterial({uniforms: {uH: lit.h, uOn: lit.on, uT: lit.t}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
        vertexShader: 'uniform float uH,uOn,uT;varying float vA;void main(){float a=smoothstep(uH+1.2,uH-1.2,position.y)*uOn;float tw=0.6+0.4*sin(uT*2.4+position.x*7.0+position.z*5.0);vA=a*tw;' +
          'vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=(2.0+5.0*a)*(60.0/-mv.z);gl_Position=projectionMatrix*mv;}',
        fragmentShader: 'varying float vA;void main(){float r=length(gl_PointCoord-0.5);if(r>0.5)discard;gl_FragColor=vec4(vec3(1.0,0.78,0.42)*(0.4+1.6*vA),smoothstep(0.5,0.0,r)*(0.12+0.88*vA));}'});
      const pts = new THREE.Points(g, pm); pts.frustumCulled = false; tree.add(pts);
    }
    // sao (B mang lên đỉnh) — trước FINALE: ẩn
    const star = new THREE.Group(); if (starSrc) { starSrc.position.set(0, 0, 0); star.add(starSrc); } star.scale.setScalar(TS); star.visible = false; scene.add(star);
    const STAR_AT = TREE.clone().add(new THREE.Vector3(0, STAR_BASE * TS, 0));
    // quà (A thả): 6 hộp, đáp quanh gốc cây
    const giftCols = [0xc8242c, 0x2f8a4a, 0xe0b04a, 0x2c5aa8, 0xc8242c, 0xf2ead8];
    const gifts = giftCols.map((c, i) => {
      const g = new THREE.Group(), sz = 0.42 + (i % 3) * 0.12;
      const box = new THREE.Mesh(new THREE.BoxGeometry(sz, sz * 0.85, sz), toon(new THREE.MeshStandardMaterial({color: c, roughness: 0.8})));
      const rib = toon(new THREE.MeshStandardMaterial({color: i % 2 ? 0xf3d27a : 0xffffff, roughness: 0.6}));
      const r1 = new THREE.Mesh(new THREE.BoxGeometry(sz * 1.03, sz * 0.87, sz * 0.18), rib), r2 = new THREE.Mesh(new THREE.BoxGeometry(sz * 0.18, sz * 0.87, sz * 1.03), rib);
      [box, r1, r2].forEach(m => { m.castShadow = true; g.add(m); }); g.visible = false; scene.add(g); return {g, sz};
    });
    // lấp lánh khi chạm (2/2): hạt bay ra từ đỉnh + gốc
    const SP = 260, spPos = new Float32Array(SP * 3), spVel = new Float32Array(SP * 3), spLife = new Float32Array(SP);
    const spG = new THREE.BufferGeometry(); spG.setAttribute('position', new THREE.BufferAttribute(spPos, 3).setUsage(THREE.DynamicDrawUsage));
    const spM = new THREE.PointsMaterial({color: 0xffe2a0, size: 0.35, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false});
    const spark = new THREE.Points(spG, spM); spark.frustumCulled = false; spark.visible = false; scene.add(spark);
    function burst(at, n, speed) {
      let k = 0; for (let i = 0; i < SP && k < n; i++) { if (spLife[i] > 0) continue; k++;
        spPos.set([at.x, at.y, at.z], i * 3); const th = Math.random() * 6.283, ph = Math.acos(2 * Math.random() - 1), v = speed * (0.4 + Math.random() * 0.8);
        spVel.set([Math.sin(ph) * Math.cos(th) * v, Math.abs(Math.cos(ph)) * v * 0.8 + 1, Math.sin(ph) * Math.sin(th) * v], i * 3); spLife[i] = 1.2 + Math.random() * 0.8; }
      spark.visible = true;
    }
    function stepSpark(dt) {
      if (!spark.visible) return; let any = false;
      for (let i = 0; i < SP; i++) { if (spLife[i] <= 0) { spPos[i * 3 + 1] = -1e4; continue; } any = true; spLife[i] -= dt;
        spVel[i * 3 + 1] -= 2.5 * dt; for (let a = 0; a < 3; a++) spPos[i * 3 + a] += spVel[i * 3 + a] * dt; }
      spG.attributes.position.needsUpdate = true; if (!any) spark.visible = false;
    }

    // ================================================================ LỘ TRÌNH + NHỊP
    const curve = new THREE.CatmullRomCurve3(ROUTE.map(p => new THREE.Vector3(p[0], p[1], p[2])), false, 'centripetal');
    curve.arcLengthDivisions = 3000;
    const LEN = curve.getLengths(3000), L = LEN[LEN.length - 1];
    const sOfIdx = i => LEN[Math.round(i / (ROUTE.length - 1) * 3000)];
    // dựng dòng thời gian: các đoạn di chuyển (Hermite theo tốc độ đầu/cuối) + đoạn dừng FINALE
    const FIN = {arrive: 0, qte0: 0.6, launch: 2.0, star: 2.0 + BEAT / 2, contact: 0, hold: BEAT / 2, pull: 3.6, wide: 2.0};
    const phases = []; let T0 = 0;
    for (let k = 0; k < KNOTS.length - 1; k++) {
      const [i0, v0, tag] = KNOTS[k], [i1, v1] = KNOTS[k + 1], s0 = sOfIdx(i0), s1 = sOfIdx(i1);
      if (tag === 'H') {   // dừng ở cây: chạm phải rơi đúng nhịp (tính từ lúc cất cánh)
        let tc = T0 + FIN.launch + 2.4; tc = Math.round(tc / BEAT) * BEAT; FIN.contact = tc - T0;
        const d = FIN.contact + FIN.hold + FIN.pull + FIN.wide; phases.push({t0: T0, t1: T0 + d, hold: true, s0}); FIN.t = T0; T0 += d;
      }
      const d = 2 * (s1 - s0) / Math.max(0.5, v0 + v1); phases.push({t0: T0, t1: T0 + d, s0, s1, v0, v1}); T0 += d;
    }
    const FLY_T = T0, RIDE_T = FLY_T + T_TURN + T_BACK;   // bay xong ở ngoài cổng → lùi vào
    const back = new THREE.CatmullRomCurve3(BACK.map(p => new THREE.Vector3(...p)), false, 'centripetal'); back.arcLengthDivisions = 600; const BL = back.getLength();
    const tOfS = s => { for (const p of phases) if (!p.hold && s <= p.s1 + 1e-6) { // nghịch đảo gần đúng: tìm nhị phân trong đoạn
      let a = p.t0, b = p.t1; for (let n = 0; n < 30; n++) { const m = (a + b) / 2; if (sAt(m) < s) a = m; else b = m; } return (a + b) / 2; } return FLY_T; };
    function sAt(t) {
      if (t <= 0) return 0; if (t >= FLY_T) return L;
      for (const p of phases) { if (t > p.t1) continue; if (p.hold) return p.s0;
        const d = p.t1 - p.t0, u = (t - p.t0) / d, u2 = u * u, u3 = u2 * u;
        return (2 * u3 - 3 * u2 + 1) * p.s0 + (u3 - 2 * u2 + u) * d * p.v0 + (-2 * u3 + 3 * u2) * p.s1 + (u3 - u2) * d * p.v1; }
      return L;
    }
    const T_WIND = tOfS(sOfIdx(EV_WIND)), T_GIFT = tOfS(sOfIdx(EV_GIFT));
    console.log('[xmas-ride] tuyến ' + L.toFixed(0) + ' m, ' + RIDE_T.toFixed(1) + ' s; WIND ' + T_WIND.toFixed(1) + ' s, GIFT ' + T_GIFT.toFixed(1) + ' s, FINALE ' + FIN.t.toFixed(1) + ' s (chạm +' + FIN.contact.toFixed(2) + ')');

    // ================================================================ TRẠNG THÁI XE
    const parkQ = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), PARK_YAW);     // đậu: mũi quay ra cổng (+x)
    rig.position.copy(PARK); rig.quaternion.copy(parkQ);
    const st = {roll: 0, pitch: 0, sway: 0, yawFix: 0};
    const _p = new THREE.Vector3(), _t = new THREE.Vector3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ');
    let prevYaw = null;
    const _bt = new THREE.Vector3();
    // hướng + độ dốc mũi xe tại t (hàm thuần: máy quay dùng chung)
    const _hp = new THREE.Vector3(), _ht = new THREE.Vector3(), F_END = () => FIN.t + FIN.contact + FIN.hold + FIN.pull + FIN.wide;
    function placeAt(t, out) {   // gốc xe tại t, KHÔNG nhún
      if (t >= FLY_T) { const u0 = clamp((t - FLY_T - T_TURN) / T_BACK, 0, 1); return back.getPointAt(1 - u0 * u0 * (3 - 2 * u0), out); }
      return curve.getPointAt(clamp(sAt(t) / L, 0, 1), out);
    }
    function headingAt(t) {
      if (t >= FLY_T) { const u0 = clamp((t - FLY_T - T_TURN) / T_BACK, 0, 1); back.getTangentAt(clamp(1 - u0 * u0 * (3 - 2 * u0), 0.0005, 0.9995), _ht); return {yaw: Math.atan2(_ht.x, _ht.z), pitch: 0}; }
      const u = clamp(sAt(t) / L, 0, 1); curve.getPointAt(u, _hp); curve.getTangentAt(Math.min(u, 0.9995), _ht);
      let yaw = Math.atan2(_ht.x, _ht.z), pitch = Math.asin(clamp(_ht.y, -1, 1));
      const to = (y, k) => { let d = y - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * k; pitch *= 1 - k; };
      // trước khi dừng ở cây + lúc dừng: quay mặt về cây
      const tf = FIN.t, wIn = smooth((t - (tf - 2.2)) / 2.2), wOut = t > tf ? 1 - smooth((t - F_END()) / 1.6) : 1, w = t < F_END() ? wIn : wOut;   // rời cây: xoay dần 1,6 s (trước đây mũi xe giật về hướng bay trong 1 khung)
      if (w > 0) to(Math.atan2(TREE.x - _hp.x, TREE.z - _hp.z), w);
      // sắp dừng ngoài cổng: nắn mũi về đúng hướng lùi
      const k = smooth((t - (FLY_T - 1.8)) / 1.8); if (k > 0) { back.getTangentAt(0.9995, _ht); to(Math.atan2(_ht.x, _ht.z), k); }
      return {yaw, pitch};
    }
    function backPose(t, dt) {   // lùi vào sân: vị trí đi ngược đường cất cánh, mũi luôn quay ra ngoài
      const u0 = clamp((t - FLY_T - T_TURN) / T_BACK, 0, 1), u = 1 - (u0 * u0 * (3 - 2 * u0));
      back.getPointAt(u, _p); back.getTangentAt(clamp(u, 0.0005, 0.9995), _bt);
      const s = BL * u, v = dt > 0 ? Math.abs(s - (st.bs ?? s)) / dt : 0; st.bs = s; st.v = lerp(st.v, v, 0.2); st.s = L;
      st.roll = lerp(st.roll, 0, 1 - Math.exp(-dt * 4)); st.pitch = lerp(st.pitch, clamp(Math.asin(clamp(_bt.y, -1, 1)), -0.2, 0.2) * smooth(u * 4), 1 - Math.exp(-dt * 4));
      _e.set(-st.pitch, Math.atan2(_bt.x, _bt.z), st.roll); _q.setFromEuler(_e); prevYaw = _e.y;
      const bob = Math.sin(t * 2.1) * 0.05 * smooth((_p.x - 33) / 6);
      rig.position.set(_p.x, _p.y + bob, _p.z); rig.quaternion.slerp(_q, dt > 0 ? 1 - Math.exp(-dt * 9) : 1); return L;
    }
    function poseAt(t, dt) {
      if (t >= FLY_T) return backPose(t, dt);
      const s = sAt(t), u = clamp(s / L, 0, 1); curve.getPointAt(u, _p);
      const v = dt > 0 ? Math.abs(s - (st.s ?? s)) / dt : 0; st.s = s; st.v = lerp(st.v || 0, v, 0.2);
      curve.getTangentAt(Math.min(u, 0.9995), _t);
      const H = headingAt(t); let yaw = H.yaw, pitch = H.pitch;
      // nghiêng khi lượn (theo tốc độ quay)
      let roll = 0; if (prevYaw != null && dt > 0) { let dy = yaw - prevYaw; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); roll = clamp(-dy / dt * st.v * 0.045, -0.38, 0.38); }
      prevYaw = yaw;
      st.roll = lerp(st.roll, roll, 1 - Math.exp(-dt * 3)); st.pitch = lerp(st.pitch, clamp(pitch, -0.42, 0.42), 1 - Math.exp(-dt * 4));
      _e.set(st.pitch * -1, yaw, st.roll + st.sway); _q.setFromEuler(_e);
      // lơ lửng nhẹ khi bay
      const bob = s > 9 && s < L - 2 ? Math.sin(t * 2.1) * 0.08 * clamp(st.v / 4, 0.3, 1) : 0;
      rig.position.set(_p.x, _p.y + bob, _p.z); rig.quaternion.copy(_q);
      return s;
    }

    // ================================================================ CỔNG (2 cánh, clip INTRO_Gate_Front_*_OpenHoldClose trong map-xmasdeck.glb)
    // Lấy góc đóng / mở từ clip, tự điều khiển độ mở theo dòng thời gian chuyến bay (2 máy cùng R.t → cùng lúc). Va chạm đi bộ luôn coi cổng ĐÓNG (tam giác lúc dựng lưới).
    const gates = [];
    (V.api.envClips ? V.api.envClips() : []).forEach(c => { if (!/^INTRO_Gate_.*OpenHoldClose$/.test(c.name)) return; const tr = c.tracks[0], n = scene.getObjectByName(tr.name.split('.')[0]); if (!n) return;
      const m = Math.floor(tr.times.length / 2) * 4; gates.push({n, a: n.quaternion.clone(), b: new THREE.Quaternion().fromArray(tr.values, m)}); });
    let gateK = 0;
    const setGate = k => { gateK = k; const e = ease(k); gates.forEach(g => g.n.quaternion.slerpQuaternions(g.a, g.b, e)); };
    function gateStep(t, dt) {
      const want = (t > -2 && rig.position.x < 37 && t < FLY_T - 3) || (t > FLY_T - 2.2 && t < RIDE_T - 1.2) ? 1 : 0;
      if (gateK !== want) setGate(clamp(gateK + Math.sign(want - gateK) * dt / 1.5, 0, 1));
    }

    // ================================================================ NHÂN VẬT TRÊN XE
    const riders = {};   // A/B → char object (local/remote) | null
    const _v = new THREE.Vector3(), _h = new THREE.Vector3();
    function seatChar(c, seat) {
      if (!c || !c.char) return;
      const hip = c.hip && c.hip(), an = hip && (hip.WATCH_IDLE || hip.WATCH) ? (hip.WATCH_IDLE ? hip.WATCH_IDLE.s : hip.WATCH.e) : new THREE.Vector3(0, 0.5, -0.52);
      _v.set(seat[0], seat[1] + 0.05, seat[2]).multiplyScalar(S); _v.applyQuaternion(rig.quaternion).add(rig.position);   // điểm hông trên đệm (thế giới)
      _h.copy(an).applyQuaternion(rig.quaternion);
      c.char.position.copy(_v).sub(_h); c.char.quaternion.copy(rig.quaternion);
      c.P.pos.copy(c.char.position); _e.setFromQuaternion(rig.quaternion, 'YXZ'); c.P.yaw = _e.y; if (c.syncSkin) c.syncSkin();
    }
    function board(c) { if (!c) return; c.P.mode = 'ride'; try { c.play && c.play('WATCH_IDLE', {fade: 0.2}); } catch (e) {} }
    function unboard(c, spot) {
      if (!c || !c.P) return; c.P.mode = 'free'; c.P.level = 0; c.P.pos.set(spot[0], 0, spot[1]); c.P.yaw = 0; c.char.quaternion.identity();
      try { c.play && c.play('REST', {fade: 0.25}); } catch (e) {}
    }

    // ================================================================ GIAO DIỆN + CUE + CAMERA
    const U = mountRideUi({me, onTap: () => tap(), onExit: () => quit()});
    const MARKS = {WIND: T_WIND, GIFT: T_GIFT, FIN: FIN.t, CONTACT: FIN.t + FIN.contact, FLY: FLY_T, END: RIDE_T}, WIN = windowsOf(MARKS), cues = buildCues(MARKS);
    const DEADLINE = {wind: WIN.wind[1] + 1.2, fin: FIN.t + FIN.contact - 0.1};   // B tự chốt nếu không nghe thấy A
    const _rp0 = new THREE.Vector3();
    const director = createDirector({cues, TREE, HOVER, GROUND, place: placeAt, heading: t => headingAt(t).yaw, bag: (t, o) => o.copy(BAG0).multiplyScalar(S),
      lane: t => { if (t > 12) return 1; placeAt(t, _rp0); return smooth((_rp0.x - 7.2 - 33.5) / 5); }});
    const clips = checkClips(cues); clips.issues.forEach(x => console.warn('[xmas-ride] clip', x));
    const cam0 = {fov: camera.fov, near: camera.near, off: new THREE.Vector3()};
    const cam = {p: new THREE.Vector3(), l: new THREE.Vector3(), rp: new THREE.Vector3(), id: null, t: NaN}, D = {p: new THREE.Vector3(), l: new THREE.Vector3(), fov: 50}, _rp = new THREE.Vector3();
    api.rideCam = null;
    function camStep(dt) {
      if (!R) return; const t = R.t; director.pose(t, D); placeAt(Math.max(0, t), _rp);
      const jump = !(Math.abs(t - cam.t) < 0.5), first = cam.id !== D.cue.id && D.cut;
      if (jump || first) { cam.p.copy(D.p); cam.l.copy(D.l); }
      else {   // giảm chấn mũ, không phụ thuộc FPS; bám theo xe trước rồi mới giảm chấn phần lệch → không bị tụt lại sau khi bay nhanh
        if (D.frame === 'rig') { _rp.sub(cam.rp); cam.p.add(_rp); cam.l.add(_rp); placeAt(Math.max(0, t), _rp); }
        const free = D.cue.shot === 'S02' || D.cue.shot === 'S03', a = free ? 1 - Math.exp(-dt * 4.5) : D.frame === 'tree' ? 1 - Math.exp(-dt * 12) : 1;
        cam.p.lerp(D.p, a); cam.l.lerp(D.l, a);
      }
      cam.rp.copy(_rp); cam.id = D.cue.id; cam.t = t; R.shot = D.cue.shot; R.cue = D.cue.name; R.phase = D.cue.state;
      if (Math.abs(camera.fov - D.fov) > 0.005) { camera.fov = D.fov; camera.updateProjectionMatrix(); }
      camera.position.copy(cam.p); controls.target.copy(cam.l); camera.lookAt(cam.l);
    }

    // ================================================================ PHIÊN CHƠI
    // R = lượt đang chạy {sid, role, duo, startAt (đồng hồ máy này, ms), S: phiên (timeline.js), t}. Mọi việc bất đồng bộ giữ tham chiếu R lúc gọi → lượt cũ không chạm vào lượt mới.
    let R = null;
    const clk = {manual: null, now: () => clk.manual != null ? clk.manual : performance.timeOrigin + performance.now()};
    const tNow = () => (clk.now() - R.startAt) / 1000;
    const peerHere = () => !!(V.remote && V.remote.char && V.remote.char.visible);
    const sfx = (n, o) => { try { SFX.play(n, o); } catch (e) {} };
    function tap() {
      if (!R || R.ending) return; const p = R.S.tapLocal(tNow()); if (!p) return;
      if (R.duo) ctx.send('tap', p); sfx('pop'); paint();
    }
    const onKey = e => {
      if (e.code === 'Escape' && U.asking) { e.preventDefault(); e.stopPropagation(); U.closeAsk(false); return; }
      if (!R) return;
      if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); quit(); }
      else if (e.code === 'Space' && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName || '') && !(e.target.closest && e.target.closest('#xr .exit'))) { e.preventDefault(); e.stopPropagation(); if (!e.repeat) tap(); }
    };
    addEventListener('keydown', onKey, true);
    function paint() {
      const t = R.t, S1 = R.S, cue = cues.at(t); let q = null;
      for (const ev in WIN) {
        const [q0, q1] = WIN[ev], out = S1.out[ev], since = out ? t - Math.max(q1, R.outAt[ev] ?? q1) : 0;
        if (t < q0 - PRE_ARC || (out && since > SETTLE) || (t >= q1 && cue.ui !== 'qte') || (!out && t > DEADLINE[ev] + 1)) continue;
        const pr = S1.peer, slotP = S1.helper(ev) ? null : them, shot = SHOTS[ev === 'wind' ? 'S05' : 'S11'];
        q = {action: ACTIONS[ev][S1.role], mode: t < q0 ? 'pre' : t < q1 ? 'open' : 'done', left: clamp(1 - (t - q0) / QTE_WIN, 0, 1), taps: {me: S1.taps[S1.role][ev], peer: S1.taps[pr][ev]},
          names: {me: NAME[me], peer: slotP ? NAME[them] : 'Trợ lý'}, slots: {me, peer: slotP}, out: out || null, at: shot.q || [0.5, 0.73]}; break;
      }
      U.paintOrbit(q); hold('qte', 'ride', !!q);
      const T3 = [WIN.wind[1], T_GIFT + 2.4, FIN.t + FIN.contact], done = {wind: t >= T3[0], gift: t >= T3[1], fin: t >= T3[2]};
      const pts = [2.5, ...T3], i = Math.max(0, pts.findIndex((p, n) => t < (pts[n + 1] ?? Infinity)));
      U.paintRail(cue.ui === 'rail' && t < T3[2] ? {k: i === 0 ? 0 : clamp((i - 1 + (t - pts[i]) / (pts[i + 1] - pts[i])) / 2, 0, 1), done} : null);
      const c = Math.ceil(-t); if (c !== R.cd) { R.cd = c; if (c > 0 && c < 4) { U.count(String(c)); sfx('tick', {f: 1 - c / 4}); } else if (c === 0) { U.count('Bay nào!'); sfx('sleighBells'); } }
      if (t > 1.1) U.count('');
      U.result(cue.ui === 'result' && S1.out.fin ? S1.out.fin.count : null);
    }
    function peerLeft(why) {   // người kia rời / rớt mạng: chuyến vẫn chạy tới đích, trợ lý lo phần QTE còn lại
      if (!R || !R.duo) return; R.duo = false; R.S.peerLost(tNow()); const o = R.role === 'A' ? 'B' : 'A';
      if (riders[o]) unboard(riders[o], OUT[o]); riders[o] = null; U.note(NAME[them] + why, 3200);
    }

    // ================================================================ BƯỚC MỖI KHUNG
    const bagLocal = new THREE.Vector3(); let gustV = 0;
    function gust(dt) { if (!api.snowGust) return; const y = headingAt(R.t).yaw; api.snowGust.x += Math.cos(y) * -gustV * dt; api.snowGust.y += Math.sin(y) * gustV * dt; }   // tuyết tạt ngang xe, từ phía máy quay sang
    function resolved(ev) { const o = R.S.out[ev]; sfx(o.count === 2 ? 'success' : o.count === 1 ? 'toast' : 'soft'); if (o.by === 'local') console.warn('[xmas-ride] không nhận được kết quả ' + ev + ' từ máy A, dùng dấu bấm đã biết'); }
    function step(dt) {
      lit.t.value += dt;
      deer.forEach(d => d.mx.update(dt));
      stepSpark(dt);
      if (!R) { updRopes(0.06); return; }
      if (clk.manual != null) clk.manual += dt * 1000;
      const now = clk.now(); if (!R.duo && now - R.last > 1000) R.startAt += now - R.last - 33;   // đi một mình mà máy khựng / tab ngủ: chuyến đứng chờ. Đi đôi: theo giờ chung, nhảy tới đúng chỗ
      R.last = now; if (R.ending) { seatAll(); updRopes(0.06); return; }
      const t = R.t = tNow(); if (!R.live) return;
      if (t < 0) { gateStep(t, dt); seatAll(); updRopes(0.06); paint(); return; }   // đếm ngược trên bãi, cổng mở dần
      // ---- QTE: mở / chốt / phát kết quả
      for (const a of R.S.advance(t, DEADLINE)) {
        if (a.type === 'open') sfx('tick', {f: 0.7});
        if (a.type === 'resolve') { R.outAt[a.ev] = t; if (a.packet && R.duo) ctx.send('res', a.packet); resolved(a.ev); }
      }
      // ---- WIND: gió tới (chao nhẹ, chưa có kết quả) → kết quả chốt → chao theo số người bấm trúng 0/1/2 = .32/.20/.11, tắt trong 3,2 s
      const tg0 = t - (T_WIND - 1.2), tp = t - (WIN.wind[1] + 0.65), n = R.S.out.wind ? R.S.out.wind.count : 1; let sway = 0;
      if (tg0 > 0 && tp < 0.3) sway += 0.045 * Math.sin(tg0 * 3.4) * smooth(tg0 / 0.6) * (1 - smooth(tp / 0.3));
      if (tp > 0 && tp < 3.2) { R.amp += ([0.32, 0.2, 0.11][n] - R.amp) * (R.amp ? 1 - Math.exp(-dt * 8) : 1); sway += R.amp * Math.exp(-tp / 0.9) * Math.sin(tp * 5.4) * smooth(tp / 0.2) * (1 - smooth((tp - 2.7) / 0.5)); } else R.amp = 0;
      st.sway = sway; gustV = 9 * smooth((t - (T_WIND - 1.7)) / 0.7) * (1 - smooth((t - (T_WIND + 1.6)) / 1.8)); if (gustV > 0.01) gust(dt);
      const s = poseAt(Math.min(t, RIDE_T), dt);
      // tuần lộc: phi theo tốc độ (đứng yên trên bãi), dập dờn khi dừng ở cây
      const gs = s < 0.3 && t < 1 ? 0 : t > FLY_T ? -clamp(st.v * 0.22, 0, 0.6) : clamp(0.55 + st.v / VC * 0.75, 0.55, 1.35);   // lùi vào sân: bước lùi chậm
      gateStep(t, dt);
      deer.forEach(d => { d.a.timeScale = lerp(d.a.timeScale, t >= RIDE_T - 0.4 ? 0 : gs, 1 - Math.exp(-dt * 3)); });
      // ---- GIFT: túi trượt ra sau, A giật lại (tự chạy)
      const tg = t - T_GIFT;
      if (tg > 0 && tg < 2.4) { const k = tg < 0.9 ? smooth(tg / 0.9) : 1 - smooth((tg - 0.9) / 1.0); bagLocal.set(0.08 * k, -0.18 * k, -0.55 * k); bag.position.copy(BAG0).add(bagLocal); bag.rotation.x = -0.9 * k; }
      else if (bag.visible) { bag.position.copy(BAG0); bag.rotation.x = 0; }
      // ---- FINALE
      finale(t);
      seatAll(); updRopes(0.05 + 0.12 * clamp(1 - st.v / VC, 0, 1));
      paint(); if (t >= RIDE_T + 0.6) end();
    }
    function seatAll() { if (riders.A) seatChar(riders.A, SEAT.A); if (riders.B) seatChar(riders.B, SEAT.B); }
    const _g = new THREE.Vector3();
    function spiral(from, to, r0, r1, a0, turn, u, liftArc) {
      const a = a0 + turn * u, r = lerp(r0, r1, u);
      _g.set(TREE.x + Math.sin(a) * r, lerp(from.y, to.y, u) + (liftArc || 0) * Math.sin(Math.PI * u), TREE.z + Math.cos(a) * r);
      return _g;
    }
    const giftLand = gifts.map((g, i) => { const a = Math.atan2(HOVER.x - TREE.x, HOVER.z - TREE.z) + (i - 2.5) * 0.36; return new THREE.Vector3(TREE.x + Math.sin(a) * (6.2 + (i % 2) * 0.9), GROUND + g.sz * 0.42, TREE.z + Math.cos(a) * (6.2 + (i % 2) * 0.9)); });
    function finale(t) {
      const tf = t - FIN.t; if (tf < -3) return;
      const big = () => R.big;
      const seatW = r => { const p = new THREE.Vector3(SEAT[r][0], SEAT[r][1] + 0.5, SEAT[r][2] + (r === 'A' ? -0.3 : 0.25)).multiplyScalar(S); return p.applyQuaternion(rig.quaternion).add(rig.position); };
      // quà: từ ghế A xoắn xuống, mỗi hộp lệch pha, chạm đất đúng lúc chạm
      if (tf >= FIN.launch - 0.05 && !R.giftDone) {
        if (!R.g0) { R.g0 = seatW('A'); bag.visible = false; }
        const tc = FIN.contact, u0 = (tf - FIN.launch) / (tc - FIN.launch);
        gifts.forEach((g, i) => {
          const u = clamp(u0 * (1 + i * 0.04) - i * 0.04, 0, 1), ue = u * u * (3 - 2 * u);
          const a0 = Math.atan2(R.g0.x - TREE.x, R.g0.z - TREE.z), aL = Math.atan2(giftLand[i].x - TREE.x, giftLand[i].z - TREE.z);
          const r0 = Math.hypot(R.g0.x - TREE.x, R.g0.z - TREE.z), rL = Math.hypot(giftLand[i].x - TREE.x, giftLand[i].z - TREE.z);
          let turn = aL - a0; turn = Math.atan2(Math.sin(turn), Math.cos(turn)) - Math.PI * 2;
          const p = spiral(R.g0, giftLand[i], r0, rL, a0, turn, ue, 1.2); g.g.position.copy(p); g.g.rotation.set(u * 6 + i, u * 4, 0); g.g.visible = true;
          if (u >= 1) { g.g.position.copy(giftLand[i]); g.g.rotation.set(0, i * 0.7, 0); }
        });
        if (u0 >= 1) R.giftDone = true;
      }
      // sao: từ ghế B, vòng ngược chiều lên cao hơn đỉnh rồi đặt xuống
      if (tf >= FIN.star - 0.05 && !R.starDone) {
        if (!R.s0) R.s0 = seatW('B');
        const u = clamp((tf - FIN.star) / (FIN.contact - FIN.star), 0, 1), ue = ease(u);
        const a0 = Math.atan2(R.s0.x - TREE.x, R.s0.z - TREE.z), r0 = Math.hypot(R.s0.x - TREE.x, R.s0.z - TREE.z);
        const top = STAR_AT.clone(); top.y += 1.6 * (1 - smooth((u - 0.82) / 0.18));
        const p = spiral(R.s0, top, r0, 0, a0, Math.PI * 1.25, ue, 0); star.position.copy(p); star.visible = true;
        star.rotation.y = Math.atan2(camera.position.x - star.position.x, camera.position.z - star.position.z);
        star.scale.setScalar(TS * (0.45 + 0.55 * smooth(u * 2)));
        if (u >= 1) { star.position.copy(STAR_AT); R.starDone = true; }
      }
      // chạm cùng nhịp → giữ nửa nhịp → reveal
      if (tf >= FIN.contact && !R.hit) {
        R.hit = true; R.big = !!(R.S.out.fin && R.S.out.fin.count === 2); sfx(R.big ? 'chime' : 'toast');
        burst(STAR_AT, R.big ? 90 : 25, R.big ? 4.5 : 2.2); giftLand.forEach(p => burst(p, R.big ? 12 : 3, 1.6));
      }
      if (R.hit) {
        const tr = tf - FIN.contact - FIN.hold;
        if (tr > 0) { if (big()) { lit.on.value = 1; lit.h.value = lerp(-2, TREE_TOP + 3, smooth(tr / 1.1)); } else { lit.h.value = TREE_TOP + 3; lit.on.value = Math.min(0.55, tr / 1.6 * 0.55); } }
        if (big() && tr > 1.0 && !R.b2) { R.b2 = true; burst(STAR_AT, 120, 5.5); }
      }
    }

    // ================================================================ BẮT ĐẦU / KẾT THÚC
    function resetScene() {
      gifts.forEach(g => { g.g.visible = false; }); star.visible = false; bag.visible = true; bag.position.copy(BAG0); bag.rotation.x = 0; lit.on.value = 0; lit.h.value = -1; spark.visible = false; spLife.fill(0);
      if (R) { R.g0 = R.s0 = null; R.giftDone = R.starDone = R.hit = R.b2 = false; }
    }
    /** startAt: giờ cất cánh theo đồng hồ MÁY NÀY (ms) */
    async function start(role, duo, sid, startAt) {
      if (R) return; const r = R = {sid, role, duo, startAt, t: -2.4, S: createSession({sid, role, duo, win: WIN}), outAt: {}, amp: 0, last: clk.now(), live: false};
      Object.defineProperty(r, 'taps', {get: () => r.S.taps});
      U.waiting(null); hold('cine', 'ride', true);
      cam0.fov = camera.fov; cam0.near = camera.near; cam0.off.copy(camera.position).sub(controls.target); cam0.ce = controls.enabled;
      await U.fade(true); if (R !== r || r.ending) return;
      riders[role] = V.local; riders[role === 'A' ? 'B' : 'A'] = duo && V.remote ? V.remote : null; board(riders.A); board(riders.B);
      resetScene(); rig.position.copy(PARK); rig.quaternion.copy(parkQ); Object.assign(st, {s: 0, v: 0, roll: 0, pitch: 0, sway: 0, bs: undefined}); prevYaw = null; setGate(0); r.live = true;
      if (!duo) r.startAt = Math.max(r.startAt, clk.now() + 2200);
      seatAll(); controls.enabled = false; camera.near = 0.3; camera.updateProjectionMatrix(); cam.id = null; cam.t = NaN; api.rideCam = camStep; U.exit(true);
      await U.fade(false);
    }
    async function end(aborted) {
      const r = R; if (!r || r.ending) return; r.ending = true; hold('qte', 'ride', false); U.clear();
      await U.fade(true); if (R !== r) return;
      if (riders.A) unboard(riders.A, OUT.A); if (riders.B) unboard(riders.B, OUT.B); riders.A = riders.B = null;
      if (aborted) deer.forEach(d => { d.a.timeScale = 0; });
      if (!r.giftDone) gifts.forEach(g => { g.g.visible = false; }); if (!r.starDone) star.visible = false; bag.visible = true; bag.position.copy(BAG0); bag.rotation.x = 0;
      st.sway = 0; gustV = 0; setGate(0); rig.position.copy(PARK); rig.quaternion.copy(parkQ);
      if (r.live) {   // trả đúng camera, ống kính, điều khiển như trước khi lên xe
        camera.fov = cam0.fov; camera.near = cam0.near; camera.updateProjectionMatrix();
        const P0 = V.local.char.position; controls.target.set(P0.x, P0.y + 0.7, P0.z); camera.position.copy(controls.target).add(cam0.off);
        controls.enabled = cam0.ce !== false; api.rideCam = null; controls.update();
      }
      R = null; hold('cine', 'ride', false); await U.fade(false);
    }
    function quit() { if (!R || R.ending) return; if (R.duo) ctx.send('quit', {sid: R.sid}); end(true); }
    api.rideStep = step;

    // ================================================================ GHIM + MỜI
    // inv(t0) → ans(t0,t1,t2): đo luôn độ lệch đồng hồ hai máy → 'go' mang GIỜ CẤT CÁNH chung, không phải "bao lâu nữa".
    let pend = null, promised = null, invSid = null;
    const solo = () => start('A', false, 'solo-' + Math.random().toString(36).slice(2, 8), clk.now() + 2400);
    async function fromPin() {
      if (R || pend) return;
      if (!peerHere()) { solo(); return; }
      const p = pend = {sid: Math.random().toString(36).slice(2, 9), t0: clk.now()};
      U.waiting('Đang mời ' + NAME[them], () => { ctx.send('cancel', {sid: p.sid}); p.res('cancel'); });
      ctx.send('inv', {sid: p.sid, t0: p.t0});
      const v = await new Promise(r => { p.res = r; p.tm = setTimeout(() => r('timeout'), 20000); });
      clearTimeout(p.tm); pend = null; U.waiting(null); if (v === 'cancel' || R) return;
      if (v === true) { const at = clk.now() + 2600; ctx.send('go', {sid: p.sid, at, off: p.ck ? p.ck.off : null, rtt: p.ck ? p.ck.rtt : null}); start('A', true, p.sid, at); }
      else { if (v === 'timeout') ctx.send('cancel', {sid: p.sid}); toast(v === false ? NAME[them] + ' bận rồi, đi một mình nhé' : NAME[them] + ' chưa trả lời, đi một mình nhé'); setTimeout(() => { if (!R && !pend) solo(); }, 900); }
    }
    ctx.on('inv', async d => {
      const t1 = clk.now(); if (!d || !d.sid) return;
      if (R || pend || U.asking) { ctx.send('ans', {sid: d.sid, ok: false}); return; }
      invSid = d.sid; const tm = setTimeout(() => U.closeAsk(false), 18000), v = await U.ask(NAME[them] + ' rủ bạn cưỡi tuần lộc', 'Đi luôn', 'Để sau'); clearTimeout(tm); invSid = null;
      if (v === null) return;
      if (v) { promised = d.sid; U.waiting('Chờ ' + NAME[them], () => { promised = null; ctx.send('quit', {sid: d.sid}); U.waiting(null); }); setTimeout(() => { if (promised === d.sid) { promised = null; U.waiting(null); } }, 8000); }
      ctx.send('ans', {sid: d.sid, ok: v, t0: d.t0, t1, t2: clk.now()});
    });
    ctx.on('cancel', d => { if (!d) return; if (invSid === d.sid) U.closeAsk(null); if (promised === d.sid) { promised = null; U.waiting(null); } });
    ctx.on('ans', d => { if (!d || !pend || pend.sid !== d.sid) return; pend.ck = clockOffset({t0: pend.t0, t1: d.t1, t2: d.t2, t3: clk.now()}); pend.res(!!d.ok); });
    ctx.on('go', d => {
      if (!d || promised !== d.sid || R) return; promised = null;
      const at = Number.isFinite(d.at) && Number.isFinite(d.off) ? d.at + d.off : NaN, n = clk.now(), ok = at > n - 3000 && at < n + 6000;
      if (!ok) console.warn('[xmas-ride] không đồng bộ được đồng hồ, dùng giờ nhận gói');
      start('B', true, d.sid, ok ? at : n + 2300);
    });
    ctx.on('tap', d => { if (!R || !R.duo) return; if (R.S.recvTap(d, tNow()).ok) paint(); });
    ctx.on('res', d => { if (!R || !R.duo) return; if (R.S.recvRes(d).ok) { R.outAt[d.ev] = tNow(); resolved(d.ev); paint(); } });
    ctx.on('quit', d => { if (d && pend && pend.sid === d.sid) pend.res(false); if (d && R && R.sid === d.sid) peerLeft(' đã rời xe'); });
    ctx.onPeer(p => {
      if (!R || !R.duo) return; const r = R;
      if (p && p.present) { if (r.lost) { clearTimeout(r.lost); r.lost = 0; U.note(NAME[them] + ' đã kết nối lại'); } return; }
      if (r.lost) return; U.note(NAME[them] + ' mất kết nối, đang chờ', 0); r.lost = setTimeout(() => { if (R === r) peerLeft(' mất kết nối, trợ lý đi cùng bạn'); }, 4000);
    });
    const prev = window.__vySpot;
    window.__vySpot = (id, d) => { if (id === 'xmas_reindeer') { setTimeout(fromPin, 650); return true; } return prev ? prev(id, d) : false; };
    addEventListener('pagehide', () => { if (R && R.duo) ctx.send('quit', {sid: R.sid}); if (pend) ctx.send('cancel', {sid: pend.sid}); });
    // thử nhanh: ?ride=1 tự lên xe sau khi vào map
    if (/[?&]ride=1/.test(location.search)) setTimeout(solo, 1500);
    // Review (F8) + kiểm thử: nhảy thời gian. Lùi lại trước một QTE → xoá kết quả QTE đó để xem lại.
    const setT = t => { if (!R) return; if (t < R.t) { R.S.rewind(t); for (const ev in WIN) if (WIN[ev][0] >= t) delete R.outAt[ev]; if (t < FIN.t + 2) resetScene(); } R.startAt = clk.now() - t * 1000; R.t = t; R.last = clk.now(); st.s = undefined; prevYaw = null; };
    window.__xmasRide = {start: solo, get R() { return R; }, rig, tree, RIDE_T, FLY_T, T_WIND, T_GIFT, FIN, WIN, cues, director, placeAt, headingAt, gates, clk, cam, U, get gateK() { return gateK; }, setT, qteAt: k => WIN[k] && WIN[k][0], tap, quit, clips: CLIPS,
      /** đồng hồ chạy theo khung hình (test không có vòng lặp thật) */ stepClock: on => { clk.manual = on ? clk.now() : null; }};
  },
};
