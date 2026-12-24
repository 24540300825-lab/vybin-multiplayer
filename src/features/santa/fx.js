// SECRET SANTA — HIỆU ỨNG NHỎ: mảnh sáp vỡ, vụn giấy, vài mảnh pháo giấy khi người tặng có bật. Không khói, không sao bay, không vệt nhoè: mỗi mảnh gắn với một điểm chạm thật.
// Giảm chuyển động: số mảnh còn một phần ba.
import * as THREE from 'three';
const V = () => new THREE.Vector3(), cl = (x, a, b) => Math.max(a, Math.min(b, x)), R = (a = 1, b = 0) => b + Math.random() * (a - b);
export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.classList.contains('lm-rm');
const QUAD = () => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; };

export function createFx(scene, {scale = 1, order = 20} = {}) {
  // ---------------- mảnh vụn: sao / giấy / vệt / tim
  const M = 420, bp = new Float32Array(M * 4), bq = new Float32Array(M * 4), bc = new Float32Array(M * 4), B = [], h = QUAD(), jP = new THREE.InstancedBufferAttribute(bp, 4).setUsage(THREE.DynamicDrawUsage), jQ = new THREE.InstancedBufferAttribute(bq, 4).setUsage(THREE.DynamicDrawUsage), jC = new THREE.InstancedBufferAttribute(bc, 4).setUsage(THREE.DynamicDrawUsage); h.setAttribute('iP', jP); h.setAttribute('iQ', jQ); h.setAttribute('iC', jC); h.instanceCount = 0;
  const bits = new THREE.Mesh(h, new THREE.ShaderMaterial({transparent: true, depthWrite: false, toneMapped: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec4 iP,iQ,iC;varying vec2 q;varying vec4 c;varying float k;void main(){q=position.xy;c=iC;k=iQ.z;vec4 m=modelViewMatrix*vec4(iP.xyz,1.);float a=iQ.x,s=iP.w*length(modelMatrix[0].xyz);vec2 p=position.xy*vec2(iQ.w,1.);if(k>.5&&k<1.5)p.y*=.25+.75*abs(cos(iQ.y));p=mat2(cos(a),sin(a),-sin(a),cos(a))*p*s;m.xy+=p;gl_Position=projectionMatrix*m;}',
    fragmentShader: `varying vec2 q;varying vec4 c;varying float k;void main(){if(k<.5){float a=atan(q.x,q.y),r=length(q),n=6.2832/5.;a=mod(a+n*.5,n)-n*.5;float e=cos(a)*r;float w=mix(.95,.42,abs(a)/(n*.5));if(r>w)discard;gl_FragColor=vec4(c.rgb*(r>w-.16?.55:1.),1.);return;}if(k<1.5){if(abs(q.x)>.92||abs(q.y)>.92)discard;gl_FragColor=vec4(c.rgb,c.a);return;}if(k<2.5){float w=(1.-abs(q.x));if(abs(q.y)>w)discard;gl_FragColor=vec4(c.rgb,c.a);return;}vec2 p=vec2(abs(q.x),q.y*.95+.12);float t=p.x*p.x+pow(p.y*1.1-sqrt(p.x)*.72,2.);if(t>.62)discard;gl_FragColor=vec4(c.rgb*(t>.42?.6:1.),1.);}`})); bits.frustumCulled = false; bits.renderOrder = order + 2; bits.visible = false; scene.add(bits);
  const api = {
    bit(o) { B.push({t: 0, L: 1, g: 0, dr: 1.2, w: 0, a: R(6.283), f: R(6.283), fw: 0, k: 0, sx: 1, al: 1, c: [1, .85, .4], ...o}); if (B.length > M) B.splice(0, B.length - M); },
    stars(at, n = 8, {v = 1.6, s = .055, L = .7, k = 0, c = null} = {}) { if (calm()) n = Math.ceil(n / 3); for (let i = 0; i < n; i++) { const a = i / n * 6.283 + R(.6), e = R(.9, -.1); api.bit({x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * v * R(1, .5), vy: v * (.55 + e * .6), vz: Math.sin(a) * v * .6 * R(1, .4), g: 2.6, s: s * R(1.3, .7), L: L * R(1.2, .8), w: R(9, -9), k, c: c || [[1.15, .82, .30], [1.1, .95, .62], [.95, .35, .32]][i % 3]}); } },
    /** pháo giấy */
    confetti(at, n = 90, cols = [[.88, .16, .18], [.98, .78, .28], [.22, .52, .36], [.98, .95, .88], [.66, .88, .80]], v = 3.2) { if (calm()) n = 14; for (let i = 0; i < n; i++) { const a = R(6.283), e = R(1, .25); api.bit({k: i % 9 === 0 ? 0 : 1, x: at.x, y: at.y, z: at.z, vx: Math.cos(a) * v * .42 * e, vy: v * R(1.15, .55), vz: Math.sin(a) * v * .42 * e, g: 4.2, dr: 1.7, s: R(.034, .017) * scale, sx: R(1.6, .7), L: R(2.6, 1.5), w: R(6, -6), fw: R(14, 5), c: cols[i % cols.length]}); } },
    /** vụn giấy + ruy băng văng ra khi làm việc điên cuồng */
    scraps(at, cols, n = 2) { for (let i = 0; i < n; i++) { const a = R(6.283); api.bit({k: 1, x: at.x + R(.1, -.1), y: at.y + R(.1), z: at.z + R(.1, -.1), vx: Math.cos(a) * R(1.4, .5), vy: R(2.4, 1.2), vz: Math.sin(a) * R(1.2, .4), g: 5.5, dr: .9, s: R(.045, .02), sx: R(2.2, .6), L: R(.95, .55), w: R(12, -12), fw: R(18, 8), c: cols[Math.floor(R(cols.length)) % cols.length]}); } },
    step(dt) {
      let m = 0; for (let i = B.length - 1; i >= 0; i--) { const p = B[i]; p.t += dt; if (p.t >= p.L) { B.splice(i, 1); continue; } const e = Math.exp(-dt * p.dr); p.vx *= e; p.vz *= e; p.vy = p.vy * e - p.g * dt * (p.k === 1 ? .5 : 1); p.x += p.vx * dt + (p.fw ? Math.sin(p.f) * .25 * dt : 0); p.y += p.vy * dt; p.z += p.vz * dt; p.a += p.w * dt; p.f += p.fw * dt; }
      for (const p of B) { const u = p.t / p.L, k = u > .72 ? (1 - u) / .28 : Math.min(1, p.t / .06); bp[m * 4] = p.x; bp[m * 4 + 1] = p.y; bp[m * 4 + 2] = p.z; bp[m * 4 + 3] = p.s * k; bq[m * 4] = p.a; bq[m * 4 + 1] = p.f; bq[m * 4 + 2] = p.k; bq[m * 4 + 3] = p.sx; bc[m * 4] = p.c[0]; bc[m * 4 + 1] = p.c[1]; bc[m * 4 + 2] = p.c[2]; bc[m * 4 + 3] = p.al; m++; } h.instanceCount = m; bits.visible = m > 0; if (m) jP.needsUpdate = jQ.needsUpdate = jC.needsUpdate = true;
    },
    warm(on) { bits.visible = on; }, clear() { B.length = 0; }, dispose() { bits.removeFromParent(); bits.material.dispose(); h.dispose(); }};
  return api;
}

