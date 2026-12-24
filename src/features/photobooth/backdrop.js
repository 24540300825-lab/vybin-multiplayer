// Phông photobooth: 1 tấm luôn vuông góc camera, bố cục khớp đúng khung ảnh 16:9 (vùng giữa SAFE của ảnh).
// Ảnh dựng thật + mask (R lấp lánh, G pha, B độ sáng vải) → tách màu vải khỏi ánh sáng, chiếu lại bằng ramp toon (màu bóng / màu sáng chỉnh được).
import * as THREE from 'three';
import {BACKDROPS, bdOf} from './backdrops.js';
const SAFE = 0.72, ASP = 16 / 9, KEEP = 3;
const VERT = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4( position, 1.0 ); }';
const FRAG = `
uniform sampler2D tImg, tMask; uniform vec3 uSh, uHi; uniform float uK, uTime, uSpark, uBulb, uG;
varying vec2 vUv;
float lum( vec3 c ) { return dot( c, vec3( 0.2126, 0.7152, 0.0722 ) ); }
void main() {
  vec3 c = texture2D( tImg, vUv ).rgb * uG, m = texture2D( tMask, vUv ).rgb;
  float x = clamp( m.b / max( 0.02, 1.0 - m.b ), 0.1, 6.0 );   // sáng so với mức vừa của tấm vải (1 = vừa)
  vec3 alb = c / x; float la = lum( alb ); alb = max( vec3( 0.0 ), mix( vec3( la ), alb, 1.0 + 0.18 * uK ) );   // màu vải trong hơn một chút
  // ramp 2 nấc mềm: bóng → vừa → sáng (chuyển nhanh ở ranh giới = chất toon, còn nét vải nhờ alb)
  float s = 1.0 - smoothstep( 0.38, 0.86, x ), h = smoothstep( 1.25, 1.95, x );
  float deep = mix( 0.62, 1.0, smoothstep( 0.1, 0.5, x ) );
  vec3 shade = ( alb * mix( vec3( lum( uSh ) ), uSh, 0.75 ) * 1.35 + uSh * la * 0.16 ) * deep;
  vec3 lit = alb * mix( vec3( 1.0 ), uHi, 0.6 ) * 1.55 + uHi * la * 0.12;
  vec3 toon = mix( mix( alb, shade, s ), lit, h );
  c = mix( c, toon, uK * ( 1.0 - m.r * 0.8 ) );
  // lấp lánh: mỗi hạt loé theo pha riêng; đèn: thở nhẹ
  float a = m.g * 6.2832, tw = pow( 0.5 + 0.5 * sin( uTime * ( 1.3 + m.g * 2.2 ) + a * 7.0 ), 10.0 );
  c += m.r * uSpark * tw * mix( uHi, vec3( 1.0 ), 0.4 ) * 1.6;
  c = mix( c, vec3( 1.25, 0.86, 0.42 ) * max( 0.5, lum( c ) ), m.r * uBulb * 0.55 );
  c *= 1.0 + m.r * uBulb * ( 0.7 + 0.5 * sin( uTime * 1.6 + a * 3.0 ) );
  gl_FragColor = vec4( c, 1.0 );
}`;
// tia lấp lánh 4 cánh đặt đúng chỗ bắt sáng (kim loại, thuỷ tinh, hạt kim tuyến, bóng đèn)
const GV = `attribute vec4 aG; uniform float uTime, uAmt; varying vec2 vP; varying float vA;
void main() { vP = position.xy * 2.0; float t = 0.5 + 0.5 * sin( uTime * ( 0.8 + aG.w * 1.1 ) + aG.w * 40.0 ); vA = pow( t, 5.0 ) * uAmt;
  vec3 p = vec3( aG.xy + position.xy * vec2( 1.0, 1.7777778 ) * aG.z * ( 0.55 + 0.45 * vA ), 0.002 ); gl_Position = projectionMatrix * modelViewMatrix * vec4( p, 1.0 ); }`;
const GF = `uniform vec3 uHi; varying vec2 vP; varying float vA;
void main() { vec2 q = abs( vP ); float d = length( vP ), r = 1.0 - smoothstep( 0.0, 1.0, d );
  float ray = exp( -q.x * 26.0 ) * ( 1.0 - smoothstep( 0.1, 1.0, q.y ) ) + exp( -q.y * 26.0 ) * ( 1.0 - smoothstep( 0.1, 1.0, q.x ) );
  float a = ( ray * 0.8 + exp( -d * d * 26.0 ) ) * r * vA; gl_FragColor = vec4( mix( uHi, vec3( 1.0 ), 0.5 ) * a * 1.5, a ); }`;

export class Backdrop {
  constructor(url, renderer) {
    this.url = url; this.R = renderer; this.cache = new Map(); this.id = null; this.tint = {};
    this.group = new THREE.Group(); this.group.name = 'BACKDROP'; this.group.matrixAutoUpdate = false;
    const px = new THREE.DataTexture(new Uint8Array([40, 30, 34, 255]), 1, 1); px.needsUpdate = true;
    const U = this.U = {tImg: {value: px}, tMask: {value: px}, uSh: {value: new THREE.Color()}, uHi: {value: new THREE.Color()}, uK: {value: 0.6}, uTime: {value: 0}, uSpark: {value: 0}, uBulb: {value: 0}, uAmt: {value: 0}, uG: {value: 1}};
    // tấm nền rộng hơn khung nhiều lần, ngoài mép ảnh thì lật gương (màn hình siêu rộng vẫn kín)
    const g = new THREE.PlaneGeometry(3, 3); { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 3 - 1, uv.getY(i) * 3 - 1); }
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: U, vertexShader: VERT, fragmentShader: FRAG}));
    const ig = new THREE.InstancedBufferGeometry(); ig.index = new THREE.PlaneGeometry(1, 1).index; ig.setAttribute('position', new THREE.PlaneGeometry(1, 1).attributes.position);
    this.aG = new THREE.InstancedBufferAttribute(new Float32Array(48 * 4), 4); ig.setAttribute('aG', this.aG); ig.instanceCount = 0; this.ig = ig;
    this.gl = new THREE.Mesh(ig, new THREE.ShaderMaterial({uniforms: U, vertexShader: GV, fragmentShader: GF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
    for (const m of [this.mesh, this.gl]) { m.frustumCulled = false; m.userData.noAux = true; this.group.add(m); }
    this.mesh.renderOrder = -20; this.gl.renderOrder = -19;
  }
  async _tex(name, srgb) {
    const b = await (await fetch(this.url(name))).blob(), im = await createImageBitmap(b, {imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none'});
    const t = new THREE.Texture(im); t.flipY = false; t.wrapS = t.wrapT = THREE.MirroredRepeatWrapping; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 2; t.needsUpdate = true;
    this.R.initTexture(t); return t;
  }
  load(id) {
    id = bdOf(id).id; let p = this.cache.get(id);
    if (p) { this.cache.delete(id); this.cache.set(id, p); return p; }
    p = (async () => { const [img, mask, meta] = await Promise.all([this._tex(id + '.webp', true), this._tex(id + '_m.webp', false), this._meta()]); return {img, mask, pts: meta[id] || []}; })();
    p.catch(() => this.cache.delete(id)); this.cache.set(id, p);
    for (const [k, q] of this.cache) { if (this.cache.size <= KEEP) break; if (k === id || k === this.id) continue; this.cache.delete(k); q.then(e => { e.img.dispose(); e.mask.dispose(); }, () => {}); }
    return p;
  }
  _meta() { return (this._mp ||= fetch(this.url('glints.json')).then(r => r.json()).catch(() => { this._mp = null; return {}; })); }
  // đổi phông: giữ tấm cũ tới khi tấm mới sẵn sàng. Trả true nếu đã thay
  async set(id) {
    const b = bdOf(id), n = this._n = (this._n || 0) + 1; const e = await this.load(b.id); if (n !== this._n) return false;
    const U = this.U; this.id = b.id; U.tImg.value = e.img; U.tMask.value = e.mask; U.uSpark.value = b.spark || 0; U.uBulb.value = b.bulb || 0; U.uG.value = b.g || 1.25; U.uAmt.value = b.bulb ? 0.7 : 0.5 + 0.5 * (b.spark || 0);
    const P = e.pts, k = Math.min(48, P.length); for (let i = 0; i < k; i++) this.aG.setXYZW(i, P[i][0] - 0.5, 0.5 - P[i][1], P[i][2], P[i][3]); this.aG.needsUpdate = true; this.ig.instanceCount = k;
    this.setTint(this.tint[b.id]); return true;
  }
  setTint(t) { const b = bdOf(this.id), U = this.U; U.uSh.value.set((t && t.sh) || b.sh); U.uHi.value.set((t && t.hi) || b.hi); U.uK.value = t && t.k != null ? t.k : b.k; }
  // khớp phông vào khung ảnh: tâm khung (cx, cy), nửa chiều cao khung ảnh hy ở độ sâu z; zoom cận → phông chỉ to lên nhẹ (ở xa sau nhân vật)
  fit(cx, cy, z, hy, zoom) {
    const H = 2 * hy / SAFE * Math.pow(Math.max(1, zoom), 0.35);
    const M = this._M || (this._M = new THREE.Matrix4()), g = this.group.matrix; M.set(H * ASP, 0, 0, cx, 0, H, 0, cy, 0, 0, 1, z, 0, 0, 0, 1);
    if (g.equals(M)) return false; g.copy(M); this.group.matrixWorldNeedsUpdate = true; return true;
  }
}
export {BACKDROPS, bdOf};
