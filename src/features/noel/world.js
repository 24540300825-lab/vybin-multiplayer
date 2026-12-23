// NOEL EXPANSE — thế giới thứ hai của chuyến xe (map id 'noel'). Nguồn: Noel_Expanse_World.blend → tools/noel/{export_world.py, pack_world.mjs, bake_maps.py} → assets/noel/.
// Toạ độ TRONG root = mét Blender gốc (X phải, Y tới, Z lên): root xoay −90° quanh X nên ra three là (x, z, −y). Đổi chỗ root (setOrigin) để xe luôn gần gốc toạ độ → không rung số thực ở km thứ 4.
// Vật liệu: 1 shader chung, bảng 49 vật liệu ĐÚNG TÊN trong .blend (màu / nhám / kim loại / phát sáng) → mỗi asset 1 lượt vẽ, đổi màu một vật liệu là đổi cả thành phố.
// Ánh sáng tĩnh: light.webp (1 m/px) = vũng đèn ấm + bóng trăng + che trời. Không có đèn động nào cho cửa sổ.
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {fetchBuf} from '../../assets.js';
import {vurl} from '../../manifest.js';

export const MOON = new THREE.Vector3(-0.679, -0.462, 0.571).normalize();      // hướng TỚI trăng (Blender) — "Winter moon" trong file
const LM = [-480, -200, 960, 4400];                                             // light.webp phủ X0, Y0, rộng, dài (m)
export const U = {
  uCam: {value: new THREE.Vector3()}, uTime: {value: 0}, uMoonC: {value: new THREE.Vector3(0.205, 0.285, 0.50)}, uSkyC: {value: new THREE.Vector3(0.060, 0.088, 0.180)}, uGndC: {value: new THREE.Vector3(0.026, 0.031, 0.058)},
  uWarmC: {value: new THREE.Vector3(1.0, 0.50, 0.20)}, uWarmK: {value: 0.30}, uEmK: {value: 0.62}, uFogC: {value: new THREE.Vector3(0.036, 0.050, 0.104)}, uFogD: {value: 0.00040}, uMoonD: {value: MOON}, uLM: {value: null},
  uMat: {value: []}, uEm: {value: []}, uAtlas: {value: null}, uAtlasE: {value: null},
  uPulse: {value: new THREE.Vector4(0, 0, 1, 0)}, uPulseC: {value: new THREE.Vector3(1, 0.72, 0.36)},      // E4: vòng sáng lan trên phố (tâm x,y · bán kính · độ mạnh)
  uTreeL: {value: 0},                                                                                   // E5: cây Royal hắt sáng ấm xuống quảng trường, 0..1
  uFar: {value: 14000},
  uCk: {value: 0.8}, uWv: {value: 0.8}, uMoonI: {value: 1},                                              // mảng trăng qua mây · độ chênh cửa sổ giữa các khu · cường độ trăng (đạo diễn theo cảnh: look.js)
  uLm: {value: Array.from({length: 6}, () => new THREE.Vector4(0, 0, -999, 0))}, uLmC: {value: new THREE.Vector3(1, .62, .30)},   // tối đa 6 vũng đèn gần máy (đi cùng cột đèn thật trong dress.js)
};
const COMMON = `
uniform vec3 uCam,uMoonC,uSkyC,uGndC,uWarmC,uFogC,uMoonD,uPulseC;uniform float uTime,uWarmK,uEmK,uFogD,uTreeL,uCk,uWv,uMoonI;uniform vec4 uLm[6];uniform vec3 uLmC;uniform sampler2D uLM;uniform vec4 uPulse;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
vec3 skyCol(vec3 d){float t=clamp(d.z,0.,1.);vec3 h=vec3(.078,.070,.128),m=vec3(.024,.034,.084),z=vec3(.006,.011,.034);vec3 c=mix(h,m,smoothstep(0.,.20,t));c=mix(c,z,smoothstep(.16,.85,t));
  float mo=max(dot(d,uMoonD),0.);c+=vec3(.06,.08,.14)*pow(mo,14.)+vec3(.018,.024,.040)*pow(mo,3.);return c;}
vec3 fogIt(vec3 c,vec3 p){vec3 d=p-uCam;float l=length(d);float f=1.-exp(-pow(l*uFogD,1.15));vec3 v=d/max(l,.01);vec3 fc=mix(uFogC,skyCol(vec3(v.xy,abs(v.z)*.5+.01)),.55);return mix(c,fc,f);}
vec4 lmAt(vec2 p){vec2 uv=(p-vec2(${LM[0]}.,${LM[1]}.))/vec2(${LM[2]}.,${LM[3]}.);vec2 e=smoothstep(vec2(0.),vec2(.03,.008),uv)*smoothstep(vec2(0.),vec2(.03,.008),1.-uv);vec4 t=texture2D(uLM,uv);return vec4(t.rgb,e.x*e.y);}
// ánh sáng thành phố tại p (pháp tuyến n): trăng có bóng, trời bị nhà che, vũng đèn ấm hắt từ mặt phố lên
vec3 cityLight(vec3 p,vec3 n,float wrap){vec4 m=lmAt(p.xy);float sh=mix(1.,smoothstep(-.35,1.1,p.z+.55-m.g*50.),m.a),ao=mix(1.,exp(-max(0.,m.b*50.-p.z)*.085),m.a);
  float nl=max((dot(n,uMoonD)+wrap)/(1.+wrap),0.);float ck=smoothstep(.30,.70,vn(p.xy*.0085+vec2(uTime*.004,3.7))*.66+vn(p.xy*.024+9.)*.34);vec3 L=uMoonC*uMoonI*nl*sh*mix(1.,mix(.22,1.70,ck),uCk)+mix(uGndC,uSkyC,n.z*.5+.5)*(.35+.65*ao);
  float w=m.r*m.r*9.*m.a;w=w/(1.+w*.16);L+=uWarmC*w*uWarmK*exp(-max(p.z-1.,0.)/9.)*(.42+.58*max(-n.z*.6+.4,n.z*.55+.25));
  float pd=length(p.xy-uPulse.xy),pw=uPulse.w*exp(-pow((pd-uPulse.z)/16.,2.));L+=uPulseC*pw*1.6;if(uTreeL>.001){vec3 td=vec3(-35.6,3815.,clamp(p.z+4.,9.,26.))-p;float t2=dot(td,td);L+=vec3(1.,.60,.27)*uTreeL*(.35+.65*max(dot(n,td)*inversesqrt(t2),0.))*1.05/(1.3+t2/900.);}
  for(int i=0;i<6;i++){vec4 q=uLm[i];if(q.w<.001)continue;vec3 d=q.xyz-p;float d2=dot(d,d);if(d2>1600.)continue;L+=uLmC*q.w*(.30+.70*max(dot(n,d)*inversesqrt(max(d2,.01)),0.))*(1.-smoothstep(500.,1600.,d2))/(1.+d2*.085);}return L;}
float winK(vec2 p){float b=smoothstep(.28,.74,vn(p*.0135+31.)*.7+vn(p*.041+5.)*.3);return mix(1.,mix(.20,1.50,b),uWv);}
`;
const VS = `
attribute vec4 pm;attribute vec4 nm;
#ifdef INST
attribute vec4 i0,i1,i2;
#endif
#ifdef ATLAS
attribute vec2 auv;varying vec2 vUv;
#else
uniform vec4 uMat[49],uEm[49];varying vec4 vAlb;varying vec4 vEm;varying float vMt;
#endif
uniform vec3 uC0;uniform float uS0;uniform vec3 uCam;varying vec3 vP;varying vec3 vL;varying float vR;
#ifndef FLAT
varying vec3 vN;
#endif
void main(){
#ifdef BIG
  vec3 q=pm.xyz;float mi=nm.w;
#else
  vec3 q=pm.xyz*uS0+uC0;float mi=pm.w*32767.;
#endif
  vL=q;
#ifdef INST
  vec3 p=vec3(dot(i0,vec4(q,1.)),dot(i1,vec4(q,1.)),dot(i2,vec4(q,1.)));vR=fract(sin(dot(vec2(i0.w,i1.w),vec2(12.9898,78.233)))*43758.5453);
#ifndef FLAT
  vN=normalize(vec3(dot(i0.xyz,nm.xyz),dot(i1.xyz,nm.xyz),dot(i2.xyz,nm.xyz)));
#endif
#else
  vec3 p=(uObj*vec4(q,1.)).xyz;vR=0.;
#ifndef FLAT
  vN=normalize(mat3(uObj)*nm.xyz);
#endif
#endif
#ifdef ATLAS
  vUv=auv;
#else
  int k=int(mi+.5);vAlb=uMat[k];vEm=uEm[k];float tf=fract(vEm.w);vMt=floor(vEm.w);if(tf>.4)vAlb.rgb*=mix(.87,1.10,vR);
  if(vEm.x+vEm.y>.05){vec3 dv=uCam-p;float dl=length(dv);p+=dv/dl*(.004+dl*.0007);}   // kính / đèn nhích về phía máy: không nhấp nháy với tường ở xa
#endif
  vP=p;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
}`.replace('uniform vec3 uC0;', 'uniform mat4 uObj;uniform vec3 uC0;');
const FS = `
precision highp float;
#include <common>
${COMMON}
varying vec3 vP;varying vec3 vL;varying float vR;
#ifndef FLAT
varying vec3 vN;
#endif
#ifdef ATLAS
varying vec2 vUv;uniform sampler2D uAtlas,uAtlasE;
#else
varying vec4 vAlb;varying vec4 vEm;varying float vMt;
#endif
#ifdef ROYAL
uniform vec4 uRoy;                                    // x: đèn sáng tới độ cao này (m) · y: độ sáng 0..1 · z: màu tươi (2/2) · w: 1 = đã có sao
#endif
void main(){
#ifdef FLAT
  vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
#else
  vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;
#endif
  vec3 V=normalize(uCam-vP);float D=length(uCam-vP);vec3 c;
#ifdef ATLAS
  vec4 a=texture2D(uAtlas,vUv);vec3 e=texture2D(uAtlasE,vUv).rgb;vec3 alb=a.rgb*a.rgb*1.05;c=alb*cityLight(vP,n,.15)+e*e*vec3(1.,.60,.27)*(1.05+.5*vR)*uEmK*1.25*winK(vP.xy);
#else
  vec3 alb=vAlb.rgb;float ro=vAlb.w;vec3 em=vEm.rgb;float glow=em.r+em.g+em.b;
#ifdef ROYAL
  float lz=vP.z,on=smoothstep(uRoy.x+1.6,uRoy.x-1.6,lz)*uRoy.y;float tw=.80+.20*sin(uTime*2.3+vP.x*3.1+vP.y*2.7+lz*1.9);em*=mix(.05,1.9*tw,on);vec3 tint=.5+.5*cos(6.283*(vec3(.02,.36,.68)+floor(lz*.7+vP.x*.35)*.23));em=mix(em,em*mix(vec3(1.),tint*1.7,.55),uRoy.z*on);
#endif
  vec3 L=cityLight(vP,n,vMt>5.5&&vMt<6.5?.45:.08);
  c=alb*L;
  if(vMt>3.5&&vMt<4.5){                               // tuyết: mịn, ánh lạnh ở rìa, lấp lánh gần
    c+=alb*uMoonC*.05*pow(1.-max(dot(n,V),0.),2.);if(D<60.){vec2 g=floor(vP.xy*26.+vP.z*9.);float s=step(.9965,h12(g))*pow(max(0.,sin(uTime*1.7+h12(g+7.)*40.+dot(V,vec3(31.,17.,23.)))),6.);c+=vec3(.9,.95,1.1)*s*.5*(1.-D/60.);}
  }else if(vMt>1.5&&vMt<2.5||vMt>2.5&&vMt<3.5){       // nước / băng: phản chiếu trời + vệt đèn hai bên bờ
    float ice=step(2.5,vMt),fa=1./(1.+D*.012);vec2 w=vP.xy*vec2(.55,.16);float r1=vn(w+vec2(uTime*.10,uTime*.16))-.5,r2=vn(w*3.1+vec2(-uTime*.21,uTime*.27))-.5,r3=vn(w*9.-vec2(uTime*.5,uTime*.2))-.5;vec2 rp=vec2(r1*.06+r2*.05+r3*.035,r2*.05-r1*.05+r3*.03)*(1.-ice*.9)*fa;vec3 nn=normalize(vec3(rp,1.));vec3 R=reflect(-V,nn);
    float fr=mix(.04,1.,pow(1.-max(dot(V,nn),0.),4.5));vec3 sk=skyCol(normalize(vec3(R.xy,abs(R.z)+.02)));float rip=smoothstep(.30,.80,vn(vec2(vP.x*1.1,vP.y*3.4)+vec2(uTime*.35,uTime*.8))*.6+vn(vec2(vP.x*2.7,vP.y*8.1)-vec2(uTime*.6,uTime*1.1))*.4);vec2 rd=normalize(R.xy+1e-4);float ws=0.,sl=max(R.z,.04)/max(length(R.xy),.05);for(int i=1;i<8;i++){float t=float(i)*4.2;vec4 m=lmAt(vP.xy+rd*t);float hh=t*sl;ws+=m.r*m.r*m.a*exp(-hh*.16)*.9;}
    c=alb*L*mix(.5,.85,ice)+sk*(.10+fr)*1.1+uWarmC*ws*(.12+.80*fr)*mix(.62,.18+1.15*rip,fa)*(1.-ice*.5);c+=uMoonC*pow(max(dot(R,uMoonD),0.),160.)*3.*(1.-ice*.4);
  }else if(vMt>.5&&vMt<1.5){vec3 R=reflect(-V,n);c=alb*(L*.55+skyCol(vec3(R.xy,abs(R.z)))*1.6+L*pow(max(dot(R,uMoonD),0.),24.)*1.5);}   // kim loại
  else{vec3 H=normalize(V+uMoonD);c+=uMoonC*pow(max(dot(n,H),0.),mix(60.,8.,ro))*(1.-ro)*.10;}
  if(glow>.05){float win=vMt>4.5&&vMt<5.5?1.:0.;float k=1.;if(win>.5){float pane=h12(floor(vL.xy*.55+vR*91.)+floor(vL.z*.42)*7.);k=mix(.42,1.15,pane)*step(.10,pane)*(1.+.05*sin(uTime*(.7+pane)+pane*30.));k*=mix(1.,.72+.28*smoothstep(-.4,.5,fract(vL.z*.42)-.35),.6);k*=winK(vP.xy);}
    c+=em*k*uEmK;}
#endif
  c=fogIt(c,vP);gl_FragColor=vec4(c,1.);
}`;
const kindOf = n => /^Metal|^Ornament/.test(n) ? 1 : /^Water/.test(n) ? 2 : /^Ice/.test(n) ? 3 : /^Snow|^Road\.Snow/.test(n) ? 4 : /^Glass/.test(n) ? 5 : /^Foliage/.test(n) ? 6 : 0;

function matFor(defs, extra = {}) {
  return new THREE.ShaderMaterial({defines: defs, uniforms: {...U, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}, ...extra}, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, toneMapped: false});
}
const yieldUi = () => new Promise(r => setTimeout(r, 0));

/** Tải + dựng. onP(0..1). Trả {root, update(cam, dt, cut), setOrigin(v), toScene(v3 blender → scene), hero, dispose} */
export async function loadNoelWorld({renderer, onP = () => {}} = {}) {
  await MeshoptDecoder.ready; const B = k => vurl('assets/noel/' + k); let got = {j: 0, b: 0, l: 0}; const rep = () => onP(got.j * .02 + got.b * .80 + got.l * .06);
  const tex = n => new THREE.TextureLoader().loadAsync(B(n)).then(t => { got.l += 1 / 3; rep(); return t; });
  const [jb, bin, lm, ab, ae] = await Promise.all([fetchBuf(B('world.json')).then(b => { got.j = 1; rep(); return JSON.parse(new TextDecoder().decode(b)); }), fetchBuf(B('world.bin'), (g, t) => { got.b = Math.min(1, g / (t || 12.4e6)); rep(); }), tex('light.webp'), tex('district_base.webp'), tex('district_emission.webp')]);
  lm.colorSpace = THREE.NoColorSpace; lm.generateMipmaps = false; lm.minFilter = lm.magFilter = THREE.LinearFilter; U.uLM.value = lm;
  for (const t of [ab, ae]) { t.colorSpace = THREE.NoColorSpace; t.flipY = true; t.anisotropy = 8; } U.uAtlas.value = ab; U.uAtlasE.value = ae;
  U.uMat.value = jb.materials.map(m => new THREE.Vector4(m.c[0], m.c[1], m.c[2], m.r)); U.uEm.value = jb.materials.map(m => new THREE.Vector4(m.e[0] * m.es, m.e[1] * m.es, m.e[2] * m.es, kindOf(m.n) + (m.tint ? .5 : 0)));
  while (U.uMat.value.length < 49) { U.uMat.value.push(new THREE.Vector4(1, 0, 1, 1)); U.uEm.value.push(new THREE.Vector4()); }
  const u8 = new Uint8Array(bin), dec = ([o, l, n, s], idx) => { const t = new Uint8Array(n * s); (idx ? MeshoptDecoder.decodeIndexBuffer : MeshoptDecoder.decodeVertexBuffer)(t, n, s, u8.subarray(o, o + l)); return t; };
  const root = new THREE.Group(); root.name = 'NOEL_EXPANSE'; root.rotation.x = -Math.PI / 2; root.matrixAutoUpdate = true;
  const geoOf = (L, big, uv) => { const raw = dec(L.v), st = L.v[3], g = new THREE.InstancedBufferGeometry(); g.isInstancedBufferGeometry = true;
    if (big) { const f = new THREE.InterleavedBuffer(new Float32Array(raw.buffer), st / 4), b8 = new THREE.InterleavedBuffer(new Int8Array(raw.buffer), st), i16 = new Int16Array(raw.buffer), n = L.v[2], nm = new Float32Array(n * 4), i8 = new Int8Array(raw.buffer);
      for (let v = 0; v < n; v++) { nm[v * 4] = i8[v * st + 12] / 127; nm[v * 4 + 1] = i8[v * st + 13] / 127; nm[v * 4 + 2] = i8[v * st + 14] / 127; nm[v * 4 + 3] = i16[(v * st + 16) / 2]; }
      const pos = new Float32Array(n * 4), sf = new Float32Array(raw.buffer); for (let v = 0; v < n; v++) for (let c = 0; c < 3; c++) pos[v * 4 + c] = sf[v * st / 4 + c]; void f; void b8;
      g.setAttribute('pm', new THREE.BufferAttribute(pos, 4)); g.setAttribute('nm', new THREE.BufferAttribute(nm, 4)); }
    else { g.setAttribute('pm', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int16Array(raw.buffer), st / 2), 4, 0, true)); g.setAttribute('nm', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(raw.buffer), st), 4, 8, true));
      if (uv) g.setAttribute('auv', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint16Array(raw.buffer), st / 2), 2, 6, true)); }
    const I = new Uint32Array(dec(L.i, true).buffer); g.setIndex(new THREE.BufferAttribute(L.v[2] < 65536 ? new Uint16Array(I) : I, 1)); return g; };
  const setU = (m, L) => { m.uniforms.uC0.value.fromArray(L.c); m.uniforms.uS0.value = L.s; return m; };
  const bases = {near0: matFor({INST: 1}), near1: matFor({INST: 1, FLAT: 1}), far: matFor({INST: 1, FLAT: 1, ATLAS: 1}), big: matFor({BIG: 1})};
  const mk = (base, L) => { const m = base.clone(); m.uniforms = {...base.uniforms, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}}; return setU(m, L); };   // dùng CHUNG uniform thế giới, riêng phép giải nén
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = false; root.add(o); return o; };
  const roy = {value: new THREE.Vector4(-3, 0, 0, 0)}, hero = {roy, parts: [], star: null};
  const bigMat = bases.big; const sets = []; let k = 0; const N = jb.assets.length;
  const royMat = (d, L) => { const m = matFor({...d, ROYAL: 1}, {uRoy: roy}); m.uniforms = {...U, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}, uRoy: roy}; return setU(m, L); };
  const CELL = jb.cell;
  for (const a of jb.assets) {
    if ((++k & 7) === 0) { got.b = 1; onP(.88 + .10 * k / N); await yieldUi(); }
    const X = new Float32Array(dec(a.inst).buffer);
    if (a.big) { const m = bigMat.clone(); m.uniforms = {...U, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}}; const M = m.uniforms.uObj.value; M.set(...X.subarray(0, 12), 0, 0, 0, 1); const o = add(geoOf(a.lods[0], true), m); o.name = a.n; o.geometry.instanceCount = 1; continue; }
    const lods = a.lods.map((L, i) => ({L, geo: null, i})), rc = a.cells.find(c => c[0] === -1), cells = a.cells.filter(c => c[0] !== -1);
    if (rc) {   // cây Royal festival tree: đèn do màn FINALE điều khiển
      const L = a.lods[0], g = geoOf(L, false), n = rc[2], R = X.subarray(rc[1] * 12, (rc[1] + n) * 12), inst = (gg) => { const B0 = new THREE.InstancedInterleavedBuffer(R.slice(), 12); ['i0', 'i1', 'i2'].forEach((q, i) => gg.setAttribute(q, new THREE.InterleavedBufferAttribute(B0, 4, i * 4))); gg.instanceCount = n; };
      if (/canopy core/.test(a.n)) {   // tách ngôi sao (z > 44,6 m trong toạ độ cây) thành vật riêng cho người B mang lên
        const pm = g.attributes.pm, I = g.index.array, A = [], S = []; for (let t = 0; t < I.length; t += 3) (pm.getZ(I[t]) * L.s + L.c[2] > 44.55 && pm.getZ(I[t + 1]) * L.s + L.c[2] > 44.55 ? S : A).push(I[t], I[t + 1], I[t + 2]);
        const gs = g.clone(); gs.setIndex(S); g.setIndex(A); inst(gs); hero.base = new THREE.Matrix4().set(...R.subarray(0, 12), 0, 0, 0, 1);
        const sm = matFor({ROYAL: 1}, {uRoy: {value: new THREE.Vector4(1e4, 1, 0, 1)}}); sm.uniforms = {...U, uObj: {value: hero.base.clone()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}, uRoy: {value: new THREE.Vector4(1e4, 1, 0, 1)}}; setU(sm, L); gs.instanceCount = 1;
        let z0 = 1e9, z1 = -1e9; for (const i of S) { const z = pm.getZ(i) * L.s + L.c[2]; z0 = Math.min(z0, z); z1 = Math.max(z1, z); } hero.star = {mesh: add(gs, sm), obj: sm.uniforms.uObj.value, roy: sm.uniforms.uRoy.value, local: new THREE.Vector3(0, 0, (z0 + z1) / 2), h: z1 - z0}; hero.star.mesh.name = 'NOEL_STAR'; }
      inst(g); const o = add(g, royMat({INST: 1}, L)); o.name = 'ROYAL ' + a.n; hero.parts.push(o);
    }
    if (!cells.length) continue;
    const cs = cells.map(([key, s, n]) => { const c = new THREE.Vector3(), r = {s, n, c, r: 0, lod: -1}; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = s; i < s + n; i++) for (let q = 0; q < 3; q++) { const v = X[i * 12 + q * 4 + 3]; mn[q] = Math.min(mn[q], v); mx[q] = Math.max(mx[q], v); } c.set((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2);
      const sc = Math.hypot(X[s * 12], X[s * 12 + 4], X[s * 12 + 8]) || 1; r.r = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 + (a.lods[0].s * 1.6 + Math.hypot(...a.lods[0].c)) * sc; return r; });
    const total = cs.reduce((q, c) => q + c.n, 0), far = a.k === 'far', size = a.lods[0].s * (Math.hypot(X[cs[0].s * 12], X[cs[0].s * 12 + 4], X[cs[0].s * 12 + 8]) || 1), set = {n: a.n, X, cs, far, size, lods: []};
    lods.forEach(({L}, i) => { const g = geoOf(L, false, far), cap = i === 0 && !far && total > 400 ? Math.min(total, 1200) : total, A = new Float32Array(cap * 12), B0 = new THREE.InstancedInterleavedBuffer(A, 12); B0.setUsage(THREE.DynamicDrawUsage); ['i0', 'i1', 'i2'].forEach((q, j) => g.setAttribute(q, new THREE.InterleavedBufferAttribute(B0, 4, j * 4))); g.instanceCount = 0;
      const o = add(g, mk(far ? bases.far : i === 0 ? bases.near0 : bases.near1, L)); o.name = a.n + ' LOD' + i; o.visible = false; set.lods.push({o, g, A, B0, cap, t: L.t}); });
    sets.push(set);
  }
  { const g = geoOf(jb.terrain, true), m = bigMat.clone(); m.uniforms = {...U, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}}; g.instanceCount = 1; const o = add(g, m); o.name = 'NOEL_TERRAIN'; }
  // ---- điểm đèn vàng trên các cây thông (18 788 điểm; phần của cây Royal đi theo uRoy)
  { const P = new Float32Array(dec(jb.points).buffer), n = jb.points[2]; for (const rf of [0, 1]) { const q = []; for (let i = 0; i < n; i++) if ((P[i * 4 + 3] > .5 ? 1 : 0) === rf) q.push(P[i * 4], P[i * 4 + 1], P[i * 4 + 2]);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q), 3));
    const m = new THREE.ShaderMaterial({uniforms: {...U, uRoy: rf ? roy : {value: new THREE.Vector4(1e4, .85, 0, 1)}, uPx: hero.px || (hero.px = {value: 900})}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `uniform vec4 uRoy;uniform float uTime,uPx;uniform vec3 uCam;varying vec3 vC;void main(){vec3 p=position;float on=smoothstep(uRoy.x+1.6,uRoy.x-1.6,p.z)*uRoy.y,h=fract(sin(dot(p.xy,vec2(12.99,78.23)))*4375.5);float tw=.72+.28*sin(uTime*(1.6+h*2.)+h*40.);vec3 d=uCam-p;float l=length(d);p+=d/l*.35;vec4 mv=modelViewMatrix*vec4(p,1.);float s=mix(.10,uRoy.w>1.5?.46:.21,on)*uPx/max(-mv.z,1.);float k=min(1.,s/1.6);if(uRoy.w>1.5)k=max(k,.8*on);gl_PointSize=clamp(s,1.6,22.);
        vec3 w=mix(vec3(1.,.62,.24),.45+.55*cos(6.283*(vec3(.02,.36,.70)+h)),uRoy.z*.55);vC=w*mix(.10,(uRoy.w>1.5?2.3:1.25)*tw,on)*k*k*exp(-l*.00016);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=pow(1.-r,2.2)+.55*smoothstep(.42,.0,r);gl_FragColor=vec4(vC*a,1.);}'});
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.name = rf ? 'ROYAL lights' : 'TREE lights'; o.renderOrder = 5; root.add(o); if (rf) hero.parts.push(o); } }
  // ---- quầng ấm quanh cây Royal khi lên đèn (một tấm quay về máy, không phải đèn)
  { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,196,110,.85)'); g.addColorStop(.35, 'rgba(255,160,72,.34)'); g.addColorStop(.7, 'rgba(255,130,60,.08)'); g.addColorStop(1, 'rgba(255,120,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const m = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: true, toneMapped: false, opacity: 0})); m.position.set(-35.6, 3815, 25); m.scale.set(64, 78, 1); m.renderOrder = 4; m.name = 'ROYAL_HALO'; root.add(m); hero.halo = m; }
  // ---- bầu trời: gradient của World "December • blue hour" + sao
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: true, toneMapped: false, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: `precision highp float;\n#include <common>\n${COMMON}\nvarying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);vec2 q=vec2(atan(d.y,d.x)*160.,asin(clamp(d.z,-1.,1.))*160.);vec2 i=floor(q);float s=0.;for(int a=0;a<2;a++){vec2 j=i+float(a)*vec2(37.,11.);float h=h12(j);if(h>.955){vec2 o=vec2(h12(j+3.),h12(j+9.))*.7+.15;float r=length((fract(q)-o)*vec2(cos(asin(clamp(d.z,-1.,1.))),1.));float m=(h-.955)/.045;s+=smoothstep(.16+.10*m,.0,r)*(.25+1.3*m*m)*(.75+.25*sin(uTime*(1.+m*2.)+h*90.));}}c+=vec3(.75,.85,1.)*s*smoothstep(.03,.25,d.z);
      float mo=dot(d,uMoonD);c+=vec3(1.5,1.6,1.75)*smoothstep(.99955,.99972,mo);gl_FragColor=vec4(c,1.);}`}));
  sky.frustumCulled = false; sky.renderOrder = -10; sky.name = 'NOEL_SKY'; root.add(sky);

  // ---- ĐẠO CỤ THEO CẢNH: thêm bản sao của ĐÚNG lưới thành phố (cột đèn, vòng thông, gian chợ…) ở chỗ mình đặt. Đứng yên suốt chuyến (không hiện / tắt theo cảnh → không giật hình)
  const byName = {}; sets.forEach(S => { byName[S.n] = S; }); const dressed = [];
  /** list = [[x, y, z, yaw, sx, sy?, sz?], …] (B, rad). Trả mesh | null */
  function addProps(name, list) { const S = byName[name]; if (!S || !list.length) { console.warn('[noel] thiếu lưới đạo cụ', name); return null; } const L0 = S.lods[0], g = new THREE.InstancedBufferGeometry(); g.setIndex(L0.g.index); for (const k of ['pm', 'nm', 'auv']) if (L0.g.attributes[k]) g.setAttribute(k, L0.g.attributes[k]);
    const A = new Float32Array(list.length * 12); list.forEach((q, i) => { const [x, y, z, yw = 0, sx = 1, sy = sx, sz = sx, tilt = 0] = q, c = Math.cos(yw), s = Math.sin(yw), ct = Math.cos(tilt), st = Math.sin(tilt); A.set([c * sx, -s * sy * ct, s * sz * st, x, s * sx, c * sy * ct, -c * sz * st, y, 0, sy * st, sz * ct, z], i * 12); }); const B0 = new THREE.InstancedInterleavedBuffer(A, 12); ['i0', 'i1', 'i2'].forEach((q, j) => g.setAttribute(q, new THREE.InterleavedBufferAttribute(B0, 4, j * 4))); g.instanceCount = list.length;
    const o = add(g, mk(bases.near0, {c: L0.o.material.uniforms.uC0.value.toArray(), s: L0.o.material.uniforms.uS0.value})); o.name = 'DRESS ' + name; let y0 = 1e9, y1 = -1e9; list.forEach(q => { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }); dressed.push({o, y0, y1}); return o; }

  const O = new THREE.Vector3(), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), sp = new THREE.Sphere(), camB = new THREE.Vector3(), inv = new THREE.Matrix4(); let acc = 9, stats = {tris: 0, calls: 0, inst: 0}; const q = {k: 1, far: 9000};
  const W = {root, hero, sets, U, addProps, dressed, names: Object.keys(byName), stats, q, origin: O, sky,
    /** đặt điểm Blender (x,y,z) làm gốc cảnh three + bù `at` (toạ độ cảnh) */
    setOrigin(v, at, keep) { O.copy(v); root.position.set(-v.x + (at ? at.x : 0), -v.z + (at ? at.y : 0), v.y + (at ? at.z : 0)); root.updateMatrixWorld(true); if (!keep) acc = 9; },
    toScene(v, o = new THREE.Vector3()) { return o.set(v.x + root.position.x, v.z + root.position.y, -v.y + root.position.z); },
    toCity(v, o = new THREE.Vector3()) { return o.set(v.x - root.position.x, -(v.z - root.position.z), v.y - root.position.y); },
    update(cam, dt, cut) {
      U.uTime.value += dt; W.toCity(cam.position, camB); U.uCam.value.copy(camB); hero.px.value = (renderer ? renderer.domElement.height : 900) / (2 * Math.tan(cam.fov * Math.PI / 360));
      acc += dt; if (acc < .12 && !cut) return; acc = 0; for (const d of dressed) d.o.visible = camB.y > d.y0 - 420 && camB.y < d.y1 + 420;
      cam.updateMatrixWorld(true); inv.copy(cam.matrixWorld).invert(); pv.multiplyMatrices(cam.projectionMatrix, inv).multiply(root.matrixWorld); fr.setFromProjectionMatrix(pv);
      const z = Math.tan(cam.fov * Math.PI / 360) / .4663 / q.k; stats.tris = stats.calls = stats.inst = 0;
      for (const S of sets) { const cnt = [0, 0, 0], sg = []; const hide = S.far ? q.far : Math.min(q.far, S.size * 210 * q.k + 60);
        for (const c of S.cs) { const d = Math.max(0, camB.distanceTo(c.c) - c.r), dz = d * z; sp.center.copy(c.c); sp.radius = c.r + 6; let l = -1;
          if (dz < hide && (d < 30 || fr.intersectsSphere(sp))) { l = S.lods.length === 1 ? 0 : dz < 62 + S.size * 4 ? 0 : dz < 250 + S.size * 10 ? 1 : 2; if (l >= S.lods.length) l = S.lods.length - 1; while (l < S.lods.length - 1 && cnt[l] + c.n > S.lods[l].cap) l++; cnt[l] += c.n; } sg.push(l); c.nl = l; }
        const key = sg.join(''); const same = key === S.key; S.key = key;
        S.lods.forEach((L, l) => { L.o.visible = cnt[l] > 0; if (cnt[l]) { stats.calls++; stats.inst += cnt[l]; stats.tris += L.t * cnt[l]; } if (same) return; let w = 0; for (const c of S.cs) if (c.nl === l) { L.A.set(S.X.subarray(c.s * 12, (c.s + c.n) * 12), w * 12); w += c.n; } L.g.instanceCount = w; if (w) { L.B0.clearUpdateRanges(); L.B0.addUpdateRange(0, w * 12); L.B0.needsUpdate = true; } });
      }
    },
    dispose() { root.removeFromParent(); root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); [lm, ab, ae].forEach(t => t.dispose()); }};
  onP(1); return W;
}
