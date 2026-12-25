// SECRET SANTA — ĐIỆN ẢNH: một bộ máy cho mọi cảnh quay (Quality Directive trang 29–30, 35).
//  · máy quay: ray hai đầu + ống kính tính bằng mm (cảm biến cao 24 mm), vận tốc nối liền qua chỗ cắt, rung tay = 0
//  · tiêu cự: DOF theo độ sâu thật, chủ thể (mắt / vật) bám theo, rack có chủ đích
//  · ánh sáng từng cảnh: hạ nền phòng, vũng sáng nến / lò sưởi, key + fill + rim riêng cho nhân vật. Chỉ bật trong cảnh; thoát là trả lại nguyên.
// Không đổi vật liệu, mesh hay shader nhân vật: chỉ đặt giá trị uniform ánh sáng có sẵn (OU, TU, GU) SAU khi game tính xong mỗi khung.
import * as THREE from 'three';
import {Pass, FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {OU} from '../../char-hana.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a, b) => Math.max(a, Math.min(b, x)), mix = (a, b, k) => a + (b - a) * k;
export const fovOf = mm => 2 * Math.atan(12 / mm) * 180 / Math.PI;
/** đường tốc độ: drift = trôi đều (cắt vào đang chạy, cắt ra đang chạy); settle = vào nhanh rồi lắng; push = lấy đà rồi lao; io = hai đầu mềm */
export const EASE = {drift: k => k, settle: k => 1 - Math.pow(1 - k, 2.6), push: k => Math.pow(k, 2.2), io: k => k * k * k * (k * (6 * k - 15) + 10), soft: k => (k < .5 ? 2 * k * k : 1 - 2 * (1 - k) * (1 - k)) * .7 + k * .3};

class FocusPass extends Pass {
  constructor(camera) { super(); this.cam = camera; this.enabled = false; this.m = new THREE.ShaderMaterial({uniforms: {t: {value: null}, d: {value: null}, nf: {value: new THREE.Vector2()}, foc: {value: 2}, ap: {value: 0}, dz: {value: .06}, px: {value: new THREE.Vector2()}}, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D t,d;uniform vec2 nf,px;uniform float foc,ap,dz;
float lin(vec2 u){float z=texture2D(d,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}
float coc(float z){float c=(z-foc)/max(z,.05);float s=c<0.?-1.:1.;c=max(abs(c)-dz,0.);return s*min(c*1.5,1.)*ap;}
void main(){float z0=lin(v),c0=coc(z0);vec3 s=texture2D(t,v).rgb;float w=1.,R=abs(c0)+.0001;
 for(int i=1;i<41;i++){float f=float(i),r=sqrt(f/40.),th=f*2.39996;vec2 u=v+vec2(cos(th),sin(th))*r*px*15.*ap;float z=lin(u),c=coc(z),need=r*ap;float k=z<z0-.05?smoothstep(need*.75,need*.75+.10,abs(c)):smoothstep(need-.12,need+.05,min(abs(c),R));vec3 q=min(texture2D(t,u).rgb,vec3(5.));s+=q*k;w+=k;}
 gl_FragColor=vec4(s/w,1.);}`}); this.q = new FullScreenQuad(this.m); }
  render(r, w, rd) { const U = this.m.uniforms; U.t.value = rd.texture; U.d.value = rd.depthTexture; U.nf.value.set(this.cam.near, this.cam.far); U.px.value.set(1 / rd.width, 1 / rd.height).multiplyScalar(rd.height / 1080); r.setRenderTarget(this.renderToScreen ? null : w); this.q.render(r); }
  dispose() { this.m.dispose(); this.q.dispose(); }
}

/** ÁNH SÁNG TỪNG CẢNH (R3): MỘT đèn chính thật có bóng đổ, đặt trong phòng, lệch máy quay 30–60°, luôn ở cùng một phía của căn nhà. Đèn này chính là đèn có bóng sẵn của game, mượn trong lúc quay rồi trả lại.
 kp = chỗ đặt đèn chính (toạ độ thế giới) · ft = tâm vũng sáng (mặc định: điểm máy đang nhìn) · kr = bán kính vũng sáng (m), ra ngoài thì tắt dần · ext = nửa khung bóng đổ (m) · key, ki = màu, độ mạnh trên đồ vật
 amb, ambC = nền lạnh của vùng tối (có màu, không đen) · lamps: [x, y, z, bán kính] nến / đèn bàn / lò sưởi · rp, rc, rw = viền sau lưng · kc, sh, kv = đèn chính, vùng tối, độ mạnh trên NHÂN VẬT */
export const LIGHT = {};
const BASE = {key: [1.0, .80, .57], ki: .92, kr: 3.6, ext: 2.6, kc: [1.14, 1.00, .84], sh: [.62, .49, .53], kw: 1, kv: 1.30, rc: [.86, .66, .48], rw: .9, amb: .60, ambC: [.80, .78, 1.06], lk: .70, sat: 1.0, vig: .42, tsh: [.20, .22, .50], thi: [1.0, .82, .56], tint: .24, sky: [.50, .46, .54], gnd: [.42, .32, .26], ex: [.98, .94, .90], lamps: []};
// W03 giữa phòng: đèn chính từ phía cửa sổ + đèn bàn gói (bên trái, trước), viền từ lò sưởi sau lưng, nến giữa bàn là đèn phụ nhìn thấy được
const TABL = {...BASE, kp: [4.05, 2.45, -.35], rp: [6.6, 1.25, -5.9], lamps: [[5.70, .83, -2.66, 1.05], [5.70, .70, -6.55, 1.9]]};
Object.assign(LIGHT, {
  room: {...TABL, ft: [5.7, .7, -3.2], kr: 6.2, ext: 4.6, amb: .62, vig: .44}, two: {...TABL, ft: [5.7, .85, -3.1]}, close: {...TABL, kr: 2.6, ext: 1.5, amb: .52, vig: .46}, insert: {...TABL, kp: [4.10, 1.95, -1.75], kr: 2.0, ext: .9, amb: .54, vig: .48}, open: {...TABL, kp: [3.9, 2.1, -1.5]},
  // CHỤP ẢNH CHUNG (mẫu: phòng gỗ ngập đèn cam đỏ): đèn chính ấm lệch trái, bên kia mặt đổ bóng hồng nâu nên thấy khối; đèn tường, lò sưởi, nến thắp ấm cả phòng, vùng tối không bị xám
  photo: {...TABL, kp: [3.4, 4.0, -2.7], rp: [7.5, 1.7, -5.2], ft: [5.7, .95, -3.6], kr: 4.2, ext: 2.4, key: [1.0, .70, .42], ki: .95, kc: [1.20, 1.08, .96], sh: [.43, .335, .31], kv: 1.0, sky: [.32, .28, .29], gnd: [.27, .20, .17], rc: [1.25, .72, .38], rw: .9, ex: [.99, .965, .93], amb: .66, ambC: [1.12, .80, .62], lk: 1.0, lampC: .95, vig: .22, sat: 1.06, tsh: [.42, .20, .14], thi: [1.0, .78, .48], tint: .26, lamps: [[5.70, .83, -2.66, 1.0], [5.70, .75, -6.45, 2.6], [4.15, 1.75, -6.5, 1.8], [7.25, 1.75, -6.5, 1.8], [3.6, .95, -6.2, 1.3], [7.9, .95, -6.2, 1.3]]},
  // W01: đèn bàn cạnh cửa sổ là lý do của nguồn ấm; trăng ngoài cửa sổ cho viền lạnh. W02: đèn chao xanh
  bench: {...BASE, kp: [2.05, 2.15, -.35], rp: [-1.2, 1.7, -2.2], rc: [.46, .62, 1.06], rw: 1.0, ki: .84, lk: .55, amb: .54, kr: 3.0, ext: 1.9, lamps: [[.33, 1.16, -2.46, .95], [.20, .92, -.80, .5]]}, desk: {...BASE, kp: [9.55, 2.10, -2.75], rp: [12.4, 1.7, -3.4], rc: [.46, .62, 1.06], rw: 1.0, ki: .84, lk: .55, amb: .54, kr: 3.0, ext: 1.9, lamps: [[11.20, .94, -1.955, .75], [11.13, .82, -1.80, .4]]},
});

export function createFilm({V: G, api}) {
  const {camera} = G, comp = () => window.__composer; let cp = null, dof = null, on = false; const S = {L: null, p: V(), l: V(), f: 30, foc: null, fd: 3, ap: 0, a: null, t: 0, clock: 0, u: null}; let sv = null;
  function hook() { const c = comp(); if (!c || c === cp) return; unhook(); cp = c; dof = new FocusPass(camera); c.passes.splice(1, 0, dof); for (const t of [c.renderTarget1, c.renderTarget2]) { t.depthTexture = new THREE.DepthTexture(t.width, t.height, THREE.UnsignedIntType); t.dispose(); } }
  function unhook() { const c = cp; cp = null; if (!c) return; const i = c.passes.indexOf(dof); if (i >= 0) c.passes.splice(i, 1); dof.dispose(); dof = null; for (const t of [c.renderTarget1, c.renderTarget2]) { const d = t.depthTexture; t.depthTexture = null; t.dispose(); if (d) d.dispose(); } }
  const rigs = [], T3 = V(), T4 = V(), T5 = V(), uncast = () => { for (const r of rigs.splice(0)) { for (const [o, f] of r.m) o.onBeforeRender = f; if (r.h) r.h[0].uORHair = r.h[1]; for (const u of r.sk || []) u.value = 0; } };
  const apply = (r, L) => { OU.uOSunDir.value.copy(r.k); OU.uOSunC.value.set(1.02, .97, .92).multiplyScalar(L.kv); OU.uOSkyC.value.set(...L.sky); OU.uOGndC.value.set(...L.gnd); OU.uOExpo.value.set(...L.ex); OU.uORKey.value.set(r.k.x, r.k.y, r.k.z, L.kw); OU.uORKeyC.value.set(...L.kc); OU.uORShC.value.set(...L.sh); OU.uORRim.value.set(r.r.x, r.r.y, r.r.z, L.rw); OU.uORRimC.value.set(...L.rc); };
  const pt = x => (typeof x === 'function' ? x() : x && x.isVector3 ? x : Array.isArray(x) ? V(...x) : null);
  let hairC = null; const hairM = [], MU = []; S.fk = 1;
  const self = {
    S, lamps: null, hook, unhook, get on() { return on; }, get dof() { return dof; },
    begin(list) { S.fk = 1; if (list) self.cast(list); if (on) return; on = true; hook(); const q = window.__L && window.__L.sun; if (q) { const c = q.shadow.camera; sv = {q, b: q.shadow.bias, n: q.shadow.normalBias, c: [c.left, c.right, c.top, c.bottom, c.near, c.far]}; } }, end() { if (!on) return; on = false; unhook(); if (sv) { const c = sv.q.shadow.camera; [c.left, c.right, c.top, c.bottom, c.near, c.far] = sv.c; c.updateProjectionMatrix(); sv.q.shadow.bias = sv.b; sv.q.shadow.normalBias = sv.n; sv = null; } if (S.u) S.u.TU.uKeyP.value.w = 0; S.L = null; S.a = null; S.ap = 0; uncast(); OU.uOExpo.value.set(1, 1, 1); OU.uORKey.value.w = 0; OU.uORRim.value.w = 0; if (window.__envApply) window.__envApply(0); },
    blurOff() { if (dof) dof.enabled = false; },
    /** đặt ánh sáng: tên trong LIGHT hoặc đối tượng; cut = đổi ngay tại chỗ cắt */
    light(x) { S.L = typeof x === 'string' ? LIGHT[x] : x; if (typeof S.L !== 'function') S.now = S.L; },
    /** một cú máy: {p:[đầu, cuối], l:[đầu, cuối], mm:[đầu, cuối] | số, d, e, foc, ap, light} — luôn là một chỗ CẮT (đặt ngay ở đầu ray) */
    shot(s) { const two = (v, i) => (Array.isArray(v[0]) ? v[Math.min(i, v.length - 1)] : v), mm = i => (Array.isArray(s.mm) ? s.mm[Math.min(i, s.mm.length - 1)] : s.mm || 45); S.a = {t: 0, d: s.d || 0, e: EASE[s.e || 'drift'], p0: V(...two(s.p, 0)), p1: V(...two(s.p, 1)), l0: V(...two(s.l, 0)), l1: V(...two(s.l, 1)), f0: fovOf(mm(0)), f1: fovOf(mm(1)), pc: s.pc ? V(...s.pc) : null}; S.foc = s.foc || null; S.foc2 = s.rack || null; S.ap = s.ap ?? 0; if (s.light) self.light(s.light); S.p.copy(S.a.p0); S.l.copy(S.a.l0); S.f = S.a.f0; S.fd = -1; self.step(0); },
    /** đi tiếp tới một chỗ khác, không cắt (vận tốc đầu = 0) */
    move(s) { const cur = [S.p.toArray(), S.l.toArray(), S.f], a = {t: 0, d: s.d || 1, e: EASE[s.e || 'io'], p0: V(...cur[0]), l0: V(...cur[1]), f0: cur[2], p1: V(...s.p), l1: V(...s.l), f1: s.mm ? fovOf(s.mm) : s.fov || cur[2], pc: s.pc ? V(...s.pc) : null}; S.a = a; if (s.foc !== undefined) S.foc = s.foc; if (s.ap !== undefined) S.ap = s.ap; if (s.light !== undefined) self.light(s.light); },
    step(dt) {
      const a = S.a; if (a) { a.t += dt; const k = a.d ? cl(a.t / a.d, 0, 1) : 1, e = a.e(k); if (a.pc) { const q = 1 - e; S.p.set(0, 0, 0).addScaledVector(a.p0, q * q).addScaledVector(a.pc, 2 * q * e).addScaledVector(a.p1, e * e); } else S.p.lerpVectors(a.p0, a.p1, e); S.l.lerpVectors(a.l0, a.l1, e); S.f = mix(a.f0, a.f1, e); }
      const fp = pt(a && S.foc2 && a.t > (S.foc2.at || .5) * a.d ? S.foc2.to : S.foc); if (fp) { const z = Math.max(.12, fp.clone().sub(S.p).dot(S.l.clone().sub(S.p).normalize())); S.fd = S.fd < 0 || !dt ? z : S.fd + (z - S.fd) * (1 - Math.exp(-dt * 7)); }
      if (dof) { dof.enabled = S.ap > .02 && !!fp; dof.m.uniforms.ap.value = S.ap; dof.m.uniforms.foc.value = S.fd; }
    },
    /** sau envStep: nền phòng + hậu kỳ */
    env(dt, {TU, GU, bloom}) {
      S.u = {TU, GU, bloom}; if (!on) return; if (comp() !== cp) hook(); S.clock += dt; const L = typeof S.L === 'function' ? S.L() : S.L; S.now = L; if (!L) { TU.uKeyP.value.w = 0; return; } const fl = 1 + Math.sin(S.clock * 9.1) * .020 + Math.sin(S.clock * 15.7 + 1) * .013 + Math.sin(S.clock * 4.3 + 2) * .016;
      // máy lướt từ lúc chơi vào (không cắt): ánh sáng của game tan dần sang đèn phim trong khoảng một giây, không đổi phụt
      const fd0 = S.fk < 1; if (fd0) { S.fk = Math.min(1, S.fk + dt / 1.0); MU.length = 0; for (const [u, ks] of [[TU, ['uSunC', 'uAmbS', 'uAmbG', 'uLK', 'uLampC']], [GU, ['uExpo', 'uCon', 'uSat', 'uTemp', 'uVig', 'uGold', 'uGrain', 'uTintAmt', 'uTintSh', 'uTintHi', 'uLift']]]) for (const n of ks) if (u[n]) { const v = u[n].value; MU.push([u[n], v && v.clone ? v.clone() : v]); } if (bloom) MU.push([null, [bloom.strength, bloom.radius, bloom.threshold]]); }
      self.room(TU, L, fl);
      GU.uExpo.value = L.expo ?? 1; GU.uCon.value = L.con ?? 1.03; GU.uSat.value = L.sat; GU.uTemp.value = .012; GU.uVig.value = L.vig; GU.uGold.value = 0; GU.uLift.value.set(0, 0, 0); GU.uGrain.value = .008; GU.uTintAmt.value = L.tint; GU.uTintSh.value.set(...L.tsh); GU.uTintHi.value.set(...L.thi); GU.uFlash.value = 0;
      if (bloom) { bloom.strength = L.bloom ?? .20; bloom.radius = .55; bloom.threshold = 1.0; }
      if (fd0) { const k = S.fk * S.fk * (3 - 2 * S.fk); for (const [u, v] of MU) { if (!u) { bloom.strength = v[0] + (bloom.strength - v[0]) * k; bloom.radius = v[1] + (bloom.radius - v[1]) * k; bloom.threshold = v[2] + (bloom.threshold - v[2]) * k; } else if (v && v.clone) u.value.lerpVectors(v, u.value.clone(), k); else u.value = v + (u.value - v) * k; } TU.uKeyP.value.w = L.kr + 14 * (1 - k); }
    },
    room(TU, L, fl = 1) {
      // đèn chính: hướng từ kp tới tâm vũng sáng, khung bóng ôm vừa cảnh → bóng rõ nét, không răng cưa
      const ft = L.ft ? T4.set(...L.ft) : T4.copy(S.l), kp = T5.set(...(typeof L.kp === 'function' ? L.kp() : L.kp)), d = kp.distanceTo(ft); TU.uKeyP.value.set(ft.x, ft.y, ft.z, L.kr); TU.uSunC.value.set(...L.key).multiplyScalar(L.ki * (1 + (fl - 1) * .35));
      if (sv) { const q = sv.q, c = q.shadow.camera, e = L.ext; q.position.copy(kp); q.target.position.copy(ft); q.target.updateMatrixWorld(); q.updateMatrixWorld(); q.intensity = 2.2; if (c.right !== e || Math.abs(c.far - d - 5) > .01) { c.left = c.bottom = -e; c.right = c.top = e; c.near = .05; c.far = d + 5; c.updateProjectionMatrix(); } q.shadow.normalBias = .0035 + .0045 * e; q.shadow.bias = -.0004; G.renderer.shadowMap.needsUpdate = true; }
      TU.uAmbS.value.set(.62, .56, .66).multiplyScalar(L.amb).multiply(T3.set(...L.ambC)); TU.uAmbG.value.set(.44, .34, .34).multiplyScalar(L.amb).multiply(T3); TU.uLK.value = L.lk * fl; TU.uLampC.value.set(.64, .37, .175).multiplyScalar(L.lampC ?? .72); const base = window.__LAMPS ? window.__LAMPS.length : TU.uLN.value; let n = base; for (const q of L.lamps || []) { if (n > 9) break; TU.uLP.value[n++].set(...q); } TU.uLN.value = n; self.lamps = base; },
    /** sau syncHanaLight, ngay trước khi vẽ: tính đèn cho từng nhân vật (đổ vào lúc vẽ từng người) */
    chars() {
      const L = S.now; if (!on || !L || !L.kc) return; OU.uOLN.value = 0; for (const r of rigs) { const p = T3.copy(r.c.char.position); p.y += .78; const at = (q, o) => o.set(...(typeof q === 'function' ? q() : q)).sub(p).normalize(); at(L.kp, r.k); at(L.rp, r.r); } if (rigs[0]) apply(rigs[0], L);
    },
    /** lúc chơi thường trong buổi tối của ván: cùng nhân vật với trong phim. Viền lông trắng không cháy, tóc Bin không có sọc cam. k = 0…1 theo buổi tối */
    evening(k, list) { if (on) return; OU.uOLC.value.multiplyScalar(1 - .16 * k); const x = k > 0 ? 1 - .07 * Math.max(k, .02) : 1; OU.uOExpo.value.set(x, x, x); for (const c of list) { if (c.id !== 'bin') continue; if (hairC !== c.char) { hairC = c.char; hairM.length = 0; c.char.traverse(o => { const U = o.isMesh && /^HAIR/.test(o.name) && o.material && !Array.isArray(o.material) && o.material.uniforms; if (U && U.uORHair) hairM.push(U); }); } for (const U of hairM) { if (k > 0) { if (!U.uORHair.own) U.uORHair = {value: 0, own: true, g: U.uORHair}; U.uORHair.value = k; } else if (U.uORHair.own) U.uORHair = U.uORHair.g; } } },
    /** nhân vật có mặt trong cảnh: mỗi người một bộ hướng đèn */
    cast(list) { uncast(); for (const c of list) { const r = {c, k: V(0, 1, 0), r: V(0, 1, 0), m: []}; c.char.traverse(o => { const U = o.isMesh && o.material && !Array.isArray(o.material) && o.material.uniforms; if (U && U.uORKey) { if (/^HAIR/.test(o.name) && c.id === 'bin') { r.h = [U, U.uORHair]; U.uORHair = {value: 1}; } r.m.push([o, o.onBeforeRender]); const sk = o.material.userData.skin && U.uFur; if (sk) (r.sk || (r.sk = [])).push(sk); const pv = o.onBeforeRender; o.onBeforeRender = function (...a) { if (pv) pv.apply(o, a); if (on && S.now && S.now.kc) { apply(r, S.now); if (sk) sk.value = -1; o.material.uniformsNeedUpdate = true; } }; } }); rigs.push(r); } },
    dispose() { self.end(); }};
  return self;
}
