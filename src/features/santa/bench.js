// SECRET SANTA R3 — BÀN LÀM VIỆC NẰM NGAY TRONG CĂN NHÀ. Không còn sân khấu riêng: hộp quà, tấm thiệp dựng thẳng trên mặt bàn thật (stations.js), cùng cảnh, cùng đèn, cùng vật liệu toon với cảnh quay.
// `scene` là gốc của trạm đang dùng: đặt đúng chỗ, đúng hướng, đúng tỉ lệ. Bàn gói / viết / mở quà vẫn tính bằng đơn vị riêng của mình (hộp 1,25 · thiệp 1,6); ray() và toScreen() tự đổi hệ.
import * as THREE from 'three';
import {createFx} from './fx.js';
import {LIGHT} from './film.js';
import {STATIONS} from './stations.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), cl = (x, a, b) => Math.max(a, Math.min(b, x)), sm = t => { t = cl(t, 0, 1); return t * t * t * (t * (6 * t - 15) + 10); };
/** từng việc trên bàn: đèn chính đặt theo gốc trạm (đơn vị bàn), khung bóng, độ mở ống kính. Màu và nền lấy từ LIGHT của đúng trạm nên cắt từ cảnh quay sang không đổi đèn */
const LOOK = {
  work: {kp: [-4.6, 6.2, 3.4], ext: 4.4, r: 10, ki: 1.0, ap: .10, vig: .40}, fold: {kp: [-4.8, 5.4, 3.4], ext: 3.8, r: 9, ki: 1.02, ap: .14, vig: .42}, bow: {kp: [-4.6, 4.6, 3.6], ext: 2.8, r: 7.5, ki: 1.06, ap: .34, vig: .46}, hero: {kp: [-4.2, 4.4, 4.4], ext: 3.0, r: 7.5, ki: 1.08, ap: .55, vig: .48},
  card: {kp: [-4.6, 7.2, 3.0], ext: 4.4, r: 13, ki: .98, ap: 0, vig: .36}, env: {kp: [-4.6, 5.6, 2.8], ext: 3.4, r: 11, ki: 1.0, ap: .12, vig: .42}, wax: {kp: [-5.0, 3.0, 1.6], ext: 1.7, r: 6.5, ki: 1.10, ap: .40, vig: .50}, open: {kp: [-4.6, 5.2, 4.2], ext: 4.6, r: 11, ki: 1.02, ap: .16, vig: .42}};
export function createBench({V: G, film, world}) {
  const {camera, renderer} = G, scene = new THREE.Group(); scene.name = 'SANTA_BENCH'; world.add(scene); const fx = createFx(scene, {scale: 1.0});
  let st = null, S = 1, base = LIGHT.bench, lk = null, l0 = null, l1 = null, lt = 1, ld = .6, foc = null, fd = -1, gl = 9, gk = 9; const LP = (a, b, k) => (Array.isArray(a) ? a.map((x, i) => x + (b[i] - x) * k) : a + (b - a) * k), W = (p, o = V()) => o.copy(p).applyMatrix4(scene.matrixWorld);
  const cur = {yaw: 0, pitch: 60, dist: 5, t: V(), fov: 34}, from = {}, to = {}; let sx = 0, stx = 0, k = 1, dur = .5, on = false, ez = 'io'; const orb = {yaw: 0, pitch: 0}, P = V(), D3 = V(), saved = {}, U3 = V(), Q0 = new THREE.Quaternion(), Q1 = new THREE.Quaternion(), M4 = new THREE.Matrix4(); let join = null, cap = null;
  /** tư thế máy (thế giới) của một góc quay quanh bàn */
  const calc = (c, o) => { const a = c.yaw * Math.PI / 180, p = c.pitch * Math.PI / 180, asp = camera.aspect, wide = asp < 1.6 ? 1.6 / asp : 1; o.p.set(Math.sin(a) * Math.cos(p), Math.sin(p), Math.cos(a) * Math.cos(p)).multiplyScalar(c.dist * wide).add(c.t); W(o.p, o.p); W(c.t, o.t); if (c.pitch > 89) U3.set(-Math.sin(a), 0, -Math.cos(a)).transformDirection(scene.matrixWorld); else U3.set(0, 1, 0); o.q.setFromRotationMatrix(M4.lookAt(o.p, o.t, U3)); o.f = c.fov; return o; };
  const N = {p: V(), t: V(), q: new THREE.Quaternion(), f: 34}, pose = c => { calc(c, N); let p = N.p, q = N.q, f = N.f; if (join) { const e = sm(join.t / join.d); if (join.pc) { const u = 1 - e; p = P.set(0, 0, 0).addScaledVector(join.p, u * u).addScaledVector(join.pc, 2 * u * e).addScaledVector(N.p, e * e); } else p = P.copy(join.p).lerp(N.p, e); if (join.up) p.y += Math.sin(Math.PI * e) * join.up; q = Q0.copy(join.q).slerp(N.q, e); f = join.f + (N.f - join.f) * e; } camera.position.copy(p); camera.quaternion.copy(q); camera.up.set(0, 1, 0); if (Math.abs(camera.fov - f) > .001 || camera.near !== .06) { camera.fov = f; camera.near = .06; } if (Math.abs(sx) > .001) camera.setViewOffset(innerWidth, innerHeight, sx * innerWidth, 0, innerWidth, innerHeight); else if (camera.view && camera.view.enabled) camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); };
  const rc = new THREE.Raycaster(), nd = new THREE.Vector2(), inv = new THREE.Matrix4(), lr = new THREE.Ray(), hits = h => h.map(q => ({...q, distance: q.distance / S, point: q.point.clone().applyMatrix4(inv)}));
  const glow = {intensity: 0, position: V(0, .55, 0)};
  const self = {
    scene, camera, fx, cur, glow, get on() { return on; }, orb, get S() { return S; }, get station() { return st; }, toWorld: W,
    /** đặt gốc bàn vào một trạm. slot = chỗ của ai trên bàn tập kết */
    at(name, slot) { const q = STATIONS[name]; st = name; S = q.s; scene.position.set(...(slot ? q.slot[slot] : q.root)); scene.rotation.set(0, q.yaw, 0); scene.scale.setScalar(S); scene.updateMatrixWorld(true); base = LIGHT[{gift: 'bench', card: 'desk', table: 'open'}[name]]; return self; },
    /** đổi ánh sáng mềm trong d giây; f = điểm nét (Vector3 | hàm, đơn vị bàn) */
    look(n, d = .7, f) { if (f !== undefined) foc = f; const q = LOOK[n]; if (!lk || !d) { lk = {...q}; l0 = l1 = q; lt = 1; } else if (l1 !== q) { l0 = {...lk}; l1 = q; lt = 0; ld = d; } }, focus(f) { foc = f; }, dress(w) { self.look({work: 'work', card: 'card', rug: 'open'}[w], 0, null); }, get look1() { return lk; },
    /** ánh sáng cảnh quay đang dùng: nền của trạm + đèn chính của việc đang làm */
    light() { const c = W(cur.t, V()); c.y = Math.max(c.y, scene.position.y + .02); const L = {...base, kp: W(V(...lk.kp)).toArray(), ft: c.toArray(), ext: lk.ext * S, kr: lk.r * S, ki: lk.ki * (base.ki ?? 1), vig: lk.vig, lamps: [...(base.lamps || [])]}; if (glow.intensity > .02) L.lamps.unshift([...W(glow.position).toArray(), .10 + .17 * Math.min(2.4, glow.intensity)]); if (gl < 1) { const a = -1.5 + sm(gl) * 3, t = self.gt; L.lamps.unshift([...W(V(t.x + Math.sin(a) * 1.5, t.y + .9, t.z + Math.cos(a) * 1.1)).toArray(), .055 * gk / 9 * Math.sin(Math.PI * gl) + .22]); } return L; },
    /** vệt sáng quét qua món đồ một lần (khoe chất liệu), tự tắt */
    gt: V(), glint(p, k2 = 15) { self.gt.copy(p); gk = k2; gl = 0; },
    async warm() { fx.warm(true); try { if (renderer.compileAsync) await renderer.compileAsync(world, camera, G.scene); else renderer.compile(world, camera, G.scene); } catch (e) { console.warn('[santa] warm', e); } fx.warm(false); },
    /** vào bàn: máy đang ở đâu thì bay tiếp từ đó (không cắt, không hoà). d = 0 → vào thẳng. pc = điểm uốn (thế giới) để máy vòng qua bên cạnh người, không bay xuyên đầu */
    enter(c, d = .9, up = 0, pc = null) { if (on) return; on = true; Object.assign(saved, {near: camera.near}); sx = stx = 0; fd = film.S.fd; self.cam(c, 0); if (d) { join = {t: 0, d, p: camera.position.clone(), q: camera.quaternion.clone(), f: camera.fov, up, pc: pc && V(...pc)}; } else { join = null; fd = -1; } film.S.a = null; if (!lk) self.look('work', 0); film.light(self.light); }, get joining() { return !!join; },
    /** rời bàn: trả máy cho cảnh quay ngay tại tư thế hiện tại */
    leave() { if (!on) return; on = false; join = null; sx = stx = 0; if (camera.view) camera.clearViewOffset(); camera.near = saved.near; camera.updateProjectionMatrix(); fx.clear(); film.S.p.copy(camera.position); film.S.l.copy(N.t); film.S.f = camera.fov; if (film.dof) film.dof.m.uniforms.dz.value = .06; fd = -1; glow.intensity = 0; gl = 9; film.S.L = self.light(); },
    cam(c, d = .55, e = 'io') { cur.yaw += orb.yaw; cur.pitch = cl(cur.pitch + orb.pitch, 8, 78); ez = e; orb.yaw = orb.pitch = 0; Object.assign(from, {yaw: cur.yaw, pitch: cur.pitch, dist: cur.dist, fov: cur.fov, t: cur.t.clone()}); Object.assign(to, {yaw: c.yaw ?? cur.yaw, pitch: c.pitch ?? cur.pitch, dist: c.dist ?? cur.dist, fov: c.fov ?? cur.fov, t: c.t ? V(...c.t) : cur.t.clone()}); to.yaw = from.yaw + ((to.yaw - from.yaw + 540) % 360 + 360) % 360 - 180; k = d ? 0 : 1; dur = d || 1; if (!d) Object.assign(cur, to, {t: to.t.clone()}); },
    get moving() { return k < 1 || !!join; },
    /** đẩy khung hình sang trái một phần bề ngang để món đồ nằm giữa khoảng trống cạnh khay (không đổi góc nhìn) */ shift(v) { stx = v; },
    camStep(dt) {
      if (join) { join.t += dt; if (join.t >= join.d) join = null; } sx += (stx - sx) * (1 - Math.exp(-dt * 6)); if (k < 1) { k = Math.min(1, k + dt / dur); const e = ez === 'settle' ? 1 - Math.pow(1 - k, 2.8) : sm(k); for (const q of ['yaw', 'pitch', 'dist', 'fov']) cur[q] = from[q] + (to[q] - from[q]) * e; cur.t.lerpVectors(from.t, to.t, e); }
      pose({...cur, yaw: cur.yaw + orb.yaw, pitch: orb.pitch ? cl(cur.pitch + orb.pitch, 8, 78) : cur.pitch}); fx.step(dt); if (lt < 1) { lt = Math.min(1, lt + dt / ld); const e = sm(lt); for (const q in l1) lk[q] = LP(l0[q], l1[q], e); } if (gl < 1) gl = Math.min(1, gl + dt / 1.15);
      const dof = film.dof; if (dof && on) { const p = W(typeof foc === 'function' ? foc() : foc || cur.t, P), z = Math.max(.06, p.sub(camera.position).dot(camera.getWorldDirection(D3))); fd = fd < 0 || !dt ? z : fd + (z - fd) * (1 - Math.exp(-dt * 6)); dof.enabled = lk.ap > .02; const U = dof.m.uniforms; U.ap.value = lk.ap; U.foc.value = fd; U.dz.value = .09; } },
    /** điểm màn hình (px) của một điểm trên bàn */
    toScreen(p, o = {}) { W(p, P).project(camera); o.x = (P.x * .5 + .5) * innerWidth; o.y = (-P.y * .5 + .5) * innerHeight; o.z = P.z; return o; },
    /** tia chuột: .ray theo đơn vị bàn (cắt mặt phẳng), intersectObject(s) dò trong thế giới rồi trả kết quả theo đơn vị bàn */
    ray(x, y) { nd.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1); rc.setFromCamera(nd, camera); inv.copy(scene.matrixWorld).invert(); lr.copy(rc.ray).applyMatrix4(inv); lr.direction.normalize(); return {ray: lr, intersectObject: (o, r) => hits(rc.intersectObject(o, r)), intersectObjects: (L, r) => hits(rc.intersectObjects(L, r))}; },
    dispose() { self.leave(); fx.dispose(); scene.removeFromParent(); }};
  void Q1; void cap; self.at('gift'); self.look('work', 0); return self;
}
