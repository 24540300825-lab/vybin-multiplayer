// ===== THÀNH PHỐ NOEL EXPANSE NHÌN TỪ NHÀ (Round 3 · department 03) =====
// Đường chân trời quanh nhà = CHÍNH thành phố của chuyến xe: ảnh nhà nướng thẳng góc từ lưới Noel_Expanse_World (tools/noel/r3/bake_skyline.js + skyline_atlas.py),
// xếp thành phố theo đường đồng mức trên sườn đối diện. Hướng xe bay (+x) là trung tâm: cung điện, cây Royal, tháp chuông, phố cao tầng; ra xa trung tâm thưa dần thành làng chalet, không có chỗ đứt.
// Lớp: bìa rừng thông → phố thấp → phố cao → rừng trên cao → hai dãy núi. Càng xa càng nhạt, ngả màu trời. Không vật nào phát sáng cả mảng tường: chỉ ô cửa và đèn đường.
// 7 lượt vẽ: địa hình · núi xa · nhà · cây · mốc · đèn đường. Không bóng đổ động.
import * as THREE from 'three';
import {vurl} from './manifest.js';

const R0 = 240, R1 = 860;
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9E3779B9 | 0) >>> 0) / 4294967296; }
const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1); return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz; }
const fbm = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.1, z * 2.1) * 0.3 + vnoise(x * 4.3, z * 4.3) * 0.15;
const ridged = (x, z) => { let s = 0, w = .55, f = 1, p = 1; for (let i = 0; i < 5; i++) { let n = 1 - Math.abs(vnoise(x * f + i * 7.3, z * f + i * 3.1) * 2 - 1); n *= n; s += n * w * p; p = Math.min(1, n * 1.6); w *= .5; f *= 2.13; } return s; };
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };

// độ cao địa hình (so với mặt đất vườn) theo bán kính r + góc a
export function terrainY(r, a) {
  if (r <= R0) return 0; const cx = Math.cos(a), cz = Math.sin(a);
  const n = fbm(cx * 3 + 11, cz * 3 + 7), n2 = fbm(cx * 1.3 + 3, cz * 1.3 + 5);
  let y = -46 * sm(R0, R0 + 70, r) + (52 + 26 * n2) * sm(400, 700, r) + (n - .5) * 10 * sm(R0, R0 + 40, r);
  const m = Math.max(0, (r - 690) / (R1 - 690)); if (m > 0) y += m * m * (30 + 40 * n2) + Math.min(1, m * 2.2) * 118 * ridged(cx * r * .0062 + 5, cz * r * .0062 + 9) * (.45 + .75 * m);
  return y;
}

const COMMON = `
uniform vec3 uSunC,uAmbS,uFogC,uSunD;uniform vec2 uFogR;uniform float uWindT,uGlowK;varying vec3 vW;varying float vD;
float nightK(){float l=dot(uSunC,vec3(0.299,0.587,0.114));return 1.0-smoothstep(0.12,0.55,l);}
float h1(float x){return fract(sin(x*91.345)*47453.5453);}
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
// không khí: nối tiếp ĐÚNG đường sương của vườn (scene.fog: smoothstep near → far) tại mép R0 rồi dày dần tới núi; màu ở mép = đúng màu sương vườn, càng xa càng ngả màu trời. Đáy thung lũng có lớp sương mỏng
float hz(float D){float b=smoothstep(uFogR.x,uFogR.y,min(D,${R0}.0));return b+max(0.,.86-b)*(1.-exp(-max(0.,D-${R0}.0)/430.));}
vec3 air(vec3 c,float k){float d=smoothstep(${R0}.0,1050.,vD),nk=nightK();float low=smoothstep(26.,-30.,vW.y)*smoothstep(230.,420.,vD);float f=hz(vD);f=clamp(1.-pow(1.-f,k),0.,.95);f+=(1.-f)*low*.12;vec3 sky=uFogC*mix(vec3(1.),mix(vec3(1.,1.,1.02),vec3(.80,1.04,1.08),nk),d);float g=dot(c,vec3(.299,.587,.114));c=mix(c,vec3(g),d*.28*k);return mix(c,sky*mix(1.,mix(1.,1.55,smoothstep(560.,1300.,vD)),nk),f);}
`;

/** city = độ "trung tâm" theo hướng: 1 ở hướng xe bay (+x), giảm dần ra sau nhà nhưng không về 0 */
const cityK = a => { const d = Math.abs(Math.atan2(Math.sin(a), Math.cos(a))); return 1 - .82 * sm(.75, 2.1, d); };

export function buildCity({scene, center, groundY, TU, fog, sun}) {
  const G = new THREE.Group(); G.name = 'XMAS_CITY'; G.position.set(center.x, groundY, center.z); scene.add(G);
  const sunD = {value: new THREE.Vector3(0.4, 0.8, 0.3)}, treeLit = {value: 0};
  const U = {uSunC: TU.uSunC, uAmbS: TU.uAmbS, uWindT: TU.uWindT, uGlowK: TU.uGlowK || {value: 1}, uFogC: {value: fog ? fog.color : new THREE.Color(0.8, 0.85, 0.9)}, uSunD: sunD, uTreeLit: treeLit, uFogR: {value: new THREE.Vector2(70, 300)}};
  const tmp = new THREE.Vector3(), upd = () => { if (fog && fog.near != null) U.uFogR.value.set(fog.near, fog.far); if (sun) { tmp.copy(sun.position).sub(sun.target.position).normalize(); sunD.value.copy(tmp); } };
  const out = {group: G, R0, houses: 0, treeLit, dispose() { G.removeFromParent(); }};

  // ---------- địa hình R0 → R1 + dãy núi xa (vẽ sau cùng về độ sâu: không bao giờ bị cắt bởi far) ----------
  const ring = (rs, AS, yOf) => { const P = [], I = []; for (const r of rs) for (let i = 0; i <= AS; i++) { const a = i / AS * Math.PI * 2; P.push(Math.cos(a) * r, yOf(r, a), Math.sin(a) * r); } for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < AS; i++) { const k = j * (AS + 1) + i; I.push(k, k + 1, k + AS + 1, k + 1, k + AS + 2, k + AS + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; };
  const landMat = far => new THREE.ShaderMaterial({uniforms: U, fog: false, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vW;varying float vD;varying vec3 vN;void main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vD=distance(w.xyz,cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;${far ? 'gl_Position.z=min(gl_Position.z,gl_Position.w*.99998);' : 'gl_Position.z=min(gl_Position.z,gl_Position.w*.99996);'}}`,
    fragmentShader: COMMON + `varying vec3 vN;
      void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;float nk=nightK();vec2 q=vW.xz;float r=length(q-vec2(${center.x.toFixed(2)},${center.z.toFixed(2)}));
        // gờ đá, rãnh tuyết: chi tiết pháp tuyến theo hai tầng nhiễu
        float mt=smoothstep(690.,760.,r);float e=.9;vec2 s=q*.055+vW.y*.03;float d0=vn(s)+.5*vn(s*2.7);vec3 dn=vec3(d0-(vn(s+vec2(e,0.))+.5*vn((s+vec2(e,0.))*2.7)),0.,d0-(vn(s+vec2(0.,e))+.5*vn((s+vec2(0.,e))*2.7)));n=normalize(n+dn*mix(.10,.55,mt));
        float slope=1.0-n.y;vec3 snow=vec3(.84,.89,.96),rock=vec3(.20,.24,.33);float rk=smoothstep(.34,.60,slope+.10*vn(q*.09))*mt;vec3 alb=mix(snow,rock,rk*.85);
        // rừng thông thấp trên sườn (mảng tối liền, không loang lổ)
        float wood=smoothstep(.40,.62,vn(q*.012)+.35*vn(q*.05))*smoothstep(690.,730.,r)*(1.-smoothstep(800.,850.,r));alb=mix(alb,vec3(.16,.23,.27),wood*.55*(1.-rk));
        float l=max(dot(n,normalize(uSunD)),0.);vec3 c=alb*(uAmbS*.72+uSunC*l*.85);c*=mix(1.,.62,nk*(1.-mt*.25));
        // đèn phố hắt lên tuyết giữa các dãy nhà
        float town=smoothstep(330.,372.,r)*(1.-smoothstep(660.,720.,r));float pool=pow(vn(q*.085+3.),2.)*1.1+pow(vn(q*.021+9.),2.)*.6;c+=vec3(1.,.55,.22)*town*pool*.17*nk*uGlowK;
        gl_FragColor=vec4(air(c,${far ? '1.22' : '1.'}),1.0);}`});
  { const rs = []; for (let r = R0; r < 690; r += r < R0 + 90 ? 9 : 26) rs.push(r); for (let r = 690; r < R1; r += 8) rs.push(r); rs.push(R1); const m = new THREE.Mesh(ring(rs, 420, terrainY), landMat(false)); m.frustumCulled = false; m.renderOrder = -998; m.onBeforeRender = upd; m.name = 'CITY_LAND'; G.add(m);
    const rf = []; for (let r = 880; r <= 1480; r += 40) rf.push(r); const f = new THREE.Mesh(ring(rf, 360, (r, a) => { const k = sm(880, 1300, r); return 20 + k * (96 + 250 * ridged(Math.cos(a) * r * .0030 + 31, Math.sin(a) * r * .0030 + 17)); }), landMat(true)); f.frustumCulled = false; f.renderOrder = -999; f.name = 'CITY_FAR_RANGE'; G.add(f); }

  // ---------- ảnh nhà từ thành phố thật ----------
  const TL = new THREE.TextureLoader(), tx = f => new Promise((ok, no) => TL.load(vurl('assets/xmas/' + f), ok, undefined, no));
  out.ready = Promise.all([tx('skyline.webp'), tx('skyline_e.webp'), fetch(vurl('assets/xmas/skyline.json')).then(r => r.json()), tx('fir.webp'), fetch(vurl('assets/xmas/fir.json')).then(r => r.json())]).then(([ta, te, J, tf, F]) => {   // fir = cây thông phủ tuyết của thành phố chuyến xe (tools/noel/r3/bake_fir.js)
    for (const t of [ta, te, tf]) { t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.premultiplyAlpha = false; t.needsUpdate = true; }
    const by = {}; J.s.filter(s => !/^t\d/.test(s.id)).concat(F.s).forEach(s => { (by[s.id] = by[s.id] || []).push(s); }); const rnd = rng(20261224), IT = [], TR = [], MK = [], LP = [];
    const put = (L, s, r, a, sc, o = {}) => { L.push({s, x: Math.cos(a) * r, z: Math.sin(a) * r, y: (o.y ?? terrainY(r, a)) - (o.sink ?? .7), a: a + (o.yaw || 0), sc, seed: rnd(), k: o.k || 0}); };
    // mốc: đúng thứ tự người chơi sẽ gặp trong chuyến (cây Royal trước cung điện)
    const MARK = [['pal', 676, .062, 1.25, 1], ['roy', 640, .008, 1.3, 2], ['m0', 560, .34, 1.25], ['m0', 610, -.52, 1.15], ['m3', 520, .235, 1.2], ['m1', 480, -.36, 1.2], ['m2', 600, .56, 1.2], ['m0', 520, 1.05, 1.1], ['m1', 560, -1.15, 1.1], ['m0', 560, 2.7, 1], ['m0', 540, -2.35, 1]];
    for (const [id, r, a, sc, k] of MARK) put(MK, by[id][id === 'pal' || id === 'roy' ? 0 : rnd() < .5 ? 0 : 1], r, a, sc, {sink: 1.2, k: k || 0});
    const free = (x, z, w) => { for (const m of MK) { const dx = x - m.x, dz = z - m.z, r = Math.hypot(m.x, m.z), t = Math.abs(-dx * m.z / r + dz * m.x / r), dr = r - Math.hypot(x, z); if (t < m.s.m[0] * m.sc / 2 + w * .5 + 1 && dr > -8 && dr < (m.k ? 46 : 20)) return false; } return true; };
    const low = Array.from({length: 6}, (_, i) => 'h' + (18 + i)), mid = Array.from({length: 12}, (_, i) => 'h' + String(i).padStart(2, '0')), big = Array.from({length: 6}, (_, i) => 'h' + (12 + i));
    for (let r = 344, row = 0; r < 694; r += 11.5 + rnd() * 3.5, row++) { let a = rnd() * .02; const end = Math.PI * 2; while (a < end) {
      const C = cityK(a), n = vnoise(Math.cos(a) * r * .013 + 4, Math.sin(a) * r * .013 + 8), edge = sm(340, 372, r) * (1 - .55 * sm(640, 694, r)), av = Math.abs(((a * 9.55 + .22 * Math.sin(r * .011 + a * 3)) % 1 + 1) % 1 - .5) < .018 + 2.2 / r;   // đại lộ dọc sườn
      const hi = C * sm(385, 470, r) * (1 - .45 * sm(600, 690, r)), u = rnd(), id = u < .16 + .30 * hi && hi > .30 ? big[rnd() * 6 | 0] : u < .30 + .62 * hi ? mid[rnd() * 12 | 0] : low[rnd() * 6 | 0], s = by[id][rnd() * by[id].length | 0], sc = .92 + rnd() * .24, w = s.m[0] * sc, da = (w * .86 + (rnd() < .13 ? 6 + rnd() * 5 : .4 + rnd() * 2.6)) / r;
      a += da * .5; const x = Math.cos(a) * r, z = Math.sin(a) * r; if (!av && rnd() < edge * (.60 + .40 * C) * (n > .30 - .16 * C ? 1 : .34) && free(x, z, w)) { put(IT, s, r + (rnd() - .5) * 4, a, sc, {yaw: (rnd() - .5) * .16}); if (rnd() < .20) LP.push([r - 5, a + da * .5]); } else if (rnd() < .5) put(TR, by['t' + (rnd() * 4 | 0)][0], r + (rnd() - .5) * 8, a, 1.3 + rnd() * .9); if (av && rnd() < .55) LP.push([r, a]); a += da * .5; } }
    for (let i = 0; i < 2300; i++) { const r = 206 + Math.pow(rnd(), .85) * 146, a = rnd() * Math.PI * 2; put(TR, by['t' + (rnd() * 4 | 0)][0], r, a, 1.25 + rnd() * 1.15); }       // bìa rừng: che chân phố, nối rừng quanh nhà với thành phố
    for (let i = 0; i < 2400; i++) { const r = 672 + Math.pow(rnd(), 1.5) * 118, a = rnd() * Math.PI * 2; put(TR, by['t' + (rnd() * 4 | 0)][0], r, a, 1.3 + rnd() * 1.2); }            // rừng phía trên phố
    const card = (L, order, name, tree) => { L.sort((p, q) => Math.hypot(p.x, p.z) - Math.hypot(q.x, q.z)); const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-.5, 0, 0, .5, 0, 0, .5, 1, 0, -.5, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); const n = L.length, A = new Float32Array(n * 4), B = new Float32Array(n * 4), C = new Float32Array(n * 4);
      L.forEach((q, i) => { A.set([q.x, q.y, q.z, q.a], i * 4); B.set(q.s.u, i * 4); C.set([q.s.m[0] * q.sc, q.s.m[1] * q.sc, q.seed, q.k], i * 4); }); g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(B, 4)); g.setAttribute('iC', new THREE.InstancedBufferAttribute(C, 4)); g.instanceCount = n;
      const m = new THREE.ShaderMaterial({uniforms: {...U, uA: {value: tree ? tf : ta}, uE: {value: te}, uPxT: {value: tree ? new THREE.Vector2(F.w, F.h) : new THREE.Vector2(J.w, J.h)}}, fog: false, side: THREE.DoubleSide,
        vertexShader: `attribute vec4 iA,iB,iC;varying vec3 vW;varying float vD;varying vec2 vU,vM;varying vec4 vC;varying vec2 vS;
          void main(){float c=cos(iA.w),s=sin(iA.w);vec3 t=vec3(s,0.,-c);vec3 q=iA.xyz+t*(position.x*iC.x)+vec3(0.,position.y*iC.y,0.);vec4 w=modelMatrix*vec4(q,1.);vW=w.xyz;vD=distance(w.xyz,cameraPosition);vU=iB.xy+vec2(position.x+.5,position.y)*iB.zw;vM=vec2((position.x+.5)*iC.x,position.y*iC.y);vC=iC;vS=vec2(iC.x,iC.y);gl_Position=projectionMatrix*viewMatrix*w;gl_Position.z=min(gl_Position.z,gl_Position.w*.99994);}`,
        fragmentShader: COMMON + `uniform sampler2D uA,uE;uniform float uTreeLit;uniform vec2 uPxT;varying vec2 vU,vM,vS;varying vec4 vC;
          void main(){vec4 t=texture2D(uA,vU);vec2 px=fwidth(vU)*uPxT;float lod=max(0.,log2(max(px.x,px.y)));if(t.a*(1.+lod*.22)<.5)discard;float nk=nightK();vec3 a=pow(t.rgb,vec3(1.));
            vec3 c=a*(uAmbS*.95+uSunC*.62);{float g=dot(c,vec3(.299,.587,.114));c=mix(c,mix(vec3(g)*vec3(.80,.92,1.18),c,.50)*.46,nk);}
            ${tree ? `{vec3 lt=uAmbS*.95+uSunC*.62;float lg=dot(lt,vec3(.299,.587,.114));vec3 l2=mix(mix(lt,vec3(lg),.5),vec3(lg)*vec3(.94,1.02,1.02),.35);float ed=1.-smoothstep(250.,520.,vD);vec3 ct=a*l2;ct*=mix(1.,mix(.52,1.05,ed),nk);c=mix(c,ct,mix(.6,1.,ed));}c*=mix(.80,1.12,h1(vC.z*77.));`   /* cây rìa vườn nhận sáng như cây trong vườn (ít ngả hồng / tím), càng vào phố càng theo tông phố */ : `
            // chân nhà: tuyết đắp, không lộ nền
            float foot=1.-smoothstep(.2,1.5,vM.y+.5*vn(vW.xz*.6));c=mix(c,vec3(.84,.89,.96)*(uAmbS*.72+uSunC*.4)*mix(1.,.62,nk),foot);
            // cửa sổ: từng nhà, từng ô sáng khác nhau; có nhà đã ngủ
            vec3 e=texture2D(uE,vU).rgb;e*=mix(vec3(.80),vec3(1.),e)*3.1;vec2 id=floor(vM/vec2(1.55,2.35));float hs=h(id+vC.z*173.),dim=mix(.30,1.15,smoothstep(.10,.92,h1(vC.z*31.7+2.)));float on=mix(1.,step(.30,hs)*(.55+.75*h1(hs*9.+vC.z)),1.-smoothstep(1.6,3.2,lod));on=mix(on,.62,smoothstep(1.6,3.2,lod));
            float tm=smoothstep(0.,.6,nk-hs*.35);vec3 tint=mix(vec3(1.,.74,.44),vec3(1.,.95,.84),h1(vC.z*57.3));float far=smoothstep(330.,780.,vD);
            float roy=step(1.5,vC.w);e*=mix(on*dim,1.25,step(.5,vC.w));e*=mix(1.,mix(.05,1.9,uTreeLit),roy);if(roy>.5&&uTreeLit>.01){float in1=step(.5,t.a);vec2 sg=vM*1.15;float sp=step(.70,h(floor(sg)+7.))*smoothstep(.50,.10,length(fract(sg)-.5));float top=smoothstep(.885,.93,vM.y/vS.y);e+=uTreeLit*in1*(sp*vec3(1.25,.86,.38)*(.8+.3*sin(uWindT*1.3+h(floor(sg))*40.))+top*vec3(1.6,1.25,.62)+a*vec3(2.6,2.1,1.0)*.9);}
            vec3 gl=e*tint*tm*mix(2.1,1.25,far)*uGlowK;
            // hắt sáng đèn đường ở tầng dưới + ánh cây Royal
            c+=a*vec3(1.,.58,.25)*nk*.30*exp(-vM.y*.50)*dim*uGlowK;`}
            c=air(c,1.);gl_FragColor=vec4(c${tree ? '' : '+gl*(1.-.42*smoothstep(300.,900.,vD))'},1.);}`});
      m.name = name; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.renderOrder = order; o.name = name; G.add(o); return o; };
    card(IT.concat(MK), -996, 'CITY_HOUSES', false); card(TR, -997, 'CITY_TREES', true); out.houses = IT.length;
    // ---------- đèn đường: điểm ấm nhỏ dọc phố ----------
    { const P = [], R = []; for (const [r, a] of LP) { P.push(Math.cos(a) * r, terrainY(r, a) + 3.6, Math.sin(a) * r); R.push(rnd()); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('rnd', new THREE.Float32BufferAttribute(R, 1));
      const m = new THREE.ShaderMaterial({uniforms: {...U, uPx: {value: innerHeight / 700}}, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
        vertexShader: `uniform float uPx,uWindT;uniform vec3 uSunC;attribute float rnd;varying float vA;varying vec3 vC;void main(){vec4 mv=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*mv;gl_Position.z=min(gl_Position.z,gl_Position.w*.99993);float d=-mv.z,l=dot(uSunC,vec3(.299,.587,.114)),nk=1.-smoothstep(.12,.55,l);gl_PointSize=clamp(uPx*1150./d,1.4,6.);vA=nk*smoothstep(0.,.4,nk-rnd*.3)*(.86+.14*sin(uWindT*(1.+rnd*2.)+rnd*30.))*mix(1.,.5,smoothstep(350.,750.,d));vC=mix(vec3(1.,.66,.32),vec3(1.,.82,.55),rnd);}`,
        fragmentShader: `varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-.5);float a=exp(-d*d*16.)*vA;if(a<.01)discard;gl_FragColor=vec4(vC*a*1.15,a);}`});
      const o = new THREE.Points(g, m); o.frustumCulled = false; o.renderOrder = 6; o.name = 'CITY_LAMPS'; G.add(o); }
    console.log('[xmas-city] ' + IT.length + ' nhà · ' + TR.length + ' cây · ' + MK.length + ' mốc · ' + LP.length + ' đèn'); return out;
  }).catch(e => { console.warn('[xmas-city] thiếu ảnh thành phố', e); return out; });
  return out;
}
