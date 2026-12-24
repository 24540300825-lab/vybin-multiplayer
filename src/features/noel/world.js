// NOEL EXPANSE — thế giới thứ hai của chuyến xe (map id 'noel'). Nguồn: Noel_Expanse_World.blend → tools/noel/{export_world.py, pack_world.mjs, bake_maps.py} → assets/noel/.
// Toạ độ TRONG root = mét Blender gốc (X phải, Y tới, Z lên): root xoay −90° quanh X nên ra three là (x, z, −y). Đổi chỗ root (setOrigin) để xe luôn gần gốc toạ độ → không rung số thực ở km thứ 4.
// Vật liệu: 1 shader chung, bảng 49 vật liệu ĐÚNG TÊN trong .blend (màu / nhám / kim loại / phát sáng) → mỗi asset 1 lượt vẽ, đổi màu một vật liệu là đổi cả thành phố.
// Ánh sáng tĩnh: light.webp (1 m/px) = vũng đèn ấm + bóng trăng + che trời. Không có đèn động nào cho cửa sổ.
import {GARLAND, hangGarlands, bendStrand, lampWreaths} from './garland.js';
import * as THREE from 'three';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import {fetchBuf} from '../../assets.js';
import {vurl} from '../../manifest.js';
import {DRESS} from './dress.js';
import {AUR, AURFN, makeAurora} from './aurora.js';

export const MOON = new THREE.Vector3(-0.679, -0.462, 0.571).normalize();      // hướng TỚI trăng (Blender) — "Winter moon" trong file
const LM = [-480, -200, 960, 4400];                                             // light.webp phủ X0, Y0, rộng, dài (m)
export const U = {
  ...AUR,
  uCam: {value: new THREE.Vector3()}, uTime: {value: 0}, uMoonC: {value: new THREE.Vector3(0.205, 0.285, 0.50)}, uSkyC: {value: new THREE.Vector3(0.060, 0.088, 0.180)}, uGndC: {value: new THREE.Vector3(0.026, 0.031, 0.058)},
  uWarmC: {value: new THREE.Vector3(1.0, 0.50, 0.20)}, uWarmK: {value: 0.30}, uEmK: {value: 0.62}, uFogC: {value: new THREE.Vector3(0.036, 0.050, 0.104)}, uFogD: {value: 0.00040}, uMoonD: {value: MOON}, uLM: {value: null},
  uMat: {value: []}, uEm: {value: []}, uAtlas: {value: null}, uAtlasE: {value: null},
  uDis: {value: new THREE.Vector4(0, 0, 0, 0)}, uDisB: {value: new THREE.Vector4(2360, 3020, 0, 2560)},   // R3-13 KHU PHỐ TỐI: x = độ tối · y = bán kính sóng đã thắp (m) · z = gờ sáng ở đầu sóng | dải y0…y1, tâm sóng (x, y)
  uPulse: {value: new THREE.Vector4(0, 0, 1, 0)}, uPulseC: {value: new THREE.Vector3(1, 0.72, 0.36)},      // E4: vòng sáng lan trên phố (tâm x,y · bán kính · độ mạnh)
  uTreeL: {value: 0},                                                                                   // E5: cây Royal hắt sáng ấm xuống quảng trường, 0..1
  uFar: {value: 14000},
  uCk: {value: 0.8}, uWv: {value: 0.8}, uMoonI: {value: 1},                                              // mảng trăng qua mây · độ chênh cửa sổ giữa các khu · cường độ trăng (đạo diễn theo cảnh: look.js)
  uLm: {value: Array.from({length: 6}, () => new THREE.Vector4(0, 0, -999, 0))}, uLmC: {value: new THREE.Vector3(1, .62, .30)},   // tối đa 6 vũng đèn gần máy (đi cùng cột đèn thật trong dress.js)
};
const COMMON = `
${AURFN}
uniform vec3 uCam,uMoonC,uSkyC,uGndC,uWarmC,uFogC,uMoonD,uPulseC;uniform float uTime,uWarmK,uEmK,uFogD,uTreeL,uCk,uWv,uMoonI;uniform vec4 uLm[6];uniform vec3 uLmC;uniform sampler2D uLM;uniform vec4 uPulse,uDis,uDisB;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
vec3 skyCol(vec3 d){float t=clamp(d.z,0.,1.);vec3 h=vec3(.078,.070,.128),m=vec3(.024,.034,.084),z=vec3(.006,.011,.034);vec3 c=mix(h,m,smoothstep(0.,.20,t));c=mix(c,z,smoothstep(.16,.85,t));
  float mo=max(dot(d,uMoonD),0.);c+=vec3(.06,.08,.14)*pow(mo,14.)+vec3(.018,.024,.040)*pow(mo,3.);return c;}
vec3 fogIt(vec3 c,vec3 p){if(!(c.r+c.g+c.b>=0.))c=vec3(.02);vec3 d=p-uCam;float l=length(d);float f=1.-exp(-pow(l*uFogD,1.15));vec3 v=d/max(l,.01);vec3 fc=mix(uFogC,skyCol(vec3(v.xy,abs(v.z)*.5+.01)),.55);return mix(c,fc,f);}
vec4 lmAt(vec2 p){vec2 uv=(p-vec2(${LM[0]}.,${LM[1]}.))/vec2(${LM[2]}.,${LM[3]}.);vec2 e=smoothstep(vec2(0.),vec2(.03,.008),uv)*smoothstep(vec2(0.),vec2(.03,.008),1.-uv);vec4 t=texture2D(uLM,uv);return vec4(t.rgb,e.x*e.y);}
// ánh sáng thành phố tại p (pháp tuyến n): trăng có bóng, trời bị nhà che, vũng đèn ấm hắt từ mặt phố lên
float litK(vec2 p,float lag){if(uDis.x<.001)return 1.;float q=smoothstep(uDisB.x-40.,uDisB.x+40.,p.y)*(1.-smoothstep(uDisB.y-40.,uDisB.y+40.,p.y))*uDis.x;if(q<.001)return 1.;float d=length(p-uDisB.zw)+vn(p*.055)*34.+lag,o=1.-smoothstep(uDis.y-13.,uDis.y,d);return mix(1.,o*(1.+uDis.z*exp(-pow((uDis.y-d)/20.,2.))),q);}
vec3 cityLight(vec3 p,vec3 n,float wrap){vec4 m=lmAt(p.xy);float sh=mix(1.,smoothstep(-.35,1.1,p.z+.55-m.g*50.),m.a),ao=mix(1.,exp(-max(0.,m.b*50.-p.z)*.085),m.a);
  float nl=max((dot(n,uMoonD)+wrap)/(1.+wrap),0.);float ck=smoothstep(.30,.70,vn(p.xy*.0085+vec2(uTime*.004,3.7))*.66+vn(p.xy*.024+9.)*.34);vec3 L=uMoonC*uMoonI*nl*sh*mix(1.,mix(.22,1.70,ck),uCk)+mix(uGndC,uSkyC+uAurA,n.z*.5+.5)*(.45+.55*ao)*1.22;
  float w=m.r*m.r*9.*m.a;w=w/(1.+w*.16)*litK(p.xy,16.);L+=uWarmC*w*uWarmK*exp(-max(p.z-1.,0.)/9.)*(.42+.58*max(-n.z*.6+.4,n.z*.55+.25));
  float pd=length(p.xy-uPulse.xy),pw=uPulse.w*exp(-pow((pd-uPulse.z)/16.,2.));L+=uPulseC*pw*1.5*smoothstep(.15,.75,n.z)*exp(-max(p.z,0.)/9.);if(uTreeL>.001){vec3 td=vec3(-35.6,3815.,clamp(p.z+4.,9.,26.))-p;float t2=dot(td,td);L+=vec3(1.,.60,.27)*uTreeL*(.35+.65*max(dot(n,td)*inversesqrt(t2),0.))*1.05/(1.3+t2/900.);}
#ifndef LITE
  for(int i=0;i<6;i++){vec4 q=uLm[i];if(q.w<.001)continue;vec3 d=q.xyz-p;float d2=dot(d,d);if(d2>1600.)continue;L+=uLmC*q.w*(.30+.70*max(dot(n,d)*inversesqrt(max(d2,.01)),0.))*(1.-smoothstep(500.,1600.,d2))/(1.+d2*.085);}
#endif
  return L;}
float winK(vec2 p){float b=smoothstep(.28,.74,vn(p*.0135+31.)*.7+vn(p*.041+5.)*.3);return mix(1.,mix(.20,1.50,b),uWv)*litK(p,0.);}
`;
// R3-02: model Meshy dùng CHUNG trăng, vũng đèn, sương, sóng sáng với cả thành phố; màu tuyết ép về đúng Snow.Drift nên không lệch tông. kit: x có bản đồ pháp tuyến · y cửa sổ theo khu · z có đèn · w tuyết phủ mặt trên
const KITFN = `vec3 kitShade(vec3 t,vec3 n,vec3 V,float D,vec3 P,vec3 lp,float r,vec4 kit){if(kit.y<-.5){float pk=smoothstep(.10,.24,t.r-max(t.g,t.b)),q=fract(r*7.31);vec3 pc=q<.30?vec3(1.,.17,.15):q<.48?vec3(.20,.50,.34):q<.64?vec3(.26,.40,.66):q<.78?vec3(.98,.86,.64):q<.90?vec3(.30,.58,.60):vec3(.90,.58,.22);t=mix(t,pc*(t.r*1.05),pk);}float gr=t.g/max(t.r,.01),emk=kit.z*smoothstep(.30,.46,t.r-t.b)*smoothstep(.60,.72,t.r)*smoothstep(.50,.58,gr)*(1.-smoothstep(.80,.88,gr));
  float mn=min(t.r,min(t.g,t.b)),mx=max(t.r,max(t.g,t.b)),wh=smoothstep(.50,.72,mn)*(1.-smoothstep(.16,.30,mx-mn));vec3 alb=max(pow(t,vec3(1.30))*1.12,vec3(.070,.074,.092));float sn=max(wh,kit.w*smoothstep(.36,.66,n.z)*(1.-emk));
  float fd=1.-smoothstep(50.,150.,D);if(fd>.01&&sn>.1){vec2 q=P.xy*1.7+P.z;float a0=vn(q);n=normalize(n+vec3(a0-vn(q+vec2(.3,0.)),a0-vn(q+vec2(0.,.3)),0.)*.55*fd*sn);}
  alb=mix(alb,vec3(.75,.84,1.)*mix(.55,1.,smoothstep(.45,.92,mx)),sn);alb*=mix(.92,1.06,r);float lo=1.-lmAt(P.xy).a,wf=exp(-max(P.z-1.,0.)/11.);vec3 c=alb*(cityLight(P,n,.16)+uWarmC*uWarmK*(.10+lo*.42)*wf*(.7+.6*r)*litK(P.xy,16.));c+=alb*uMoonC*uMoonI*.10*pow(1.-max(dot(n,V),0.),3.);if(kit.y>1.5){vec3 q=lp-vec3(0.,-.12,.50);c+=alb*vec3(1.,.55,.21)*1.5*uEmK*litK(P.xy,0.)*(1.-smoothstep(.50,.64,lp.z))/(.35+dot(q,q)*26.);}
  if(emk>.01){float k=1.;if(kit.y>.5){float pane=h12(floor(lp.xy*.9+r*91.)+floor(lp.z*9.)*7.);k=mix(.55,1.10,pane)*step(.07,pane)*winK(P.xy)*(1.+.04*sin(uTime*(.7+pane)+pane*30.));}else k=litK(P.xy,0.);c=mix(c,vec3(1.,.47,.10)*2.15*k*uEmK+mix(vec3(.016,.024,.046),c*.25,min(k,1.)),emk);}return c;}`;
// Tấm xa: ảnh chụp sẵn 16 hướng × 2 độ cao, quay về máy, nhận sáng bằng pháp tuyến thật. Độ sâu đẩy về phía máy nửa thân nhà để không bị mặt đất cắt.
const IVS = `attribute vec2 position2;attribute vec4 i0,i1,i2;uniform vec3 uCam;uniform vec2 uH;varying vec3 vP,vR0,vR1,vR2;varying vec2 vQ;varying vec4 vF;varying float vR;varying vec3 vL;
void main(){vec3 X=vec3(i0.x,i1.x,i2.x),Y=vec3(i0.y,i1.y,i2.y),Z=vec3(i0.z,i1.z,i2.z);float s=length(Z),sh=(length(X)+length(Y))*.5;vec3 C=vec3(i0.w,i1.w,i2.w)+Z*.5;vec3 d=uCam-C;float hl=max(length(d.xy),.01);vec2 h=d.xy/hl;float az=atan(dot(h,normalize(Y.xy)),dot(h,normalize(X.xy)));if(dot(X,X)<1e-6)az=0.;float fa=fract(az/6.2831853+1.)*16.;float el=clamp(atan(d.z,hl),0.,.70);
  vF=vec4(mod(floor(fa),16.),mod(floor(fa)+1.,16.),smoothstep(.34,.66,fract(fa)),smoothstep(.32,.68,clamp((el-.105)/.419,0.,1.)));vec3 tc=vec3(h*cos(el),sin(el)),ri=vec3(-h.y,h.x,0.),up=cross(tc,ri);vec2 q=position2;vQ=q*.5+.5;vec2 o2=vec2(q.x*uH.x*sh,q.y*uH.y*s);if(abs(X.z)>.02*sh){float a=atan(dot(X,up),dot(X,ri))-atan(dot(vec3(X.xy,0.),up),dot(X.xy,ri.xy));o2=mat2(cos(a),sin(a),-sin(a),cos(a))*o2;}vec3 p=C+ri*o2.x+up*o2.y;vP=p;vL=vec3(q.x*uH.x*sh,0.,q.y*.5+.5);vR=fract(sin(dot(vec2(i0.w,i1.w),vec2(12.9898,78.233)))*43758.5453);vR0=i0.xyz/s;vR1=i1.xyz/s;vR2=i2.xyz/s;
  vec4 g=projectionMatrix*modelViewMatrix*vec4(p,1.),b=projectionMatrix*modelViewMatrix*vec4(p+normalize(d)*s*.75,1.);g.z=b.z/b.w*g.w;gl_Position=g;}`;
const IFS = `precision highp float;
#define LITE
#include <common>
${COMMON}
${KITFN}
varying vec3 vP,vR0,vR1,vR2;varying vec2 vQ;varying vec4 vF;varying float vR;varying vec3 vL;uniform sampler2D uAtlas,uAtlasE;uniform vec4 uKit;
vec2 fr(float a,float e){return vec2((a+clamp(vQ.x,.012,.988))/16.,(e+1.-clamp(vQ.y,.006,.994))*.5);}
void main(){float e0=step(.5,vF.w);vec2 u0=fr(vF.z<.5?vF.x:vF.y,e0);vec2 gx=dFdx(vQ)*vec2(.0625,-.5),gy=dFdy(vQ)*vec2(.0625,-.5);vec4 a=textureGrad(uAtlas,u0,gx,gy);float w=min(vF.z,1.-vF.z),we=min(vF.w,1.-vF.w);   // đa số tấm chỉ đọc 1 ảnh; chỉ hoà 2–3 ảnh lúc đang đổi hướng
  if(w>.02)a=mix(a,textureGrad(uAtlas,fr(vF.z<.5?vF.y:vF.x,e0),gx,gy),w);if(we>.02)a=mix(a,textureGrad(uAtlas,fr(vF.z<.5?vF.x:vF.y,1.-e0),gx,gy),we);if(a.a<.5)discard;vec3 no=textureGrad(uAtlasE,u0,gx,gy).rgb*2.-1.;vec3 n=normalize(vec3(dot(vR0,no),dot(vR1,no),dot(vR2,no))+vec3(0.,0.,1e-4));vec3 V=uCam-vP;float D=length(V);V/=D;
  gl_FragColor=vec4(fogIt(kitShade(a.rgb/a.a,n,V,D,vP,vL,vR,uKit),vP),1.);}`;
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
#ifdef TEX
varying vec3 vR0,vR1,vR2;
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
#ifdef ROYAL
  if(p.z<42.5&&p.z>1.6)p.xy=vec2(-35.57,3815.)+(p.xy-vec2(-35.57,3815.))*(1.+.13*smoothstep(43.,34.,p.z));
#endif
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
#ifdef TEX
  vR0=i0.xyz;vR1=i1.xyz;vR2=i2.xyz;vUv=auv*16.003663;   // UV 12 bit
#else
  vUv=auv;
#endif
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
#ifdef TEX
varying vec3 vR0,vR1,vR2;uniform vec4 uKit;
${KITFN}
#endif
#ifdef ROYAL
uniform vec4 uRoy;                                    // x: đèn sáng tới độ cao này (m) · y: độ sáng 0..1 · z: màu tươi (2/2) · w: 1 = đã có sao
#endif
void main(){
#ifdef FLAT
  vec3 n=normalize(cross(dFdx(vP),dFdy(vP)));
#else
  vec3 n=vN/max(length(vN),1e-4)+vec3(0.,0.,step(length(vN),1e-3));if(!gl_FrontFacing)n=-n;
#endif
  vec3 V=normalize(uCam-vP);float D=length(uCam-vP);vec3 c;
#ifdef TEX
  vec3 t=texture2D(uAtlas,vUv).rgb;if(uKit.x>.5){vec3 no=texture2D(uAtlasE,vUv).rgb*2.-1.;n=normalize(vec3(dot(vR0,no),dot(vR1,no),dot(vR2,no))+vec3(0.,0.,1e-4));if(dot(n,V)<-.35)n=-n;}
  c=kitShade(t,n,V,D,vP,vL,vR,uKit);
#elif defined(ATLAS)
  vec4 a=texture2D(uAtlas,vUv);vec3 e=texture2D(uAtlasE,vUv).rgb;vec3 alb=mix(pow(a.rgb,vec3(1.65)),vec3(.70,.79,.95),smoothstep(.30,.62,n.z));float wf=exp(-max(vP.z-1.,0.)/8.);c=alb*(cityLight(vP,n,.15)+uWarmC*uWarmK*(.16+.62*wf)*(.6+.8*vR)*litK(vP.xy,16.))+e*e*vec3(1.,.60,.27)*(1.05+.5*vR)*uEmK*1.25*winK(vP.xy);
#else
  vec3 alb=vAlb.rgb;float ro=vAlb.w;vec3 em=vEm.rgb;float glow=em.r+em.g+em.b;
#ifdef ROYAL
  float lz=vP.z,on=smoothstep(uRoy.x+1.6,uRoy.x-1.6,lz)*uRoy.y;float tw=.80+.20*sin(uTime*2.3+vP.x*3.1+vP.y*2.7+lz*1.9);em*=mix(.05,1.9*tw,on);vec3 tint=.5+.5*cos(6.283*(vec3(.02,.36,.68)+floor(lz*.7+vP.x*.35)*.23));em=mix(em,em*mix(vec3(1.),tint*1.7,.55),uRoy.z*on);
#endif
  // R3-02B: bề mặt đọc được chất liệu — tuyết gợn + mảng gió, đường nén có tuyết lem, đá lát có mạch
  if(vMt>3.5&&vMt<4.5){float fd=1.-smoothstep(60.,190.,D);if(fd>.01){float pk=step(alb.r,.40);vec2 q=vP.xy+vec2(vP.z*.7,vP.z*.4);const float e=.22;vec2 k1=vec2(.55,1.25);
      float a0=vn(q*k1)+.38*vn(q*2.9+7.),ax=vn((q+vec2(e,0.))*k1)+.38*vn((q+vec2(e,0.))*2.9+7.),ay=vn((q+vec2(0.,e))*k1)+.38*vn((q+vec2(0.,e))*2.9+7.);n=normalize(n+vec3(a0-ax,a0-ay,0.)/e*mix(.40,.16,pk)*fd*smoothstep(.2,.7,n.z));
      float mo=vn(q*.21+3.)*.6+vn(q*.83)*.4;alb*=mix(1.,mix(mix(.84,1.08,mo),1.,pk),fd);alb=mix(alb,vec3(.56,.64,.78),pk*fd*smoothstep(.46,.78,vn(q*vec2(.31,.24)+11.)*.62+vn(q*1.9)*.38)*.62);}}
  else if(vMt>6.5&&vMt<7.5&&n.z>.6){vec2 q=vP.xy/vec2(1.15,.62);q.x+=.5*mod(floor(q.y),2.);vec2 g=abs(fract(q)-.5),fw=fwidth(vP.xy)/vec2(1.15,.62)+1e-4;float j=max(smoothstep(.5-.045-fw.x,.5-.02,g.x),smoothstep(.5-.075-fw.y,.5-.03,g.y))*(1.-smoothstep(.25,.7,max(fw.x,fw.y)));
      alb*=mix(1.,.82+.30*h12(floor(q)),1.-smoothstep(.3,.9,max(fw.x,fw.y)));float du=smoothstep(.42,.74,vn(vP.xy*.42)*.6+vn(vP.xy*2.3)*.4);alb=mix(alb,vec3(.62,.70,.84),clamp(j*.55+du*.62,0.,.85));}
  if(vMt>7.5&&vMt<8.5||(vMt>3.5&&vMt<4.5&&vP.z>9.&&D>380.)){   // núi: sườn đá lộ, tuyết đọng chỗ thoải, gân núi mịn thay cho mặt tam giác
    if(n.z<0.)n=-n;vec2 q=vP.xy*.0052;float e=.35;vec3 h3;for(int k=0;k<3;k++){vec2 o=q+(k==1?vec2(e*.0052*28.,0.):k==2?vec2(0.,e*.0052*28.):vec2(0.));float r=1.-abs(vn(o)*2.-1.),r2=1.-abs(vn(o*2.7+4.)*2.-1.),r3=vn(o*7.3+9.);float v=r*.55+r2*.28+r3*.17;if(k==0)h3.x=v;else if(k==1)h3.y=v;else h3.z=v;}
    n=normalize(n+vec3(h3.x-h3.y,h3.x-h3.z,0.)*7.*smoothstep(0.,60.,vP.z));float sl=smoothstep(.50,.78,n.z+(h3.x-.5)*.35);alb=mix(vec3(.15,.19,.29),vec3(.70,.79,.96),sl);}
  vec3 L=cityLight(vP,n,vMt>5.5&&vMt<6.5?.45:.08);
  c=alb*L;
  if(vMt>3.5&&vMt<4.5){                               // tuyết: mịn, ánh lạnh ở rìa, lấp lánh gần
    c+=alb*uMoonC*.05*pow(1.-max(dot(n,V),0.),2.);if(D<60.){vec2 g=floor(vP.xy*26.+vP.z*9.);float s=step(.9965,h12(g))*pow(max(0.,sin(uTime*1.7+h12(g+7.)*40.+dot(V,vec3(31.,17.,23.)))),6.);c+=vec3(.9,.95,1.1)*s*.5*(1.-D/60.);}
  }else if(vMt>1.5&&vMt<2.5||vMt>2.5&&vMt<3.5){       // nước / băng: phản chiếu trời + vệt đèn hai bên bờ
    float ice=step(2.5,vMt),fa=1./(1.+D*.012);vec2 w=vP.xy*vec2(.55,.16);float r1=vn(w+vec2(uTime*.10,uTime*.16))-.5,r2=vn(w*3.1+vec2(-uTime*.21,uTime*.27))-.5,r3=vn(w*9.-vec2(uTime*.5,uTime*.2))-.5;vec2 rp=vec2(r1*.06+r2*.05+r3*.035,r2*.05-r1*.05+r3*.03)*(1.-ice*.9)*fa;vec3 nn=normalize(vec3(rp,1.));vec3 R=reflect(-V,nn);
    float fr=mix(.04,1.,pow(1.-max(dot(V,nn),0.),4.5));vec3 sk=skyCol(normalize(vec3(R.xy,abs(R.z)+.02)))+aurAt(normalize(vec3(R.xy,abs(R.z)+.02)))*.85;float rip=smoothstep(.30,.80,vn(vec2(vP.x*1.1,vP.y*3.4)+vec2(uTime*.35,uTime*.8))*.6+vn(vec2(vP.x*2.7,vP.y*8.1)-vec2(uTime*.6,uTime*1.1))*.4);vec2 rd=normalize(R.xy+1e-4);float ws=0.,sl=max(R.z,.04)/max(length(R.xy),.05);for(int i=1;i<8;i++){float t=float(i)*4.2;vec4 m=lmAt(vP.xy+rd*t);float hh=t*sl;ws+=m.r*m.r*m.a*exp(-hh*.16)*.9;}
    c=alb*L*mix(.5,.85,ice)+sk*(.10+fr)*1.1+uWarmC*ws*(.12+.80*fr)*mix(.62,.18+1.15*rip,fa)*(1.-ice*.5);c+=uMoonC*pow(max(dot(R,uMoonD),0.),160.)*3.*(1.-ice*.4);
  }else if(vMt>.5&&vMt<1.5){vec3 R=reflect(-V,n);c=alb*(L*.55+skyCol(vec3(R.xy,abs(R.z)))*1.6+L*pow(max(dot(R,uMoonD),0.),24.)*1.5);}   // kim loại
  else{vec3 H=normalize(V+uMoonD);c+=uMoonC*pow(max(dot(n,H),0.),mix(60.,8.,ro))*(1.-ro)*.10;}
  if(glow>.05){float win=vMt>4.5&&vMt<5.5?1.:0.;float k=1.;if(win>.5){float pane=h12(floor(vL.xy*.55+vR*91.)+floor(vL.z*.42)*7.);k=mix(.42,1.15,pane)*step(.10,pane)*(1.+.05*sin(uTime*(.7+pane)+pane*30.));k*=mix(1.,.72+.28*smoothstep(-.4,.5,fract(vL.z*.42)-.35),.6);k*=winK(vP.xy);}else k*=litK(vP.xy,0.);
    c+=em*k*uEmK;}
#endif
  c=fogIt(c,vP);gl_FragColor=vec4(c,1.);
}`;
const kindOf = n => /^Metal|^Ornament/.test(n) ? 1 : /^Water/.test(n) ? 2 : /^Ice/.test(n) ? 3 : /^Snow|^Road/.test(n) ? 4 : /^Glass/.test(n) ? 5 : /^Foliage/.test(n) ? 6 : /^Paving/.test(n) ? 7 : /^Terrain/.test(n) ? 8 : 0;

function matFor(defs, extra = {}) {
  return new THREE.ShaderMaterial({defines: defs, uniforms: {...U, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}, ...extra}, vertexShader: VS, fragmentShader: FS, side: THREE.DoubleSide, toneMapped: false});
}
const yieldUi = () => new Promise(r => setTimeout(r, 0));

/** Tải + dựng. onP(0..1). Trả {root, update(cam, dt, cut), setOrigin(v), toScene(v3 blender → scene), hero, dispose} */
export async function loadNoelWorld({renderer, onP = () => {}} = {}) {
  await MeshoptDecoder.ready; const B = k => vurl('assets/noel/' + k); let got = {j: 0, b: 0, l: 0}; const rep = () => onP(got.j * .02 + got.b * .80 + got.l * .06);
  const tex = n => new THREE.TextureLoader().loadAsync(B(n)).then(t => { got.l += 1 / 3; rep(); return t; });
  const trk = fetchBuf(B('cam-track.json')).then(b => JSON.parse(new TextDecoder().decode(b))).catch(() => null);
  const [jb, bin, lm, ab, ae, sj, sbin, kj, kbin, tbin] = await Promise.all([fetchBuf(B('world.json')).then(b => { got.j = 1; rep(); return JSON.parse(new TextDecoder().decode(b)); }), fetchBuf(B('world.bin'), (g, t) => { got.b = Math.min(1, g / (t || 12.4e6)); rep(); }), tex('light.webp'), tex('district_base.webp'), tex('district_emission.webp'), fetchBuf(B('street.json')).then(b => JSON.parse(new TextDecoder().decode(b))), fetchBuf(B('street.bin')), fetchBuf(B('kit.json')).then(b => JSON.parse(new TextDecoder().decode(b))), fetchBuf(B('kit.bin')), fetchBuf(B('terrain.bin'))]);
  lm.colorSpace = THREE.NoColorSpace; lm.generateMipmaps = false; lm.minFilter = lm.magFilter = THREE.LinearFilter; U.uLM.value = lm;
  for (const t of [ab, ae]) { t.colorSpace = THREE.NoColorSpace; t.flipY = true; t.anisotropy = 8; } U.uAtlas.value = ab; U.uAtlasE.value = ae;
  U.uMat.value = jb.materials.map(m => new THREE.Vector4(m.c[0], m.c[1], m.c[2], m.r)); U.uEm.value = jb.materials.map(m => new THREE.Vector4(m.e[0] * m.es, m.e[1] * m.es, m.e[2] * m.es, kindOf(m.n) + (m.tint ? .5 : 0)));
  while (U.uMat.value.length < 49) { U.uMat.value.push(new THREE.Vector4(1, 0, 1, 1)); U.uEm.value.push(new THREE.Vector4()); }
  const u8 = new Uint8Array(bin), s8 = new Uint8Array(sbin), dec = ([o, l, n, s], idx, u8 = dec.src) => { const t = new Uint8Array(n * s); (idx ? MeshoptDecoder.decodeIndexBuffer : MeshoptDecoder.decodeVertexBuffer)(t, n, s, u8.subarray(o, o + l)); return t; }; dec.src = u8;
  const root = new THREE.Group(); root.name = 'NOEL_EXPANSE'; root.rotation.x = -Math.PI / 2; root.matrixAutoUpdate = true;
  const geoOf = (L, big, uv, skip) => { const raw = dec(L.v), st = L.v[3], g = new THREE.InstancedBufferGeometry(); g.isInstancedBufferGeometry = true;
    if (big) { const f = new THREE.InterleavedBuffer(new Float32Array(raw.buffer), st / 4), b8 = new THREE.InterleavedBuffer(new Int8Array(raw.buffer), st), i16 = new Int16Array(raw.buffer), n = L.v[2], nm = new Float32Array(n * 4), i8 = new Int8Array(raw.buffer);
      for (let v = 0; v < n; v++) { nm[v * 4] = i8[v * st + 12] / 127; nm[v * 4 + 1] = i8[v * st + 13] / 127; nm[v * 4 + 2] = i8[v * st + 14] / 127; nm[v * 4 + 3] = i16[(v * st + 16) / 2]; }
      const pos = new Float32Array(n * 4), sf = new Float32Array(raw.buffer); for (let v = 0; v < n; v++) for (let c = 0; c < 3; c++) pos[v * 4 + c] = sf[v * st / 4 + c]; void f; void b8;
      g.setAttribute('pm', new THREE.BufferAttribute(pos, 4)); g.setAttribute('nm', new THREE.BufferAttribute(nm, 4)); }
    else { g.setAttribute('pm', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int16Array(raw.buffer), st / 2), 4, 0, true)); g.setAttribute('nm', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(raw.buffer), st), 4, 8, true));
      if (uv) g.setAttribute('auv', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint16Array(raw.buffer), st / 2), 2, 6, true)); }
    let I = new Uint32Array(dec(L.i, true).buffer); if (skip) { const r8 = new Int8Array(raw.buffer), K = []; for (let t = 0; t < I.length; t += 3) if (!skip.includes(r8[I[t] * st + 11])) K.push(I[t], I[t + 1], I[t + 2]); I = new Uint32Array(K.length ? K : [0, 0, 0]); } g.setIndex(new THREE.BufferAttribute(L.v[2] < 65536 ? new Uint16Array(I) : I, 1)); return g; };
  const setU = (m, L) => { m.uniforms.uC0.value.fromArray(L.c); m.uniforms.uS0.value = L.s; return m; };
  const bases = {near0: matFor({INST: 1}), near1: matFor({INST: 1, FLAT: 1}), far: matFor({INST: 1, FLAT: 1, ATLAS: 1}), big: matFor({BIG: 1})};
  const mk = (base, L) => { const m = base.clone(); m.uniforms = {...base.uniforms, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}}; return setU(m, L); };   // dùng CHUNG uniform thế giới, riêng phép giải nén
  const add = (g, m) => { const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.castShadow = o.receiveShadow = false; root.add(o); return o; };
  const roy = {value: new THREE.Vector4(-3, 0, 0, 0)}, hero = {roy, parts: [], star: null};
  const bigMat = bases.big, kitTex = []; const sets = []; let k = 0; const N = jb.assets.length;
  const royMat = (d, L) => { const m = matFor({...d, ROYAL: 1}, {uRoy: roy}); m.uniforms = {...U, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}, uRoy: roy}; return setU(m, L); };
  const tf = new Float32Array(tbin, 0, 8), TG = {x0: tf[0], y0: tf[1], d: tf[2], nx: tf[3], ny: tf[4], h: new Int16Array(tbin, 32)}, hAt = (x, y) => { const u = Math.max(0, Math.min(TG.nx - 1.001, (x - TG.x0) / TG.d)), v = Math.max(0, Math.min(TG.ny - 1.001, (y - TG.y0) / TG.d)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * TG.nx + i, h = TG.h; return ((h[k] * (1 - a) + h[k + 1] * a) * (1 - b) + (h[k + TG.nx] * (1 - a) + h[k + TG.nx + 1] * a) * b) / 10; };
  const strands = {}, gBulbs = [];
  const CELL = jb.cell, kitI = {}, kitF = {};   // kitI: vật trong phố (lưới gần / lưới trung / tấm xa) · kitF: chân trời (chỉ tấm xa)
  for (const a of jb.assets) {
    if ((++k & 7) === 0) { got.b = 1; onP(.88 + .10 * k / N); await yieldUi(); }
    let X = new Float32Array(dec(a.inst).buffer);
    for (const [q, p] of sj.fix[a.id] || []) { const o = q * 12; if (p) { X[o + 3] = p[0]; X[o + 7] = p[1]; } else for (const i of [0, 1, 2, 4, 5, 6, 8, 9, 10]) X[o + i] = 0; }   // R3-01C: vật đè sông / đường / nhà khác được dời tới chỗ hợp lệ gần nhất (street.json)
    if (sj.add[a.n]) { const L = sj.add[a.n].slice().sort((p, q) => Math.floor(p[1] / CELL) - Math.floor(q[1] / CELL) || Math.floor(p[0] / CELL) - Math.floor(q[0] / CELL)), n0 = X.length / 12, Y = new Float32Array(X.length + L.length * 12); Y.set(X); let kc = null; L.forEach(([x, y, z, w, s], i) => { const c = Math.cos(w) * s, q = Math.sin(w) * s; Y.set([c, -q, 0, x, q, c, 0, y, 0, 0, s, z], (n0 + i) * 12); const key = 's' + Math.floor(x / CELL) + '_' + Math.floor(y / CELL); if (!kc || kc[0] !== key) a.cells.push(kc = [key, n0 + i, 0]); kc[2]++; }); X = Y; }
    const X00 = X; if ((kj.map[a.id] || kj.plus[a.id] || GARLAND[a.n]) && DRESS[a.n]) { const L = DRESS[a.n], n0 = X.length, Y = new Float32Array(n0 + L.length * 12); Y.set(X); L.forEach(([x, y, z, w = 0, sx = 1, sy = sx, sz = sx], i) => { const c = Math.cos(w), q = Math.sin(w); Y.set([c * sx, -q * sy, 0, x, q * sx, c * sy, 0, y, 0, 0, sz, z], n0 + i * 12); }); X = Y; }
    if (kj.drop.includes(a.id)) continue;
    if (a.n === 'SRC • double lantern with wreath') lampWreaths(X, kitI);
    const km = kj.map[a.id], pl = kj.plus[a.id]; if (km || pl) { const all = pl || kj.all.includes(a.id), G = a.k === 'far' ? kitF : kitI; for (let i = 0; i < X.length; i += 12) { if (!X[i] && !X[i + 1] && !X[i + 4]) continue; const h = Math.abs(Math.sin(X[i + 3] * 12.9898 + X[i + 7] * 78.233) * 43758.5453) % 1; for (const [m, rot, sx, sy, sz, cx, cy, cz] of all ? pl || km : [km[Math.floor(h * km.length)]]) { const I = G[m] || (G[m] = []);   // M mới = M cũ · T(tâm) · Rz(90°·rot) · S
        for (let r = 0; r < 3; r++) { const a0 = X[i + r * 4], a1 = X[i + r * 4 + 1], a2 = X[i + r * 4 + 2]; I.push(rot ? a1 * sx : a0 * sx, rot ? -a0 * sy : a1 * sy, a2 * sz, r === 2 && a.k === 'far' ? hAt(X[i + 3], X[i + 7]) - .6 : X[i + r * 4 + 3] + a0 * cx + a1 * cy + a2 * cz); } } } if (km) continue; if (!GARLAND[a.n]) X = X00; }
    const gl = GARLAND[a.n]; if (gl) { hangGarlands(gl.k, X, kitI, gBulbs, strands); if (gl.drop === 'all') continue; X = X00; }   // R3-13b
    if (a.big) { const m = bigMat.clone(); m.uniforms = {...U, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}}; const M = m.uniforms.uObj.value; M.set(...X.subarray(0, 12), 0, 0, 0, 1); const o = add(geoOf(a.lods[0], true), m); o.name = a.n; o.geometry.instanceCount = 1; continue; }
    const lods = a.lods.map((L, i) => ({L, geo: null, i})), rc = a.cells.find(c => c[0] === -1), cells = a.cells.filter(c => c[0] !== -1);
    if (rc && kj.royal && /Fir bough/.test(a.n)) {   // R3-02: cành cây Royal = cành Meshy, giữ đúng ma trận tầng cũ + một lớp so le ở giữa hai tầng → hết dáng đĩa xếp
      const R = X.subarray(rc[1] * 12, (rc[1] + rc[2]) * 12), {m, s: [sx, sy, sz], x: ox, z: oz} = kj.royal, I = kitI[m] || (kitI[m] = []), cx = hero.c || (hero.c = [-35.57, 3815]), put = (A, sc, dz, w) => { const c = Math.cos(w), q = Math.sin(w), T = [[c, -q], [q, c]], P = [A[3] - cx[0], A[7] - cx[1]], M2 = [[0, 0, 0, 0], [0, 0, 0, 0]]; for (let r = 0; r < 2; r++) { for (let k = 0; k < 2; k++) M2[r][k] = (T[r][0] * A[k] + T[r][1] * A[4 + k]) * sc; M2[r][3] = (T[r][0] * P[0] + T[r][1] * P[1]) * sc + cx[r]; }
        for (let r = 0; r < 2; r++) I.push(M2[r][0] * sx, M2[r][1] * sy, 0, M2[r][3] + M2[r][0] * ox); I.push(0, 0, sz * (.34 + .66 * Math.hypot(A[0], A[4]) / 2.12) * sc, A[11] + dz + oz); };
      let tipN = 0, zM = 0; for (let i = 0; i < rc[2]; i++) zM = Math.max(zM, R[i * 12 + 11]); for (let i = 0; i < rc[2]; i++) { const A = R.subarray(i * 12, i * 12 + 12), tier = Math.round((A[11] - 4.3) / 3.3), up = 1 + .30 * Math.max(0, (A[11] - 24) / 17), w0 = tier * .115; put(A, (1.02 + .06 * Math.sin(i * 7.3)) * up, .22 * Math.sin(i * 3.1), w0 + .07 * Math.sin(i * 5.7)); put(A, (.935 + .06 * Math.sin(i * 4.1)) * up, 1.62 + .2 * Math.sin(i * 1.3), w0 + .232 + .07 * Math.sin(i * 2.9)); if (A[11] > 38) { if (i % 2) put(A, 1.0, 2.4, i * .9); if (i % 3 === 0) put(A, .62, 3.3, i * 1.7); if (A[11] > zM - .6 && tipN < 14) { put(A, .50 - .022 * tipN, 42.6 + .10 * tipN - A[11], tipN * 2.4 - Math.atan2(A[7] - cx[1], A[3] - cx[0])); tipN++; } } }   /* ngọn cây: vài cành nhỏ che lõi cụt dưới chân sao */
    } else if (rc) {   // cây Royal festival tree: đèn do màn FINALE điều khiển
      const L = a.lods[0], g = geoOf(L, false), n = rc[2], R = X.subarray(rc[1] * 12, (rc[1] + n) * 12), inst = (gg) => { const B0 = new THREE.InstancedInterleavedBuffer(R.slice(), 12); ['i0', 'i1', 'i2'].forEach((q, i) => gg.setAttribute(q, new THREE.InterleavedBufferAttribute(B0, 4, i * 4))); gg.instanceCount = n; };
      if (/canopy core/.test(a.n)) {   // tách ngôi sao (z > 44,6 m trong toạ độ cây) thành vật riêng cho người B mang lên
        const pm = g.attributes.pm, I = g.index.array, A = [], S = [];   // R3-007: tách theo KHỐI LIỀN của lưới (cả năm cánh), không cắt ngang ở một cao độ — trước đây hai cánh dưới bị bỏ lại trên cây
        { const zf = i => pm.getZ(i) * L.s + L.c[2], id = new Map(), W0 = new Int32Array(pm.count), P = []; for (let i = 0; i < pm.count; i++) { const k = pm.getX(i) + '|' + pm.getY(i) + '|' + pm.getZ(i); let v = id.get(k); if (v == null) { v = P.length; id.set(k, v); P.push(v); } W0[i] = v; } const fd = a => { while (P[a] !== a) a = P[a] = P[P[a]]; return a; }; for (let t = 0; t < I.length; t += 3) { const x = fd(W0[I[t]]); P[fd(W0[I[t + 1]])] = x; P[fd(W0[I[t + 2]])] = x; }
          const lo = new Map(), hi = new Map(); for (let t = 0; t < I.length; t++) { const c = fd(W0[I[t]]), z = zf(I[t]); lo.set(c, Math.min(lo.get(c) ?? 1e9, z)); hi.set(c, Math.max(hi.get(c) ?? -1e9, z)); } const isS = c => hi.get(c) > 44.55 && lo.get(c) > 40; let any = false; for (const c of hi.keys()) if (isS(c)) any = true;
          for (let t = 0; t < I.length; t += 3) ((any ? isS(fd(W0[I[t]])) : zf(I[t]) > 44.55 && zf(I[t + 1]) > 44.55) ? S : A).push(I[t], I[t + 1], I[t + 2]); window.__starSplit = {any, tri: S.length / 3, z: [...hi.keys()].filter(isS).map(c => [+lo.get(c).toFixed(2), +hi.get(c).toFixed(2)])}; }
        { const px = pm.data.array, st = pm.data.stride, o = pm.offset, seen = new Set(A); for (const i of seen) { const z = pm.getZ(i) * L.s + L.c[2], x = pm.getX(i) * L.s, y = pm.getY(i) * L.s; if (z > 40.2 && Math.hypot(x, y) > .55) { const k = .22; px[i * st + o] *= k; px[i * st + o + 1] *= k; px[i * st + o + 2] -= 1.7 / L.s * 32767; } } pm.data.needsUpdate = true; }   /* lõi tán cây vốn là hình nón cụt, lộ mặt cụt đen dưới chân sao → vuốt nhọn vào thân */
        const gs = g.clone(); gs.setIndex(S); g.setIndex(A); inst(gs); hero.base = new THREE.Matrix4().set(...R.subarray(0, 12), 0, 0, 0, 1);
        const sm = matFor({ROYAL: 1}, {uRoy: {value: new THREE.Vector4(1e4, 1, 0, 1)}}); sm.uniforms = {...U, uObj: {value: hero.base.clone()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}, uRoy: {value: new THREE.Vector4(1e4, 1, 0, 1)}}; setU(sm, L); gs.instanceCount = 1;
        let z0 = 1e9, z1 = -1e9; for (const i of S) { const z = pm.getZ(i) * L.s + L.c[2]; z0 = Math.min(z0, z); z1 = Math.max(z1, z); } hero.star = {mesh: add(gs, sm), obj: sm.uniforms.uObj.value, roy: sm.uniforms.uRoy.value, local: new THREE.Vector3(0, 0, (z0 + z1) / 2), h: z1 - z0}; hero.star.mesh.name = 'NOEL_STAR'; }
      inst(g); const o = add(g, royMat({INST: 1}, L)); o.name = 'ROYAL ' + a.n; hero.parts.push(o);
    }
    if (!cells.length || kj.dropCells.includes(a.id)) continue;
    const cs = cells.map(([key, s, n]) => { const c = new THREE.Vector3(), r = {s, n, c, r: 0, lod: -1}; let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; for (let i = s; i < s + n; i++) for (let q = 0; q < 3; q++) { const v = X[i * 12 + q * 4 + 3]; mn[q] = Math.min(mn[q], v); mx[q] = Math.max(mx[q], v); } c.set((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2);
      const sc = Math.hypot(X[s * 12], X[s * 12 + 4], X[s * 12 + 8]) || 1; r.r = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 + (a.lods[0].s * 1.6 + Math.hypot(...a.lods[0].c)) * sc; return r; });
    const total = cs.reduce((q, c) => q + c.n, 0), far = a.k === 'far', size = a.lods[0].s * (Math.hypot(X[cs[0].s * 12], X[cs[0].s * 12 + 4], X[cs[0].s * 12 + 8]) || 1), set = {n: a.n, X, cs, far, size, lods: []};
    lods.forEach(({L}, i) => { const g = geoOf(L, false, far, gl && gl.drop), cap = total, A = new Float32Array(cap * 12), B0 = new THREE.InstancedInterleavedBuffer(A, 12); B0.setUsage(THREE.DynamicDrawUsage); ['i0', 'i1', 'i2'].forEach((q, j) => g.setAttribute(q, new THREE.InterleavedBufferAttribute(B0, 4, j * 4))); g.instanceCount = 0;
      const o = add(g, mk(far ? bases.far : i === 0 ? bases.near0 : bases.near1, L)); o.name = a.n + ' LOD' + i; o.visible = false; set.lods.push({o, g, A, B0, cap, t: L.t}); });
    sets.push(set);
  }
  // ---- R3-02: bộ model Meshy (tools/noel/r3: meshy_bake.py → kit_map.py → kit_pack.mjs)
  for (const k in sj.add) if (k.startsWith('kit:')) { const m = k.slice(4), I = kitI[m] || (kitI[m] = []); for (const [x, y, z, w, s] of sj.add[k]) { const c = Math.cos(w) * s, q = Math.sin(w) * s; I.push(c, -q, 0, x, q, c, 0, y, 0, 0, s, z); } }
  { const {KTX2Loader} = await import('three/addons/loaders/KTX2Loader.js'), kl = new KTX2Loader().setTranscoderPath('https://cdn.jsdelivr.net/npm/three@0.160.0/examples/jsm/libs/basis/').detectSupport(renderer);   // ảnh nén ở lại dạng nén trên card (1/4 bộ nhớ)
    const loadK = async (n, an) => { const t = await kl.loadAsync(B('kit/' + n + '.ktx2')); t.colorSpace = THREE.NoColorSpace; t.anisotropy = an; t.needsUpdate = true; kitTex.push(t); return t; };
    bases.kit = matFor({INST: 1, ATLAS: 1, TEX: 1}, {uKit: {value: new THREE.Vector4()}}); bases.kit.side = THREE.FrontSide; bases.kitL = matFor({INST: 1, ATLAS: 1, TEX: 1, LITE: 1}, {uKit: {value: new THREE.Vector4()}}); bases.kitL.side = THREE.FrontSide;   /* lưới Meshy kín → chỉ vẽ mặt trước */ const imp = new THREE.ShaderMaterial({uniforms: {...U}, vertexShader: IVS, fragmentShader: IFS, side: THREE.DoubleSide, toneMapped: false});
    const names = Object.keys(kj.models).filter(m => kitI[m] || kitF[m] || Object.values(strands).some(g => g.src === m)), T = {}; await Promise.all(names.flatMap(m => [0, 1, 'n', 'i', 'j'].map(async l => { T[m + l] = await loadK(m + '_' + l, l === 0 ? 4 : l === 'n' || l === 1 ? 2 : 1); }))); kl.dispose(); dec.src = new Uint8Array(kbin);
    const instBuf = (g, cap) => { const A = new Float32Array(cap * 12), B0 = new THREE.InstancedInterleavedBuffer(A, 12); B0.setUsage(THREE.DynamicDrawUsage); ['i0', 'i1', 'i2'].forEach((q, j) => g.setAttribute(q, new THREE.InterleavedBufferAttribute(B0, 4, j * 4))); g.instanceCount = 0; return {A, B0}; };
    for (const m of names) for (const [src, KC, isF] of [[kitI, 22, 0], [kitF, 160, 1]]) { const X0 = src[m]; if (!X0) continue; const M = kj.models[m], n = X0.length / 12, by = {}; for (let i = 0; i < n; i++) { const key = Math.floor(X0[i * 12 + 3] / KC) + '_' + Math.floor(X0[i * 12 + 7] / KC); (by[key] || (by[key] = [])).push(i); } const X = new Float32Array(X0.length), cs = []; let w = 0, hm = 0;
      for (const key in by) { const L = by[key], r = {s: w, n: L.length, c: new THREE.Vector3(), r: 0, lod: -1}, mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9]; let sc = 0; for (const i of L) { for (let q = 0; q < 12; q++) X[w * 12 + q] = X0[i * 12 + q]; for (let q = 0; q < 3; q++) { const v = X[w * 12 + q * 4 + 3]; mn[q] = Math.min(mn[q], v); mx[q] = Math.max(mx[q], v); } sc = Math.max(sc, X[w * 12 + 10]); w++; } r.c.set((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, (mn[2] + mx[2]) / 2 + sc / 2); r.r = Math.hypot(mx[0] - mn[0], mx[1] - mn[1], mx[2] - mn[2]) / 2 + sc * Math.hypot(M.ext[0], M.ext[1], 1) / 2; hm = Math.max(hm, sc); cs.push(r); }
      const set = {n: 'KIT ' + m + (isF ? ' xa' : ''), X, cs, far: false, size: hm, fine: /^(wreath|bow|drop)$/.test(m), th: isF ? [-1, -1] : m === 'bough' ? [24, 120] : /^spruce/.test(m) ? [30, 170] : hm > 9 ? [hm * 4.5, hm * 22] : [hm * 5, hm * 24], hideD: isF || m === 'bough' ? 1e5 : hm * 300 + 60, lods: []}, kit = i => ({value: new THREE.Vector4(i, M.win, M.em, M.snow)});
      M.lods.forEach((L, i) => { if (isF) { set.lods.push(null); return; } const g = geoOf(L, false, true), cap = n, b = instBuf(g, cap), mt = (i && hm > 9 ? bases.kitL : bases.kit).clone(); mt.uniforms = {...bases.kit.uniforms, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}, uAtlas: {value: T[m + i]}, uAtlasE: {value: T[m + 'n']}, uKit: kit(i ? 0 : 1)}; setU(mt, L); const o = add(g, mt); o.name = set.n + ' LOD' + i; o.visible = false; o.renderOrder = -4 + i; set.lods.push({o, g, ...b, cap, t: L.t}); });
      { const g = new THREE.InstancedBufferGeometry(); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('position2', new THREE.BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); const b = instBuf(g, n), mt = imp.clone(); mt.uniforms = {...U, uAtlas: {value: T[m + 'i']}, uAtlasE: {value: T[m + 'j']}, uKit: kit(0), uH: {value: new THREE.Vector2(...M.imp)}}; const o = add(g, mt); o.name = set.n + ' tấm xa'; o.visible = false; o.renderOrder = isF ? 1 : -1; set.lods.push({o, g, ...b, cap: n, t: 2}); }
      sets.push(set); await yieldUi(); }
    // dây lá: mỗi kiểu treo một lưới liền × 3 mức, tất cả là lưới thật (không tấm xa)
    for (const key in strands) { const G = strands[key], M = kj.models[G.src], X = new Float32Array(G.X), n = X.length / 12, set = {n: 'DÂY LÁ ' + key, X, cs: [], far: false, size: G.D, strand: 1, th: [G.D * 26, G.D * 80], hideD: 1e5, lods: []}; let rr = 0;
      M.lods.forEach((L, i) => { const raw = dec(L.v), B = bendStrand({i16: new Int16Array(raw.buffer), idx: new Uint32Array(dec(L.i, true).buffer), c: L.c, s: L.s}, G.src, G), g = new THREE.InstancedBufferGeometry(); rr = B.r; g.setAttribute('pm', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int16Array(B.V.buffer), 8), 4, 0, true)); g.setAttribute('nm', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Int8Array(B.V.buffer), 16), 4, 8, true)); g.setAttribute('auv', new THREE.InterleavedBufferAttribute(new THREE.InterleavedBuffer(new Uint16Array(B.V.buffer), 8), 2, 6, true)); g.setIndex(new THREE.BufferAttribute(B.I, 1));
        const b = instBuf(g, n), mt = bases.kit.clone(), l = Math.min(i, 1); mt.uniforms = {...bases.kit.uniforms, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}, uAtlas: {value: T[G.src + l]}, uAtlasE: {value: T[G.src + 'n']}, uKit: {value: new THREE.Vector4(i ? 0 : 1, M.win, M.em, M.snow)}}; setU(mt, B); const o = add(g, mt); o.name = set.n + ' LOD' + i; o.visible = false; o.renderOrder = -4 + i; set.lods.push({o, g, ...b, cap: n, t: B.t}); });
      for (let i = 0; i < n; i++) set.cs.push({s: i, n: 1, c: new THREE.Vector3(X[i * 12 + 3], X[i * 12 + 7], X[i * 12 + 11] + (G.kind === 'fence' ? .8 : G.kind === 'gate' ? 8.9 : 7.1 * G.sz)), r: rr, lod: -1}); sets.push(set); await yieldUi(); }
    dec.src = u8; }
  // ---- R3-02: núi = một mặt cao độ đều (tools/noel/r3/terrain_grid.py) thay cho hai lớp lưới chồng nhau
  { const {x0, y0, d, nx, ny, h} = TG, P = new Float32Array(nx * ny * 4), N = new Float32Array(nx * ny * 4), I = [], mt = jb.materials.findIndex(m => m.n === 'Terrain.AlpineHeather'), ms = jb.materials.findIndex(m => m.n === 'Snow.Drift'); const at = (i, j) => h[Math.max(0, Math.min(ny - 1, j)) * nx + Math.max(0, Math.min(nx - 1, i))] / 10;
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const k = (j * nx + i) * 4, z = at(i, j), gx = at(i - 1, j) - at(i + 1, j), gy = at(i, j - 1) - at(i, j + 1), l = Math.hypot(gx, gy, 2 * d); P[k] = x0 + i * d; P[k + 1] = y0 + j * d; P[k + 2] = z < .05 ? -.6 : z; N[k] = gx / l; N[k + 1] = gy / l; N[k + 2] = 2 * d / l; N[k + 3] = z > 45 ? mt : ms; if (i < nx - 1 && j < ny - 1) { const X = P[k], Y = P[k + 1]; if (X > -1100 && X + d < 1100 && Y > -160 && Y + d < 4140) continue; const q = j * nx + i, dg = Math.abs(at(i, j) - at(i + 1, j + 1)) < Math.abs(at(i + 1, j) - at(i, j + 1)); dg ? I.push(q, q + 1, q + nx + 1, q, q + nx + 1, q + nx) : I.push(q, q + 1, q + nx, q + 1, q + nx + 1, q + nx); } }
    const g = new THREE.InstancedBufferGeometry(); g.setAttribute('pm', new THREE.BufferAttribute(P, 4)); g.setAttribute('nm', new THREE.BufferAttribute(N, 4)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(I), 1)); g.instanceCount = 1; const m = bigMat.clone(); m.uniforms = {...U, uObj: {value: new THREE.Matrix4()}, uC0: {value: new THREE.Vector3()}, uS0: {value: 1}}; const o = add(g, m); o.name = 'NOEL_TERRAIN'; }
  // ---- R3-01B: hạ tầng phố dựng riêng cho vùng máy quay thấy (mặt tuyết có khối, bờ tuyết, bó vỉa, kè + lan can, lối cửa, hàng rào, đồ sân) — tools/noel/r3/street_gen.py
  const street = []; dec.src = s8; for (const c of sj.chunks) { const g = geoOf(c, false); g.instanceCount = 1; const o = add(g, mk(bases.street || (bases.street = matFor({})), c)); o.name = 'STREET ' + c.n; street.push({o, box: new THREE.Box3(new THREE.Vector3(...c.box.slice(0, 3)), new THREE.Vector3(...c.box.slice(3))), far: c.land ? 300 : 260, t: c.t}); }
  const bulbs = new Float32Array(dec(sj.bulbs).buffer); dec.src = u8;
  // ---- điểm đèn vàng trên các cây thông (18 788 điểm; phần của cây Royal đi theo uRoy)
  { const P = new Float32Array(dec(jb.points).buffer), n = jb.points[2]; for (const rf of [0, 1]) { const q = []; for (let i = 0; i < n; i++) if ((P[i * 4 + 3] > .5 ? 1 : 0) === rf) q.push(P[i * 4], P[i * 4 + 1], P[i * 4 + 2]); if (!rf) { for (let i = 0; i < bulbs.length; i += 4) q.push(bulbs[i], bulbs[i + 1], bulbs[i + 2]); for (const v of gBulbs) q.push(v); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(q), 3));
    const m = new THREE.ShaderMaterial({uniforms: {...U, uRoy: rf ? roy : {value: new THREE.Vector4(1e4, .85, 0, 1)}, uPx: hero.px || (hero.px = {value: 900})}, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `uniform vec4 uRoy;uniform float uTime,uPx;uniform vec3 uCam;varying vec3 vC;void main(){vec3 p=position;float on=smoothstep(uRoy.x+1.6,uRoy.x-1.6,p.z)*uRoy.y,h=fract(sin(dot(p.xy,vec2(12.99,78.23)))*4375.5);float tw=.72+.28*sin(uTime*(1.6+h*2.)+h*40.);if(uRoy.x<9000.&&p.z<43.){vec2 ra=p.xy-vec2(-35.57,3815.);p.xy+=ra*.15*smoothstep(43.5,34.,p.z);}vec3 d=uCam-p;float l=length(d);p+=d/l*(uRoy.x<9000.?.30+.075*length(p.xy-vec2(-35.57,3815.)):.35);vec4 mv=modelViewMatrix*vec4(p,1.);float s=mix(.10,uRoy.w>1.5?.46:.21,on)*uPx/max(-mv.z,1.);float k=min(1.,s/1.6);if(uRoy.w>1.5)k=max(k,.8*on);gl_PointSize=clamp(s,1.6,22.);
        vec3 w=mix(vec3(1.,.62,.24),.45+.55*cos(6.283*(vec3(.02,.36,.70)+h)),uRoy.z*.55);vC=w*mix(.10,(uRoy.w>1.5?2.3:1.25)*tw,on)*k*k*exp(-l*.00016);gl_Position=projectionMatrix*mv;}`,
      fragmentShader: 'varying vec3 vC;void main(){float r=length(gl_PointCoord-.5)*2.;if(r>1.)discard;float a=pow(1.-r,2.2)+.55*smoothstep(.42,.0,r);gl_FragColor=vec4(vC*a,1.);}'});
    const o = new THREE.Points(g, m); o.frustumCulled = false; o.name = rf ? 'ROYAL lights' : 'TREE lights'; o.renderOrder = 5; root.add(o); if (rf) hero.parts.push(o); } }
  // ---- quầng ấm quanh cây Royal khi lên đèn (một tấm quay về máy, không phải đèn)
  { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,196,110,.85)'); g.addColorStop(.35, 'rgba(255,160,72,.34)'); g.addColorStop(.7, 'rgba(255,130,60,.08)'); g.addColorStop(1, 'rgba(255,120,50,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const m = new THREE.Sprite(new THREE.SpriteMaterial({map: new THREE.CanvasTexture(c), blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, depthTest: true, toneMapped: false, opacity: 0})); m.position.set(-35.6, 3815, 25); m.scale.set(64, 78, 1); m.renderOrder = 4; m.name = 'ROYAL_HALO'; root.add(m); hero.halo = m; }
  // ---- bầu trời: gradient của World "December • blue hour" + sao
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false, depthTest: true, toneMapped: false, vertexShader: 'varying vec3 vD;void main(){vD=position;vec4 p=projectionMatrix*vec4(mat3(modelViewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader: `precision highp float;\n#include <common>\n${COMMON}\nvarying vec3 vD;void main(){vec3 d=normalize(vD);vec3 c=skyCol(d);vec2 q=vec2(atan(d.y,d.x)*160.,asin(clamp(d.z,-1.,1.))*160.);vec2 i=floor(q);float s=0.;for(int a=0;a<2;a++){vec2 j=i+float(a)*vec2(37.,11.);float h=h12(j);if(h>.955){vec2 o=vec2(h12(j+3.),h12(j+9.))*.7+.15;float r=length((fract(q)-o)*vec2(cos(asin(clamp(d.z,-1.,1.))),1.));float m=(h-.955)/.045;s+=smoothstep(.16+.10*m,.0,r)*(.25+1.3*m*m)*(.75+.25*sin(uTime*(1.+m*2.)+h*90.));}}vec3 au=aurAt(d);c+=vec3(.75,.85,1.)*s*smoothstep(.03,.25,d.z)*(1.-.45*min(max(au.g,au.r),1.));c+=au;
      float mo=dot(d,uMoonD);c+=vec3(1.5,1.6,1.75)*smoothstep(.99955,.99972,mo);gl_FragColor=vec4(c,1.);}`}));
  sky.frustumCulled = false; sky.renderOrder = 3; sky.name = 'NOEL_SKY'; root.add(sky);

  // ---- ĐẠO CỤ THEO CẢNH: thêm bản sao của ĐÚNG lưới thành phố (cột đèn, vòng thông, gian chợ…) ở chỗ mình đặt. Đứng yên suốt chuyến (không hiện / tắt theo cảnh → không giật hình)
  const byName = {}; sets.forEach(S => { byName[S.n] = S; }); const dressed = [];
  /** list = [[x, y, z, yaw, sx, sy?, sz?], …] (B, rad). Trả mesh | null */
  function addProps(name, list) { const S = byName[name]; if ((GARLAND[name] && GARLAND[name].drop === 'all') || jb.assets.some(a => a.n === name && kj.map[a.id])) return null;   // đã gộp ở trên
    if (!S || !list.length) { console.warn('[noel] thiếu lưới đạo cụ', name); return null; } const L0 = S.lods[0], g = new THREE.InstancedBufferGeometry(); g.setIndex(L0.g.index); for (const k of ['pm', 'nm', 'auv']) if (L0.g.attributes[k]) g.setAttribute(k, L0.g.attributes[k]);
    const A = new Float32Array(list.length * 12); list.forEach((q, i) => { const [x, y, z, yw = 0, sx = 1, sy = sx, sz = sx, tilt = 0] = q, c = Math.cos(yw), s = Math.sin(yw), ct = Math.cos(tilt), st = Math.sin(tilt); A.set([c * sx, -s * sy * ct, s * sz * st, x, s * sx, c * sy * ct, -c * sz * st, y, 0, sy * st, sz * ct, z], i * 12); }); const B0 = new THREE.InstancedInterleavedBuffer(A, 12); ['i0', 'i1', 'i2'].forEach((q, j) => g.setAttribute(q, new THREE.InterleavedBufferAttribute(B0, 4, j * 4))); g.instanceCount = list.length;
    const o = add(g, mk(bases.near0, {c: L0.o.material.uniforms.uC0.value.toArray(), s: L0.o.material.uniforms.uS0.value})); o.name = 'DRESS ' + name; let y0 = 1e9, y1 = -1e9; list.forEach(q => { y0 = Math.min(y0, q[1]); y1 = Math.max(y1, q[1]); }); dressed.push({o, y0, y1}); return o; }

  const aur = makeAurora(renderer); aur.fill();
  const O = new THREE.Vector3(), fr = new THREE.Frustum(), pv = new THREE.Matrix4(), sp = new THREE.Sphere(), camB = new THREE.Vector3(), inv = new THREE.Matrix4(); let acc = 9, stats = {tris: 0, calls: 0, inst: 0}; const q = {k: 1, far: 9000};
  const fill = (S, cnt, same) => S.lods.forEach((L, l) => { if (!L) return; L.o.visible = cnt[l] > 0; if (cnt[l]) { stats.calls++; stats.inst += cnt[l]; stats.tris += L.t * cnt[l]; } if (same) return; let w = 0; for (const c of S.cs) if (c.nl === l) { L.A.set(S.X.subarray(c.s * 12, (c.s + c.n) * 12), w * 12); w += c.n; } L.g.instanceCount = w; if (w) { L.B0.clearUpdateRanges(); L.B0.addUpdateRange(0, w * 12); L.B0.needsUpdate = true; } });
  const W = {root, hero, sets, U, addProps, dressed, street, aur, names: Object.keys(byName), stats, q, origin: O, sky, plans: null, pl: null, sl: -1, track: null,
    /** đặt điểm Blender (x,y,z) làm gốc cảnh three + bù `at` (toạ độ cảnh) */
    setOrigin(v, at, keep) { O.copy(v); root.position.set(-v.x + (at ? at.x : 0), -v.z + (at ? at.y : 0), v.y + (at ? at.z : 0)); root.updateMatrixWorld(true); if (!keep) acc = 9; },
    toScene(v, o = new THREE.Vector3()) { return o.set(v.x + root.position.x, v.z + root.position.y, -v.y + root.position.z); },
    toCity(v, o = new THREE.Vector3()) { return o.set(v.x - root.position.x, -(v.z - root.position.z), v.y - root.position.y); },
    /** R3-15b LOD THEO CẢNH QUAY. Máy quay chạy trên đường đã biết (cam-track.json) nên mức lưới của từng cụm được chốt MỘT LẦN cho cả cảnh theo lúc nó to nhất trong khung;
     *  chỉ đổi mức đúng ở vết cắt. px = chiều cao vật trên màn 1080 → gần và trung cảnh luôn là lưới thật, tấm xa chỉ dùng cho vật rất nhỏ. Cụm nào vào khung lúc nào cũng biết trước → bật sớm, không hiện muộn ở mép. */
    async plan(track, aspect = 1.78, yieldFn = null) {
      const T0 = performance.now(), k = q.k, BUD = 9.5e6 * k * k, plans = {}, cells = []; sets.forEach((S, si) => { S.ci = cells.length; S.cs.forEach(c => cells.push(c)); }); const NC = cells.length, st = street.length, rep = [];
      const asp = Math.max(1.6, Math.min(2.6, aspect)) * 1.06;
      for (const G of track) { const n = G.s.length / 8, px = new Float32Array(NC), a0 = new Float32Array(NC).fill(1e9), a1 = new Float32Array(NC).fill(-1e9), s0 = new Float32Array(st).fill(1e9), s1 = new Float32Array(st).fill(-1e9);
        for (let i = 0; i < n; i++) { const o = i * 8, [t, x, y, z, dx, dy, dz, fov] = G.s.slice(o, o + 8), hl = Math.hypot(dx, dy) || 1e-6, rx = dy / hl, ry = -dx / hl, ux = -dz * dx / hl, uy = -dz * dy / hl, uz = hl, tv = Math.tan(fov * Math.PI / 360) * 1.05, th = tv * asp, cv = Math.sqrt(1 + tv * tv), ch = Math.sqrt(1 + th * th), ppr = 540 / Math.tan(fov * Math.PI / 360);
          const see = (cx, cy, cz, r) => { const vx = cx - x, vy = cy - y, vz = cz - z, f = vx * dx + vy * dy + vz * dz; if (f < -r) return -1; const h = Math.abs(vx * rx + vy * ry), v = Math.abs(vx * ux + vy * uy + vz * uz); if (h - f * th > r * ch || v - f * tv > r * cv) return -1; return Math.max(1.5, Math.sqrt(vx * vx + vy * vy + vz * vz) - r); };
          for (const S of sets) for (let j = 0, id = S.ci; j < S.cs.length; j++, id++) { const c = S.cs[j].c, d = see(c.x, c.y, c.z, S.cs[j].r + 1.5); if (d < 0) continue; const p = S.size * ppr / d; if (p > px[id]) px[id] = p; if (t - .13 < a0[id]) a0[id] = t - .13; if (t + .13 > a1[id]) a1[id] = t + .13; }
          for (let j = 0; j < st; j++) { const b = street[j].box, d = b.distanceToPoint(camB.set(x, y, z)); if (d * tv / .4663 > street[j].far * 1.5 * Math.min(1, k + .2)) continue; const r = b.max.distanceTo(b.min) / 2 + 1; if (see((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2, r) < 0) continue; if (t < s0[j]) s0[j] = t; if (t > s1[j]) s1[j] = t; } }
        const lv = new Int8Array(NC).fill(-1); let tri = 0, base = 0, m = 1; for (let j = 0; j < st; j++) if (s1[j] > -1e8) base += street[j].t;
        for (let it = 0; it < 24; it++) { tri = base; for (const S of sets) { const L = S.lods.length, imp = !!S.th, P0 = (S.strand ? 62 : 300) * m, P1 = (S.strand ? 17 : S.fine ? 13 : imp ? 46 : 34) * m; for (let j = 0, id = S.ci; j < S.cs.length; j++, id++) { const p = px[id]; let l = -1; if (p > (S.strand ? .9 : S.hideD > 9e4 || S.far ? 0 : 5) && p > 0) { l = S.th && S.th[0] < 0 ? 2 : L === 1 ? 0 : p > P0 ? 0 : p > P1 ? 1 : 2; if (l >= L) l = L - 1; const q0 = S.lods[l]; if (q0) tri += (q0.t || 0) * S.cs[j].n; } lv[id] = l; } } if (tri < BUD) break; m *= 1.13; }
        let wi = 0; for (const S of sets) if (S.th && !S.strand) for (let j = 0, id = S.ci; j < S.cs.length; j++, id++) if (lv[id] === 2 && S.th[0] >= 0 && px[id] > wi) wi = px[id];
        rep.push([G.ids[0], +(tri / 1e6).toFixed(1), +m.toFixed(2), Math.round(wi)]); const pl = {lv, a0, a1, s0, s1, t0: G.s[0]}; for (const id of G.ids) plans[id] = pl; if (yieldFn) await yieldFn(); }
      W.plans = plans; W.planRep = rep; W.planMs = Math.round(performance.now() - T0); acc = 9; return rep;
    },
    update(cam, dt, cut, shot, t) {
      U.uTime.value += dt; aur.step(dt); W.toCity(cam.position, camB); U.uCam.value.copy(camB); hero.px.value = (renderer ? renderer.domElement.height : 900) / (2 * Math.tan(cam.fov * Math.PI / 360));
      const pl = W.plans && W.plans[shot]; if (pl) { const sl = Math.floor(t / .5); if (pl === W.pl && sl === W.sl && acc < 9) return; if (pl !== W.pl || acc >= 9) W.force = 1; W.pl = pl; W.sl = sl; acc = 0; for (const d of dressed) d.o.visible = camB.y > d.y0 - 620 && camB.y < d.y1 + 620;
        const A = sl * .5 - .35, B = sl * .5 + 1.15; stats.tris = stats.calls = stats.inst = 0; street.forEach((S, j) => { S.o.visible = pl.s0[j] <= B && pl.s1[j] >= A; if (S.o.visible) { stats.calls++; stats.tris += S.t; } });
        for (const S of sets) { const cnt = [0, 0, 0]; let h = 0; for (let j = 0, id = S.ci; j < S.cs.length; j++, id++) { const c = S.cs[j], l = pl.lv[id] >= 0 && pl.a0[id] <= B && pl.a1[id] >= A ? pl.lv[id] : -1; if (c.nl !== l) h = 1; c.nl = l; if (l >= 0) cnt[l] += c.n; } fill(S, cnt, !h && S.key === 'p'); S.key = 'p'; } return; }
      W.pl = null; acc += dt; if (acc < .12 && !cut) return; acc = 0; for (const d of dressed) d.o.visible = camB.y > d.y0 - 420 && camB.y < d.y1 + 420;
      cam.updateMatrixWorld(true); inv.copy(cam.matrixWorld).invert(); pv.multiplyMatrices(cam.projectionMatrix, inv).multiply(root.matrixWorld); fr.setFromProjectionMatrix(pv);
      const z = Math.tan(cam.fov * Math.PI / 360) / .4663 / q.k; stats.tris = stats.calls = stats.inst = 0;
      for (const S of street) { const d = S.box.distanceToPoint(camB) * z; S.o.visible = d < S.far && fr.intersectsBox(S.box); if (S.o.visible) { stats.calls++; stats.tris += S.t; } }
      for (const S of sets) { const cnt = [0, 0, 0], sg = []; const hide = S.far ? q.far : S.hideD ? Math.min(q.far, S.hideD * q.k) : Math.min(q.far, S.size * 210 * q.k + 60);
        for (const c of S.cs) { const d = Math.max(0, camB.distanceTo(c.c) - c.r), dz = d * z; sp.center.copy(c.c); sp.radius = c.r + 6; let l = -1;
          if (dz < hide && (d < 30 || fr.intersectsSphere(sp))) { l = S.lods.length === 1 ? 0 : S.th ? (dz < S.th[0] ? 0 : dz < S.th[1] ? 1 : 2) : dz < 62 + S.size * 4 ? 0 : dz < 250 + S.size * 10 ? 1 : 2; if (l >= S.lods.length) l = S.lods.length - 1; cnt[l] += c.n; } sg.push(l); c.nl = l; }
        const key = sg.join(''); fill(S, cnt, key === S.key); S.key = key; }
    },
    dispose() { aur.dispose(); root.removeFromParent(); root.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); [lm, ab, ae, ...kitTex].forEach(t => t.dispose()); }};
  W.track = await trk; onP(1); return W;
}
