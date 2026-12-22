import {ic} from '../ui/icons.js';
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
const QTE_WIN = 1.3;                             // cửa sổ bấm (giây)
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

const CSS = `
#xr{position:fixed;inset:0;z-index:8500;pointer-events:none;font:500 13px/18px 'Inter',system-ui,sans-serif;color:#F4F7F3}
#xr .fade{position:absolute;inset:0;background:#06121a;opacity:0;transition:opacity .35s}
#xr .top{position:absolute;top:28px;left:50%;transform:translateX(-50%);display:flex;gap:12px;align-items:center;padding:0 4px 0 12px;height:32px;border-radius:6px;background:rgba(18,50,54,.78);pointer-events:auto}
#xr .top .tt{font:600 13px/18px 'Inter',sans-serif}
#xr .top button{height:28px;border:0;border-radius:4px;padding:0 10px;background:none;color:rgba(244,247,243,.78);font:inherit;cursor:pointer}
#xr .top button:hover{background:rgba(255,255,255,.07);color:#F4F7F3}
/* QTE: 1 phím + vòng thời gian + phản hồi 2 người (chữ + icon, không chỉ màu) */
#xr .qte{position:absolute;left:50%;bottom:18%;transform:translateX(-50%);display:none;flex-direction:column;align-items:center;gap:10px;pointer-events:auto}
#xr .qte .lab{font:600 24px/28px 'Barlow Condensed','Inter',sans-serif;letter-spacing:.02em;text-shadow:0 1px 2px rgba(0,0,0,.6),0 0 12px rgba(0,0,0,.35)}
#xr .qte .ring{position:relative;width:64px;height:64px;border-radius:50%;border:0;padding:0;cursor:pointer;display:grid;place-items:center;color:#123236;
  background:conic-gradient(#F4F7F3 var(--qte-time,360deg),rgba(244,247,243,.2) 0) ;-webkit-mask:radial-gradient(circle,transparent 27px,#000 28px);mask:radial-gradient(circle,transparent 27px,#000 28px)}
#xr .qte .ringw{position:relative;width:64px;height:64px;display:grid;place-items:center}
#xr .qte .key{position:absolute;inset:6px;border-radius:50%;display:grid;place-items:center;background:rgba(18,50,54,.86);font:600 12px/1 'Inter',sans-serif;letter-spacing:.04em;color:#F4F7F3;pointer-events:none}
#xr .qte .ringw.done .key{background:#B9E7D8;color:#123236}
#xr .qte .key svg{width:18px;height:18px}
#xr .qte .who{display:flex;gap:16px;font:500 12px/18px 'Inter',sans-serif;color:rgba(244,247,243,.78);text-shadow:0 1px 2px rgba(0,0,0,.6)}
#xr .qte .who span{display:inline-flex;align-items:center;gap:4px;padding:0;border-radius:0;background:none}
#xr .qte .who svg{width:14px;height:14px}
#xr .qte .who .ok{color:#B9E7D8} #xr .qte .who .no{color:#F1A8A4}
#xr .msg{position:absolute;left:50%;top:30%;transform:translate(-50%,-50%);font:600 32px/36px 'Barlow Condensed','Inter',sans-serif;letter-spacing:.03em;text-shadow:0 2px 12px rgba(0,0,0,.45);opacity:0;transition:opacity .2s}
#xr .pop{position:absolute;left:50%;top:40%;transform:translate(-50%,-50%);padding:16px 20px;border-radius:8px;background:rgba(18,50,54,.92);border:1px solid rgba(244,247,243,.12);box-shadow:0 12px 32px rgba(4,16,18,.35);
  pointer-events:auto;text-align:center;display:none;min-width:300px}
#xr .pop b{display:block;font:600 18px/24px 'Barlow Condensed','Inter',sans-serif;letter-spacing:.02em;margin-bottom:12px}
#xr .pop button{height:34px;border:1px solid rgba(244,247,243,.12);border-radius:4px;padding:0 16px;margin:0 4px;background:none;color:#F4F7F3;font:500 13px/18px 'Inter',sans-serif;cursor:pointer}
#xr .pop button:hover{background:rgba(255,255,255,.07)}
#xr .pop button.go{background:#F4F7F3;color:#123236;border-color:#F4F7F3}
`;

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
      let yaw = Math.atan2(_t.x, _t.z), pitch = Math.asin(clamp(_t.y, -1, 1));
      // trước khi dừng ở cây + lúc dừng: quay mặt về cây
      const tf = FIN.t, wIn = smooth((t - (tf - 2.2)) / 2.2) * (t < tf + FIN.contact + FIN.hold + FIN.pull + FIN.wide ? 1 : 0);
      const wOut = t > tf ? 1 - smooth((t - (tf + FIN.contact + FIN.hold + FIN.pull + FIN.wide)) / 1.6) : 1;
      const w = Math.min(wIn || 0, wOut);
      if (w > 0) { const ty = Math.atan2(TREE.x - _p.x, TREE.z - _p.z); let d = ty - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * w; pitch *= 1 - w; }
      // sắp dừng ngoài cổng: nắn mũi về đúng hướng lùi
      { const k = smooth((t - (FLY_T - 1.8)) / 1.8); if (k > 0) { back.getTangentAt(0.9995, _bt); let d = Math.atan2(_bt.x, _bt.z) - yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); yaw += d * k; pitch *= 1 - k; } }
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
      c.P.pos.copy(c.char.position); _e.setFromQuaternion(rig.quaternion, 'YXZ'); c.P.yaw = _e.y;
    }
    function board(c) { if (!c) return; c.P.mode = 'ride'; try { c.play && c.play('WATCH_IDLE', {fade: 0.2}); } catch (e) {} }
    function unboard(c, spot) {
      if (!c || !c.P) return; c.P.mode = 'free'; c.P.level = 0; c.P.pos.set(spot[0], 0, spot[1]); c.P.yaw = 0; c.char.quaternion.identity();
      try { c.play && c.play('REST', {fade: 0.25}); } catch (e) {}
    }

    // ================================================================ UI
    const sty = document.createElement('style'); sty.textContent = CSS; document.head.appendChild(sty);
    const ui = document.createElement('div'); ui.id = 'xr'; ui.innerHTML = '<div class="fade"></div><div class="msg"></div>' +
      '<div class="top" style="display:none"><span class="tt">Cưỡi tuần lộc</span><button data-x>Thoát</button></div>' +
      '<div class="qte"><div class="lab"></div><div class="ringw"><button type="button" class="ring" aria-label="Bấm phím Space để thực hiện"></button><span class="key">SPACE</span></div><div class="who"></div></div><div class="pop"></div>';
    document.body.appendChild(ui);
    const $ = s => ui.querySelector(s);
    const fade = (on) => new Promise(r => { $('.fade').style.opacity = on ? 1 : 0; setTimeout(r, 380); });
    let msgT = 0; const say = (txt, ms = 1100) => { const m = $('.msg'); m.textContent = txt; m.style.opacity = 1; clearTimeout(msgT); msgT = setTimeout(() => { m.style.opacity = 0; }, ms); };
    function popup(html, btns) {
      return new Promise(res => { const p = $('.pop'); p.innerHTML = '<b>' + html + '</b>'; btns.forEach(([lab, v, cls]) => { const b = document.createElement('button'); b.textContent = lab; if (cls) b.className = cls; b.onclick = () => { p.style.display = 'none'; res(v); }; p.appendChild(b); });
        p.style.display = 'block'; p._close = v => { p.style.display = 'none'; res(v); }; });
    }

    // ================================================================ PHIÊN CHƠI
    let R = null;   // {sid, role:'A'|'B', duo, t, taps:{A:{},B:{}}, ...}
    const peerHere = () => !!(V.remote && V.remote.char && V.remote.char.visible);
    const QTE = {wind: {t: () => T_WIND - 0.4, A: 'Kéo dây!', B: 'Ghì người!'}, fin: {t: () => FIN.t + FIN.qte0, A: 'Thả quà!', B: 'Đưa sao!'}};
    let qOpen = null;
    function qteUI() {
      const q = qOpen ? QTE[qOpen] : null, el = $('.qte');
      if (!q || !R) { el.style.display = 'none'; return; }
      el.style.display = 'flex'; $('.lab').textContent = q[R.role]; const done = R.taps[R.role][qOpen] === true; $('.ringw').classList.toggle('done', done); $('.key').innerHTML = done ? ic('check') : 'SPACE'; $('.ring').setAttribute('aria-label',done ? 'Đã thực hiện' : q[R.role] + ' — Space');
      const w = ['A', 'B'].map(r => { const v = R.taps[r][qOpen]; const nm = r === R.role ? 'Bạn' : (R.duo ? NAME[them] : 'Trợ lý'); return '<span class="' + (v === true ? 'ok' : v === false ? 'no' : '') + '">' + (v === true ? ic('check') : v === false ? ic('x') : '') + nm + (v === true ? ' — xong' : v === false ? ' — trượt' : ' — chờ') + '</span>'; });
      $('.who').innerHTML = w.join('');
    }
    function tap() {
      if (!R || !qOpen || R.taps[R.role][qOpen] != null) return;
      R.taps[R.role][qOpen] = true; if (R.duo) ctx.send('tap', {sid: R.sid, ev: qOpen, r: R.role, ok: true}); qteUI();
    }
    $('.ring').addEventListener('pointerdown', e => { e.preventDefault(); tap(); });
    $('.ring').addEventListener('click', tap);
    const onKey = e => { if (!R) return; if (e.code === 'Space' && qOpen) { e.preventDefault(); e.stopPropagation(); tap(); } else if (e.code === 'Escape') { e.stopPropagation(); quit(true); } };
    addEventListener('keydown', onKey, true);
    $('[data-x]').onclick = () => quit(true);

    // ---- camera
    const cam0 = {fov: camera.fov, near: camera.near, off: new THREE.Vector3()};
    const cam = {p: new THREE.Vector3(), l: new THREE.Vector3(), mode: 'chase', blend: 0};
    const _cp = new THREE.Vector3(), _cl = new THREE.Vector3(), _cs = new THREE.Vector3(), _ck = new THREE.Vector3();
    function camTarget(t, out, look) {
      const f = new THREE.Vector3(0, 0, 1).applyQuaternion(rig.quaternion), up = new THREE.Vector3(0, 1, 0);
      const side = new THREE.Vector3().crossVectors(up, f).normalize();
      const fin0 = FIN.t - 1.2, fin1 = FIN.t + FIN.contact + FIN.hold, fin2 = fin1 + FIN.pull, fin3 = fin2 + FIN.wide + 0.6;
      // chase: sau lưng, cao, lệch nhẹ
      out.copy(rig.position).addScaledVector(f, -7.2).addScaledVector(side, 1.7); out.y += 2.7;
      look.copy(rig.position).addScaledVector(f, 4); look.y += 0.8;
      if (t < 12 && rig.position.x < 46) {
        // INTRO: máy đứng trên sân, giữa xe và vách nhà, nhìn qua vai người ngồi ra cổng; xe chạy → máy bám theo CHÍNH GIỮA lòng cổng rồi mới lệch về góc chase
        const cx = Math.max(21.2, rig.position.x - 7.2), k = smooth((cx - 33.5) / 5), z = lerp(-6.6, PARK.z, smooth((cx - 21.2) / 5));
        const sp = _cs.set(cx, lerp(2.7, 1.95, smooth((cx - 21.6) / 6)), z), lk = _ck.set(Math.max(28.4, rig.position.x + 3), 1.35, lerp(-8.75, rig.position.z, smooth((cx - 22) / 6)));
        out.lerpVectors(sp, out, k); look.lerpVectors(lk, look, k);
      }
      if (t >= FLY_T + 0.35) {
        // VỀ: cắt máy vào sân — thấy cổng mở, xe lùi vào chỗ đậu
        const k = smooth((t - FLY_T - 0.35) / (T_TURN + T_BACK - 1)); out.set(21.25, lerp(2.9, 2.6, k), lerp(-6.95, -6.4, k)); look.set(lerp(32, 26.2, k), lerp(1.5, 0.9, k), lerp(-7.8, -8.5, k));
      }
      if (t > fin0 && t < fin3) {
        // FINALE: khung thấy cả xe + cây; sau khi chạm + nửa nhịp → kéo ra toàn cảnh
        const dir = new THREE.Vector3(HOVER.x - TREE.x, 0, HOVER.z - TREE.z).normalize(), perp = new THREE.Vector3(-dir.z, 0, dir.x);
        const p1 = TREE.clone().addScaledVector(dir, 21).addScaledVector(perp, 9.5); p1.y = GROUND + 8.5;
        const l1 = TREE.clone(); l1.y = GROUND + 7.0;
        const p2 = TREE.clone().addScaledVector(dir, 36).addScaledVector(perp, 15); p2.y = GROUND + 15;
        const l2 = TREE.clone(); l2.y = GROUND + 6.5;
        let pp, ll;
        if (t < fin1) { pp = p1; ll = l1; } else { const k = ease(clamp((t - fin1) / FIN.pull, 0, 1)); pp = p1.clone().lerp(p2, k); ll = l1.clone().lerp(l2, k); }
        const k = t < FIN.t ? smooth((t - fin0) / 1.2) : t > fin2 + FIN.wide ? 1 - smooth((t - fin2 - FIN.wide) / 0.6) : 1;
        out.lerp(pp, k); look.lerp(ll, k);
      }
    }
    api.rideCam = null;
    function camStep(dt) {
      if (!R) return;
      const t = R.t; camTarget(Math.max(0, t), _cp, _cl);
      const kk = cam.blend < 1 ? (cam.blend = Math.min(1, cam.blend + dt / 1.4)) : 1;
      const sm = 1 - Math.exp(-dt * (R.t > FIN.t - 1.2 && R.t < FIN.t + 12 ? 3.2 : 4.5));
      if (t >= FLY_T + 0.35 && !R.cut) { R.cut = true; cam.p.copy(_cp); cam.l.copy(_cl); }   // cắt máy, không lia xuyên cổng
      cam.p.lerp(_cp, sm); cam.l.lerp(_cl, sm);
      camera.position.lerpVectors(cam.from || cam.p, cam.p, ease(kk)); controls.target.lerpVectors(cam.lfrom || cam.l, cam.l, ease(kk));
      camera.lookAt(controls.target);
    }

    // ================================================================ BƯỚC MỖI KHUNG
    const bagLocal = new THREE.Vector3();
    function step(dt) {
      lit.t.value += dt;
      deer.forEach(d => d.mx.update(dt));
      stepSpark(dt);
      if (!R) { updRopes(0.06); return; }
      R.t += dt; const t = R.t;
      if (t < 0) { gateStep(t, dt); seatAll(); updRopes(0.06); return; }   // đếm ngược trên bãi, cổng mở dần
      // ---- WIND: chao rồi ổn (biên độ theo số người bấm trúng)
      const tw = t - T_WIND;
      if (tw > 0 && tw < 3.2) { const n = ['A', 'B'].filter(r => R.taps[r].wind === true).length, amp = [0.32, 0.2, 0.11][n];
        st.sway = amp * Math.exp(-tw / 0.9) * Math.sin(tw * 5.4) * smooth(tw / 0.2); } else st.sway = 0;
      const s = poseAt(Math.min(t, RIDE_T), dt);
      // tuần lộc: phi theo tốc độ (đứng yên trên bãi), dập dờn khi dừng ở cây
      const gs = s < 0.3 && t < 1 ? 0 : t > FLY_T ? -clamp(st.v * 0.22, 0, 0.6) : clamp(0.55 + st.v / VC * 0.75, 0.55, 1.35);   // lùi vào sân: bước lùi chậm
      gateStep(t, dt);
      deer.forEach(d => { d.a.timeScale = lerp(d.a.timeScale, t >= RIDE_T - 0.4 ? 0 : gs, 1 - Math.exp(-dt * 3)); });
      // ---- GIFT: túi trượt ra sau, A giật lại (tự chạy)
      const tg = t - T_GIFT;
      if (tg > 0 && tg < 2.4) { const k = tg < 0.9 ? smooth(tg / 0.9) : 1 - smooth((tg - 0.9) / 1.0); bagLocal.set(0.08 * k, -0.18 * k, -0.55 * k); bag.position.copy(BAG0).add(bagLocal); bag.rotation.x = -0.9 * k; }
      else if (bag.visible) { bag.position.copy(BAG0); bag.rotation.x = 0; }
      // ---- QTE
      for (const k in QTE) {
        const q0 = QTE[k].t(); const open = t > q0 && t < q0 + QTE_WIN;
        if (open && qOpen !== k) { qOpen = k; qteUI(); }
        if (open && qOpen === k) $('.ring').style.setProperty('--qte-time', (Math.max(0, 1 - (t - q0)/QTE_WIN)*360) + 'deg');
        if (!open && qOpen === k) { qOpen = null; ['A', 'B'].forEach(r => { if (R.taps[r][k] == null) R.taps[r][k] = (!R.duo && r !== R.role) ? true : false; }); qteUI(); }
      }
      if (!R.duo && qOpen && R.taps.B[qOpen] == null && t > QTE[qOpen].t() + 0.35) { R.taps.B[qOpen] = true; qteUI(); }   // B tự chạy
      // ---- FINALE
      finale(t);
      seatAll(); updRopes(0.05 + 0.12 * clamp(1 - st.v / VC, 0, 1));
      if (t >= RIDE_T + 0.6 && !R.ending) end();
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
        R.hit = true; const n = ['A', 'B'].filter(r => R.taps[r].fin === true).length; R.big = n === 2;
        burst(STAR_AT, R.big ? 90 : 25, R.big ? 4.5 : 2.2); giftLand.forEach(p => burst(p, R.big ? 12 : 3, 1.6));
        say(R.big ? '✨ 2/2 — Thắp sáng!' : n === 1 ? '1/2 — Cây đã sáng' : '0/2 — Cây đã sáng', 1600);
      }
      if (R.hit) {
        const tr = tf - FIN.contact - FIN.hold;
        if (tr > 0) { if (big()) { lit.on.value = 1; lit.h.value = lerp(-2, TREE_TOP + 3, smooth(tr / 1.1)); } else { lit.h.value = TREE_TOP + 3; lit.on.value = Math.min(0.55, tr / 1.6 * 0.55); } }
        if (big() && tr > 1.0 && !R.b2) { R.b2 = true; burst(STAR_AT, 120, 5.5); }
      }
    }

    // ================================================================ BẮT ĐẦU / KẾT THÚC
    async function start(role, duo, sid, delay) {
      if (R) return;
      R = {sid, role, duo, t: -(delay || 2.4), taps: {A: {}, B: {}}};
      cam0.fov = camera.fov; cam0.near = camera.near; cam0.off.copy(camera.position).sub(controls.target);
      await fade(true);
      riders[role] = V.local; riders[role === 'A' ? 'B' : 'A'] = duo && V.remote ? V.remote : null;
      board(riders.A); board(riders.B);
      // reset cây + quà cho lượt mới
      gifts.forEach(g => { g.g.visible = false; }); star.visible = false; bag.visible = true; bag.position.copy(BAG0); lit.on.value = 0; lit.h.value = -1;
      rig.position.copy(PARK); rig.quaternion.copy(parkQ); st.s = 0; st.v = 0; st.roll = 0; st.pitch = 0; st.bs = undefined; prevYaw = null; setGate(0);
      seatAll();
      controls.enabled = false; camera.fov = 52; camera.near = 0.3; camera.updateProjectionMatrix();
      camTarget(0, cam.p, cam.l); cam.from = camera.position.clone(); cam.lfrom = controls.target.clone(); cam.blend = 0;
      api.rideCam = camStep; ui.querySelector('.top').style.display = 'flex'; document.documentElement.classList.add('lm-cine');   // LUMINA: ẩn HUD trong lúc cưỡi / cutscene
      await fade(false);
      const cd = Math.ceil(-R.t); for (let i = cd; i > 0; i--) setTimeout(() => R && say(String(i), 700), (cd - i) * 1000 + (R.t + cd) * 1000);
      setTimeout(() => R && say('Bay nào!', 900), -R.t * 1000);
    }
    async function end(aborted) {
      if (!R || R.ending) return; R.ending = true;
      if (R.duo && !aborted) ctx.send('end', {sid: R.sid});
      await fade(true);
      unboard(riders.A, OUT.A); unboard(riders.B, OUT.B);
      if (aborted) { rig.position.copy(PARK); rig.quaternion.copy(parkQ); deer.forEach(d => { d.a.timeScale = 0; }); }
      gifts.forEach(g => { if (!R.giftDone) g.g.visible = false; }); if (!R.starDone) star.visible = false; bag.visible = true; bag.position.copy(BAG0);
      riders.A = riders.B = null; qOpen = null; qteUI(); setGate(0); rig.position.copy(PARK); rig.quaternion.copy(parkQ);
      // camera về góc theo nhân vật như cũ
      camera.fov = cam0.fov; camera.near = cam0.near; camera.updateProjectionMatrix();
      const L0 = V.local.char.position; controls.target.set(L0.x, L0.y + 0.7, L0.z); camera.position.copy(controls.target).add(cam0.off);
      api.rideCam = null; controls.enabled = true; controls.update();
      ui.querySelector('.top').style.display = 'none'; document.documentElement.classList.remove('lm-cine'); R = null;
      await fade(false);
    }
    function quit(ask) {
      if (!R || R.ending) return;
      if (R.duo) ctx.send('quit', {sid: R.sid});
      end(true);
    }
    api.rideStep = step;

    // ================================================================ GHIM + MỜI
    let pend = null;
    async function fromPin() {
      if (R || pend) return;
      if (peerHere()) {
        const sid = Math.random().toString(36).slice(2, 9);
        pend = {sid}; say('Đang mời ' + NAME[them] + '…', 1500); ctx.send('inv', {sid});
        const v = await Promise.race([new Promise(r => { pend.res = r; }), new Promise(r => setTimeout(() => r('timeout'), 20000))]);
        const ok = v === true; pend = null;
        if (ok) { ctx.send('go', {sid, d: 2.4}); start('A', true, sid, 2.6); }
        else { say(v === false ? NAME[them] + ' bận rồi — đi một mình nhé' : 'Không thấy trả lời — đi một mình nhé', 1600); setTimeout(() => start('A', false, sid, 2.4), 900); }
      } else start('A', false, 'solo', 2.4);
    }
    ctx.on('inv', async d => {
      if (R) { ctx.send('ans', {sid: d.sid, ok: false}); return; }
      const v = await Promise.race([popup(NAME[them] + ' rủ bạn cưỡi tuần lộc!', [['Đi luôn', true, 'go'], ['Để sau', false]]), new Promise(r => setTimeout(() => r(false), 18000))]);
      $('.pop').style.display = 'none'; ctx.send('ans', {sid: d.sid, ok: v === true}); if (v === true) say('Chờ ' + NAME[them] + '…', 1500);
    });
    ctx.on('ans', d => { if (pend && pend.sid === d.sid && pend.res) pend.res(!!d.ok); });
    ctx.on('go', d => { start('B', true, d.sid, (d.d || 2.4) - 0.1); });
    ctx.on('tap', d => { if (R && R.sid === d.sid && d.r !== R.role) { R.taps[d.r][d.ev] = !!d.ok; qteUI(); } });
    ctx.on('quit', d => { if (R && R.sid === d.sid) { say(NAME[them] + ' đã rời xe', 1400); R.duo = false; riders[R.role === 'A' ? 'B' : 'A'] && unboard(riders[R.role === 'A' ? 'B' : 'A'], OUT[R.role === 'A' ? 'B' : 'A']); riders[R.role === 'A' ? 'B' : 'A'] = null; } });
    ctx.on('end', d => {});
    const prev = window.__vySpot;
    window.__vySpot = (id, d) => { if (id === 'xmas_reindeer') { setTimeout(fromPin, 650); return true; } return prev ? prev(id, d) : false; };
    // thử nhanh: ?ride=1 tự lên xe sau khi vào map
    if (/[?&]ride=1/.test(location.search)) setTimeout(() => start('A', false, 'solo', 2.4), 1500);
    window.__xmasRide = {start: () => start('A', false, 'solo', 2.4), get R() { return R; }, rig, tree, RIDE_T, FLY_T, FIN, gates, get gateK() { return gateK; }, camTarget, setT: t => { if (R) R.t = t; }, qteAt: k => QTE[k] && QTE[k].t(), tap};
  },
};

