// Hậu kỳ anime cho photobooth (1 pass, sau bloom, trước OutputPass — làm trên giá trị tuyến tính):
//  - dải chuyển sáng-tối (gradient ramp): vùng tối ngả tím-hồng, vùng sáng ngả ấm, không đổi độ sáng trung tính
//  - ánh sáng dạng mask: quầng sáng mềm từ góc trên + vài vệt nắng chéo, hoà kiểu screen (không cháy vùng đã sáng)
//  - motion blur khi camera dời / zoom: nhoè theo hướng chuyển động thật của từng pixel (nhân vật tự cử động thì không blur)
import * as THREE from 'three';
import {Pass, FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const FRAG = `
uniform sampler2D tDiffuse, tPrev, tSoft; uniform float uSoftK;
uniform mat3 uMBA; uniform float uMBOn, uFx, uTr; uniform float uMB, uRamp, uLeak, uVig, uAspect, uHasPrev, uLow; uniform vec3 uLowC;
uniform vec3 uShT, uHiT, uMidT, uLeakC; uniform float uMidK;
uniform vec2 uLeakP, uBeamDir;
varying vec2 vUv;
float lum( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
vec3 sampleMB() {
  // motion blur của camera (dời / zoom): mỗi pixel nhoè dọc đường nó vừa đi trên màn hình trong 1 khung (không dùng khung cũ → không bóng ma)
  if ( uMBOn < 0.5 && uTr < 0.002 ) return texture2D( tDiffuse, vUv ).rgb;
  vec2 p = vUv * 2.0 - 1.0, pp = uMBOn > 0.5 ? ( uMBA * vec3( p, 1.0 ) ).xy : p;
  vec2 v = ( p - pp ) * 0.5;   // đơn vị uv
  v += ( vUv - 0.5 ) * uTr * 0.045;   // chuyển cảnh: nhoè toả từ tâm
  float L = length( v ); if ( L > 0.08 ) v *= 0.08 / L;
  vec3 acc = vec3( 0.0 ); float w = 0.0;
  for ( int i = 0; i < 9; i++ ) { float t = float( i ) / 8.0 - 0.5; float k = 1.0 - abs( t ) * 0.6; acc += texture2D( tDiffuse, vUv + v * t ).rgb * k; w += k; }
  return acc / w;
}
void main() {
  vec3 c = sampleMB();
  { float l0 = lum( c ); c += c * uTr * 0.55 * smoothstep( 0.25, 1.0, l0 ); }   // chuyển cảnh: vùng sáng loé nhẹ (glow theo màu, không trắng)
  // grade: midtone theo màu môi trường, highlight / shadow chỉ ám rất nhẹ; giữ nguyên độ sáng (không đục, không bẩn)
  float l = lum( c ), v = pow( max( l, 0.0 ), 0.4545 );
  float s = 1.0 - smoothstep( 0.04, 0.34, v ), h = smoothstep( 0.62, 0.95, v ), m = clamp( 1.0 - s - h, 0.0, 1.0 );
  vec3 tone = mix( vec3( 1.0 ), uShT, s * 0.4 ) * mix( vec3( 1.0 ), uHiT, h * 0.4 ) * mix( vec3( 1.0 ), uMidT, m * uMidK );
  tone /= max( 1e-3, lum( tone ) );
  c *= mix( vec3( 1.0 ), tone, uRamp * uFx );
  // soft bloom kiểu anime: quầng mềm rộng của vùng sáng, rõ ở nửa trên, nhẹ ở dưới; cộng theo màu (không loá trắng)
  { vec3 b = texture2D( tSoft, vUv ).rgb; c += b * uSoftK * uFx * mix( 0.3, 1.0, smoothstep( 0.3, 0.95, vUv.y ) ) / ( 1.0 + lum( c ) * 0.6 ); }
  // nửa dưới khung tối dần nhẹ (ngả màu, không đen) → chiều sâu, điện ảnh
  c *= mix( vec3( 1.0 ), uLowC, uFx * uLow * smoothstep( 0.62, 0.0, vUv.y ) );
  // ánh sáng mask: quầng + vệt chéo, suy giảm theo khoảng cách tới nguồn
  vec2 p = vUv - uLeakP; p.x *= uAspect;
  float r2 = dot( p, p ), glow = exp( -r2 * 2.6 );
  float d = dot( vec2( vUv.x * uAspect, vUv.y ), uBeamDir );
  float beam = pow( max( 0.0, sin( d * 8.0 + 1.1 ) ), 8.0 ) * 0.7 + pow( max( 0.0, sin( d * 13.0 + 2.3 ) ), 14.0 ) * 0.45;
  float lk = uFx * uLeak * ( glow * 0.6 + beam * exp( -r2 * 1.8 ) * 0.28 );
  c += c * uLeakC * lk * smoothstep( 0.35, 0.9, vUv.y );   // sáng thêm theo chính màu (không phủ trắng sữa), chỉ nửa trên
  // vignette nhẹ
  vec2 q = vUv - 0.5; q.x *= uAspect * 0.75;
  c *= 1.0 - uFx * uVig * smoothstep( 0.18, 0.75, dot( q, q ) * 2.0 ) * ( 0.55 + 0.45 * smoothstep( 0.7, 0.0, vUv.y ) );   // vignette nhẹ, đậm hơn ở nửa dưới
  gl_FragColor = vec4( c, 1.0 );
}`;

export class AnimePass extends Pass {
  constructor() {
    super();
    this.uniforms = {
      tDiffuse: {value: null}, tPrev: {value: null}, uHasPrev: {value: 0},
      uMB: {value: 0}, uMBOn: {value: 0}, uFx: {value: 1}, uTr: {value: 0}, tSoft: {value: null}, uSoftK: {value: 0.45}, uMBA: {value: new THREE.Matrix3()}, uRamp: {value: 1}, uLow: {value: 0.34}, uLowC: {value: new THREE.Vector3(0.66, 0.64, 0.74)}, uLeak: {value: 0.22}, uVig: {value: 0.18}, uAspect: {value: 16 / 9},
      uShT: {value: new THREE.Vector3(0.95, 0.96, 1.06)},   // tối: lạnh rất nhẹ
      uHiT: {value: new THREE.Vector3(1.02, 1.0, 0.97)},    // sáng: gần trung tính
      uMidT: {value: new THREE.Vector3(1, 1, 1)}, uMidK: {value: 0.22},   // midtone: màu môi trường (studio đặt theo rèm / map)
      uLeakC: {value: new THREE.Vector3(1.0, 0.86, 0.66)}, uLeakP: {value: new THREE.Vector2(0.06, 0.98)}, uBeamDir: {value: new THREE.Vector2(0.8, 0.6).normalize()},
    };
    this.material = new THREE.ShaderMaterial({uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false});
    this.copy = new THREE.ShaderMaterial({uniforms: {t: {value: null}}, vertexShader: VERT, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = texture2D( t, vUv ); }', depthTest: false, depthWrite: false});
    this.quad = new FullScreenQuad(this.material);
    this.hist = new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType});
    // soft bloom: 1/4 độ phân giải, ngưỡng mềm + blur Gauss 2 chiều
    const o = {type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter};
    this.sA = new THREE.WebGLRenderTarget(2, 2, o); this.sB = new THREE.WebGLRenderTarget(2, 2, o);
    this.pre = new THREE.ShaderMaterial({uniforms: {t: {value: null}, px: {value: new THREE.Vector2()}}, vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D t; uniform vec2 px; varying vec2 vUv;
        void main() { vec3 c = ( texture2D( t, vUv + px * vec2( -1, -1 ) ).rgb + texture2D( t, vUv + px * vec2( 1, -1 ) ).rgb + texture2D( t, vUv + px * vec2( -1, 1 ) ).rgb + texture2D( t, vUv + px * vec2( 1, 1 ) ).rgb ) * 0.25;
          float l = dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); gl_FragColor = vec4( c * smoothstep( 0.55, 1.3, l ), 1.0 ); }`});
    this.blur = new THREE.ShaderMaterial({uniforms: {t: {value: null}, d: {value: new THREE.Vector2()}}, vertexShader: VERT, depthTest: false, depthWrite: false,
      fragmentShader: `uniform sampler2D t; uniform vec2 d; varying vec2 vUv;
        void main() { vec3 a = texture2D( t, vUv ).rgb * 0.1964825501511404;
          a += ( texture2D( t, vUv + d * 1.411764705882353 ).rgb + texture2D( t, vUv - d * 1.411764705882353 ).rgb ) * 0.2969069646728344;
          a += ( texture2D( t, vUv + d * 3.2941176470588234 ).rgb + texture2D( t, vUv - d * 3.2941176470588234 ).rgb ) * 0.09447039785044732;
          a += ( texture2D( t, vUv + d * 5.176470588235294 ).rgb + texture2D( t, vUv - d * 5.176470588235294 ).rgb ) * 0.010381362401148057;
          gl_FragColor = vec4( a, 1.0 ); }`});
    this.histOk = false;
  }
  reset() { this.histOk = false; }
  setSize(w, h) { this.hist.setSize(2, 2); const sw = Math.max(2, w >> 2), sh = Math.max(2, h >> 2); this.sA.setSize(sw, sh); this.sB.setSize(sw, sh); this.sw = sw; this.sh = sh; this.uniforms.uAspect.value = w / Math.max(1, h); this.histOk = false; }
  render(renderer, writeBuffer, readBuffer) {
    const U = this.uniforms;
    if (U.uSoftK.value > 0 && this.sw) {   // soft bloom
      this.pre.uniforms.t.value = readBuffer.texture; this.pre.uniforms.px.value.set(1 / readBuffer.width, 1 / readBuffer.height);
      this.quad.material = this.pre; renderer.setRenderTarget(this.sA); this.quad.render(renderer);
      for (let i = 0; i < 2; i++) {
        this.blur.uniforms.t.value = this.sA.texture; this.blur.uniforms.d.value.set((1 + i) / this.sw, 0); this.quad.material = this.blur; renderer.setRenderTarget(this.sB); this.quad.render(renderer);
        this.blur.uniforms.t.value = this.sB.texture; this.blur.uniforms.d.value.set(0, (1 + i) / this.sh); renderer.setRenderTarget(this.sA); this.quad.render(renderer);
      }
      U.tSoft.value = this.sA.texture;
    }
    U.tDiffuse.value = readBuffer.texture; U.tPrev.value = this.hist.texture; U.uHasPrev.value = this.histOk && U.uMB.value > 0.001 ? 1 : 0;
    this.quad.material = this.material;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }
  dispose() { this.material.dispose(); this.copy.dispose(); this.hist.dispose(); this.sA.dispose(); this.sB.dispose(); this.pre.dispose(); this.blur.dispose(); this.quad.dispose(); }
}
