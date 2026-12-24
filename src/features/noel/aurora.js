// CỰC QUANG của thành phố Noel. Dựng như thật: các màn sáng là BỀ MẶT CONG THẲNG ĐỨNG ở độ cao 95–300 km, mắt nhìn xuyên qua và cộng dồn ánh sáng theo độ cao
// → mép dưới sắc, tia dọc tự chụm về đỉnh trời theo phối cảnh, chỗ màn gấp khúc nhìn dọc thì tự sáng lên. Màu theo độ cao: viền hồng mảnh (nitơ) → lục 557,7 nm → tím đỏ 630 nm.
// Vẽ vào một ảnh toàn cảnh nhỏ (phương vị × độ cao), mỗi khung chỉ vẽ lại 1/4 và hoà dần với khung trước → rẻ, không hạt. Bầu trời, mặt nước và ánh hắt lên tuyết cùng đọc một ảnh này.
import * as THREE from 'three';
const W = 1024, H = 256, N = 4;
export const AUR = {uAur: {value: null}, uAurK: {value: 1}, uAurA: {value: new THREE.Vector3()}};
/** d: hướng nhìn (Z lên). v = căn của góc cao → dồn điểm ảnh về phía chân trời */
export const AURFN = `uniform sampler2D uAur;uniform float uAurK;uniform vec3 uAurA;
vec3 aurAt(vec3 d){float e=asin(clamp(d.z,0.,1.))/1.5707963;return texture2D(uAur,vec2(atan(d.y,d.x)/6.2831853,sqrt(e))).rgb*uAurK*smoothstep(.02,.16,d.z);}`;
const FS = `precision highp float;varying vec2 vU;uniform float uT,uSeed,uMix;
float h12(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*f*(f*(f*6.-15.)+10.);return mix(mix(h12(i),h12(i+vec2(1,0)),f.x),mix(h12(i+vec2(0,1)),h12(i+vec2(1,1)),f.x),f.y);}
void main(){float az=vU.x*6.2831853,el=vU.y*vU.y*1.5707963;vec3 d=vec3(cos(az)*cos(el),sin(az)*cos(el),sin(el));float iz=1./max(d.z,.035);vec3 S=vec3(0.);float j=fract(h12(gl_FragCoord.xy)+uSeed),h=.94;
  for(int i=0;i<44;i++){float dh=.016+.0021*float(i);float z=h+dh*j;h+=dh;vec2 p=d.xy*iz*z;float R=length(p);if(R>26.)continue;
    // gấp khúc: lượn lớn → nếp vừa → xoắn nhỏ, mỗi tầng trôi một tốc độ
    float a=p.x+(vn(p*.21+vec2(3.1,uT*.006))-.5)*5.;float w=(vn(vec2(p.x*.19-uT*.010,p.y*.10+7.))-.5)*6.4+(vn(vec2(a*.62+uT*.021,p.y*.30+2.))-.5)*2.1+(vn(vec2(a*1.9-uT*.040,p.y*.8+11.))-.5)*.55;float s=p.y+w;
    float act=.16+.84*smoothstep(.18,.80,vn(vec2(a*.17+uT*.008,4.7))),ac2=.08+.92*smoothstep(.22,.86,vn(vec2(a*.21-uT*.011,19.2)));
    // tia dọc: bó to × sợi mảnh, chạy chậm dọc theo màn
    float r1=vn(vec2(a*1.9+uT*.05,s*.4)),r2=vn(vec2(a*7.5-uT*.08,uT*.05)),r3=vn(vec2(a*19.+uT*.12,uT*.07)),ry=.16+1.1*r1*(.30+.70*r2*r2*1.5)*(.62+.38*r3);
    float wd=.060+.05*vn(vec2(a*.8,uT*.02));vec4 q=(s-vec4(3.4,5.3,10.2,-4.6))/vec4(wd,wd*1.5,wd*2.4,wd*1.6);vec4 g=exp(-q*q);
    // phần mờ toả sau màn (cực quang khuếch tán): không tia, rất nhạt
    float df=exp(-pow((s-4.6)/1.5,2.))*.030*act;
    float cur=g.x*act+g.y*ac2*.75+g.z*.55*act+g.w*.32*ac2;
    float b=z-(1.+.035*(vn(vec2(a*1.3,8.))-.5)),tall=.10+.24*min(ry,1.);                       // mép dưới sắc, ngọn tan dần, tia mạnh thì vươn cao hơn
    float pr=smoothstep(-.012,.018,b)*exp(-max(b,0.)/tall);
    float I=(cur*ry*pr+df*smoothstep(-.05,.12,b)*exp(-max(b,0.)/.35))*dh*min(iz,9.);
    vec3 c=mix(vec3(.13,1.,.42),vec3(.10,.72,.52),smoothstep(.10,.30,b));c=mix(c,vec3(.46,.20,.78),smoothstep(.24,.62,b));c=mix(c,vec3(.62,.13,.34),smoothstep(.70,1.3,b));c=mix(vec3(.95,.30,.62),c,smoothstep(-.012,.030,b));
    S+=c*I;}
  S*=4.2;S=S/(1.+.55*max(S.r,max(S.g,S.b)));gl_FragColor=vec4(S,uMix);}`;
export function makeAurora(renderer) {
  const rt = new THREE.WebGLRenderTarget(W, H, {type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false, generateMipmaps: false}); rt.texture.wrapS = THREE.RepeatWrapping; rt.texture.colorSpace = THREE.NoColorSpace; rt.scissorTest = true;
  const m = new THREE.ShaderMaterial({uniforms: {uT: {value: 40}, uSeed: {value: 0}, uMix: {value: 1}}, vertexShader: 'varying vec2 vU;void main(){vU=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: FS, depthTest: false, depthWrite: false, transparent: true, toneMapped: false}), g = new THREE.PlaneGeometry(2, 2), o = new THREE.Mesh(g, m), S = new THREE.Scene(), C = new THREE.Camera(); o.frustumCulled = false; S.add(o); AUR.uAur.value = rt.texture; let k = 0, n = 0;
  const strip = mix => { const old = renderer.getRenderTarget(), ac = renderer.autoClear; rt.scissor.set(k * W / N, 0, W / N, H); m.uniforms.uSeed.value = (n * .61803) % 1; m.uniforms.uMix.value = mix; renderer.autoClear = false; renderer.setRenderTarget(rt); renderer.render(S, C); renderer.setRenderTarget(old); renderer.autoClear = ac; if (++k === N) { k = 0; n++; } };
  return {rt, m, step(dt) { const t = m.uniforms.uT.value += dt; const p = .82 + .18 * Math.sin(t * .11) * Math.sin(t * .047 + 1); AUR.uAurA.value.set(.0035, .0165, .0100).multiplyScalar(AUR.uAurK.value * p); strip(n < 1 ? 1 : .22); },
    fill() { for (let i = 0; i < N * 9; i++) strip(n < 1 ? 1 : 1 / (n + 1)); }, dispose() { rt.dispose(); g.dispose(); m.dispose(); AUR.uAur.value = null; }};
}
