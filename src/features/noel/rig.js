// XE TUẦN LỘC — xe + 2 tuần lộc (file của bạn, không đổi), dây kéo, dây cương trong tay người lái, đèn lồng xe, chuông hông, túi quà + quai, hộp quà, ngôi sao cầm tay.
// Toạ độ xe: gốc giữa hai càng trượt, +z = hướng tới, +y = lên, +x = bên TRÁI người ngồi. Mọi điểm trong P (mét, đã nhân tỉ lệ).
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/addons/utils/SkeletonUtils.js';
import {vurl} from '../../manifest.js';

export const S = 1.5;
const LAY = {L: [-0.502, -0.003, 2.169], R: [0.268, -0.003, 2.169]};
export const P = {
  seatA: new THREE.Vector3(0.105, 1.045, -0.90), seatB: new THREE.Vector3(-0.458, 1.045, -0.90),              // tâm hông trên đệm. A (người lái) ngồi bên trái, B bên phải
  headA: new THREE.Vector3(0.105, 1.66, -0.86), headB: new THREE.Vector3(-0.458, 1.62, -0.86), mid: new THREE.Vector3(-0.176, 1.52, -0.82),
  lantern: new THREE.Vector3(0.60, 1.22, 1.02), lanternR: new THREE.Vector3(-0.96, 1.22, 1.02), bag: new THREE.Vector3(-0.30, 1.30, -1.50), bell: new THREE.Vector3(-0.99, 0.62, 0.42), rail: new THREE.Vector3(-0.176, 0.86, 0.86),
  center: new THREE.Vector3(-0.15, 0.95, 0.2), deer: new THREE.Vector3(-0.17, 0.95, 3.3), team: new THREE.Vector3(-0.17, 1.0, 1.5),
};
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), sm = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };

/** ống mềm cập nhật tại chỗ (không cấp phát mỗi khung) */
class Tube {
  constructor(seg, rad, r, mat) { this.s = seg; this.n = rad; this.r = r; const g = this.g = new THREE.BufferGeometry(), N = (seg + 1) * rad, I = []; this.p = new Float32Array(N * 3); this.q = new Float32Array(N * 3);
    for (let i = 0; i < seg; i++) for (let j = 0; j < rad; j++) { const a = i * rad + j, b = i * rad + (j + 1) % rad, c = a + rad, d = b + rad; I.push(a, c, b, b, c, d); } g.setIndex(I); g.setAttribute('position', new THREE.BufferAttribute(this.p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('normal', new THREE.BufferAttribute(this.q, 3).setUsage(THREE.DynamicDrawUsage));
    this.m = new THREE.Mesh(g, mat); this.m.frustumCulled = false; this.m.castShadow = true; this.c = Array.from({length: seg + 1}, () => V()); }
  build() { const t = V(), u = V(), w = V(), up = V(0, 1, 0); for (let i = 0; i <= this.s; i++) { const a = this.c[Math.max(0, i - 1)], b = this.c[Math.min(this.s, i + 1)]; t.subVectors(b, a).normalize(); u.crossVectors(up, t); if (u.lengthSq() < 1e-6) u.set(1, 0, 0); u.normalize(); w.crossVectors(t, u);
      for (let j = 0; j < this.n; j++) { const f = j / this.n * 6.28319, k = (i * this.n + j) * 3, cx = Math.cos(f), sx = Math.sin(f); for (let e = 0; e < 3; e++) { const nn = u.getComponent(e) * cx + w.getComponent(e) * sx; this.q[k + e] = nn; this.p[k + e] = this.c[i].getComponent(e) + nn * this.r; } } }
    this.g.attributes.position.needsUpdate = this.g.attributes.normal.needsUpdate = true; }
}

export async function createRig({toon}) {
  const loader = new GLTFLoader(), [gS, gD] = await Promise.all([loader.loadAsync(vurl('assets/xmas-ride/santa-sleigh.glb')), loader.loadAsync(vurl('assets/xmas-ride/santa-deer.glb'))]);
  const conv = m => { const n = new THREE.MeshStandardMaterial({color: m.color, map: m.map || null, roughness: 0.85, metalness: 0}); if (n.map) n.map.colorSpace = THREE.SRGBColorSpace; n.name = m.name; return toon(n); };
  const toonify = root => root.traverse(o => { if (!o.isMesh) return; o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false; o.material = Array.isArray(o.material) ? o.material.map(conv) : conv(o.material); });
  const mat = (c, o = {}) => toon(new THREE.MeshStandardMaterial({color: c, roughness: .85, ...o})), glow = c => new THREE.MeshBasicMaterial({color: c, toneMapped: false});
  const mesh = (g, m, p, parent) => { const o = new THREE.Mesh(g, m); if (p) o.position.copy(p); o.castShadow = true; o.frustumCulled = false; parent.add(o); return o; };

  const rig = new THREE.Group(); rig.name = 'XR_Rig'; const body = new THREE.Group(); body.scale.setScalar(S); rig.add(body);
  const sleigh = gS.scene; toonify(sleigh); body.add(sleigh); const hitch = {L: sleigh.getObjectByName('HITCH_L'), R: sleigh.getObjectByName('HITCH_R')};
  toonify(gD.scene); const gallop = gD.animations[0];
  const deer = ['L', 'R'].map((s, i) => { const d = SkeletonUtils.clone(gD.scene); d.position.set(...LAY[s]); body.add(d); const mx = new THREE.AnimationMixer(d), a = mx.clipAction(gallop); a.play(); a.time = i * 0.21; a.timeScale = 0;
    return {d, mx, a, collar: d.getObjectByName('COLLAR'), neck: d.getObjectByName('neckx') || d.getObjectByName('neck.x'), head: null, base: d.position.clone(), nq: null}; });

  // ---- dây: hai dây kéo (móc xe → vòng cổ) + hai dây cương (vòng cổ → tay A)
  const props = new THREE.Group(); props.name = 'XR_Props'; const leather = mat(0x2a0b06, {roughness: .9}), reinMat = mat(0x7a2c18, {roughness: .7});
  const traces = [0, 1].map(() => new Tube(10, 5, .022, leather)), reins = [0, 1].map(() => new Tube(20, 5, .0062, reinMat)); for (const t of [...traces, ...reins]) props.add(t.m);
  const a = V(), b = V(), c = V(), q = new THREE.Quaternion(), side = V();
  // ---- đèn lồng hai góc mũi xe (nguồn sáng ấm có lý do) — hộp đồng + ruột sáng
  const hc = document.createElement('canvas'); hc.width = hc.height = 64; { const x = hc.getContext('2d'), q = x.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, 'rgba(255,255,255,.9)'); q.addColorStop(.22, 'rgba(255,255,255,.34)'); q.addColorStop(.6, 'rgba(255,255,255,.07)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64); } const halo = new THREE.CanvasTexture(hc);
  const brass = mat(0xb8792c, {roughness: .4, metalness: .2}), lamps = [P.lantern, P.lanternR].map(p => { const g = new THREE.Group(); g.position.copy(p); rig.add(g); const body2 = mesh(new THREE.CylinderGeometry(.055, .062, .13, 6), glow(0xffb45a), V(0, 0, 0), g); body2.castShadow = false; body2.material.color.setRGB(2.2, 1.12, .42);
    mesh(new THREE.ConeGeometry(.085, .07, 6), brass, V(0, .10, 0), g); mesh(new THREE.CylinderGeometry(.072, .072, .022, 6), brass, V(0, -.075, 0), g); mesh(new THREE.TorusGeometry(.03, .008, 5, 12), brass, V(0, .15, 0), g); mesh(new THREE.CylinderGeometry(.010, .010, .26, 5), brass, V(0, -.20, 0), g);
    for (let i = 0; i < 6; i++) { const an = i / 6 * 6.283; mesh(new THREE.CylinderGeometry(.006, .006, .13, 4), brass, V(Math.sin(an) * .062, 0, Math.cos(an) * .062), g); } const h = new THREE.Sprite(new THREE.SpriteMaterial({map: halo, color: 0xffa548, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false, opacity: .55})); h.scale.setScalar(.95); g.add(h); return {g, core: body2, h}; });
  // ---- dải chuông bên hông phải (E2 lắc chuông, E4 rung chuông): thanh da + 4 chuông treo, mỗi chuông một con lắc
  const strap = new THREE.Group(); strap.position.copy(P.bell); rig.add(strap); mesh(new THREE.BoxGeometry(.02, .035, .62), leather, V(0, .06, 0), strap);
  const bellG = new THREE.LatheGeometry([[0, .052], [.018, .050], [.030, .036], [.036, .012], [.050, -.012], [.054, -.020], [.046, -.020], [.0, -.004]].map(p => new THREE.Vector2(p[0], p[1])), 14), bellMat = mat(0xd9a13e, {roughness: .28, metalness: .35});
  const bells = [-.22, -.075, .07, .215].map((z, i) => { const g = new THREE.Group(); g.position.set(-.012, .045, z); strap.add(g); mesh(bellG, bellMat, V(0, -.055, 0), g); mesh(new THREE.SphereGeometry(.013, 8, 6), brass, V(0, -.078, 0), g); return {g, a: 0, v: 0, w: 15 + i * 1.7}; });
  // ---- túi quà: bao vải đỏ có nếp + cổ túi + dây buộc; quai da vắt tới tay B
  const red = mat(0x8f1a20, {roughness: .92}), prof = [[0, -.22], [.13, -.215], [.205, -.15], [.235, -.03], [.215, .09], [.15, .185], [.075, .235], [.055, .255], [.085, .29], [.115, .325], [.10, .33], [.0, .30]].map(p => new THREE.Vector2(p[0], p[1])), bagG = new THREE.LatheGeometry(prof, 22);
  { const p = bagG.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), an = Math.atan2(z, x), k = 1 + .055 * Math.sin(an * 5 + y * 9) + .035 * Math.sin(an * 9 - y * 14) + (y > .22 ? .10 * Math.sin(an * 8) : 0); p.setX(i, x * k); p.setZ(i, z * k); } bagG.computeVertexNormals(); }
  const bag = new THREE.Group(); rig.add(bag); mesh(bagG, red, V(), bag); const knot = mesh(new THREE.TorusGeometry(.062, .016, 6, 16), mat(0xd9b26a), V(0, .252, 0), bag); knot.rotation.x = Math.PI / 2; const peek = [[.05, .34, .02, 0x2f8a4a], [-.05, .33, -.03, 0xe0b04a]]; for (const [x, y, z, col] of peek) { const o = mesh(new THREE.BoxGeometry(.085, .085, .085), mat(col), V(x, y, z), bag); o.rotation.set(.4 + x * 5, x * 9, .3); }
  const quai = new Tube(14, 5, .016, leather); props.add(quai.m); const buckle = mesh(new THREE.TorusGeometry(.035, .009, 5, 12), brass, null, props);
  // ---- quà của A + sao của B (cầm tay). Sao khi bay lên đỉnh là chính ngôi sao của cây Royal trong thành phố.
  const giftOf = (col, rib, s) => { const g = new THREE.Group(); mesh(new THREE.BoxGeometry(s, s * .82, s), mat(col), V(), g); mesh(new THREE.BoxGeometry(s * 1.03, s * .84, s * .17), mat(rib), V(), g); mesh(new THREE.BoxGeometry(s * .17, s * .84, s * 1.03), mat(rib), V(), g); for (const e of [-1, 1]) { const l = mesh(new THREE.TorusGeometry(s * .15, s * .045, 5, 12), mat(rib), V(e * s * .15, s * .50, 0), g); l.rotation.set(0, 0, e * .5); l.scale.y = .7; } g.visible = false; return g; };
  const gifts = [[0xb3202a, 0xf0d9a2], [0x1f6a4b, 0xe6c06a], [0xe6d3ab, 0xa8262d], [0x2a4c8f, 0xefe2c0], [0xb3202a, 0xffffff]].map(([x, y], i) => { const g = giftOf(x, y, .27); props.add(g); return g; });
  const starShape = new THREE.Shape(); for (let i = 0; i < 10; i++) { const r = i % 2 ? .062 : .145, an = Math.PI / 2 + i * Math.PI / 5; starShape[i ? 'lineTo' : 'moveTo'](Math.cos(an) * r, Math.sin(an) * r); } const starG = new THREE.ExtrudeGeometry(starShape, {depth: .026, bevelEnabled: true, bevelSize: .014, bevelThickness: .016, bevelSegments: 2, steps: 1}); starG.translate(0, 0, -.013);
  const star = mesh(starG, new THREE.MeshBasicMaterial({color: 0xffffff, toneMapped: false}), null, props); star.material.color.setRGB(1.75, 1.18, .46); star.castShadow = false; star.visible = false;
  for (const o of gifts) o.traverse(x => { x.frustumCulled = false; });

  const st = {bagS: 0, bagK: 0, hold: 0, sag: .1, slack: 0};
  /** dây cương, dây kéo, chuông, quai — gọi sau khi rig + nhân vật đã đặt xong. hands = {l, r} vị trí tay A (thế giới) | null · gripB = tay B đang nắm quai | null */
  function update(dt, {speed = 0, hands = null, gripB = null, t = 0, wind = 0} = {}) {
    rig.updateMatrixWorld(true); rig.getWorldQuaternion(q); side.set(1, 0, 0).applyQuaternion(q);
    ['L', 'R'].forEach((s, i) => { const T = traces[i], h = hitch[s], col = deer[i].collar; if (!h || !col) return; h.getWorldPosition(a); col.getWorldPosition(b); const sag = .07 + .12 * clamp(1 - speed / 10, 0, 1); for (let k = 0; k <= T.s; k++) { const u = k / T.s; T.c[k].lerpVectors(a, b, u); T.c[k].y -= sag * 4 * u * (1 - u); } T.build(); });
    // cương: từ vòng cổ, vắt qua lan can mũi xe, vào tay A (hoặc móc ở lan can khi chưa ai cầm)
    ['L', 'R'].forEach((s, i) => { const T = reins[i], col = deer[i].collar; if (!col) return; col.getWorldPosition(b); c.copy(P.rail).add(a.set(i ? .13 : -.13, .10, .04)); rig.localToWorld(c); if (hands) a.copy(i ? hands.l : hands.r); else a.copy(c).addScaledVector(side, i ? .05 : -.05);
      const n1 = 7, sg = st.sag + .05 * Math.sin(t * 5.1 + i * 2) * clamp(speed / 14, 0, 1), sw = wind * .22 * Math.sin(t * 7.3 + i); for (let k = 0; k <= T.s; k++) { if (k <= n1) { const u = k / n1; T.c[k].lerpVectors(a, c, u); T.c[k].y -= (hands ? .035 + .10 * st.slack : 0) * 4 * u * (1 - u); } else { const u = (k - n1) / (T.s - n1); T.c[k].lerpVectors(c, b, u); T.c[k].y -= sg * 4 * u * (1 - u); T.c[k].addScaledVector(side, sw * 4 * u * (1 - u)); } } T.build(); });
    for (const x of bells) { x.v += (-x.w * x.w * x.a - 2.6 * x.v) * dt; x.a += x.v * dt; x.g.rotation.set(0, 0, 0); x.g.rotation.x = x.a; x.g.rotation.z = -Math.abs(x.a) * .12; }
    // quai túi
    bag.updateMatrixWorld(true); a.set(.05, .24, .06); bag.localToWorld(a); if (gripB) b.copy(gripB); else { b.set(P.bag.x + .24, P.bag.y - .05, P.bag.z + .30); rig.localToWorld(b); } if (gripB) { c.set(P.seatB.x + .13, 1.475, -.98); rig.localToWorld(c); } else c.copy(a).lerp(b, .5).add(new THREE.Vector3(0, -.05, 0)); for (let k = 0; k <= quai.s; k++) { const u = k / quai.s, v = 1 - u; quai.c[k].set(0, 0, 0).addScaledVector(a, v * v).addScaledVector(c, 2 * v * u).addScaledVector(b, u * u); quai.c[k].y -= .10 * (1 - st.hold) * 4 * u * v * (gripB ? .3 : 1); if (gripB) quai.c[k].y += .05 * Math.sin(Math.PI * u); } quai.build(); buckle.position.copy(quai.c[5]); buckle.quaternion.copy(q);
  }
  const bagAt = (dx, dy, dz, rx, rz) => { bag.position.copy(P.bag).add(a.set(dx, dy, dz)); bag.rotation.set(rx, 0, rz); };
  bagAt(0, 0, 0, 0, 0);
  /** tuần lộc: nhịp phi, đầu quay đón hướng (yaw), nhấp nhô lệch pha */
  function stepDeer(dt, rate, lead = 0, bob = 0, t = 0) { deer.forEach((d, i) => { d.a.timeScale += (rate - d.a.timeScale) * (1 - Math.exp(-dt * 5)); d.mx.update(dt); d.d.position.copy(d.base); d.d.position.y += bob * Math.sin(t * 7.4 + i * 1.9) * .016; d.d.rotation.set(0, lead * .35, 0); if (d.neck) { d.neck.rotation.y += 0; } }); }
  const ring = (k, i) => { bells.forEach((x, n) => { if (i == null || i === n) x.v += k * (n % 2 ? 1 : .86); }); };
  const reset = () => { gifts.forEach(g => { g.visible = false; g.scale.setScalar(1); }); star.visible = false; star.scale.setScalar(1); bag.visible = quai.m.visible = buckle.visible = true; st.hold = 0; st.slack = 0; st.sag = .1; bagAt(0, 0, 0, 0, 0); deer.forEach(d => { d.a.timeScale = 0; d.d.rotation.set(0, 0, 0); d.d.position.copy(d.base); }); };
  return {rig, body, props, deer, hitch, lamps, strap, bells, bag, bagAt, gifts, star, st, update, stepDeer, ring, reset, P, toWorld: (p, o = V()) => rig.localToWorld(o.copy(p)), sm};
}
