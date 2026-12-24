// BẢNG HIỆU ỨNG R3-11: mỗi sự kiện đi đủ chuỗi báo trước → dồn → va chạm → phản ứng → lắng. Một đồng hồ (dt của cảnh), không cấp phát mỗi khung, tắt sạch khi thoát.
// Ba kênh: kick = xung lực máy quay (lò xo tắt dần, ≤ 1,2 % khung) · edge = vệt gió tụ ở RÌA khung (không che mắt, không che phím) · shock = vòng sáng nở trong không gian 3D tại đúng điểm chạm.
import * as THREE from 'three';
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), sm = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); };
// kick [ngang, dọc, xoay] · edge [mức, giây tắt] · hướng vệt (0 = toả từ tâm, 1 = quét ngang trái→phải theo gió, −1 = ngược lại)
export const FXC = {
  windPre: {kick: [.10, .02, .10], edge: [.22, .9], dir: -1}, windHit: {kick: [-.55, .20, -.75], edge: [.95, .75], dir: -1}, windHitBad: {kick: [-.85, .30, -1.3], edge: [.80, 1.2], dir: -1}, brace: {kick: [.10, -.12, .12], edge: [.30, .35], dir: -1},
  turnR: {kick: [.32, 0, .40], edge: [.40, .40], dir: 0}, turnL: {kick: [-.32, 0, -.40], edge: [.40, .40], dir: 0}, canal2: {kick: [0, -.28, 0], edge: [.60, .60], dir: 0}, canal1: {kick: [0, -.12, 0], edge: [.25, .4], dir: 0},
  tug: {kick: [0, -.16, .10], edge: [0, .1], dir: 0}, giftOk: {kick: [0, .34, 0], edge: [.22, .4], dir: 0}, bell: {kick: [0, .07, 0], edge: [0, .1], dir: 0}, wave: {kick: [0, .16, 0], edge: [0, .1], dir: 0},
  throw: {kick: [.18, .30, .18], edge: [.45, .45], dir: 0}, star2: {kick: [0, -.55, 0], edge: [0, .1], dir: 0}, star1: {kick: [0, -.22, 0], edge: [0, .1], dir: 0}, takeoff: {kick: [0, -.30, 0], edge: [.50, .8], dir: 0}, land: {kick: [0, -.42, .10], edge: [0, .1], dir: 0}};
export function createFx({camera}) {
  const V = () => new THREE.Vector3(), rm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('lm-rm');
  // ---- vệt ở rìa: một tam giác phủ khung, chỉ vẽ khi có gió / tăng tốc
  const eg = new THREE.BufferGeometry(); eg.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3));
  const em = new THREE.ShaderMaterial({transparent: true, depthTest: false, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: {uA: {value: 0}, uT: {value: 0}, uAs: {value: 1.78}, uD: {value: 0}, uC: {value: new THREE.Vector3(.42, .54, .80)}},
    vertexShader: 'varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader: `varying vec2 q;uniform float uA,uT,uAs,uD;uniform vec3 uC;float h(vec2 p){return fract(sin(dot(p,vec2(41.3,289.1)))*43758.5);}
void main(){vec2 p=vec2(q.x*uAs,q.y);float r=length(p),e=smoothstep(.62,1.28,length(q*vec2(1.,.92)));if(e<.004)discard;float s=0.;
 if(abs(uD)<.5){float a=atan(p.y,p.x);for(int i=0;i<2;i++){float n=i==0?74.:128.,k=floor(a/6.2832*n),f=fract(a/6.2832*n)-.5,g=h(vec2(k,float(i)));float z=fract(1./r*.55+uT*(1.5+g)+g*7.);s+=step(.60,g)*(1.-smoothstep(.0,.42,abs(f)))*smoothstep(0.,.25,z)*(1.-smoothstep(.45,1.,z))*(i==0?1.:.6);}}
 else{for(int i=0;i<3;i++){float n=18.+float(i)*17.,yy=q.y+.09*sin(q.x*1.7+uT*1.3+float(i))+q.x*.10*uD,k=floor(yy*n),f=fract(yy*n)-.5,g=h(vec2(k,float(i)+3.));float x=fract(q.x*.23*(1.+g*.5)-uD*uT*(1.1+1.3*g)+g*9.);s+=step(.52,g)*(1.-smoothstep(0.,.40,abs(f)))*smoothstep(0.,.55,uD>0.?x:1.-x)*(1.-smoothstep(.80,1.,uD>0.?x:1.-x))*(1.-.25*float(i));}}
 gl_FragColor=vec4(uC*s*e*uA*.42,1.);}`}), edge = new THREE.Mesh(eg, em); edge.frustumCulled = false; edge.renderOrder = 50; edge.visible = false; edge.name = 'NX_EDGE';
  // ---- vòng sáng nở tại điểm chạm
  const N = 4, sg = new THREE.PlaneGeometry(2, 2), shocks = Array.from({length: N}, () => { const m = new THREE.ShaderMaterial({transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, uniforms: {uK: {value: 1}, uC: {value: V()}}, vertexShader: 'varying vec2 q;void main(){q=position.xy;vec4 c=modelViewMatrix*vec4(0.,0.,0.,1.);float s=length(vec3(modelMatrix[0]));gl_Position=projectionMatrix*(c+vec4(position.xy*s,0.,0.));}',
    fragmentShader: 'varying vec2 q;uniform float uK;uniform vec3 uC;void main(){float r=length(q);if(r>1.)discard;float w=mix(.30,.05,uK),a=1.-smoothstep(0.,w,abs(r-(1.-w)));float an=atan(q.y,q.x),ray=pow(max(0.,cos(an*6.)),18.)*(1.-smoothstep(.1,1.,r))*(1.-uK);gl_FragColor=vec4(uC*(a*a*.9+ray*.55+.10*(1.-r))*(1.-uK)*(1.-uK),1.);}'}), o = new THREE.Mesh(sg, m); o.visible = false; o.frustumCulled = false; o.renderOrder = 9; return {o, m, t: 9, d: 1, r: 1}; }); let si = 0;
  const S = {x: 0, y: 0, r: 0, vx: 0, vy: 0, vr: 0, e: 0, ed: .5, dir: 0, base: 0}, a = V();
  return {
    edge, shocks: shocks.map(s => s.o), S, attach(sc) { sc.add(edge); shocks.forEach(s => sc.add(s.o)); },
    cue(n, k = 1) { const c = FXC[n]; if (!c || rm()) return; S.vx += c.kick[0] * k; S.vy += c.kick[1] * k; S.vr += c.kick[2] * k; if (c.edge[0] * k > S.e) { S.e = c.edge[0] * k; S.ed = c.edge[1]; S.dir = c.dir; } },
    shock(p, r, d, col) { const s = shocks[si = (si + 1) % N]; s.o.position.copy(p); s.t = 0; s.d = d; s.r = r; s.m.uniforms.uC.value.set(col[0], col[1], col[2]); s.o.visible = true; },
    /** sau khi đặt máy quay. speedK 0..1 = vệt nhẹ theo tốc độ thật · shift = độ dời gốc cảnh trong khung */
    step(dt, speedK, shift) {
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, w2 = 190, z = 13; for (let i = 0; i < n; i++) { S.vx += (-w2 * S.x - z * S.vx) * h; S.vy += (-w2 * S.y - z * S.vy) * h; S.vr += (-w2 * S.r - z * S.vr) * h; S.x += S.vx * h; S.y += S.vy * h; S.r += S.vr * h; }
      if (Math.abs(S.x) + Math.abs(S.y) + Math.abs(S.r) > 1e-5) { const f = Math.tan(camera.fov * Math.PI / 360) * 2; camera.rotateY(-cl(S.x, -.05, .05) * f * .52); camera.rotateX(cl(S.y, -.05, .05) * f * .52); camera.rotateZ(cl(S.r, -.06, .06) * .30); camera.updateMatrixWorld(true); }
      S.e *= Math.exp(-dt * 3 / S.ed); if (S.e < .004) S.e = 0; S.base += (speedK - S.base) * (1 - Math.exp(-dt * 2.5)); const am = rm() ? 0 : Math.max(S.e, S.base); if (S.e < .06) S.dir = S.base > .02 ? 0 : S.dir; edge.visible = am > .02; em.uniforms.uA.value = am; em.uniforms.uD.value = S.dir; em.uniforms.uT.value += dt; em.uniforms.uAs.value = camera.aspect;
      for (const s of shocks) { if (!s.o.visible) continue; s.t += dt; const u = s.t / s.d; if (u >= 1) { s.o.visible = false; continue; } if (shift) s.o.position.add(a.set(shift.x, shift.y, shift.z)); s.m.uniforms.uK.value = u; s.o.scale.setScalar(s.r * (.12 + .88 * (1 - Math.pow(1 - u, 3)))); } },
    clear() { S.x = S.y = S.r = S.vx = S.vy = S.vr = S.e = S.base = 0; edge.visible = false; shocks.forEach(s => { s.o.visible = false; s.t = 9; }); }, sm};
}
