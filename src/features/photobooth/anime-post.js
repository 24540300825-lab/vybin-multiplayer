// Hậu kỳ anime cho photobooth (1 pass, sau bloom, trước OutputPass — làm trên giá trị tuyến tính):
//  - dải chuyển sáng-tối (gradient ramp): vùng tối ngả tím-hồng, vùng sáng ngả ấm, không đổi độ sáng trung tính
//  - ánh sáng dạng mask: quầng sáng mềm từ góc trên + vài vệt nắng chéo, hoà kiểu screen (không cháy vùng đã sáng)
//  - motion blur khi chuyển cảnh / tạo dáng: trộn với khung trước theo tốc độ chuyển động (đứng yên = 0, hình nét)
import * as THREE from 'three';
import {Pass, FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const FRAG = `
uniform sampler2D tDiffuse, tPrev;
uniform float uMB, uRamp, uLeak, uVig, uAspect, uHasPrev, uLow; uniform vec3 uLowC;
uniform vec3 uShT, uHiT, uLeakC;
uniform vec2 uLeakP, uBeamDir;
varying vec2 vUv;
float lum( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
void main() {
  vec3 c = texture2D( tDiffuse, vUv ).rgb;
  // gradient ramp (split toning theo độ sáng)
  float l = lum( c );
  float s = 1.0 - smoothstep( 0.015, 0.28, l ), h = smoothstep( 0.42, 1.15, l );
  vec3 tone = mix( vec3( 1.0 ), uShT, s ) * mix( vec3( 1.0 ), uHiT, h );
  c = mix( c, c * tone, uRamp );
  // nửa dưới khung tối dần nhẹ (ngả màu, không đen) → chiều sâu, điện ảnh
  c *= mix( vec3( 1.0 ), uLowC, uLow * smoothstep( 0.62, 0.0, vUv.y ) );
  // ánh sáng mask: quầng + vệt chéo, suy giảm theo khoảng cách tới nguồn
  vec2 p = vUv - uLeakP; p.x *= uAspect;
  float r2 = dot( p, p ), glow = exp( -r2 * 2.6 );
  float d = dot( vec2( vUv.x * uAspect, vUv.y ), uBeamDir );
  float beam = pow( max( 0.0, sin( d * 8.0 + 1.1 ) ), 8.0 ) * 0.7 + pow( max( 0.0, sin( d * 13.0 + 2.3 ) ), 14.0 ) * 0.45;
  float m = uLeak * ( glow * 0.6 + beam * exp( -r2 * 1.8 ) * 0.28 );
  vec3 cl = min( c, vec3( 1.0 ) );
  c += ( 1.0 - cl ) * uLeakC * m;
  // vignette nhẹ
  vec2 q = vUv - 0.5; q.x *= uAspect * 0.75;
  c *= 1.0 - uVig * smoothstep( 0.18, 0.75, dot( q, q ) * 2.0 );
  // motion blur (vệt khung trước)
  if ( uHasPrev > 0.5 ) c = mix( c, texture2D( tPrev, vUv ).rgb, uMB );
  gl_FragColor = vec4( c, 1.0 );
}`;

export class AnimePass extends Pass {
  constructor() {
    super();
    this.uniforms = {
      tDiffuse: {value: null}, tPrev: {value: null}, uHasPrev: {value: 0},
      uMB: {value: 0}, uRamp: {value: 1}, uLow: {value: 0.42}, uLowC: {value: new THREE.Vector3(0.62, 0.58, 0.72)}, uLeak: {value: 0.22}, uVig: {value: 0.18}, uAspect: {value: 16 / 9},
      uShT: {value: new THREE.Vector3(0.86, 0.84, 1.08)},   // tối: lạnh-tím
      uHiT: {value: new THREE.Vector3(1.05, 1.01, 0.93)},   // sáng: ấm
      uLeakC: {value: new THREE.Vector3(1.0, 0.86, 0.66)}, uLeakP: {value: new THREE.Vector2(0.06, 0.98)}, uBeamDir: {value: new THREE.Vector2(0.8, 0.6).normalize()},
    };
    this.material = new THREE.ShaderMaterial({uniforms: this.uniforms, vertexShader: VERT, fragmentShader: FRAG, depthTest: false, depthWrite: false});
    this.copy = new THREE.ShaderMaterial({uniforms: {t: {value: null}}, vertexShader: VERT, fragmentShader: 'uniform sampler2D t; varying vec2 vUv; void main() { gl_FragColor = texture2D( t, vUv ); }', depthTest: false, depthWrite: false});
    this.quad = new FullScreenQuad(this.material);
    this.hist = new THREE.WebGLRenderTarget(2, 2, {type: THREE.HalfFloatType});
    this.histOk = false;
  }
  reset() { this.histOk = false; }
  setSize(w, h) { this.hist.setSize(w, h); this.uniforms.uAspect.value = w / Math.max(1, h); this.histOk = false; }
  render(renderer, writeBuffer, readBuffer) {
    const U = this.uniforms;
    U.tDiffuse.value = readBuffer.texture; U.tPrev.value = this.hist.texture; U.uHasPrev.value = this.histOk && U.uMB.value > 0.001 ? 1 : 0;
    this.quad.material = this.material;
    renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
    // lưu khung vừa ra làm "khung trước" (chỉ cần khi đang có chuyển động)
    if (!this.renderToScreen) {
      this.copy.uniforms.t.value = writeBuffer.texture; this.quad.material = this.copy;
      renderer.setRenderTarget(this.hist); this.quad.render(renderer); this.histOk = true;
    }
  }
  dispose() { this.material.dispose(); this.copy.dispose(); this.hist.dispose(); this.quad.dispose(); }
}
