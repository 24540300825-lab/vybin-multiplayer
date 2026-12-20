// ===== PHỐ GIÁNG SINH DƯỚI THUNG LŨNG, BAO QUANH NHÀ (cảm giác như file NOEL City nhưng dựng thủ tục, tối ưu cho game) =====
// Mặt đất vườn dừng ở bờ R0 (≈240 m, sau rừng) → sườn dốc xuống thung lũng (dốc hơn tầm nhìn từ tầng trên nên đứng trên cao nhìn xuống thấy cả phố),
// các thị trấn rải quanh 360° trên đáy thung lũng 330–640 m, xa nữa là dãy núi tuyết. Ban ngày: nhà tuyết màu pastel theo nắng game;
// chiều tối → đêm: cửa sổ sáng dần theo từng nhà (nhấp nháy rất khẽ, có sóng đèn chạy qua phố), đèn đường + cây thông đèn ở quảng trường.
// Tất cả: 4 lượt vẽ (địa hình+núi · nhà · đèn · cây thông), không bóng đổ, không qua sương của game (sương riêng theo khoảng cách → vẫn thấy phố lung linh khi tuyết).
import * as THREE from 'three';

const R0 = 240, R1 = 860;
function rng(seed) { let s = seed >>> 0; return () => ((s = Math.imul(s ^ (s >>> 15), 2246822507) + 0x9E3779B9 | 0) >>> 0) / 4294967296; }
const hash2 = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function vnoise(x, z) { const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz, sx = fx * fx * (3 - 2 * fx), sz = fz * fz * (3 - 2 * fz);
  const a = hash2(ix, iz), b = hash2(ix + 1, iz), c = hash2(ix, iz + 1), d = hash2(ix + 1, iz + 1); return a + (b - a) * sx + (c - a) * sz + (a - b - c + d) * sx * sz; }
const fbm = (x, z) => vnoise(x, z) * 0.55 + vnoise(x * 2.1, z * 2.1) * 0.3 + vnoise(x * 4.3, z * 4.3) * 0.15;

// độ cao địa hình (so với mặt đất vườn) theo bán kính r + góc a
export function terrainY(r, a) {
  // bờ vườn dốc xuống thung lũng hẹp, rồi SƯỜN ĐỒI ĐỐI DIỆN dâng lên (phố nằm trên sườn quay mặt về nhà, như ngắm phố bên kia thung lũng) → núi tuyết
  if (r <= R0) return 0;
  const n = fbm(Math.cos(a) * 3 + 11, Math.sin(a) * 3 + 7), n2 = fbm(Math.cos(a) * 1.3 + 3, Math.sin(a) * 1.3 + 5);
  const k = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
  let y = -46 * k((r - R0) / 70);                                             // bờ dốc
  y += (52 + 26 * n2) * k((r - 400) / 300);                                   // sườn đồi đối diện
  y += (n - 0.5) * 10 * k((r - R0) / 40);
  const m = Math.max(0, (r - 700) / (R1 - 700));                              // dãy núi
  if (m > 0) { const ridge = 1 - Math.abs(fbm(a * 4.2, 3.3) * 2 - 1); y += m * m * (45 + 120 * ridge + 40 * fbm(a * 11, 9.1)); }
  return y;
}

const COMMON = `
uniform vec3 uSunC,uAmbS,uFogC,uSunD;uniform float uWindT,uGlowK,uHaze;varying vec3 vW;varying float vD;
float nightK(){float l=dot(uSunC,vec3(0.299,0.587,0.114));return 1.0-smoothstep(0.12,0.55,l);}
vec3 haze(vec3 c,float k){return mix(c,uFogC,clamp(smoothstep(60.0,760.0,vD)*uHaze*k,0.0,0.92));}
`;

export function buildCity({scene, center, groundY, TU, fog, sun}) {
  const G = new THREE.Group(); G.name = 'XMAS_CITY'; G.position.set(center.x, groundY, center.z); scene.add(G);
  const sunD = {value: new THREE.Vector3(0.4, 0.8, 0.3)};
  const U = {uSunC: TU.uSunC, uAmbS: TU.uAmbS, uWindT: TU.uWindT, uGlowK: TU.uGlowK || {value: 1}, uFogC: {value: fog ? fog.color : new THREE.Color(0.8, 0.85, 0.9)}, uSunD: sunD, uHaze: {value: 0.62}};
  const tmp = new THREE.Vector3();
  const upd = () => { if (sun) { tmp.copy(sun.position).sub(sun.target.position).normalize(); sunD.value.copy(tmp); } };

  // ---------- địa hình: vành khăn R0 → R1 ----------
  {
    const AS = 160, rs = []; for (let r = R0; r < R1; r += r < R0 + 90 ? 9 : r < 700 ? 30 : 22) rs.push(r); rs.push(R1);
    const P = [], N = [], I = [];
    for (let j = 0; j < rs.length; j++) for (let i = 0; i <= AS; i++) { const a = i / AS * Math.PI * 2, r = rs[j]; P.push(Math.cos(a) * r, terrainY(r, a), Math.sin(a) * r); }
    for (let j = 0; j < rs.length - 1; j++) for (let i = 0; i < AS; i++) { const k = j * (AS + 1) + i; I.push(k, k + 1, k + AS + 1, k + 1, k + AS + 2, k + AS + 1); /* mặt trên hướng lên */ }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    const m = new THREE.ShaderMaterial({uniforms: U, fog: false,
      vertexShader: `varying vec3 vW;varying float vD;varying vec3 vN;void main(){vec4 w=modelMatrix*vec4(position,1.0);vW=w.xyz;vN=normalize(mat3(modelMatrix)*normal);vD=distance(w.xyz,cameraPosition);gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: COMMON + `varying vec3 vN;
        float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
        float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.0-2.0*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
        void main(){vec3 n=normalize(vN);float slope=1.0-n.y;
          vec3 snow=vec3(0.86,0.9,0.95),shade=vec3(0.5,0.58,0.72);
          float wood=smoothstep(0.55,0.75,vn(vW.xz*0.035)+vn(vW.xz*0.11)*0.4)*smoothstep(0.08,0.3,slope)*(1.0-smoothstep(120.0,170.0,vW.y-(${(0).toFixed(1)})));   // rừng thông phủ tuyết trên sườn
          vec3 alb=mix(snow,vec3(0.36,0.44,0.46),wood*0.7);
          float l=max(dot(n,normalize(uSunD)),0.0);vec3 c=alb*(uAmbS*0.8+uSunC*l*0.75);c=mix(c,c*shade/0.8,smoothstep(0.35,0.8,slope)*0.5);
          c*=1.0-0.3*nightK();gl_FragColor=vec4(haze(c,1.0+0.35*smoothstep(650.0,840.0,length(vW.xz-cameraPosition.xz))),1.0);}`});
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -998; mesh.onBeforeRender = upd; G.add(mesh);
  }

  // ---------- nhà: 1 InstancedMesh (thân hộp + mái hai dốc), cửa sổ vẽ bằng shader ----------
  const rnd = rng(20261224), houses = [], towns = [];
  for (let t = 0; t < 26; t++) { const a = (t / 26) * Math.PI * 2 + (rnd() - 0.5) * 0.18, r = 420 + rnd() * 230; towns.push({a, r, n: 40 + (rnd() * 90 | 0), sp: 26 + rnd() * 40}); }
  for (const T of towns) {
    const cx = Math.cos(T.a) * T.r, cz = Math.sin(T.a) * T.r, ra = rnd() * Math.PI;
    for (let i = 0; i < T.n; i++) {
      const road = (rnd() * 3) | 0, along = (rnd() - 0.5) * T.sp * 2.4, off = (rnd() < 0.5 ? -1 : 1) * (6 + rnd() * 7) + (road - 1) * 26;
      const lx = Math.cos(ra) * along - Math.sin(ra) * off, lz = Math.sin(ra) * along + Math.cos(ra) * off, x = cx + lx, z = cz + lz, rr = Math.hypot(x, z);
      if (rr < 330 || rr > 690) continue;
      const w = 6 + rnd() * 7, d = 6 + rnd() * 5, h = 5 + rnd() * (rnd() < 0.15 ? 16 : 7);
      houses.push({x, z, y: terrainY(rr, Math.atan2(z, x)), w, d, h, rot: ra + (rnd() < 0.5 ? 0 : Math.PI / 2) + (rnd() - 0.5) * 0.12, col: rnd(), seed: rnd()});
    }
  }
  {
    // hộp đơn vị (0..1 cao) + mái lăng trụ (cao 0.45 tính theo bề rộng); attribute part: 0 tường, 1 mái
    const P = [], NN = [], PT = [], I = []; const quad = (a, b, c, d, n, part) => { const o = P.length / 3; P.push(...a, ...b, ...c, ...d); for (let k = 0; k < 4; k++) { NN.push(...n); PT.push(part); } I.push(o, o + 1, o + 2, o, o + 2, o + 3); };
    const tri = (a, b, c, n, part) => { const o = P.length / 3; P.push(...a, ...b, ...c); for (let k = 0; k < 3; k++) { NN.push(...n); PT.push(part); } I.push(o, o + 1, o + 2); };
    const x0 = -0.5, x1 = 0.5, z0 = -0.5, z1 = 0.5;
    quad([x0, 0, z1], [x1, 0, z1], [x1, 1, z1], [x0, 1, z1], [0, 0, 1], 0); quad([x1, 0, z0], [x0, 0, z0], [x0, 1, z0], [x1, 1, z0], [0, 0, -1], 0);
    quad([x1, 0, z1], [x1, 0, z0], [x1, 1, z0], [x1, 1, z1], [1, 0, 0], 0); quad([x0, 0, z0], [x0, 0, z1], [x0, 1, z1], [x0, 1, z0], [-1, 0, 0], 0);
    const rh = 1.45, n1 = new THREE.Vector3(0, 0.5, 0.45).normalize().toArray(), n2 = new THREE.Vector3(0, 0.5, -0.45).normalize().toArray();
    quad([x0 - 0.04, 0.98, z1 + 0.06], [x1 + 0.04, 0.98, z1 + 0.06], [x1 + 0.04, rh, 0], [x0 - 0.04, rh, 0], n1, 1); quad([x1 + 0.04, 0.98, z0 - 0.06], [x0 - 0.04, 0.98, z0 - 0.06], [x0 - 0.04, rh, 0], [x1 + 0.04, rh, 0], n2, 1);
    tri([x1, 1, z1], [x1, 1, z0], [x1, rh - 0.02, 0], [1, 0, 0], 0); tri([x0, 1, z0], [x0, 1, z1], [x0, rh - 0.02, 0], [-1, 0, 0], 0);
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(NN, 3)); g.setAttribute('part', new THREE.Float32BufferAttribute(PT, 1)); g.setIndex(I);
    const n = houses.length, A = new Float32Array(n * 4), S = new Float32Array(n * 4);
    houses.forEach((q, i) => { A.set([q.x, q.y, q.z, q.rot], i * 4); S.set([q.w, q.h, q.d, q.col + Math.floor(q.seed * 997)], i * 4); });
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('iS', new THREE.InstancedBufferAttribute(S, 4)); g.instanceCount = n;
    const m = new THREE.ShaderMaterial({uniforms: U, fog: false,
      vertexShader: `attribute float part;attribute vec4 iA,iS;varying vec3 vW;varying float vD;varying vec3 vN,vL,vSz;varying float vPart,vCol,vSeed;
        void main(){vec3 sz=iS.xyz;vec3 p=position*vec3(sz.x,sz.y,sz.z);float c=cos(iA.w),s=sin(iA.w);
          vec3 q=vec3(p.x*c-p.z*s,p.y,p.x*s+p.z*c)+iA.xyz;vec4 w=modelMatrix*vec4(q,1.0);vW=w.xyz;vD=distance(w.xyz,cameraPosition);
          vec3 n=normal;vN=normalize(mat3(modelMatrix)*vec3(n.x*c-n.z*s,n.y,n.x*s+n.z*c));vL=p;vSz=sz;vPart=part;vCol=fract(iS.w);vSeed=floor(iS.w);
          gl_Position=projectionMatrix*viewMatrix*w;}`,
      fragmentShader: COMMON + `varying vec3 vN,vL,vSz;varying float vPart,vCol,vSeed;
        float h1(float x){return fract(sin(x*91.345)*47453.5453);}
        void main(){vec3 n=normalize(vN);float nk=nightK();
          vec3 pal[5];pal[0]=vec3(0.86,0.74,0.62);pal[1]=vec3(0.72,0.36,0.32);pal[2]=vec3(0.82,0.8,0.7);pal[3]=vec3(0.44,0.56,0.6);pal[4]=vec3(0.9,0.84,0.7);
          int ci=int(vCol*4.99);vec3 wall=ci==0?pal[0]:ci==1?pal[1]:ci==2?pal[2]:ci==3?pal[3]:pal[4];
          vec3 alb=vPart>0.5?vec3(0.9,0.93,0.97):wall;   // mái phủ tuyết
          float l=max(dot(n,normalize(uSunD)),0.0);vec3 c=alb*(uAmbS*0.9+uSunC*l*0.9);
          vec3 glow=vec3(0.0);
          if(vPart<0.5&&abs(n.y)<0.5&&vL.y<vSz.y*0.98){   // cửa sổ: lưới theo mét trên mặt tường
            float u=abs(vL.x)>abs(vL.z)*vSz.x/max(vSz.z,0.01)?vL.z:vL.x;   // toạ độ ngang trên mặt
            vec2 g=vec2(u/2.4,vL.y/3.0);vec2 f=fract(g),id=floor(g);
            float win=step(0.28,f.x)*step(f.x,0.72)*step(0.3,f.y)*step(f.y,0.78)*step(0.8,vL.y);
            float hs=h1(id.x*13.1+id.y*7.7+vSeed*3.3+(abs(n.x)>0.5?50.0:0.0));
            float on=step(0.32,hs)*smoothstep(0.0,0.6,nk-hs*0.4);   // từng ô sáng dần khi trời tối
            float wave=0.85+0.15*sin(uWindT*0.6-length(vW.xz)*0.02+vSeed);   // sóng đèn chạy qua phố
            float fl=0.92+0.08*sin(uWindT*(3.0+hs*5.0)+hs*40.0);
            vec3 wc=mix(vec3(1.0,0.62,0.28),vec3(1.0,0.85,0.55),hs);
            c=mix(c,vec3(0.18,0.22,0.3)*(uAmbS+uSunC*0.3),win*(1.0-on));   // kính tối ban ngày
            glow=wc*win*on*wave*fl*1.6*uGlowK;}
          if(vPart<0.5&&abs(n.y)<0.5){float wv=0.8+0.2*sin(uWindT*0.6-length(vW.xz)*0.02+vSeed);glow+=vec3(1.0,0.62,0.3)*nk*0.55*smoothstep(120.0,520.0,vD)*step(0.25,fract(vSeed*0.137))*wv*uGlowK*smoothstep(0.5,2.0,vL.y);}   // xa: ô cửa nhỏ hơn 1 điểm ảnh → cả mặt nhà ửng vàng (không lấp lánh răng cưa)
          c=haze(c,1.0);vec3 gl=glow*exp(-vD/1800.0);
          gl_FragColor=vec4(c+gl,1.0);}`});
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -997; G.add(mesh);
  }

  // ---------- đèn đường + dây đèn: Points ấm, chỉ hiện khi chiều tối ----------
  {
    const P = [], R = [];
    for (const T of towns) { const cx = Math.cos(T.a) * T.r, cz = Math.sin(T.a) * T.r; for (let i = 0; i < T.n * 1.4; i++) { const a = rnd() * Math.PI * 2, r = Math.sqrt(rnd()) * T.sp * 1.5, x = cx + Math.cos(a) * r, z = cz + Math.sin(a) * r, rr = Math.hypot(x, z); if (rr < 330 || rr > 690) continue; P.push(x, terrainY(rr, Math.atan2(z, x)) + 2 + rnd() * 3, z); R.push(rnd()); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('rnd', new THREE.Float32BufferAttribute(R, 1));
    const m = new THREE.ShaderMaterial({uniforms: {...U, uPx: {value: innerHeight / 700}}, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uPx,uWindT;uniform vec3 uSunC;attribute float rnd;varying float vA;varying vec3 vC;
        void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;float d=-mv.z;
          float l=dot(uSunC,vec3(0.299,0.587,0.114));float nk=1.0-smoothstep(0.12,0.55,l);
          gl_PointSize=clamp(uPx*1400.0/d,1.5,8.0);vA=nk*smoothstep(0.0,0.4,nk-rnd*0.3)*(0.75+0.25*sin(uWindT*(1.5+rnd*3.0)+rnd*30.0));
          vC=rnd<0.82?vec3(1.0,0.72,0.38):(rnd<0.9?vec3(1.0,0.3,0.25):(rnd<0.96?vec3(0.4,1.0,0.5):vec3(0.6,0.75,1.0)));}`,
      fragmentShader: `varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-0.5);float a=exp(-d*d*14.0)*vA;if(a<0.01)discard;gl_FragColor=vec4(vC*a*2.0,a);}`});
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6; G.add(pts);
  }

  // ---------- cây thông đèn ở quảng trường mỗi thị trấn: hình nón bằng điểm sáng nhiều màu + ngôi sao ----------
  {
    const P = [], R = [];
    for (const T of towns) {
      const x = Math.cos(T.a) * T.r, z = Math.sin(T.a) * T.r, y = terrainY(T.r, T.a), H = 14 + rnd() * 10;
      for (let i = 0; i < 160; i++) { const t = i / 160, a = t * Math.PI * 2 * 9, rad = (1 - t) * H * 0.38; P.push(x + Math.cos(a) * rad, y + t * H, z + Math.sin(a) * rad); R.push(rnd()); }
      P.push(x, y + H + 1, z); R.push(2);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('rnd', new THREE.Float32BufferAttribute(R, 1));
    const m = new THREE.ShaderMaterial({uniforms: {...U, uPx: {value: innerHeight / 700}}, fog: false, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uPx,uWindT;uniform vec3 uSunC;attribute float rnd;varying float vA;varying vec3 vC;
        void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);gl_Position=projectionMatrix*mv;float d=-mv.z;
          float l=dot(uSunC,vec3(0.299,0.587,0.114));float nk=1.0-smoothstep(0.1,0.5,l);
          float star=step(1.5,rnd);gl_PointSize=clamp(uPx*(star>0.5?3200.0:1100.0)/d,1.0,star>0.5?10.0:5.0);
          vA=(0.25+0.75*nk)*(star>0.5?1.0:0.6+0.4*step(0.5,fract(uWindT*0.7+rnd*5.0)));
          vec3 cs[4];cs[0]=vec3(1.0,0.3,0.25);cs[1]=vec3(1.0,0.8,0.35);cs[2]=vec3(0.35,1.0,0.5);cs[3]=vec3(0.5,0.7,1.0);int k=int(fract(rnd*7.3)*3.99);
          vC=star>0.5?vec3(1.0,0.9,0.55):(k==0?cs[0]:k==1?cs[1]:k==2?cs[2]:cs[3]);}`,
      fragmentShader: `varying float vA;varying vec3 vC;void main(){float d=length(gl_PointCoord-0.5);float a=exp(-d*d*12.0)*vA;if(a<0.01)discard;gl_FragColor=vec4(vC*a*1.5,a);}`});
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; pts.renderOrder = 6; G.add(pts);
  }
  console.log('[xmas-city] ' + houses.length + ' nhà · ' + towns.length + ' thị trấn');
  return {group: G, R0, houses: houses.length};
}
