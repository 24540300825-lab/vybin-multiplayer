// SÂN KHẤU CHUYẾN XE — cảnh three riêng cho thành phố (cảnh sân thượng được giữ NGUYÊN, không ẩn / hiện từng vật), ánh sáng nhân vật + xe, hậu kỳ, DOF, tuyết bay, dải gió, vệt sao / quà.
// Không đổi vật liệu, không biên dịch lại shader nhân vật: cảnh thành phố có cùng bộ đèn (hemi + ambient + 1 directional có bóng) như cảnh gốc nên chương trình shader dùng lại nguyên.
import * as THREE from 'three';
import {Pass, FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {OU, OUT_LIGHT} from '../../char-hana.js';
import {vurl} from '../../manifest.js';
import {MOON} from './world.js';
import {RU} from './rig.js';
import {lookOf, mixLook} from './look.js';
import {createFx} from './fx.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a, b) => Math.max(a, Math.min(b, x)), sm = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
export const MOON_S = V(MOON.x, MOON.z, -MOON.y);     // hướng tới trăng, toạ độ three

// ---------------------------------------------------------------- DOF: gom 22 mẫu xoắn ốc theo độ sâu thật; chỉ chạy ở cảnh gần
class DofPass extends Pass {
  constructor(camera) { super(); this.cam = camera; this.enabled = false; this.m = new THREE.ShaderMaterial({uniforms: {t: {value: null}, d: {value: null}, nf: {value: new THREE.Vector2()}, foc: {value: 2}, ap: {value: 0}, px: {value: new THREE.Vector2()}}, depthTest: false, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 v;uniform sampler2D t,d;uniform vec2 nf,px;uniform float foc,ap;
float lin(vec2 u){float z=texture2D(d,u).x*2.-1.;return 2.*nf.x*nf.y/(nf.y+nf.x-z*(nf.y-nf.x));}
float coc(float z){float c=(z-foc)/max(z,.05);float s=c<0.?-1.:1.;c=max(abs(c)-.10,0.);return s*min(c*1.35,1.)*ap;}
void main(){float z0=lin(v),c0=coc(z0);vec3 a=texture2D(t,v).rgb;float w=1.;float R=max(abs(c0),ap*.0)+.0001;vec3 s=a;float mx=ap;
 for(int i=1;i<23;i++){float f=float(i),r=sqrt(f/22.),th=f*2.39996;vec2 o=vec2(cos(th),sin(th))*r*px*13.*mx;vec2 u=v+o;float z=lin(u),c=coc(z);float need=r*mx;float k=z<z0-.05?smoothstep(need*.75,need*.75+.10,abs(c)):smoothstep(need-.12,need+.05,min(abs(c),R));vec3 q=min(texture2D(t,u).rgb,vec3(6.));s+=q*k;w+=k;}
 gl_FragColor=vec4(s/w,1.);}`}); this.q = new FullScreenQuad(this.m); }
  render(r, w, rd) { const U = this.m.uniforms; U.t.value = rd.texture; U.d.value = rd.depthTexture; U.nf.value.set(this.cam.near, this.cam.far); U.px.value.set(1 / rd.height, 1 / rd.height); U.px.value.x *= rd.height / rd.width; U.px.value.multiplyScalar(rd.height / 1080); r.setRenderTarget(this.renderToScreen ? null : w); this.q.render(r); }
  dispose() { this.m.dispose(); this.q.dispose(); }
}

// ---------------------------------------------------------------- tuyết + dải gió: mỗi hạt là một vệt theo vận tốc TƯƠNG ĐỐI với máy quay (đứng yên = chấm tròn, bay nhanh = vệt dài)
function streaks(n, box, {ribbon = false} = {}) {
  const g = new THREE.InstancedBufferGeometry(), S = ribbon ? 10 : 1, P = [], I = []; for (let i = 0; i <= S; i++) for (const s of [-1, 1]) P.push(s, i / S, 0); for (let i = 0; i < S; i++) { const a = i * 2; I.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const r = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) r[i] = Math.random(); g.setAttribute('rnd', new THREE.InstancedBufferAttribute(r, 4)); g.instanceCount = n;
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, toneMapped: false, blending: ribbon ? THREE.AdditiveBlending : THREE.NormalBlending, uniforms: {uCam: {value: V()}, uAt: {value: V()}, uVel: {value: V()}, uBox: {value: box}, uAmt: {value: 0}, uPx: {value: 900}, uC: {value: V(.62, .72, .95)}, uT: {value: 0}},
    vertexShader: `attribute vec4 rnd;uniform vec3 uCam,uAt,uVel;uniform float uBox,uAmt,uPx,uT;varying vec2 vQ;varying float vA;
void main(){vec3 o=mod(rnd.xyz*uBox-uAt,uBox)-.5*uBox;vec3 c=uCam+o;float sp=length(uVel);vec3 dir=sp>.05?uVel/sp:vec3(0.,1.,0.);
${ribbon ? `float L=min(sp*.22,7.)*(.5+rnd.w);float s=position.y-.5;vec3 p=c+dir*L*s;p.y+=sin(s*4.+rnd.w*9.+uT*3.)*.16;p.x+=cos(s*3.+rnd.w*20.+uT*2.)*.10;float wd=.010+.014*rnd.w;`
 : `float L=clamp(sp*.017,.0,.62);float s=position.y-.5;float sz=.010+.017*rnd.w*rnd.w;vec3 p=c+dir*(L+sz*2.)*s;float wd=sz;`}
 vec3 toC=normalize(cameraPosition-p);vec3 sd=cross(dir,toC);float sl=length(sd);sd=sl>.02?sd/sl:vec3(1.,0.,0.);float dist=distance(cameraPosition,p);float mn=dist*1.1/uPx;float ww=max(wd,mn);p+=sd*position.x*ww;
 vQ=vec2(position.x,position.y*2.-1.);float edge=1.-smoothstep(.36*uBox,.5*uBox,max(abs(o.x),max(abs(o.y),abs(o.z))));vA=edge*smoothstep(.35,1.3,dist)*(wd/ww)*${ribbon ? 'uAmt*(.35+.65*rnd.x)' : 'step(rnd.x,uAmt)*(.55+.45*rnd.y)*(sz*2.+.05)/(L*.5+sz*2.+.05)*1.6'};gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`,
    fragmentShader: `uniform vec3 uC;varying vec2 vQ;varying float vA;void main(){float a=${ribbon ? '(1.-vQ.x*vQ.x)*(1.-vQ.y*vQ.y)*(1.-vQ.y*vQ.y)' : 'smoothstep(1.,.25,length(vQ))'}*vA;if(a<.004)discard;gl_FragColor=vec4(uC,a${ribbon ? '' : '*.9'});}`.replace(ribbon ? 'vec4(uC,a)' : '§', 'vec4(uC*a,1.)')});
  const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = 8; return o;
}
// ---------------------------------------------------------------- hạt sáng (vệt sao, vệt quà, chớp chạm)
function sparks(N) {
  const p = new Float32Array(N * 3), a = new Float32Array(N * 4), v = new Float32Array(N * 3), life = new Float32Array(N), L0 = new Float32Array(N), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3).setUsage(THREE.DynamicDrawUsage)); g.setAttribute('ca', new THREE.BufferAttribute(a, 4).setUsage(THREE.DynamicDrawUsage)); const sz = new Float32Array(N); g.setAttribute('sz', new THREE.BufferAttribute(sz, 1).setUsage(THREE.DynamicDrawUsage));
  const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: {uPx: {value: 900}}, vertexShader: 'attribute vec4 ca;attribute float sz;uniform float uPx;varying vec4 vC;void main(){vC=ca;vec4 mv=modelViewMatrix*vec4(position,1.);gl_PointSize=clamp(sz*uPx/max(-mv.z,.1),1.,64.);gl_Position=projectionMatrix*mv;}',
    fragmentShader: 'varying vec4 vC;void main(){vec2 q=gl_PointCoord*2.-1.;float r=length(q);if(r>1.)discard;float a=pow(1.-r,2.5)+.5*pow(max(0.,1.-abs(q.x*q.y)*22.-r),2.);gl_FragColor=vec4(vC.rgb*a*vC.a,1.);}'});
  const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 9; o.visible = false; let n = 0, any = 0;
  return {o, m, emit(at, vel, col, size, lf) { const i = n = (n + 1) % N; p.set([at.x, at.y, at.z], i * 3); v.set([vel.x, vel.y, vel.z], i * 3); a.set([col[0], col[1], col[2], 1], i * 4); sz[i] = size; life[i] = L0[i] = lf; any = 1; o.visible = true; },
    burst(at, k, sp, col, size, lf, up = .4) { const d = V(); for (let i = 0; i < k; i++) { d.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).normalize().multiplyScalar(sp * (.3 + Math.random() * .9)); d.y += sp * up * Math.random(); this.emit(at, d, col, size * (.5 + Math.random()), lf * (.6 + Math.random() * .7)); } },
    step(dt, shift) { if (!any) return; any = 0; for (let i = 0; i < N; i++) { if (life[i] <= 0) continue; life[i] -= dt; const k = cl(life[i] / L0[i], 0, 1); if (life[i] > 0) any = 1; a[i * 4 + 3] = k * k * (3 - 2 * k); const dr = Math.exp(-dt * 1.4); for (let c = 0; c < 3; c++) v[i * 3 + c] *= dr; v[i * 3 + 1] -= 1.1 * dt; p[i * 3] += v[i * 3] * dt + shift.x; p[i * 3 + 1] += v[i * 3 + 1] * dt + shift.y; p[i * 3 + 2] += v[i * 3 + 2] * dt + shift.z; } for (const k of ['position', 'ca', 'sz']) g.attributes[k].needsUpdate = true; o.visible = !!any; },
    clear() { life.fill(0); any = 0; o.visible = false; }};
}

export function createStage({api, scene, camera, renderer, rig}) {
  // ---- cảnh thành phố: cùng cấu trúc đèn với cảnh gốc
  const cs = new THREE.Scene(); cs.name = 'NOEL_STAGE'; cs.background = new THREE.Color(0x05070f); cs.fog = new THREE.Fog(0x0a0d1a, 4000, 16000); const L0 = window.__L;
  const hemi = new THREE.HemisphereLight(0x8fa6dc, 0x3a2a2c, .55), amb = new THREE.AmbientLight(0xffffff, .10), sun = new THREE.DirectionalLight(0xb9cdf5, 1.1); sun.castShadow = true; sun.shadow.mapSize.copy(L0.sun.shadow.mapSize); Object.assign(sun.shadow.camera, {left: -5.5, right: 5.5, top: 5.5, bottom: -5.5, near: 1, far: 40}); sun.shadow.bias = -.0003; sun.shadow.normalBias = .02; cs.add(hemi, amb, sun, sun.target);
  const snow = streaks(1500, 34), wind = streaks(70, 26, {ribbon: true}), sp = sparks(900); cs.add(snow, wind, sp.o); const vfx = createFx({camera}); vfx.attach(cs); wind.material.uniforms.uC.value.set(.30, .40, .62);
  let W = null, inCity = false, prox = null, saved = null, dof = null, comp0 = null, grain = 0; const K = {warm: 0, ap: 0, foc: 2, tree: 0, treeC: V(1, .66, .30), kick: 0, windK: 0, snowK: .62, key: V(-1.7, 1.95, 1.5), keyI: .5, star: 0, spill: 0, look: null, lookOn: true}; const a = V(), b = V(), at = V(), q = new THREE.Quaternion(), prevCam = V(), velC = V(), drift = V(), acc = V();
  // vũng đèn mặt phố (light.webp, kênh R) → ánh ấm hắt lên bụng xe khi bay thấp qua đường / chợ
  const li = new Image(); li.crossOrigin = 'anonymous'; const loadProbe = () => { if (prox || li.src) return; li.onload = () => { try { const c = document.createElement('canvas'); c.width = 240; c.height = 1100; const x = c.getContext('2d', {willReadFrequently: true}); x.drawImage(li, 0, 0, 240, 1100); prox = x.getImageData(0, 0, 240, 1100).data; } catch (e) { console.warn('[noel] probe', e); } }; li.src = vurl('assets/noel/light.webp'); };
  const probe = p => { if (!prox) return .25; const i = Math.round((p.x + 480) / 4), j = Math.round(1100 - (p.y + 200) / 4); let s = 0, n = 0; for (let y = -3; y <= 3; y += 2) for (let x = -3; x <= 3; x += 2) { const ii = i + x, jj = j + y; if (ii < 0 || jj < 0 || ii > 239 || jj > 1099) continue; s += prox[(jj * 240 + ii) * 4]; n++; } return n ? s / n / 255 : 0; };

  // ---- hậu kỳ
  const comp = () => window.__composer;
  function hookComposer() { const c = comp(); if (!c || c === comp0) return; comp0 = c; dof = new DofPass(camera); c.passes.splice(1, 0, dof); for (const t of [c.renderTarget1, c.renderTarget2]) { t.depthTexture = new THREE.DepthTexture(t.width, t.height, THREE.UnsignedIntType); t.dispose(); } }
  function unhookComposer() { const c = comp0; comp0 = null; if (!c) return; const i = c.passes.indexOf(dof); if (i >= 0) c.passes.splice(i, 1); dof.dispose(); dof = null; for (const t of [c.renderTarget1, c.renderTarget2]) { const d = t.depthTexture; t.depthTexture = null; t.dispose(); if (d) d.dispose(); } }
  const setScene = s => { const c = comp(); if (c && c.passes[0]) c.passes[0].scene = s; };

  return {
    scene: cs, sun, K, sparks: sp, vfx, snow, wind, get W() { return W; }, get inCity() { return inCity; }, loadProbe,
    setWorld(w) { W = w; cs.add(w.root); },
    /** bắt đầu / kết thúc cả chuyến (sân thượng + thành phố) */
    begin() { saved = {near: camera.near, far: camera.far, fov: camera.fov, up: camera.up.clone(), out: {...OUT_LIGHT}}; hookComposer(); scene.add(sp.o); },
    end() { unhookComposer(); if (inCity) this.leaveCity([]); if (saved) { camera.near = saved.near; camera.far = saved.far; camera.fov = saved.fov; camera.up.copy(saved.up); camera.updateProjectionMatrix(); } K.ap = 0; saved = null; OU.uOExpo.value.set(1, 1, 1); RU.uRK.value.w = RU.uRR.value.w = 0; OU.uORKey.value.w = OU.uORRim.value.w = 0; K.look = null; sp.clear(); vfx.clear(); scene.remove(sp.o); window.__envApply && window.__envApply(0); },
    /** đổi thế giới (dưới màn đen): chuyển rig + nhân vật sang cảnh thành phố; cảnh sân thượng đứng yên trong bộ nhớ */
    enterCity(objs) { inCity = true; sp.clear(); cs.add(sp.o); for (const o of objs) if (o) cs.add(o); setScene(cs); renderer.shadowMap.needsUpdate = true; prevCam.set(NaN, 0, 0); },
    leaveCity(objs) { inCity = false; sp.clear(); scene.add(sp.o); for (const o of objs) if (o) scene.add(o); setScene(scene); camera.far = saved ? saved.far : 900; camera.updateProjectionMatrix(); renderer.shadowMap.needsUpdate = true; window.__envApply && window.__envApply(0); },
    /** biên dịch sẵn shader THÀNH PHỐ (không có nhân vật trong cảnh lúc này) rồi vẽ thử 1 khung nhỏ để đẩy dữ liệu lên GPU */
async warm() {
      const vis = [snow, wind, sp.o, vfx.edge, ...vfx.shocks].map(o => [o, o.visible]), c = comp(), tgt = c ? c.renderTarget1 : null, nap = () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 120); }), T0 = performance.now(); let nT = 0, nM = 0;
      /* R3-15: biên dịch với ĐÚNG đích vẽ của bộ hậu kỳ (khoá chương trình phụ thuộc đích vẽ) — trước đây biên dịch nhầm biến thể nên 12 shader phải dựng lại ngay lúc vào phố */
      let ps = null; vis.forEach(([o]) => { o.visible = true; }); { const prev = renderer.getRenderTarget(); try { if (tgt) renderer.setRenderTarget(tgt); ps = renderer.compileAsync ? renderer.compileAsync(cs, camera) : renderer.compile(cs, camera); } catch (e) { console.warn('[noel] warm', e); } renderer.setRenderTarget(prev); } vis.forEach(([o, v]) => { o.visible = v; }); try { await ps; } catch (e) {}
      const rest = async () => { if (inCity || !W) return;
      /* đẩy ảnh lên GPU từng tấm một, nghỉ giữa các tấm */
      const seen = new Set(), put = t => { if (t && t.isTexture && !t.isRenderTargetTexture && t.image && !seen.has(t)) seen.add(t); }; W.root.traverse(o => { for (const m of [].concat(o.material || [])) { for (const k in m) put(m[k]); if (m.uniforms) for (const k in m.uniforms) put(m.uniforms[k].value); } });
      let tb = performance.now(); for (const t of seen) { if (inCity) return; try { if (t.image.decode) await t.image.decode().catch(() => {}); renderer.initTexture(t); nT++; } catch (e) {} if (performance.now() - tb > 4) { await nap(); tb = performance.now(); } }
      /* đẩy lưới + trạng thái vẽ: chỉ vật TĨNH của thành phố, theo mẻ ≤ 5 ms, vào một ô 64 điểm ảnh ngoài màn hình (không có nhân vật nào trong cảnh này) */
      const L = []; W.root.traverse(o => { if ((o.isMesh || o.isPoints) && !o.isSkinnedMesh) L.push(o); }); const cam = camera.clone(); cam.layers.set(9); const rt = new THREE.WebGLRenderTarget(64, 64, {type: tgt ? tgt.texture.type : THREE.HalfFloatType, samples: tgt ? tgt.samples : 0}), lt = [hemi, amb, sun];
      for (let i = 0; i < L.length && !inCity;) { const t0 = performance.now(), sm = renderer.shadowMap.needsUpdate, prev = renderer.getRenderTarget(), auto = renderer.info.autoReset; renderer.info.autoReset = false; renderer.shadowMap.needsUpdate = false; lt.forEach(l => l.layers.enable(9)); renderer.setRenderTarget(rt);
        do { const o = L[i++], up = [], fc = o.frustumCulled; for (let p = o; p && p !== cs; p = p.parent) { up.push([p, p.visible]); p.visible = true; } o.frustumCulled = false; o.layers.enable(9); try { renderer.render(cs, cam); nM++; } catch (e) {} o.layers.disable(9); o.frustumCulled = fc; for (const [p, v] of up) p.visible = v; } while (i < L.length && performance.now() - t0 < 5);
        renderer.setRenderTarget(prev); lt.forEach(l => l.layers.disable(9)); renderer.shadowMap.needsUpdate = sm; renderer.info.autoReset = auto; await nap(); }
      rt.dispose(); console.log(`[noel] làm nóng phố: ${nT} ảnh · ${nM} lưới · ${Math.round(performance.now() - T0)} ms`); };
      await Promise.race([rest(), new Promise(r => setTimeout(r, 6000))]); },   /* không bao giờ giữ màn chờ quá 6 giây vì bước này; vào phố rồi thì tự dừng */
    setComposerScene() { if (inCity) setScene(cs); hookComposer(); },
    /** ánh sáng riêng của cảnh: cắt cảnh → đổi ngay; cùng cảnh → trộn êm */
    look(id, dt, cut, seg) { const T = lookOf(id); K.look = !K.look || cut || K.lookSeg !== seg ? {...T} : mixLook(K.look, T, 1 - Math.exp(-dt * 7)); K.lookSeg = seg; const L = K.look; K.key.set(...L.k);
      const mid = a.set(-.17, 1.40, -.78), kd = b.copy(K.key).sub(mid).normalize().applyQuaternion(rig.rig.quaternion), on = K.lookOn ? 1 : 0; OU.uORKey.value.set(kd.x, kd.y, kd.z, L.kw * on); RU.uRK.value.copy(OU.uORKey.value); OU.uORKeyC.value.set(...L.kc); OU.uORShC.value.set(...L.sh); if (L.r) at.set(...L.r).normalize().applyQuaternion(rig.rig.quaternion); else at.copy(MOON_S);
      OU.uORRim.value.set(at.x, at.y, at.z, L.rw * on); RU.uRR.value.copy(OU.uORRim.value); RU.uRR.value.w *= .55; OU.uORRimC.value.set(...L.rc); RU.uRRC.value.set(...L.rc); const d = L.dx; RU.uRKC.value.set(L.kc[0] * d * 1.05, L.kc[1] * d, L.kc[2] * d); RU.uRSC.value.set(L.sh[0] * 1.45 * d, L.sh[1] * 1.38 * d, L.sh[2] * 1.30 * d); { const c = seg === 'city', lk = c ? 1 : .75; [rig.P.lantern, rig.P.lanternR].forEach((p, i) => { rig.rig.localToWorld(at.copy(p)); RU.uRL.value[i].set(at.x, at.y, at.z, lk); }); const e = c ? .55 + .5 * cl(K.warm, 0, 1.2) + .7 * K.tree : .8; RU.uREW.value.set(1.10 * e, .56 * e, .19 * e); }
      if (W && seg === 'city') { const u = W.U; u.uMoonI.value = L.mo; u.uCk.value = L.ck; u.uWv.value = L.wv; u.uFogD.value = L.fg; K.em = L.em; } },
    /** mỗi khung, sau envStep của game: chỉ khi ở thành phố mới đè đèn / hậu kỳ. rigCity = vị trí xe (B) */
    env(dt, {TU, GU, bloom}, rigCity) {
      if (dof) { dof.enabled = K.ap > .03; dof.m.uniforms.ap.value = K.ap; dof.m.uniforms.foc.value = K.foc; }
      if (!inCity) { if (bloom) { bloom.threshold = Math.max(bloom.threshold, .95); bloom.strength = Math.min(bloom.strength, .42); } return; } const c = comp(); if (c && c.passes[0].scene !== cs) this.setComposerScene();
      const pr = probe(rigCity), low = cl(1 - (rigCity.z - 8) / 26, 0, 1); K.warm += ((pr * pr * 3.0 * (.35 + low)) - K.warm) * (1 - Math.exp(-dt * 3)); const w = cl(K.warm, 0, 1.2);
      TU.uSunC.value.set(.62, .80, 1.22); TU.uAmbS.value.set(.40, .47, .70); TU.uAmbG.value.set(.34 + .34 * w, .26 + .18 * w, .28 + .07 * w); TU.uLampC.value.set(2.3, 1.36, .64); TU.uLK.value = 1; TU.uCloudSh.value = 0; TU.uWet.value = 0; TU.uWindA.value = .9 + K.windK;
      const LP = TU.uLP.value; rig.rig.localToWorld(a.copy(rig.P.lantern)); LP[0].set(a.x, a.y, a.z, 2.3); rig.rig.localToWorld(a.copy(rig.P.lanternR)); LP[1].set(a.x, a.y, a.z, 2.3); rig.rig.localToWorld(a.copy(K.key)); LP[2].set(a.x, a.y, a.z, 2.8 + 2.2 * K.keyI); let n = 3; if (K.tree > .01) { rig.rig.localToWorld(a.set(4.6, 2.8, 1.1)); LP[3].set(a.x, a.y, a.z, 3 + 5.2 * K.tree); n = 4; } TU.uLN.value = n;
      sun.position.copy(MOON_S).multiplyScalar(18); sun.target.position.set(0, .8, 1); sun.color.setRGB(.60, .74, 1); sun.intensity = 2.1; hemi.intensity = 1.7 + .5 * w; hemi.groundColor.setRGB(.22 + .5 * w, .15 + .25 * w, .15 + .08 * w); 
      { const L = K.look, g = K.gr || (K.gr = [0, 1.07, 1]), k = 1 - Math.exp(-dt * 1.1); if (L) { g[0] += (L.gt - g[0]) * k; g[1] += (L.gs - g[1]) * k; g[2] += (L.gk - g[2]) * k; } }   /* ám màu đổi chậm qua cả các cú cắt → không nhảy tông giữa hai máy */
      GU.uExpo.value = 1.0; GU.uCon.value = K.gr[2] * 1.05; GU.uMid.value = .22; GU.uSat.value = K.gr[1]; GU.uTemp.value = K.gr[0]; GU.uVig.value = .31; GU.uGold.value = 0; GU.uLift.value.set(.0004, .0010, .0028); GU.uGrain.value = .010; GU.uTintAmt.value = .16; GU.uTintSh.value.set(.42, .46, .66); GU.uTintHi.value.set(1, .80, .58); GU.uFlash.value = 0;
      if (bloom) { bloom.strength = .30 + .10 * K.tree + .14 * K.kick; bloom.radius = .62; bloom.threshold = .95; }
    },
    /** ánh sáng nhân vật (vật liệu HANA): gọi ngay sau syncHanaLight. Hai đèn lồng + 1 đèn phụ theo cảnh + trăng làm viền */
    chars(kRoof) {
      const LP = OU.uOLP.value;
      if (!inCity) {   // sân thượng: đèn bản đồ đặt rất gần xe làm vải trắng cháy → hạ về cùng thang với cảnh, giữ hướng sáng
        if (kRoof > 0) { { const x = K.look ? K.look.ex : .8; OU.uOExpo.value.set(x, x * .985, x); } OU.uOSunC.value.multiplyScalar(.62); OU.uOSkyC.value.multiplyScalar(.72); OU.uOGndC.value.multiplyScalar(.8); const n = OU.uOLN.value; for (let i = 0; i < Math.min(6, n); i++) LP[i].w *= .10; const j = Math.min(5, n); rig.rig.localToWorld(a.copy(K.key)); LP[j].set(a.x, a.y, a.z, .55 * K.keyI); OU.uOLN.value = j + 1; }
        return; }
      const w = cl(K.warm, 0, 1.2); { const x = Math.min(.985, (K.look ? K.look.ex : .9) + .04 * w); OU.uOExpo.value.set(x, x * .985, x * .985); } OU.uOSunDir.value.copy(MOON_S); OU.uOSunC.value.set(.34, .47, .80); OU.uOSkyC.value.set(.150, .185, .310); OU.uOGndC.value.set(.12 + .24 * w, .095 + .13 * w, .11 + .05 * w); OU.uOLC.value.set(1.0, .62, .33);
      rig.rig.localToWorld(a.copy(rig.P.lantern)); LP[0].set(a.x, a.y, a.z, .30); rig.rig.localToWorld(a.copy(rig.P.lanternR)); LP[1].set(a.x, a.y, a.z, .30); rig.rig.localToWorld(a.copy(K.key)); LP[2].set(a.x, a.y, a.z, 1.9 * K.keyI); let n = 3; if (K.tree > .01) { rig.rig.localToWorld(a.set(3.6, 2.7, .8)); LP[3].set(a.x, a.y, a.z, 4.2 * K.tree); n = 4; } OU.uOLN.value = n;
    },
    /** tuyết / gió / hạt — sau khi đặt máy. rootShift = độ dời của gốc cảnh trong khung này (gốc bám theo xe) */
    fx(dt, camCity, shift, cut, px) {
      if (!inCity) { sp.m.uniforms.uPx.value = px; sp.step(dt, shift.set(0, 0, 0)); return; } if (cut || !Number.isFinite(prevCam.x)) prevCam.copy(camCity); b.subVectors(camCity, prevCam); if (dt > 0) velC.lerp(b.divideScalar(dt), cut ? 1 : 1 - Math.exp(-dt * 10)); prevCam.copy(camCity);
      drift.set(-1.1 - 7.5 * K.windK, -.5 - 2.0 * K.windK, -1.35); acc.addScaledVector(drift, dt);          // vận tốc tuyết trong thành phố (B)
      const rel = a.subVectors(drift, velC), box = 34, put = (o, bx) => { const u = o.material.uniforms; u.uCam.value.copy(camera.position); const r = at.subVectors(camCity, acc); u.uAt.value.set(((r.x % bx) + bx) % bx, ((r.z % bx) + bx) % bx, ((-r.y % bx) + bx) % bx); u.uVel.value.set(rel.x, rel.z, -rel.y); u.uPx.value = px; u.uT.value += dt; };
      put(snow, box); snow.material.uniforms.uAmt.value = K.snowK; put(wind, 26); wind.material.uniforms.uAmt.value = K.windK * .9; wind.visible = K.windK > .02; sp.m.uniforms.uPx.value = px; sp.step(dt, shift);
    },
    dispose() { this.end(); if (W) W.dispose(); snow.geometry.dispose(); wind.geometry.dispose(); }
  };
}

