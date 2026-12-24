// SECRET SANTA — CẢNH QUAY: danh sách cú máy, ánh sáng, diễn xuất, tiếng theo mốc (docs/SANTA_SHOTS.md là bảng đối chiếu).
// Mỗi cú máy là một chỗ cắt có lý do; máy luôn trôi nhẹ để hai đầu cú không đứng khựng. Nhân vật diễn theo mốc trên xương (acting.js), không đổi clip hay rig.
import * as THREE from 'three';
import {Card3D, CH} from './card3d.js';
import {blankCard, loadFonts} from './paint.js';
import {MISSION} from './catalog.js';
import {EASE, LIGHT} from './film.js';
import {BW, BH, BD} from './wrap.js';
import {STATIONS, GS, CS} from './stations.js';
import {calm} from './fx.js';
import {el} from './ui.js';
const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), PI2 = Math.PI / 2, cl = (x, a, b) => Math.max(a, Math.min(b, x)), Q = () => new THREE.Quaternion(), sleep = ms => new Promise(r => setTimeout(r, ms));
const W1 = STATIONS.gift, W3 = STATIONS.table;
export const TABLE = V(5.7, W3.top, -2.86), EVE = 20.75;   // giờ trên phim: chạng vạng, cửa sổ xanh lạnh đối với nến ấm

/** thẻ nhiệm vụ = một tấm thiệp thật trong phong bì, chữ vẽ thẳng lên giấy */
export function missionDraft(id) {
  const M = MISSION[id] || MISSION.surprise, d = blankCard(); d.base = 'blank'; d.color = '#fbf3e2'; d.env = '#8f2129'; d.wax = {c: '#c2963a', s: 'star', r: 0, x: 0};
  d.glow = .06; const T = (text, y, size, font, c, w = .8) => ({k: 'text', id: 't' + y, text, x: .5, y, w, size, font, c, al: 'c', r: 0});
  d.pages.cover = [T('Nhiệm vụ bí mật', .185, 58, 'SSPatrick', '#a1262c'), T(M[0], .40, 168, 'SSLobster', '#2b2027', .9), T(M[1], .655, 70, 'SSPatrick', '#4a3a3a', .64), {k: 'stamp', id: 's1', a: {laugh: 'star', blush: 'heart', remember: 'paw', surprise: 'snow', any: 'tree'}[id] || 'star', c: '#a1262c', x: .5, y: .87, s: .085, r: -.08}]; return d;
}

export function createCinema({V: G, film, act, U, Vo, sfx, fx, world, mk, HUBP, local, remote, now, sleepTo}) {
  const chars = () => [local(), remote()].filter(Boolean), who = id => chars().find(c => c.id === id), headOf = id => () => { const c = who(id); return c ? act.of(c).act.headPos(V()) : V(TABLE.x + (id === 'bin' ? -.5 : .5), .95, -2.2); };
  const live = new Set(); /* việc chạy mỗi khung, sau khi nhân vật đã vào dáng */ const every = f => { live.add(f); return () => live.delete(f); };
  const timed = (d, f, e = 'io') => new Promise(res => { let t = 0; const off = every(dt => { t += dt; const k = d ? cl(t / d, 0, 1) : 1; f(EASE[e](k), k); if (k >= 1) { off(); res(); } }); if (calm()) d *= .45; });
  const play = (id, track, pose = HUBP, cut = true) => { const c = who(id), o = id === 'bin' ? 'vy' : 'bin'; if (!c) return; act.set(c, 'look', {pose: pose[id], cut, track: track.map(([t, k], i) => [t, i || k.look !== undefined ? k : {look: headOf(o), ...k}])}); };
  const temps = new Set(), temp = o => { temps.add(o); world.add(o); return o; };   // vật dựng tạm trong cảnh: bỏ ván giữa chừng là dọn sạch
  let env = null, card = null, hand = null;
  function envelope() { if (env) return env; const d = missionDraft('surprise'); env = new Card3D({mk}); env.setCard(d); env.setEnv(d); Object.assign(env.P, {env: 1, slide: 1, flap: 1, wax: 1, stamp: 1}); env.apply(); env.o.scale.setScalar(CS); env.o.traverse(o => { if (o.isMesh) o.castShadow = true; }); env.o.visible = false; world.add(env.o); return env; }
  const seal = () => { Object.assign(env.P, {env: 1, slide: 1, flap: 1, wax: 1, stamp: 1}); env.card.visible = true; env.apply(); };
  /** phong bì nằm trong tay phải của một người, mặt có dấu sáp hướng ra máy */
  function inHand(id) { hand = id; envelope(); seal(); env.o.visible = true; }
  // cầm ở góc dưới: bàn tay kẹp mép dưới phong bì, phong bì dựng lên phía TRƯỚC bàn tay, cách râu một khoảng thật
  every(() => { if (!hand || !env) return; const c = who(hand); if (!c) return; const A = act.of(c).act, a = A.handPos('r', V()), y = c.P.yaw, f = V(Math.sin(y), 0, Math.cos(y)), rt = V(-Math.cos(y), 0, Math.sin(y)); env.o.rotation.set(PI2 - .34, 0, 0, 'YXZ'); env.o.rotation.y = y + .10; env.o.position.copy(a).addScaledVector(f, .052).addScaledVector(rt, -.030); env.o.position.y += .050; });

  // ================================================================ S01–S03: mở đầu
  const X = {
    S01: {p: [[8.55, 1.50, .35], [7.95, 1.36, -.15]], l: [[5.50, .84, -2.75], [5.58, .82, -2.65]], mm: [30, 32], d: 2.3, e: 'drift', ap: .22, light: 'room'},
    S02: {p: [[5.78, 1.10, .62], [5.76, 1.08, .46]], l: [[5.70, .735, -2.2], [5.70, .735, -2.2]], mm: 39.5, d: 2.2, e: 'drift', ap: .40, light: 'two'},
    S02V: {p: [[5.40, 1.04, -.62], [5.44, 1.03, -.70]], l: [[6.10, .935, -2.17], [6.11, .935, -2.17]], mm: 45, d: 1.6, e: 'drift', ap: .62, light: 'close'},
    S02B: {p: [[6.02, 1.04, -.58], [5.98, 1.03, -.66]], l: [[5.31, .955, -2.17], [5.30, .955, -2.17]], mm: 45, d: 1.9, e: 'drift', ap: .62, light: 'close'},
    S03: {p: [[5.74, 1.17, -1.70], [5.70, 1.16, -1.77]], l: [[5.44, .64, -2.56], [5.46, .635, -2.58]], mm: [43, 46], d: 1.7, e: 'settle', ap: .55, light: 'insert'},
    S04: {p: [[5.76, 1.08, .46], [5.76, 1.11, .68]], l: [[5.70, .735, -2.2], [5.70, .73, -2.2]], mm: 39.5, d: 3.0, e: 'drift', ap: .40, light: 'two'},
  };
  const shot = (id, o = {}) => film.shot({...X[id], ...o});
  /** t0 = mốc chung hai máy. ok() = còn đúng cảnh */
  async function opening(t0, ok) {
    const at = async s => { const w = t0 + s * 1000 - now(); if (w > 0) await sleep(w); return ok(); }; envelope(); hand = null; env.o.visible = false; const tb = V(5.70, .72, -2.62);
    // S01 — cả gian phòng, máy đi vào phía bàn. Bin giấu tay sau lưng, Vy ngó nến
    play('bin', [[0, {hands: 'hips', ex: 'smile', side: .03, headK: .7}], [1.0, {side: -.03, tilt: .06}]]); play('vy', [[0, {hands: 'hips', ex: 'pose', look: tb, tilt: -.05}], [1.35, {look: headOf('bin')}]]);
    shot('S01', {foc: headOf('bin')}); sfx('jingle', {v: .5}); await sleep(260); U.film('Secret Santa', 'Gói quà. Viết thiệp. Cấm nhìn lén.'); if (!await at(2.1)) return; U.film(null);
    // S02 — hai người. Bin gọi nhỏ, người nghiêng tới trước; Vy quay sang rồi mới đáp
    play('bin', [[0, {hands: 'hips', ex: 'smile', headK: .45}], [.25, {lean: .10, tilt: .10, ex: 'cocky'}], [1.1, {lean: .10}]]); play('vy', [[0, {hands: 'hips', ex: 'pose', look: tb, headK: .60}], [.55, {look: headOf('bin'), headK: .45, ex: 'wow', lean: -.05, tilt: -.04}], [1.15, {ex: 'hmm', lean: .05, tilt: -.12}]]);
    shot('S02', {foc: headOf('bin'), rack: {at: .42, to: headOf('vy')}}); if (await at(2.35)) Vo.say('A01_3', {force: true}); if (!await at(4.15)) return;
    // S02V — Vy tò mò: tay lên cằm, nghiêng đầu
    play('vy', [[0, {hands: 'hips', ex: 'hmm', lean: .05, tilt: -.10, headK: .36}], [.18, {hands: 'chin', tilt: -.16}], [.85, {eyes: [0, -.12], tilt: -.08}]]); shot('S02V', {foc: headOf('vy')}); if (!await at(5.35)) return;
    // S02B — Bin lấy phong bì từ sau lưng ra, đắc ý
    play('bin', [[0, {hands: 'hips', ex: 'cocky', lean: .0, tilt: .10, headK: .38}], [.22, {hands: [[.178, -.158, .088], [-.105, -.150, .215]], tilt: -.06, ex: 'smile', grip: .55}], [1.1, {lean: .07, tilt: .08, ex: 'cocky'}]]); shot('S02B', {foc: headOf('bin')}); if (await at(5.55)) { inHand('bin'); sfx('envelope', {v: .7}); } if (await at(5.75)) Vo.say('A01_1', {force: true}); if (!await at(7.35)) return;
    // S02V' — "Ai nói ai đó!": Vy che miệng cười
    play('vy', [[0, {hands: 'chin', ex: 'smile', tilt: -.08, headK: .36}], [.12, {hands: 'giggle', ex: 'snicker', shake: .5, lean: .02, tilt: -.14}], [1.0, {shake: .15}]]); shot('S02V', {foc: headOf('vy'), p: [[5.56, 1.05, -1.17], [5.60, 1.04, -1.24]]}); Vo.say('A01_2', {force: true}); if (!await at(8.45)) return;
    await insert(ok);
  }
  // S03 — phong bì trượt vào khung, lắng xuống mặt bàn; nến lệch về sau, mềm nét
  const REST = V(5.43, TABLE.y + .002, -2.575), INS = {bin: {...HUBP.bin, x: 5.00, z: -2.20, yaw: 1.05}, vy: {...HUBP.vy, x: 6.42, z: -2.12, yaw: -1.05}};
  async function insert(ok) {
    envelope(); seal(); hand = null; env.o.visible = true; env.o.rotation.set(0, .30, 0); const a = V(5.30, TABLE.y + .002, -2.545); env.o.position.copy(a);
    play('bin', [[0, {hands: [[.12, -.18, .02], [-.05, -.12, .18]], lean: .34, reach: {r: () => V(env.o.position.x - .085, TABLE.y + .030, env.o.position.z + .045)}, look: REST, ex: 'smile'}], [.75, {reach: {}, lean: .12, look: headOf('vy')}]], INS); play('vy', [[0, {hands: 'clasp', look: REST, ex: 'wow', lean: .14}]], INS);
    shot('S03', {foc: () => env.o.position}); sfx('envelope', {v: .8}); await timed(.72, e => { env.o.position.lerpVectors(a, REST, e); env.o.rotation.y = .30 - .38 * e; }, 'settle'); sfx('stick', {v: .35}); await sleep(420); return ok();
  }
  // B01 — dấu sáp bật, nắp mở, thẻ trượt ra khỏi miệng bao rồi được nâng lên trước mắt. Chỉ máy này vẽ nội dung
  async function readMission(id, onAny, ok) {
    await loadFonts(); envelope(); if (!env.o.visible) { env.o.visible = true; env.o.position.copy(REST); env.o.rotation.set(0, -.08, 0); shot('S03', {foc: () => env.o.position, p: [X.S03.p[1], X.S03.p[1]], l: [X.S03.l[1], X.S03.l[1]], mm: 62}); }
    seal(); const d = missionDraft(id); env.setCard(d); env.apply(); const w = env.wax.getWorldPosition(V()); sfx('tape_tear', {v: .6}); fx.stars(w, 5, {s: .010, v: .28, c: [.86, .66, .26], L: .5}); await timed(.46, e => { env.P.flap = 1 - e; env.apply(); }, 'io'); sfx('envelope'); await timed(.50, e => { env.P.slide = 1 - e; env.apply(); }, 'io'); if (!ok()) return null;
    if (card) card.dispose(); card = new Card3D({mk, env: false}); card.setCard(d); card.o.scale.setScalar(CS); world.add(card.o); env.card.updateWorldMatrix(true, false); const p0 = V(), q0 = Q(), s0 = V(); env.card.matrixWorld.decompose(p0, q0, s0); env.card.visible = false; card.card.position.set(0, 0, 0);
    const cam = G.camera, e = cam.matrixWorld.elements, rt = V(e[0], e[1], e[2]), up = V(e[4], e[5], e[6]), bk = V(e[8], e[9], e[10]), q1 = Q().setFromRotationMatrix(new THREE.Matrix4().makeBasis(rt, bk, up.clone().negate())), dist = CS * CH / (2 * Math.tan(cam.fov * Math.PI / 360) * .60), p1 = cam.position.clone().addScaledVector(bk, -dist).addScaledVector(up, dist * .034); let sway = null;
    film.S.foc = () => (card ? card.o.position : env.o.position); film.S.foc2 = null; sfx('whoosh', {v: .35}); await timed(.78, (k, r) => { if (!card) return; card.o.position.lerpVectors(p0, p1, k); card.o.position.y += Math.sin(Math.PI * r) * .05; card.o.quaternion.slerpQuaternions(q0, q1, cl(k * 1.12, 0, 1)); }, 'io'); let t = 0; const tilt = Q(), ax = V(1, 0, 0), ay = V(0, 1, 0);
    sway = every(dt => { if (!card) return; t += dt; const a = calm() ? 0 : 1; card.o.position.copy(p1).addScaledVector(up, Math.sin(t * 1.3) * .0016 * a); card.o.quaternion.copy(q1).multiply(tilt.setFromAxisAngle(ax, Math.sin(t * .9) * .018 * a)).multiply(tilt.setFromAxisAngle(ay, Math.sin(t * .7 + 1) * .012 * a)); }); sfx('fold', {v: .6});
    const b = el('div', 'envb', `<button type="button" class="bt p">Sẵn sàng</button><button type="button" class="bt">Chơi tự do</button><small>Chỉ mình bạn thấy thẻ này</small>`), [rb, ab] = b.children; U.root.appendChild(b); if (id === 'any') ab.hidden = true; ab.onclick = async () => { ab.disabled = true; await onAny(); sfx('fold'); await timed(.16, k => { if (card) card.o.scale.set(CS * (1 - k), CS, CS); }); if (!card) return; card.setCard(missionDraft('any')); await timed(.2, k => { if (card) card.o.scale.set(CS * Math.max(.001, k), CS, CS); }, 'settle'); ab.hidden = true; }; rb.focus({preventScroll: true});
    return {ready: new Promise(res => { rb.onclick = () => { rb.disabled = true; res(true); }; }), async close(fast) { b.remove(); sway && sway(); if (!card) return; const c = card; card = null; if (!fast) { sfx('fold', {v: .5}); const a = c.o.position.clone(), q = c.o.quaternion.clone(); await timed(.42, k => { c.o.position.lerpVectors(a, p0, k); c.o.quaternion.slerpQuaternions(q, q0, k); }, 'io'); } c.dispose(); if (env) { env.card.visible = true; seal(); env.o.visible = !fast; } }};
  }
  /** xong thẻ của mình, chờ người kia: hai người đứng đó, liếc nhau */
  function waiting() { hand = null; if (env) env.o.visible = true; play('bin', [[0, {hands: 'hips', ex: 'smile', headK: .55, tilt: .05}], [2.2, {look: V(5.7, .65, -2.6), tilt: -.05}], [4.0, {look: headOf('vy'), ex: 'cocky', tilt: .10}]]); play('vy', [[0, {hands: 'hips', ex: 'smile', headK: .55, tilt: -.08}], [1.6, {tilt: -.16, ex: 'cat'}], [3.4, {look: V(5.7, .65, -2.6), tilt: 0}], [5.2, {look: headOf('bin'), ex: 'smile'}]]); shot('S04', {foc: headOf('vy'), d: 9}); }
  /** S04 — cả hai sẵn sàng: gật đầu rồi mỗi người quay về một phía, máy giữ trục cũ */
  async function split(ok) {
    if (env) env.o.visible = false; hand = null; play('bin', [[0, {hands: 'hips', ex: 'smile', headK: .6}], [.15, {nod: 1.1, ex: 'cocky'}], [.95, {look: V(1.0, .9, -1.6), headK: 1, tilt: -.05, lean: .05, hands: 'rest'}]], HUBP, false); play('vy', [[0, {hands: 'hips', ex: 'smile', headK: .6}], [.38, {nod: 1.0, ex: 'squeal'}], [1.05, {look: V(10.4, .9, -1.3), headK: 1, tilt: .06, hands: 'rest'}]], HUBP, false); shot('S04', {foc: headOf('bin'), d: 2.4}); sfx('bell', {v: .55}); await sleep(1450); return ok();
  }
  // ================================================================ W03: hai người sau bàn tập kết, hai món quà trước mặt. Nhìn nhau, gật, cùng cúi xuống món quà của mình
  const OP = {bin: {...W3.self.bin, yaw: .30}, vy: {...W3.self.vy, yaw: -.30}}, slotAt = id => V(...W3.slot[id]);
  const T2 = {p: [[5.80, 1.36, -.78], [5.77, 1.32, -.96]], l: [[5.70, .80, -3.28], [5.70, .80, -3.28]], mm: 38, d: 2.4, e: 'drift', ap: .34, light: 'two'};
  /** đèn của một người sau bàn: cùng phía với cả bàn, vũng sáng ôm người đó */
  const face = (id, s = 0) => { const x = OP[id].x, q = id === 'bin' ? 1 : -1; return {p: [[x + q * (.34 + s), 1.13, -1.86], [x + q * (.31 + s), 1.12, -1.95]], l: [[x + q * .05, .90, -3.36], [x + q * .05, .90, -3.36]], mm: 47, e: 'drift', ap: .60, light: 'close'}; };
  async function tableIntro(t1, me, ok) {
    const at = async s => { const w = t1 + s * 1000 - now(); if (w > 0) await sleep(w); return ok(); }, bx = id => () => slotAt(id).setY(.75);
    play('bin', [[0, {hands: 'wide', look: bx('bin'), ex: 'smile', headK: .7}], [1.2, {look: headOf('vy'), ex: 'smile', tilt: .06}]], OP); play('vy', [[0, {hands: 'wide', look: bx('vy'), ex: 'wow', lean: .08, headK: .7}], [1.5, {look: headOf('bin'), ex: 'smile', lean: 0, tilt: -.08}]], OP);
    film.shot({p: [[7.55, 1.52, -.55], [7.05, 1.42, -.85]], l: [[5.75, .78, -3.05], [5.72, .78, -3.10]], mm: [33, 35], d: 2.2, e: 'drift', foc: headOf('vy'), ap: .26, light: 'room'}); sfx('jingle', {v: .45}); if (!await at(-3.15)) return;
    play('bin', [[0, {hands: 'wide', look: headOf('vy'), ex: 'smile', headK: .6}], [.45, {ex: 'cocky', lean: .08, tilt: .08}], [1.25, {nod: 1, ex: 'smile'}]], OP); play('vy', [[0, {hands: 'wide', look: headOf('bin'), ex: 'smile', headK: .6}], [.80, {hands: 'chest', ex: 'squeal', lean: .04, tilt: -.12}], [1.40, {nod: 1}]], OP);
    film.shot({...T2, d: 2.0, foc: headOf('bin'), rack: {at: .5, to: headOf('vy')}}); Vo.say('H01_1', {force: true}); if (!await at(-1.75)) return; Vo.say('H01_2', {force: true}); if (!await at(-1.15)) return;
    openPose(me); const g = me === 'bin' ? 'vy' : 'bin'; play(g, [[0, {hands: 'wide', look: bx(g), ex: 'smile', lean: .10}]], OP, false); const b = slotAt(me), q = me === 'bin' ? 1 : -1; film.move({p: [b.x + q * .52, 1.38, b.z + 1.74], l: [b.x + q * .02, .90, b.z - .02], mm: 42, d: 1.25, e: 'io', foc: () => slotAt(me).setY(.72), ap: .34, light: 'open'}); await at(0);
  }
  /** dáng người đang mở quà: đứng sau hộp, tay tựa mép bàn, mắt dõi theo việc trên bàn */
  const openPose = (id, cut = false) => play(id, [[0, {hands: 'wide', look: () => slotAt(id).setY(.75), ex: 'smile', lean: .10, headK: .70, tilt: .03}], [3.4, {tilt: -.05, ex: 'wow'}], [6.2, {tilt: .04, ex: 'smile'}]], {[id]: W3.self[id]}, cut);
  const say1 = (id, mood) => Vo.say(id === 'bin' ? (mood === 'funny' ? 'H07_3' : 'H07_1') : mood === 'funny' ? 'H07_6' : 'H07_2', {force: true});
  // ================================================================ CẦM – ĐẶT – NHẤC: món quà luôn dính vào hai bàn tay đúng lúc tay chạm, và chỉ rời tay khi đã nằm yên trên mặt đỡ
  const fwd = (P, d, y = 0) => V(P.x + Math.sin(P.yaw) * d, y, P.z + Math.cos(P.yaw) * d);
  /** o: gốc ở đáy. k = 1 đang ôm · 0 đang ở chỗ đặt (at, yaw). Trả về {k, at, sides, off} */
  function holder(id, o, [w, h, d], {at = V(), yaw = 0, k = 1, lift = h * .50, stay = false} = {}) {
    const H = {k, at, yaw, w, h, d, arc: .05, hands: [[w * .94, -.165, .150], [-w * .94, -.165, .150]]}, tmp = V();
    H.side = q => () => { const c = who(id), y = c ? c.P.yaw : 0; return tmp.copy(o.position).add(V(Math.cos(y) * q * w * 1.02 - Math.sin(y) * d * .42, h * .30, -Math.sin(y) * q * w * 1.02 - Math.cos(y) * d * .42)).clone(); }; H.reach = {l: H.side(1), r: H.side(-1)};
    const upd = () => { const c = who(id); if (!c) return; const T = act.of(c).act, a = T.handPos('l', V()).add(T.handPos('r', V())).multiplyScalar(.5), y = c.P.yaw; a.add(V(Math.sin(y) * d * .80, -lift, Math.cos(y) * d * .80)); o.position.lerpVectors(H.at, a, H.k); o.position.y += Math.sin(Math.PI * H.k) * H.arc; const dy = Math.atan2(Math.sin(y - H.yaw), Math.cos(y - H.yaw)); o.rotation.set(0, H.yaw + dy * H.k, 0); if (H.after) H.after(); };
    const o1 = every(upd); H.off = () => { o1(); temps.delete(H); }; H.now = upd; if (!stay) temps.add(H); /* stay: quà ôm khi đi lại, sống theo trạng thái ván chứ không theo cảnh phim */ return H; }
  const DIM = s => [BW * s * .5, BH * s, BD * s * .5];
  // ================================================================ S32: hai tay với xuống, chạm, NHẤC món quà ra khỏi hộp thật → ngắm → ngước nhìn người tặng → người tặng đáp → hai người chung khung → đặt lại vào hộp
  /** o = chính món quà đang nằm trong hộp (gốc ở đáy), id = người nhận. Vật chỉ rời hộp khi hai tay đã áp vào, chỉ rời tay khi đã nằm lại trong hộp */
  async function reaction(id, o, mood, ok) {
    const g = id === 'bin' ? 'vy' : 'bin', q = id === 'bin' ? 1 : -1, PO = {bin: {...W3.self.bin, yaw: .10}, vy: {...W3.self.vy, yaw: -.10}}, PO2 = {bin: {...W3.self.bin, yaw: .34}, vy: {...W3.self.vy, yaw: -.34}}, sz = new THREE.Box3().setFromObject(o).getSize(V()), w = cl(sz.x * .5, .045, .115), d = cl(sz.z, .06, .17), at = o.position.clone(), H = holder(id, o, [w, sz.y, d], {at, yaw: 0, k: 0, lift: cl(sz.y * .42, .03, .075)}), hy = W3.top + BH * GS - .012 + cl(sz.y * .42, .03, .075) - (id === 'bin' ? .874 : .812);   // tay đưa món quà lên CAO HƠN vách sau của hộp nên không bị hộp che
    const HOLD = [[w * .96, hy, .190], [-w * .96, hy, .190]], HUG = [[w * .90, hy + .005, .172], [-w * .90, hy - .008, .172]]; H.hands = HOLD; const itm = () => o.position.clone().setY(o.position.y + sz.y * .6);
    const E = {funny: ['wow', 'laugh', 'laugh'], scary: ['shout', 'worry', 'laugh'], cute: ['wow', 'squeal', 'smile'], warm: ['wow', 'smile', 'smile'], home: ['wow', 'squeal', 'smile']}[mood] || ['wow', 'smile', 'smile'], fun = mood === 'funny' || mood === 'scary', x = PO[id].x;
    try {
      play(id, [[0, {hands: 'wide', look: itm, ex: 'wow', lean: .12, headK: .8}], [.12, {lean: .24, reach: H.reach}], [.58, {grip: .5, wrist: -.8}], [.66, {reach: {}, hands: HOLD, wrist: -1.0, lean: mood === 'scary' ? -.08 : -.02, ex: E[0]}], [1.45, {ex: E[1], tilt: .09, shake: fun ? .35 : 0}], [2.05, {look: headOf(g), headK: .62, tilt: -.05, shake: 0, ex: E[2]}]], PO, false); play(g, [[0, {hands: 'wide', ex: 'hmm', look: headOf(id), lean: .06, headK: .6}]], PO, false);
      film.move({p: [x + q * .40, 1.20, -1.80], l: [x + q * .03, .93, -3.32], mm: 43, d: 1.15, e: 'io', foc: itm, ap: .46, light: 'close'}); sfx('fold', {v: .3}); await sleep(480); sfx('paper_grab', {v: .4}); await sleep(80); await timed(.62, k => { H.k = k; }, 'io'); H.k = 1; if (!ok()) return; film.S.foc = headOf(id); say1(id, mood); await sleep(1500); if (!ok()) return;
      play(g, [[0, {hands: 'wide', ex: 'hmm', look: headOf(id), lean: .06, headK: .42}], [.22, {ex: 'smile', lean: -.02, tilt: -.05, hands: g === 'vy' ? 'giggle' : 'chest'}], [.62, {ex: g === 'vy' ? 'snicker' : 'shy', shake: .22, tilt: -.08}]], PO2, false); film.shot({...face(g, .06), d: 1.5, foc: headOf(g)}); await sleep(1400); if (!ok()) return;
      play(id, [[0, {hands: HOLD, wrist: -1.0, look: headOf(g), ex: E[2], headK: .6, grip: .5}], [.30, {hands: HUG, lean: -.03, tilt: -.12 * q, side: .04}], [1.0, {nod: .5}], [2.0, {look: () => at.clone().setY(.75), lean: .22, tilt: 0, hands: HOLD, ex: 'smile', headK: .7}], [2.55, {reach: H.reach}], [2.95, {reach: {}, wrist: 0, grip: .1, hands: 'wide', lean: .08}]], PO, false); play(g, [[0, {hands: 'chest', look: headOf(id), ex: 'smile', headK: .6}], [.45, {lean: .05, tilt: .10 * q}], [1.15, {look: itm}], [1.75, {look: headOf(id), ex: 'squeal', hands: 'wide'}]], PO, false); film.shot({...T2, d: 3.4, foc: headOf(id)}); await sleep(2080); await timed(.62, k => { H.k = 1 - k; }, 'io'); H.k = 0; H.now(); sfx('drop', {v: .35}); await sleep(480);
    } finally { H.off(); }
  }
  // ================================================================ S24: đứng ở bàn gói, ôm món quà của mình lên (thiệp kẹp trên nắp, dưới tay)
  /** phong bì dựng đứng áp sau hộp (giữa hộp và ngực người ôm), mép trên nhô khỏi nắp nên vẫn thấy có thư đi kèm; không chạm nơ */
  const RQ = Q().setFromEuler(new THREE.Euler(PI2 - .06, 0, 0)), ride = (e, g) => { const f = () => { if (!e.o.parent || !g.o.parent) return; e.o.position.set(.012, BH * GS - .034, -(BD * GS * .5 + .011)).applyQuaternion(g.o.quaternion).add(g.o.position); e.o.quaternion.copy(g.o.quaternion).multiply(RQ); }; f(); return every(f); };
  async function pickUp(id, g, e, ok) {
    const P = W1.self, at = V(...W1.pick), H = holder(id, g.o, DIM(GS), {at, yaw: W1.yaw + .06, k: 0}), PO = {[id]: P}, cam = V(.55, 1.16, -.20), L1 = {...LIGHT.bench, kp: [-.10, 2.35, -.55], rp: [2.6, 1.6, -3.4], rc: [.80, .62, .50], ft: [1.0, .95, -1.68]}; g.o.visible = true; H.now(); const offR = ride(e, g); temps.add({off: offR});
    play(id, [[0, {hands: 'edge', look: () => at.clone().setY(.90), ex: 'smile', lean: .06, headK: .62, grip: .3}], [1.4, {tilt: .10, ex: 'cocky'}], [3.0, {tilt: -.04, ex: 'smile'}]], PO);
    film.shot({p: [[.50, 1.30, .02], [.56, 1.28, -.08]], l: [[1.00, .97, -1.68], [1.00, .97, -1.68]], mm: [38, 39], d: 9, e: 'settle', foc: headOf(id), ap: .36, light: L1}); H.P = P; H.cam = cam; H.offR = offR; H.hands = [[H.w * .94, -.078, .165], [-H.w * .94, -.078, .165]]; return H;
  }
  async function pickGo(id, H, ok) {
    const P = H.P, PO = {[id]: P}; play(id, [[0, {hands: 'edge', look: () => H.at.clone().setY(.88), ex: 'smile', lean: .10, headK: .7, grip: .1}], [.24, {lean: .26, reach: H.reach, wrist: -.5}], [.80, {grip: .5, wrist: -1.0}], [.92, {reach: {}, hands: H.hands, lean: -.05, look: () => H.at.clone().setY(1.0)}], [1.55, {lean: .0, tilt: .08, ex: 'squeal'}], [2.1, {look: () => H.cam.clone().setY(1.0), headK: .55, ex: 'smile'}]], PO, false);
    film.move({p: [.72, 1.20, -.26], l: [1.02, 1.00, -1.68], mm: 42, d: 2.6, e: 'soft', foc: headOf(id), ap: .42}); await sleep(720); sfx('paper_grab', {v: .55}); await sleep(120); await timed(.66, k => { H.k = k; }, 'io'); H.k = 1; if (!ok()) return false; await sleep(260); play(id, [[0, {reach: {}, hands: H.hands, wrist: -1.0, grip: .5, lean: -.03, look: () => H.at.clone().setY(1.0), ex: 'smile', headK: .6}], [.35, {tilt: .08, ex: 'squeal', look: () => H.cam.clone().setY(1.05)}]], {[id]: {...P, yaw: P.yaw + .75}}, false); await sleep(160); Vo.say('F01'); await sleep(1250); return ok();
  }
  // ================================================================ S25: tới bàn tập kết, đặt món quà xuống đúng chỗ của người kia, rồi đặt phong bì bên cạnh
  async function deposit(id, g, e, ok) {
    const to = id === 'bin' ? 'vy' : 'bin', q = to === 'vy' ? 1 : -1, P = {...W3.self[to]}, P2 = {...P, x: P.x - q * .15}, at = V(...W3.slot[to]), ca = V(...W3.card[to]), H = holder(id, g.o, DIM(GS), {at, yaw: 0, k: 1}), PO = {[id]: {...P, z: P.z - .02}}, offR = ride(e, g); temps.add({off: offR}); g.o.visible = e.o.visible = true;
    play(id, [[0, {wrist: -1.0, hands: H.hands, look: () => at.clone().setY(.62), ex: 'smile', lean: .02, headK: .66, grip: .5}], [.40, {lean: .10, tilt: .04}], [.62, {lean: .30, reach: H.reach}], [1.62, {reach: {}, wrist: 0, grip: .1, lean: .12, hands: [[.125, -.150, .170], [-.125, -.150, .170]]}], [2.0, {tilt: -.08, hands: 'edge', lean: .06}]], PO);
    film.shot({p: [[at.x - q * .78, 1.28, -1.42], [at.x - q * .66, 1.24, -1.56]], l: [[at.x - q * .06, .87, -3.24], [at.x - q * .08, .85, -3.22]], mm: [38, 39], d: 2.7, e: 'drift', foc: headOf(id), rack: {at: .34, to: () => g.o.position.clone().setY(.72)}, ap: .40, light: 'two'});
    await sleep(720); sfx('paper_grab', {v: .3}); await timed(.72, k => { H.k = 1 - k; }, 'io'); H.k = 0; H.now(); sfx('drop', {v: .6}); g.o.scale.y = GS * .985; timed(.18, k => { g.o.scale.y = GS * (.985 + .015 * k); }); await sleep(560); if (!ok()) return false; H.off();
    // phong bì: nhấc khỏi nắp hộp bằng tay trong, hạ xuống bên cạnh
    offR(); const h = q > 0 ? 'r' : 'l', hp = () => V(-q * .088, .004, .010).applyQuaternion(e.o.quaternion).add(e.o.position), p0 = e.o.position.clone(), q0 = e.o.quaternion.clone(), q1 = Q().setFromEuler(new THREE.Euler(0, -q * .10, 0)), up = p0.clone().add(V(-q * .055, .035, .012)), mid = V(ca.x - q * .01, p0.y + .02, ca.z + .02);
    play(id, [[0, {hands: 'edge', look: () => e.o.position, lean: .10, headK: .7, ex: 'smile', reach: {[h]: hp}}], [1.55, {reach: {}, lean: .04, hands: 'edge'}], [1.95, {look: () => V(5.7 - q * .2, 1.0, -1.4), headK: .55, ex: 'cocky', nod: .8, tilt: .06 * q}]], {[id]: P2}, false);
    await sleep(330); sfx('envelope', {v: .6}); const cur = new THREE.QuadraticBezierCurve3(up, mid, ca); await timed(.26, k => { e.o.position.lerpVectors(p0, up, k); }, 'io'); await timed(.62, k => { cur.getPoint(k, e.o.position); e.o.quaternion.slerpQuaternions(q0, q1, k); }, 'io'); sfx('stick', {v: .45}); await sleep(760); return ok();
  }
  // ================================================================ H08: đọc thiệp xong — mặt người đọc, rồi người viết, rồi hai người
  const POT = {bin: {...W3.self.bin, yaw: .22}, vy: {...W3.self.vy, yaw: -.22}};
  /** tấm thiệp ở lại trên tay người đọc cho tới cảnh kết */
  let held = null; const dropCard = () => { if (held && temps.delete(held)) held.off(); held = null; };
  async function readCard(id, card, ok) {
    const g = id === 'bin' ? 'vy' : 'bin', sx = id === 'bin' ? 1 : -1, B = POT[g], c3 = new Card3D({mk, env: false}); c3.setCard(card); c3.P.open = 1; c3.apply(); c3.o.scale.setScalar(CS * .92); world.add(c3.o); c3.o.traverse(o => { if (o.isMesh) o.castShadow = true; });
    const HOLD = [[.105, -.125, .165], [-.105, -.125, .165]], m4 = new THREE.Matrix4(), off = every(() => { const c = who(id); if (!c) return; const T = act.of(c).act, a = T.handPos('l', V()).add(T.handPos('r', V())).multiplyScalar(.5), y = c.P.yaw, e = T.headPos(V()).add(V(0, .10, 0)); a.add(V(Math.sin(y) * .062, .044, Math.cos(y) * .062)); const bk = e.sub(a).normalize().multiplyScalar(.55).add(V(-Math.sin(y), 0, -Math.cos(y))).normalize(), rt = V(-Math.cos(y), 0, Math.sin(y)), up = V().crossVectors(bk, rt).normalize(); c3.o.position.copy(a).addScaledVector(rt, .066); c3.o.quaternion.setFromRotationMatrix(m4.makeBasis(rt, bk, up.clone().negate())); }), at = () => c3.o.position; dropCard(); held = {off() { off(); c3.dispose(); }}; temps.add(held);
    try {
      play(id, [[0, {hands: HOLD, wrist: -1.25, look: at, headK: .50, ex: 'pose', lean: .03, eyes: [-.12, 0]}], [.45, {eyes: [.14, 0]}], [.85, {eyes: [-.12, -.05], ex: 'smile'}], [1.3, {eyes: [.14, -.05], tilt: .08}], [1.75, {ex: 'squeal', lean: -.03}]], POT); play(g, [[0, {hands: 'shy', look: headOf(id), ex: 'hmm', headK: .40}]], POT); film.shot({...face(id), d: 2.6, foc: headOf(id)}); sfx('fold', {v: .3}); await sleep(2350); if (!ok()) return;
      play(g, [[0, {hands: 'shy', look: headOf(id), ex: 'hmm', headK: .34, lean: .04}], [.35, {ex: 'smile', lean: -.03, hands: 'chest', tilt: -.08 * sx}], [.95, {ex: 'shy', look: () => V(B.x, .4, B.z + 1), tilt: .05}]], POT); play(id, [[0, {hands: HOLD, wrist: -1.25, look: headOf(g), ex: 'smile', headK: .6}]], POT); film.shot({...face(g), d: 1.6, foc: headOf(g)}); await sleep(1500); if (!ok()) return;
      play(id, [[0, {hands: HOLD, wrist: -1.25, look: headOf(g), ex: 'smile', headK: .6}], [.35, {hands: [[.085, -.095, .150], [-.085, -.095, .150]], lean: .02, tilt: -.12 * sx, side: .05 * sx, ex: 'squeal'}]], POT); play(g, [[0, {hands: 'chest', look: headOf(id), ex: 'smile', headK: .6}], [.55, {lean: .05, tilt: .12 * sx}], [1.1, {nod: .6}]], POT); film.shot({...T2, d: 2.4, foc: headOf(id)}); await sleep(2100);
    } finally { void 0; }
  }
  // ================================================================ I01: khép lại — hai người, hai món quà trên bàn; máy lùi ra cả gian phòng
  const FIN = {bin: {...W3.self.bin, x: 5.32, yaw: .30}, vy: {...W3.self.vy, x: 6.08, yaw: -.30}};
  async function finaleScene(ok) {
    dropCard();
    const star = () => V(5.7, 1.5, -1.2); play('bin', [[0, {hands: 'clasp', look: headOf('vy'), ex: 'smile', headK: .55}], [.6, {ex: 'laugh', shake: .25, lean: .05}], [1.5, {shake: 0, ex: 'smile', side: -.05, tilt: -.10}], [2.9, {look: star, headK: .65, ex: 'pose', hands: 'hips'}], [4.6, {look: headOf('vy'), ex: 'smile', headK: .55, tilt: -.06}]], FIN); play('vy', [[0, {hands: 'chest', look: headOf('bin'), ex: 'squeal', headK: .55}], [.7, {hands: 'giggle', ex: 'laugh', shake: .3}], [1.6, {hands: 'clasp', shake: 0, ex: 'smile', side: .07, tilt: .16}], [3.1, {look: star, headK: .7, ex: 'wow', tilt: 0}], [4.8, {look: headOf('bin'), ex: 'smile', headK: .55, tilt: .10}]], FIN);
    film.shot({...T2, p: [[5.72, 1.26, -1.05], [5.72, 1.24, -1.20]], l: [[5.70, .84, -3.32], [5.70, .84, -3.32]], mm: 42, d: 2.7, foc: headOf('vy')}); sfx('jingle', {v: .4}); await sleep(350); Vo.say(Math.random() < .5 ? 'I01_1' : 'I01_2', {force: true}); await sleep(2300); if (!ok()) return;
    film.shot({p: [[6.30, 1.30, -1.15], [7.35, 1.66, .10]], l: [[5.72, .82, -3.25], [5.62, .86, -3.40]], mm: [36, 31], d: 5.4, e: 'soft', foc: headOf('bin'), ap: .22, light: 'room'}); await sleep(900); U.film('Trao quà xong rồi', 'Hai món quà đã vào kỷ niệm'); await sleep(3700); U.film(null); await sleep(250); return ok();
  }
  function clear() { for (const x of [...temps]) { temps.delete(x); if (x.off) x.off(); else x.removeFromParent(); } hand = null; if (env) env.o.visible = false; if (card) { card.dispose(); card = null; } U.film(null); }
  return {step(dt) { for (const f of [...live]) f(dt); }, play, shot, X, headOf, timed, every, opening, insert, readMission, waiting, split, tableIntro, openPose, reaction, pickUp, pickGo, deposit, ride, readCard, finaleScene, holder, DIM, FIN, POT, OP, clear, envelope, inHand, get env() { return env; }, get card() { return card; }};
}
