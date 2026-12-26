// 🦌 CHUYẾN XE NOEL EXPANSE — mùa Giáng sinh, sân thượng nhà L2 (map xmasdeck). Hợp đồng: Noel Expanse Cinematic QTE Direction Bible (22.12), 54 cảnh S00–S53, 5 sự kiện phối hợp.
// Luồng: ghim → mời → chạy tới xe, lên xe, cất cánh qua cổng (ROOF) → màn đen, đổi sang thành phố Noel_Expanse_World → bay hết tuyến C00–C05 (CITY) → màn đen → hạ xuống sân (LAND) → trả đúng mọi thứ.
// Thành phố là thế giới thứ hai trong CÙNG engine (src/features/noel/world.js), không phải đổi iframe map: hai người giữ nguyên kết nối, nhân vật và trạng thái phòng.
// Module: noel/timeline (cảnh, sự kiện, phiên) · route (tuyến, đồng hồ) · shots (máy quay) · perf + actor (diễn xuất) · rig (xe) · stage (đèn, hậu kỳ, hạt) · ui (QTE) · world (thành phố).
import * as THREE from 'three';
import {MAP_CONFIGS} from '../map-configs.js';
import {SFX} from '../sfx.js';
import {hold, toast} from '../ui/overlay.js';
import {SHEET, LEN, KEYS, HOLD, T50, ORDER, cue, cueAt, buildEvents, assisted, clockOffset, createSession} from './noel/timeline.js';
import {buildCurve, buildMotion, buildPose, TREE} from './noel/route.js';
import {SHOTS, QPOS, shotPose} from './noel/shots.js';
import {perfAt, HAND} from './noel/perf.js';
import {createRig, S} from './noel/rig.js';
import {createStage} from './noel/stage.js';
import {standClip} from './santa/acting.js';
import {placeHand, easeWrist} from './santa/grasp.js';
import {Actor, Springs} from './noel/actor.js';
import {mountNoelUi} from './noel/ui.js';
import {DRESS, LAMPS} from './noel/dress.js';
import {createRideAudio} from './noel/audio.js';

const PARK = new THREE.Vector3(24.05, 0.03, -8.78), PARK_YAW = Math.PI / 2;                 // xe đậu, mũi quay ra cổng (+x). Bố cục sân thượng giữ nguyên
const OUTP = {A: [23.05, -7.10], B: [23.45, -6.42]};                                         // chỗ đứng khi xuống xe (bên phải xe)
const NAME = {bin: 'Bin', vy: 'Vy'}, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const cl = (x, a, b) => Math.max(a, Math.min(b, x)), lerp = (a, b, t) => a + (b - a) * t, sm = t => { t = cl(t, 0, 1); return t * t * (3 - 2 * t); }, sm5 = t => { t = cl(t, 0, 1); return t * t * t * (10 + t * (6 * t - 15)); }, wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const T0 = id => cue(id).t0, T1 = id => cue(id).t1, READY_MS = 60000;
// đường chạy tới xe (x, z three): ban công trước → lối vào sân → cạnh xe
// R3-06: đi giữa khe chậu cây (20; −4,0) và góc lan can (20; −2,65), tới đúng chỗ hở bên hông xe (chỗ thành thấp), không cắt qua lan can / tay ghế
const RUN = [[12.6, -1.6], [15.5, -1.95], [18.0, -2.55], [19.3, -3.08], [20.3, -3.30], [21.3, -4.05], [21.95, -5.3], [22.6, -6.45], [23.3, -7.12], [24.05, -7.40]], RUN_V = 3.6;

export default {
  id: 'xmas-ride',
  async init(ctx) {
    if (ctx.mapId !== 'xmasdeck' || !MAP_CONFIGS.xmasdeck) return;
    const V = window.VY; if (!V || !V.scene) return;
    const scene = V.scene, camera = V.camera, controls = V.controls, api = V.api, renderer = V.renderer, me = ctx.slot || 'bin', them = ctx.other || (me === 'bin' ? 'vy' : 'bin');
    const toon = m => { try { if (api.toonMat) api.toonMat(m); } catch (e) {} return m; };
    const G = await createRig({toon}), rig = G.rig, P = G.P; scene.add(rig, G.props);
    const stage = createStage({api, scene, camera, renderer, rig: G}), K = stage.K;
    const U = mountNoelUi({me, onExit: () => quit()});

    // ================================================================ TUYẾN + ĐỒNG HỒ
    const curve = buildCurve(), motion = buildMotion(curve, KEYS, HOLD), path = buildPose(curve, motion), turns = turnDirs();
    function turnDirs() { const q0 = buildEvents().canal.q0, y = t => path.yaw(t, 14); return [q0 + .7, q0 + 2.2].map(t => (wrap(y(t + .55) - y(t - .55)) > 0 ? 'right' : 'left')); }
    const EV = buildEvents(turns), EVA = assisted(EV);
    console.log('[noel] tuyến ' + curve.L.toFixed(0) + ' m · CITY ' + LEN.city.toFixed(1) + ' s · khúc cua ' + turns.join(','));
    // cất cánh: bảng quãng đường theo thời gian từ S07
    const tauE = LEN.roof - T0('S03C') + 1, RS = (() => { const n = Math.ceil(tauE * 60), s = [0]; for (let i = 1; i <= n; i++) { const t = i / 60, v = 6 * sm5(t / 2.6) * (t < 2.6 ? 1 : 1) + 9 * sm5((t - 2.5) / 4.2); s.push(s[i - 1] + v / 60); } return t => { const x = cl(t * 60, 0, n - 1), i = Math.floor(x); return s[i] + (s[i + 1] - s[i]) * (x - i); }; })();
    const rise = s => 15.5 * sm((s - 7.4) / 72) + .22 * sm((s - 6.9) / 3);
    const roofPose = t => { const s = RS(Math.max(0, t - T0('S03C'))), s2 = s + .5; return {p: [PARK.x + s, -PARK.z, PARK.y + rise(s)], yaw: Math.PI / 2, pitch: Math.atan2(rise(s2) - rise(s), .5) * 1.15, roll: .05 * sm((s - 20) / 40), v: s > .01 ? (RS(Math.max(0, t - T0('S03C')) + .02) - s) / .02 : 0}; };
    // về nhà: bay thẳng từ thành phố ở chân trời (+x) vào cổng, mũi hướng vào nhà. D = quãng còn lại tới chỗ dừng (m); giảm tốc đều nên cao độ, tốc độ, hướng đều liền mạch
    const LSTOP = 26.8, LA = 3.5, TSTOP = 7.0, DT0 = 3.0, TDN = TSTOP - Math.sqrt(2 * DT0 / LA), landD = t => { const u = Math.max(0, TSTOP - t); return .5 * LA * u * u; };
    const landH = d => .062 * Math.pow(Math.max(0, d - DT0), 1.36), landZ = d => -24 * sm5((d - 13) / 78);        // z lệch: từ phía bắc lượn vào trục cổng
    // Tuần lộc DẪN xe: cả đoàn nằm trên cùng một đường bay, tuần lộc ở phía trước LT mét. Tuần lộc hướng theo tiếp tuyến tại chỗ NÓ đang đứng; xe hướng về phía tuần lộc (dây cung) → đầu đoàn vào cua trước, xe bị kéo theo sau, không xoay cứng cả khối
    const LT = 3.3, landTeam = t => { const d = landD(t) - LT, e = .5; return {yaw: -Math.PI / 2 - Math.atan((landZ(d + e) - landZ(d - e)) / (2 * e)), pitch: -Math.atan((landH(Math.max(0, d + e)) - landH(Math.max(0, d - e))) / (2 * e)) * sm((d - DT0 + LT) / 6)}; };
    const landPose = t => { const d = landD(t), e = .4, sl = (landH(d) - landH(Math.max(0, d - LT))) / LT, dz = (landZ(d) - landZ(d - LT)) / LT, dz2 = (landZ(d + 5) - 2 * landZ(d) + landZ(d - 5)) / 25, v = LA * Math.max(0, TSTOP - t), b = t - TDN, fl = sm((d - DT0) / 5);
      return {p: [LSTOP + d, -(PARK.z + landZ(d)), PARK.y + landH(d) + (b > 0 ? .035 * Math.exp(-b * 5) * Math.abs(Math.sin(b * 11)) : 0)], yaw: -Math.PI / 2 - Math.atan(dz), pitch: -Math.atan(sl) * fl + .055 * sm((9 - d) / 5) * fl, roll: cl(-dz2 * v * v / 9.81 * .75, -.2, .2), v}; };
    const cityPose = t => ({p: path.pos(t, [0, 0, 0]), yaw: path.yaw(t), pitch: path.pitch(t), roll: path.roll(t), v: motion.v(t)});
    const poseOf = (seg, t) => (seg === 'city' ? cityPose(t) : seg === 'land' ? landPose(t) : roofPose(t));
    const PARKB = {p: [PARK.x, -PARK.z, PARK.y], yaw: Math.PI / 2};
    const LPARKB = {p: [LSTOP, -PARK.z, PARK.y], yaw: -Math.PI / 2}, LYAW = -Math.PI / 2, OUTL = {A: [LSTOP + .30, PARK.z - 1.42], B: [LSTOP - .60, PARK.z - 1.50]};   // chỗ dừng + chỗ đứng khi về
    const runLen = (() => { const L = [0]; for (let i = 1; i < RUN.length; i++) L.push(L[i - 1] + Math.hypot(RUN[i][0] - RUN[i - 1][0], RUN[i][1] - RUN[i - 1][1])); return L; })(), runC = new THREE.CatmullRomCurve3(RUN.map(p => V3(p[0], 0, p[1])), false, 'centripetal'); runC.arcLengthDivisions = 400; void runLen;

    // ================================================================ PHIÊN
    let A3 = null;
    let R = null, W = null, wLoad = null, wK = 0, last = {id: null, seg: null};
    const clk = {manual: null, now: () => clk.manual != null ? clk.manual : performance.timeOrigin + performance.now()};
    const sfx = (n, o) => { try { SFX.play(n, o); } catch (e) {} };
    const peerHere = () => !!(V.remote && V.remote.char && V.remote.char.visible);
    /** tải thành phố: bắt đầu ngay khi bấm ghim / nhận lời mời, chạy song song với phần sân thượng */
    const prep = () => { stage.loadProbe(); A3 && A3.load(); return wLoad || (wLoad = import('./noel/world.js').then(m => m.loadNoelWorld({renderer, onP: k => { wK = k; }})).then(async w => { W = w; const q = V.TP.quality; w.q.k = q === 'low' ? .55 : q === 'medium' ? .8 : 1; for (const n in DRESS) w.addProps(n, DRESS[n]); stage.setWorld(w); w.setOrigin(V3(...path.pos(0, [0, 0, 0]))); w.update(camera, .01, true); if (w.track) await w.plan(w.track, camera.aspect, () => new Promise(r => { let d = 0; const f = () => { if (!d) { d = 1; r(); } }; requestAnimationFrame(f); setTimeout(f, 60); })); await stage.warm(); return w; }).catch(e => { wLoad = null; console.error('[noel] tải thành phố lỗi', e); throw e; })); };

    // ================================================================ NHÂN VẬT
    const cast = {};      // A/B → {c, act, sp, id, fix}
    createRideAudio({camera, G, rig, cast}).then(a => { A3 = a; }).catch(e => console.warn('[noel] âm thanh', e));
    const _v = V3(), _w = V3(), _q = new THREE.Quaternion(), _e = new THREE.Euler(0, 0, 0, 'YXZ'), hL = V3(), hR = V3(), grip = V3(), BP = V3(), BN = V3(), BF = V3();
    const seatOf = r => (r === 'A' ? P.seatA : P.seatB), headOf = r => (r === 'A' ? P.headA : P.headB);
    /** dáng đứng yên: Bin = REST, Vy = dáng NEUTRAL của file. Clip IDLE của Vy là điệu nhún nhảy, không dùng trong phim */
    const standK = c => { if (c.id === 'vy' && c.K) { const n = standClip(c); if (n) { c.K.RIDE_STAND = n; return 'RIDE_STAND'; } } return c.acts[c.K.REST] ? 'REST' : 'IDLE'; };
    /** xuống xe xong: Vy đứng yên tới khi người chơi đi tiếp, rồi mới trả lại đúng bảng clip của game (REST / IDLE mặc định = quay ngang 90° rồi nhún nhảy) */
    const calm = c => { const k = standK(c); if (c.id !== 'vy' || k !== 'RIDE_STAND' || c.rideCalm) return; const K0 = {REST: c.K.REST, IDLE: c.K.IDLE}, n = c.K[k]; c.K.REST = c.K.IDLE = n; c.rideCalm = setInterval(() => { const q = c.cur, w = q === c.acts[c.K.WALK] || q === c.acts[c.K.RUN]; if (!w && c.P.mode === 'free' && c.char.parent) return; clearInterval(c.rideCalm); c.rideCalm = 0; if (c.K.REST === n) c.K.REST = K0.REST; if (c.K.IDLE === n) c.K.IDLE = K0.IDLE; }, 250); };
    function castIn(r, c) { if (!c) return null; const a = new Actor(c); c.P.mode = 'ride'; const hip = c.hip(), ck = 'CLIMBCHAIR_R'; return {c, act: a, sp: new Springs(), id: c.id, hip0: hip[ck].s.clone(), hip1: hip[ck].e.clone(), st: 'run', ex: '', clip: '', hold: 0, react: 0}; }
    const playC = (x, k, o) => { if (x.clip === k && !(o && o.restart)) return; x.clip = k; try { x.c.play(k, o); } catch (e) {} };
    // dáng ngồi: khung cuối của clip leo ghế (lưng thẳng, chân buông) — giữ nguyên bằng clampWhenFinished
    const _sr = V3(); function seatRoot(x, r, out) { rig.localToWorld(out.copy(seatOf(r))); return out.sub(_sr.copy(x.hip1).applyQuaternion(rig.quaternion)); }
    // R3-05/06 LÊN XE: lấy đà (chân trong bước lên bệ) → bật → vòng cung qua chỗ thành thấp → chạm nệm, nhún, êm lại. Bin lên trước, Vy đợi rồi theo sau. Toạ độ xe, tâm thân người
    const HOP0 = () => T0('S02A') + .02, HOPD = 1.62, BLAG = .46, BEND = .52, BZ = {A: [[-1.36, 0, 0], [-1.02, .78, .02], [-.20, 1.02, -.34]], B: [[-1.38, 0, -.50], [-1.10, .80, -.20], [-.62, 1.06, -.26]]};
    const warpU = t => (t < .40 ? .29 * Math.pow(t / .40, .9) : t < .98 ? .29 + .28 * (t - .40) / .58 : .57 + .43 * cl((t - .98) / .64, 0, 1));
    /** đặt gốc + clip theo đoạn: chạy → nhảy lên xe → ngồi → xuống xe */
    function placeActor(x, r, dt) {
      const seg = R.seg, t = R.t, ch = x.c.char;
      if (seg === 'roof' && t < HOP0() + HOPD + (r === 'B' ? BLAG : 0)) {
        const th = t - HOP0() - (r === 'B' ? BLAG : 0), L = runC.getLength(), Le = r === 'A' ? L : L - BEND;
        if (th < 0) { const tau = Math.max(0, HOP0() - .06 - t), br = .55, dl = tau > br ? RUN_V * (tau - br / 2) : RUN_V * tau * tau / (2 * br), lag = r === 'B' ? .34 * sm(dl / 2) : 0, s = cl(Le - dl - lag, 0, Le), u = s / L; runC.getPointAt(u, _v); runC.getTangentAt(Math.min(.999, u), _w);
          const side = r === 'B' ? .46 * sm(dl / 2.2) * (1 - .80 * Math.exp(-Math.pow((_v.x - 20.2) / 1.5, 2))) : 0, yawP = Math.atan2(_w.x, _w.z), v = tau > br ? RUN_V : RUN_V * tau / br, k = sm(1 - dl / .45); ch.position.set(_v.x + _w.z * side, PARK.y, _v.z - _w.x * side); ch.rotation.set(0, lerp(yawP, yawP + wrap(PARK_YAW - yawP), k), 0);
          x.st = 'run'; playC(x, v > 1.9 ? 'RUN' : v > .12 ? 'WALK' : standK(x.c), {fade: .14}); }
        else { if (x.st !== 'hop') { x.st = 'hop'; playC(x, 'CLIMBCHAIR_R', {fade: .10, once: true, restart: true}); } const u = warpU(th), cu = x.c.cur; if (cu) { cu.timeScale = 0; cu.time = u * cu.getClip().duration * .999; }
          const k = cl((th - .40) / .58, 0, 1), q = BZ[r], e = seatOf(r), v = 1 - k, hx = x.hip1.x * sm((u - .28) / .27), bx = (i, d) => v * v * v * q[0][i] + 3 * v * v * k * q[1][i] + 3 * v * k * k * q[2][i] + k * k * k * d, yE = e.y - x.hip1.y;
          const set = th > .98 ? (th - .98) : -1, sq = set > 0 ? -.055 * Math.exp(-set * 5.2) * Math.sin(set * 13) : 0, dip = -.030 * Math.sin(Math.PI * cl(th / .42, 0, 1)); _w.set(bx(0, e.x) - hx, bx(1, yE) + sq + (k <= 0 ? dip * .4 : 0), bx(2, e.z - x.hip1.z)); rig.localToWorld(_w); ch.position.copy(_w); ch.position.y = Math.max(ch.position.y, PARK.y); ch.quaternion.copy(rig.quaternion); x.landU = u; x.hopT = th; }
        x.c.P.pos.copy(ch.position); x.c.P.yaw = ch.rotation.y; return false;
      }
      const OFF = r === 'B' ? .15 : .95; if (seg === 'land' && t > T0('S16E') + OFF) {   // R3-06 xuống xe: chống tay, dướn khỏi nệm → qua chỗ thành thấp → tiếp đất, gối nhún → đứng yên nhìn nhau. Vy trước, Bin theo sau
        const th = t - T0('S16E') - OFF, D = 1.50, hp = x.c.hip().OFFCHAIR_R, o = OUTL[r]; if (x.st !== 'off') { x.st = 'off'; x.st2 = 0; playC(x, 'OFFCHAIR_R', {fade: .12, once: true, restart: true}); }
        if (th < D) { const u = th < .36 ? .34 * th / .36 : th < .86 ? .34 + .23 * (th - .36) / .50 : .57 + .43 * (th - .86) / .64, cu = x.c.cur; if (cu) { cu.timeScale = 0; cu.time = u * cu.getClip().duration * .999; }
          const k = cl((th - .34) / .52, 0, 1), v = 1 - k, e = seatOf(r), C = r === 'A' ? [[-.20, 1.00, -.34], [-1.00, .82, -.06]] : [[-.62, 1.02, -.26], [-1.12, .84, -.02]], en = [o[1] - PARK.z, 0, LSTOP - o[0]], st0 = [e.x, e.y - hp.s.y, e.z - hp.s.z], bz = i => v * v * v * st0[i] + 3 * v * v * k * C[0][i] + 3 * v * k * k * C[1][i] + k * k * k * en[i];
          const kh = sm((u - .30) / .30), hx = lerp(hp.s.x, hp.e.x, kh), hz = lerp(hp.s.z, hp.e.z, kh); _w.set(bz(0) - hx, bz(1), bz(2) - hz * (k)); rig.localToWorld(_w); ch.position.copy(_w); if (k >= 1) ch.position.y = PARK.y; ch.position.y = Math.max(PARK.y, ch.position.y); ch.quaternion.copy(rig.quaternion); x.offT = th; }
        else { const q = OUTL[r === 'A' ? 'B' : 'A']; if (x.st2 !== 1) { x.st2 = 1; playC(x, standK(x.c), {fade: .24}); } const y1 = Math.atan2(q[0] - o[0], q[1] - o[1]) + (r === 'A' ? -.62 : .62); ch.rotation.set(0, LYAW + wrap(y1 - LYAW) * sm((th - D - .10) / .60), 0); ch.position.set(o[0], PARK.y, o[1]); { const cu = x.c.cur, kf = cu && x.clip === standK(x.c) ? 1 - cl(cu.w ?? 1, 0, 1) : 0; if (kf > 0) ch.position.sub(_v.set(hp.e.x * kf, 0, hp.e.z * kf).applyQuaternion(ch.quaternion)); }   /* clip nhảy xuống kết thúc với hông LỆCH khỏi gốc; đổi sang dáng đứng (hông ở gốc) thì gốc phải dời đúng nhịp hoà clip, nếu không người giật ngang một cái */ x.offT = 9; }
        x.c.P.pos.copy(ch.position); x.c.P.yaw = ch.rotation.y; return th >= D;
      }
      if (x.st !== 'seat') { if (x.clip !== 'CLIMBCHAIR_R') { playC(x, 'CLIMBCHAIR_R', {fade: 0, once: true, restart: true}); if (x.c.cur) x.c.cur.time = x.c.cur.getClip().duration; } x.st = 'seat'; }
      seatRoot(x, r, _w); ch.position.copy(_w); ch.quaternion.copy(rig.quaternion); x.c.P.pos.copy(_w); _e.setFromQuaternion(rig.quaternion, 'YXZ'); x.c.P.yaw = _e.y; return true;
    }
    // đích nhìn (toạ độ xe)
    const LOOK = {hands: [-.17, 1.12, -.45], bell: [-.70, 1.20, -.20], road: [-.1, 1.0, 14], up: [0, 6, 13], down: [-4, -7, 7], front: [-1.5, 1.75, 4], front2: [1.2, 1.7, 3], bells: [-1.0, .62, .45], bag: [-.30, 1.30, -1.5]};
    const cityToRig = (b, o) => { W.toScene(b, o); return rig.worldToLocal(o); }, _b = V3();
    function lookPt(n, r, o) {
      if (Array.isArray(n)) return o.set(n[0], n[1], n[2]);
      if (n === 'peer') { const p = r === 'A' ? 'B' : 'A'; return cast[p] ? o.copy(headOf(p)) : o.set(...LOOK.front); }
      if (n === 'tree' || n === 'treetop') { if (R.seg !== 'city' || !W) return o.set(0, 3, 14); return cityToRig(_b.set(TREE.x, TREE.y, n === 'tree' ? 27 : 45), o); }
      if (n === 'hands') return o.set(seatOf(r).x, 1.12, -.45); if (n === 'star' && G.star.visible) { o.copy(G.star.position); return rig.worldToLocal(o); } if (n === 'star' && R.fx && R.fx.starP) return cityToRig(_b.copy(R.fx.starP), o);
      if (n === 'gift' && G.gifts[0].visible) { o.copy(G.gifts[0].position); return rig.worldToLocal(o); }
      return o.set(...(LOOK[n] || LOOK.road));
    }
    const blendH = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), lv = V3();
    // hộp quà trong lòng Bin (toạ độ xe): đáy tựa tay vịn, hai lòng bàn tay áp hai cạnh. Nửa cạnh hộp GH
    const GH = .27 * .62 / 2, giftC = (k = 0) => _gc.set(P.seatA.x, 1.172 + GH + .07 * k, -.700), _gc = V3(), _gp = V3();
    /** đường đi của hộp + chỗ đặt lòng tay phải so với tâm hộp, u = giây kể từ S14A */
    const _g0 = V3(), _g1 = V3(); function giftPath(u) { const a = sm((u - .52) / .36), b = sm((u - .84) / .50), an = b * Math.PI / 2; _g0.copy(P.giftSeat).lerp(_g1.set(-.165, 1.175 + GH, -.725), a).lerp(giftC(), b); return [_g0, _g1.set(-(GH + .014) * Math.sin(an), (GH + .030) * Math.cos(an), 0)]; }
    function giftPalm(st, s, k) { const n = st.h; if (n === 'giftGrab') return s === 'r' ? _gp.copy(P.giftSeat).add(VR.set(0, GH + .030, 0)) : null; if (n === 'giftLift') { const [c, o] = giftPath(R.t - T0('S14A')); return s === 'r' ? _gp.copy(c).add(o) : _gp.copy(giftC()).add(VR.set(GH + .035, 0, .02)); } if (n === 'gift') return _gp.copy(giftC(k)).add(VR.set((s === 'l' ? 1 : -1) * (GH + .014), 0, 0)); return null; }
    /** lớp diễn xuất: gọi trong finish() của nhân vật, sau clip */
    function act(id, dt) {
      if (!R || !R.live) return; const r = cast.A && cast.A.id === id ? 'A' : cast.B && cast.B.id === id ? 'B' : null, x = r && cast[r]; if (!x) return;
      const seated = placeActor(x, r, dt); if (!x.act.ok) return; const t = R.t, sp = x.sp, a = x.act, seg = R.seg; a.begin();
      const pf = perfAt(seg, r, t), st = pf.st, hipX = seatOf(r).x; let look = st.look, lean = st.lean.slice(), h = st.h && HAND[st.h], ex = st.ex, wv = 0, tn = st.h === 'tight' ? 1 : st.h === 'slack' ? 0 : .45;
      const free = !seated || (seg === 'roof' && t < HOP0() + HOPD - .30 + (r === 'B' ? BLAG : 0)) || x.st === 'off';                                         // đang chạy / nhảy / xuống xe: clip lo thân + tay, chỉ thêm đầu nhìn
      // ---- phản ứng theo thao tác thật
      const S1 = R.S, evk = R.evk, e = evk && EV[evk], mk = e ? S1.marks[r][evk] : null, lastM = mk && mk.length ? mk.filter(Boolean).at(-1) : null, sM = lastM ? t - lastM.at : 9;
      if (st.act && e && seg === 'city') { const hk = S1.role === r ? S1.holdK(t) : lastM ? 1 : 0;
        if (st.act === 'pull') { const k = Math.max(hk, lastM ? 1 - sm((sM - .5) / .5) * .4 : 0), A0 = HAND.reins, B0 = HAND.tight; h = {l: blendH(A0.l, B0.l, k), r: blendH(A0.r, B0.r, k), grip: 1, on: A0.on}; lean = [.10 - .24 * k, .05 + .06 * gust, 0]; tn = .45 + .55 * k; }
        else if (st.act === 'brace' && lastM) { h = HAND.barTight; lean = [.17, .05, .04]; ex = 'grit'; }
        else if (st.act === 'steer') { mk.forEach((m, i) => { if (m && t - m.at < .95) { h = turns[i] === 'right' ? HAND.steerR : HAND.steerL; lean = [.10, turns[i] === 'right' ? -.13 : .13, turns[i] === 'right' ? -.18 : .18]; ex = 'smile'; tn = .9; } }); }
        else if (st.act === 'bell' && sM < .5) { const k = Math.sin(Math.PI * sM / .5); h = {l: HAND.bell.l, r: [HAND.bell.r[0], HAND.bell.r[1] - .055 * k, HAND.bell.r[2] + .012 * k], grip: 1, on: HAND.bell.on}; ex = 'laugh'; }
        else if (st.act === 'strap') { const n = mk.filter(Boolean).length, k = cl(n / 3 - .33 * (1 - sm(sM / .16)) * (n ? 1 : 0), 0, 1); h = {l: blendH(HAND.strap.l, HAND.strapPull.l, k), r: blendH(HAND.strap.r, HAND.strapPull.r, k), grip: 1, on: HAND.strap.on}; lean = [lerp(.02, .16, k), .06, lerp(.22, .08, k)]; }
        else if (st.act === 'beats' && sM < .45) { const k = Math.sin(Math.PI * sM / .45); if (r === 'B') h = {l: HAND.bell.l, r: [HAND.bell.r[0], HAND.bell.r[1] - .060 * k, HAND.bell.r[2] + .010 * k], grip: 1, on: HAND.bell.on}; else { h = {l: blendH(HAND.reins.l, HAND.tight.l, k), r: blendH(HAND.reins.r, HAND.tight.r, k), grip: 1, on: HAND.reins.on}; tn = .45 + .55 * k; } lean = [.02 - .06 * k, 0, st.lean[2]]; ex = 'laugh'; }
        else if (st.act === 'gift') { const k = hk; h = {l: blendH(HAND.gift.l, HAND.giftUp.l, k), r: blendH(HAND.gift.r, HAND.giftUp.r, k), grip: .1, side: 1, on: HAND.gift.on}; lean = [.03 + .05 * k, -.02, -.06 + .10 * k]; } else if (st.act === 'star' && lastM) h = HAND.starUp; }
      if (st.react === 'wind') { const n = S1.out.wind ? S1.out.wind.n : 1; ex = n === 2 ? 'grit' : r === 'B' ? 'shout' : 'worry'; if (n < 2 && r === 'B') h = HAND.barTight; if (r === 'A') tn = n === 2 ? .95 : .6; }
      if (st.h === 'giftLift') { const [c, o] = giftPath(t - T0('S14A')); h = {...h, r: [c.x + o.x - hipX, c.y + o.y + .028, c.z + o.z - .040]}; }
      // ---- lò xo: thân chậm, đầu nhanh, tay giữa
      const rollN = R.rollV || 0, bob = Math.sin(t * 9.1 + (r === 'A' ? 0 : 1.3)) * .006 * cl(R.v / 12, 0, 1), br = Math.sin(t * 1.55 + (r === 'A' ? 0 : 1.9)), wt = Math.sin(t * .62 + (r === 'A' ? 0 : 2.6)) * .016 + Math.sin(t * .27 + (r === 'A' ? 1 : 0)) * .010, tk = sp.to('tk', A3 && A3.talk[r] ? 1 : 0, dt, 8), nod = tk * (.030 * Math.sin(t * 6.3) + .018 * Math.sin(t * 10.1 + 1)), stood = x.st === 'off' && x.st2 === 1;   /* dồn trọng tâm chậm; đang nói thì gật theo nhịp */
      const hopL = x.st === 'hop' && x.hopT != null ? (x.hopT < .40 ? .20 * sm(x.hopT / .30) : x.hopT < .98 ? .20 - .34 * sm((x.hopT - .40) / .25) + .24 * sm((x.hopT - .72) / .26) : .10 * Math.exp(-(x.hopT - .98) * 5)) : x.st === 'off' && x.offT < 1.5 ? (x.offT < .34 ? .24 * sm(x.offT / .30) : x.offT < .86 ? .24 - .26 * sm((x.offT - .34) / .2) : .22 * Math.exp(-(x.offT - .86) * 4.5) * sm((x.offT - .84) / .08)) : 0; const lf = sp.to('lf', free ? hopL : lean[0] + .012 * br + bob + tk * .03 - cl(R.acc || 0, -6, 6) * .015, dt, free && hopL ? 18 : 7, free ? 1 : .74), ls = sp.to('ls', free ? (stood ? wt * .6 : 0) : lean[1] + rollN * .55 + wt, dt, 6, .78), tw = sp.to('tw', free ? 0 : lean[2], dt, 6.5, .80);   /* thân có đà: vượt nhẹ rồi lắng, không trượt đều như máy */
      if (!free || Math.abs(lf) + Math.abs(ls) + Math.abs(tw) > .004) a.spine(lf, ls, tw);
      const hp = V3().copy(headOf(r)); lookPt(free && look === 'road' ? 'road' : look, r, lv); const dx = lv.x - hp.x, dy = lv.y - hp.y, dz = lv.z - hp.z, near = Math.hypot(dx, dz); let yaw = Math.atan2(dx, dz), pit = -Math.atan2(dy, near); if (look === 'peer') { yaw *= r === 'B' ? .54 : .74; pit *= .5; }   /* Vy ngồi sát máy quay: quay đầu vừa phải, mắt đi nốt phần còn lại → khán giả vẫn đọc được mặt */
      const back = Math.abs(yaw) > 1.9 ? Math.sign(yaw) * 1.75 : yaw, hy = cl(back - tw, -1.02, 1.02), hy2 = sp.to('hy', free ? (stood ? cl(hy, -.5, .5) * .55 : 0) : hy * .86, dt, 10, .86), hpz = sp.to('hp', free ? 0 : cl(pit, -.46, .52) * .82 - lf * .75, dt, 9, .84) + nod, hr = sp.to('hr', free ? 0 : -ls * .5 + (look === 'peer' ? (r === 'A' ? -.05 : .06) : 0), dt, 7);
      a.head(hy2, hpz + bob * 1.4, hr); if (x.c.look) x.c.look(cl((back - tw - hy2) * .55, -.22, .22) + .012 * Math.sin(t * .9 + (r === 'A' ? 2 : 0)), cl(-(pit - hpz) * .30, -.12, .12));
      if (r === 'A') x.ten = sp.to('ten', tn, dt, 12); if (x.w > .5 && h) x.on = h.on || null; else if (!h || free) x.on = null;
      // ---- tay
      const w = x.w = sp.to('w', free || !h ? 0 : 1, dt, 9);
      if (h) for (const s of ['l', 'r']) for (let i = 0; i < 3; i++) sp.to(s + i, h[s][i] + (i === 0 ? hipX : 0), w < .05 ? 1 : dt, h.on && h.on[s === 'l' ? 0 : 1] ? 13 : 11.5 - (s === 'r' ? 1 : 0), h.on && h.on[s === 'l' ? 0 : 1] ? 1 : .70);   // tay đang giữ vật thì chắc; tay làm cử chỉ thì có đà
      if (w > .01 && sp.v.l0) { if (h && h.wave) wv = 1; const wk = sp.to('wv', wv, dt, 8); for (const [s, hv] of [['l', hL], ['r', hR]]) { _v.set(sp.v[s + 0].x, sp.v[s + 1].x, sp.v[s + 2].x); if (s === 'r' && wk > .02) { _v.x += Math.sin(t * 9.5) * .035 * wk; _v.y += Math.cos(t * 9.5) * .012 * wk; }
          if (r === 'A') { const C = x.cor || (x.cor = {l: V3(), r: V3()}), c = C[s], gT = giftPalm(st, s, st.act === 'gift' && st.h === 'gift' && S1.role ? (S1.role === r ? S1.holdK(t) : lastM ? 1 : 0) : 0), hR = gT ? 0 : st.h === 'reinGrab' ? 0 : st.h === 'reinReach' ? .034 : null, pw = s === 'l' ? x.pl : x.pr; if (hR != null && pw && x.palmOk && w > .3) { VP.copy(pw); rig.worldToLocal(VP); const T0r = gT || P.reinRest(s); c.x += cl(T0r.x - VP.x, -.05, .05) * Math.min(1, dt * 9); c.y += cl(T0r.y + hR - VP.y, -.05, .05) * Math.min(1, dt * 9); c.z += cl(T0r.z - (hR ? .012 : 0) - VP.z, -.05, .05) * Math.min(1, dt * 9); c.clampLength(0, .10); } else c.multiplyScalar(Math.exp(-dt * 5)); _v.add(c); }
          _v.y += bob * .8 + .003 * br; rig.localToWorld(_v); { const po = r === 'A' ? sp.to('po' + s, /^gift/.test(st.h || '') ? 1 : 0, dt, 10) : 0, sg = s === 'l' ? 1 : -1; const on = h && h.on ? h.on[s === 'l' ? 0 : 1] : null, cb = r === 'B' ? sp.to('cb' + s, on === 'bar' || on === 'bell' ? 1 : 0, dt, 12) * sm((w - .5) / .5) : 0; if (on === 'bar' || on === 'bell') x['cb' + s] = on; if (cb > .01) {   /* Vy (tay không có xương ngón): lòng bàn tay ÁP lên mặt trên của tay vịn / tay nắm chuông, ngón vắt xuống phía trước */
              const bell = x['cb' + s] === 'bell'; BP.set(bell ? P.bellPull.x : sp.v[s + 0].x, bell ? P.bellPull.y + (sp.v[s + 1].x - 1.250) + .004 : P.bar.y + .021, bell ? P.bellPull.z : P.bar.z + .006); rig.localToWorld(BP); BN.set(0, .80, .60).applyQuaternion(rig.quaternion); BF.set(sg * -.10, -.60, .80).applyQuaternion(rig.quaternion); placeHand(a, x.id, s, {g: 'flat', P: BP, N: BN, F: BF, bulge: .02}, _v, cl(cb, 0, 1), [sg * .9, -.8, -.35]); easeWrist(a, s, .95); } else { a.arm(s, _v, cl(w, 0, 1), po > .01 ? [sg * lerp(.7, 1.25, po), lerp(-1, -.55, po), lerp(-.25, .30, po)] : undefined); if (!on && po < .01) easeWrist(a, s, .42); } } if (r === 'A') a.aim(s, s === 'l' ? [-.10, -.05, 1] : [.10, -.05, 1], s === 'l' ? [-1, 0, 0] : [1, 0, 0], sp.to('sd' + s, h && h.side ? 1 : h && st.h === 'giftLift' && s === 'l' ? 1 : 0, dt, 11) * cl(w, 0, 1)); hv.copy(_v); const gk = sp.to('g' + s, h ? h.grip || 0 : 0, dt, 12); a.grip(s, gk * w); } }
      if (r === 'A') { a.handPos('l', x.hl || (x.hl = V3())); a.handPos('r', x.hr || (x.hr = V3())); x.palmOk = a.palmPos('l', x.pl || (x.pl = V3())) && a.palmPos('r', x.pr || (x.pr = V3())); x.hw = w; } else a.handPos('l', x.hl || (x.hl = V3()));
      if (r === 'B' && !x.hr) x.hr = V3(); if (r === 'B') a.handPos('r', x.hr);
      // R3-07: cười tít / nhẹ nhõm là ĐỈNH cảm xúc ngắn (≤ 0,55 s) rồi mở mắt ra, không nhắm kéo dài. Đang nói: miệng theo độ to của giọng, mắt mở nhìn người nghe
      if (x.exWant !== ex) { x.exWant = ex; x.exT = 0; } else x.exT = (x.exT || 0) + dt; const shut = ex === 'laugh' || ex === 'relief', exO = shut && (x.exT > .55 || (A3 && A3.talk[r])) ? (ex === 'laugh' && r === 'B' ? 'squeal' : 'smile') : ex;
      const f = x.c.face && x.c.face(); if (f && f.expr && x.ex !== exO && !(seg === 'roof' && t < 0)) { x.ex = exO; f.expr.set(exO, shut && exO !== ex ? .16 : .22); x.mCell = f.expr.mouth; }
      if (f && f.expr && A3) { const q = A3.talk[r]; if (q || x.mTalk) { x.mTalk = q; f.expr.mouth = q ? [null, 12, 13, 7][q] : x.mCell; } }
    }

    // ================================================================ MÁY QUAY
    const env = {get park() { return R && R.seg === 'land' ? LPARKB : PARKB; }, run: t => { const L = runC.getLength(), tau = Math.max(0, HOP0() - .06 - t), s0 = cl(L - (tau > .55 ? RUN_V * (tau - .275) : RUN_V * tau * tau / 1.1), 0, L), p = runC.getPointAt(s0 / L, V3()), b = runC.getPointAt(cl((s0 + 2.7) / L, 0, 1), V3()), n = V3(b.x - p.x, 0, b.z - p.z).normalize(); return {p: [p.x - n.x * .3, -(p.z - n.z * .3), PARK.y], yaw: Math.atan2(n.x, -n.z)}; }, treeMid: () => [TREE.x + 6, TREE.y - 10, 25], t50: T50, pose: t => R ? poseOf(R.seg, t) : PARKB, poseLag: t => { const p = poseOf(R.seg, t); if (R.seg === 'city') { const v = Math.max(1, p.v), s = motion.s(t) - v * .30; const a = curve.at(s - 7, [0, 0, 0]), b = curve.at(s + 7, [0, 0, 0]); p.yaw = Math.atan2(b[0] - a[0], b[1] - a[1]); } return p; },
      runners: () => { const L = [cast.A, cast.B].filter(Boolean); if (!L.length) return null; const o = [0, 0, 0]; L.forEach(x => { const q = x.c.char.position; o[0] += q.x / L.length; o[1] -= q.z / L.length; o[2] += (q.y + .62) / L.length; }); return o; }, star: () => (R && R.fx && R.fx.starP ? [R.fx.starP.x, R.fx.starP.y, R.fx.starP.z] : [TREE.x * .4, TREE.y - 28, 34])};
    const D = {}, cp = V3(), lp = V3(), ap = V3(), shift = V3(), oPrev = V3(), cs = {ry: 0};
    const toS = (b, o) => (R.seg === 'city' ? W.toScene(_b.set(b[0], b[1], b[2]), o) : o.set(b[0], b[2], -b[1]));
    function camStep(dt) {
      if (!R || !R.live) return; const c = R.cue; shotPose(c, R.t, env, D); toS(D.p, cp); toS(D.l, lp);
      if (!cast.B && SHOTS[c.id] && Array.isArray(SHOTS[c.id].l) && SHOTS[c.id].f !== 'w') { const lx = SHOTS[c.id].l[0][0], k = lx < -.36 && lx > -.46 ? .56 : SHOTS[c.id].dof && D.ap > .3 && lx > -.7 && lx < 0 ? .20 : 0; if (k) { _v.set(k, 0, 0).applyQuaternion(rig.quaternion); cp.add(_v); lp.add(_v); } }   // đi một mình: đưa khung về phía người chơi
      const asp = camera.aspect, fov = asp < 1.55 ? 2 * Math.atan(Math.tan(D.fov * Math.PI / 360) * 1.55 / asp) * 180 / Math.PI : D.fov, dist = cp.distanceTo(lp), rd = cp.distanceTo(rig.position), near = cl(Math.min(dist, rd) * .10, .06, .9), far = R.seg === 'city' ? 16000 : 1600;
      if (Math.abs(camera.fov - fov) > .004 || Math.abs(camera.near - near) > near * .12 || camera.far !== far) { camera.fov = fov; camera.near = near; camera.far = far; camera.updateProjectionMatrix(); }
      camera.up.set(0, 1, 0); camera.position.copy(cp); camera.lookAt(lp); if (D.roll) camera.rotateZ(D.roll); controls.target.copy(lp); camera.updateMatrixWorld(true);
      G.auraAt(camera.position.distanceTo(rig.position), R.seg === 'city' ? 1 : .45); const hi = V.TP.quality !== 'low'; K.ap = hi ? D.ap : 0; K.foc = D.focus; R.shot = c.id;
      if (R.seg === 'city') { W.toCity(camera.position, ap); W.update(camera, dt, R.cut, R.cue.id, R.t); lampsNear(dt); stage.fx(dt, ap, shift, R.cut, renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360))); }
      else stage.fx(dt, ap, shift, R.cut, renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)));
      FX.step(dt, R.seg === 'city' && /^S(05E|06D|07[ABD]|08[AC])/.test(c.id) ? .20 * sm((R.v - 24) / 10) : 0, R.seg === 'city' ? shift : null);
    }

    // vũng đèn thật quanh xe: 6 cột đèn gần nhất (đèn trong dress.js), đổi êm, không cấp phát
    let lampT = 9; function lampsNear(dt) { lampT += dt; const L = W.U.uLm.value; if (lampT > .25 || R.cut) { lampT = 0; const c = R.bp || [0, 0, 0], q = LAMPS.map((l, i) => [Math.hypot(l[0] - c[0], l[1] - c[1]), i]).sort((a, b) => a[0] - b[0]); for (let i = 0; i < 6; i++) { const l = q[i] && q[i][0] < 90 ? LAMPS[q[i][1]] : null; if (l) L[i].set(l[0], l[1], l[2], l[3] * (1 - sm((q[i][0] - 55) / 35))); else L[i].w = 0; } } }

    // ================================================================ XE
    const st = {roll: 0, pitch: 0, y: 0, x: 0, prevV: 0}; let gust = 0;
    /** đầu khung: đồng hồ, cảnh, vị trí xe (trước khi nhân vật chạy clip) */
    function pre(dt) {
      if (!R) return; for (const k of ['A', 'B']) if (cast[k]) cast[k].act.restore();      // trả xương về dáng của clip trước khi mixer chạy khung mới
      if (clk.manual != null) clk.manual += dt * 1000; const now = clk.now();
      if (!R.duo && !R.soft && R.anchor && now - R.last > 700) R.anchor += now - R.last - 33;        // đi một mình: máy khựng / tab ngủ thì chuyến đứng chờ. Đi đôi: theo giờ chung
      R.last = now; if (!R.live || R.ending) return; phase(now); if (!R || !R.live) return;
      const c = cueAt(R.seg, R.t); R.cut = R.cue !== c && !(SHOTS[c.id].same && R.cue && SHOTS[c.id].same === R.cue.id); if (R.cue !== c) { R.cue = c; onCue(c); }
      if (R.seg === 'city') events(R.t);
      { const C = window.__city; if (C && C.treeLit) C.treeLit.value = R.seg === 'land' ? 1 : R.seg === 'roof' ? 0 : C.treeLit.value; }   // cây Royal ở chân trời: lúc đi chưa sáng, lúc về đã sáng (giữ sáng sau chuyến)
      const p = poseOf(R.seg, Math.max(0, R.t)), t = R.t; let roll = p.roll, dy = 0, dx = 0, pitch = p.pitch; R.acc = (p.v - st.prevV) / Math.max(dt, .008); R.acc = cl(R.acc, -8, 8); st.prevV = p.v; R.v = p.v;
      if (R.seg === 'city') { const fly = cl(p.v / 10, .35, 1); dy = Math.sin(t * 1.9) * .055 * fly + Math.sin(t * 3.7 + 1) * .02 * fly; roll += Math.sin(t * 1.15) * .010; pitch += Math.sin(t * 1.9 + .8) * .010;
        // E1: gió — báo trước (chao nhẹ), trong lúc nhận phím chao ≤ 1,2°, sau khi chốt chao ±5 / ±9 / ±12° cho 2 / 1 / 0 người
        const g = sm((t - T0('S05C') - .5) / 1.4) * (1 - sm((t - T0('S06C') - .9) / 1.6)); gust = g; const open = t >= EV.wind.q0 - .6 && t < EV.wind.end; roll += g * (open ? .020 : .045) * Math.sin(t * 2.7); const tw = t - T0('S06C'); if (tw > 0 && tw < 4) { const n = S1n('wind'), A = [.209, .157, .087][n]; roll += A * Math.exp(-tw / .95) * Math.sin(tw * 4.4) * sm(tw / .22); dx = [.65, .42, .20][n] * Math.sin(Math.min(tw * 2.2, Math.PI)) * Math.exp(-tw * .5); dy -= .18 * A * 5 * Math.sin(Math.min(tw * 2.5, Math.PI)); }
        // E2: lái đúng → xe đổ vào cua rõ hơn · E3: giữ thăng bằng · E5: giữ yên ở neo
        const ca = R.S.marks.A.canal; ca.forEach((m, i) => { if (m) { const u = t - m.at; if (u > 0 && u < 1.6) roll += (turns[i] === 'right' ? 1 : -1) * .06 * Math.sin(Math.PI * u / 1.6); } }); const tb = t - T0('S09A') - .8; if (tb > 0 && t < T0('S10B')) roll -= .035 * Math.sin(tb * 2.3) * (1 - .5 * (R.S.marks.A.gift[0] ? 1 : 0)); }
      const qp = R.seg === 'city' ? .016 : 0, k = R.cut ? 1 : 1 - Math.exp(-dt * 9); if (R.cut && R.seg0 !== R.seg) { st.roll = roll; st.pitch = pitch; st.vr = st.vp = 0; } R.seg0 = R.seg; { const n = Math.max(1, Math.ceil(dt * 90)), h = dt / n; for (let i = 0; i < n; i++) { st.vr = (st.vr || 0) + (42 * (roll - st.roll) - 8.2 * (st.vr || 0)) * h; st.roll += st.vr * h; st.vp = (st.vp || 0) + (34 * (pitch - cl(R.acc, -6, 6) * -.006 - st.pitch) - 7.4 * (st.vp || 0)) * h; st.pitch += st.vp * h; } } R.rollV = st.roll; void qp; void k;   // xe là khối nặng: đáp ứng trễ, hơi quá đà rồi êm
      const yaw3 = Math.PI - p.yaw; _e.set(-st.pitch, yaw3, st.roll); rig.quaternion.setFromEuler(_e);              // roll + = nghiêng phải (B)
      if (R.seg === 'city') { oPrev.copy(W.origin); W.setOrigin(_b.set(p.p[0], p.p[1], p.p[2]), null, !R.cut); shift.set(-(W.origin.x - oPrev.x), -(W.origin.z - oPrev.z), (W.origin.y - oPrev.y)); if (R.cut && shift.length() > 30) shift.set(0, 0, 0); rig.position.set(0, dy, 0); if (dx) { _v.set(dx, 0, 0).applyAxisAngle(_w.set(0, 1, 0), yaw3); rig.position.add(_v); } R.bp = p.p; } else rig.position.set(p.p[0], p.p[2], -p.p[1]);
      rig.updateMatrixWorld(true);
      // R3-04: chạm đất thì vó bám sàn — vận tốc vó lúc trụ của clip = 2,5 m/s ở nhịp 1 (đo từ clip gốc) → nhịp = v / 2,5. Trên không: phi cách điệu theo tốc độ
      const gnd = R.seg !== 'city' && rig.position.y < PARK.y + .10, ah = R.seg === 'city' ? path.pitch(t + .30) : poseOf(R.seg, Math.max(0, t + .30)).pitch;
      const rate = gnd ? Math.max(cl(p.v / 2.5, 0, 2.05), R.seg === 'roof' && t < T0('S03C') ? .20 * rdy0(t) : 0) : R.seg === 'land' ? cl(.30 + p.v / 16, .3, 1.6) : R.seg === 'roof' ? cl(.45 + p.v / 11, .45, 1.35) : p.v < .6 ? .34 : cl(.62 + p.v / 46, .62, 1.38); const team = R.seg === 'land' ? landTeam(Math.max(0, t)) : null, lead = R.seg === 'city' ? wrap(path.yaw(t + .55, 5) - p.yaw) : team ? wrap(landTeam(Math.max(0, t + .22)).yaw - p.yaw) * 1.5 : 0; R.lat = R.seg === 'city' ? wrap(path.yaw(t + .1) - path.yaw(t - .1)) / .2 * p.v / 9.81 : 0; const rdy = R.seg === 'roof' ? sm((t - T0('S03A') - .4) / .5) * (1 - sm((t - T0('S03C') - 1) / 1)) : 0; const start = R.seg === 'roof' && t >= T0('S03B') - .05 ? startT(t) : null; G.stepDeer(dt, rate, -lead * 2.1, R.seg === 'city' ? 1 : gnd ? 0 : .3, t, {gnd, start, wind: gust, roll: roll - st.roll, pitch: -((team ? team.pitch : ah) - st.pitch), ear: Math.max(rdy, gust * .8), look: gust * .10 * Math.sin(t * 1.7)}); gateStep(dt);
    }
    // R3-04/06: đồng hồ của clip Rest_To_Run chạy theo QUÃNG ĐƯỜNG xe đã lăn (bảng đo từ vận tốc vó lúc trụ của chính clip) → vó không trượt; khung 1–31 (thở, dồn trọng tâm, nhấc vó đầu) nằm trong cảnh S03B, trước khi xe nhúc nhích
    const SF = [31, 37, 40, 43, 46, 49, 52, 55, 61, 67, 70, 73, 76, 79, 82, 87], SD = [0, .045, .089, .152, .228, .323, .426, .539, .764, .998, 1.12, 1.25, 1.434, 1.695, 1.995, 2.52];
    const startT = t => { const c = T0('S03C'); if (t < c) return Math.max(0, (1 + 30 * cl((t - T0('S03B')) / (c - T0('S03B')), 0, 1) - 1) / 24); const s = RS(t - c); if (s >= 2.52) return s < 3.4 ? 3.6 : null; let i = 0; while (s > SD[i + 1]) i++; return (lerp(SF[i], SF[i + 1], (s - SD[i]) / (SD[i + 1] - SD[i])) - 1) / 24; };
    const rdy0 = t => sm((t - T0('S03A') - .5) / .5);
    const S1n = k => (R.S.out[k] ? (R.S.out[k].of > 2 ? (R.S.out[k].n >= R.S.out[k].of ? 2 : R.S.out[k].n ? 1 : 0) : R.S.out[k].n) : 1);
    // ---- cổng sân thượng (2 cánh, clip có sẵn trong map)
    const gates = []; (api.envClips ? api.envClips() : []).forEach(c => { if (!/^INTRO_Gate_.*OpenHoldClose$/.test(c.name)) return; const tr = c.tracks[0], n = scene.getObjectByName(tr.name.split('.')[0]); if (!n) return; const m = Math.floor(tr.times.length / 2) * 4; gates.push({n, a: n.quaternion.clone(), b: new THREE.Quaternion().fromArray(tr.values, m)}); });
    let gateK = 0; const setGate = k => { gateK = k; const e = sm5(k); gates.forEach(g => g.n.quaternion.slerpQuaternions(g.a, g.b, e)); };
    function gateStep(dt) { const want = R && ((R.seg === 'roof' && R.t > T0('S02D')) || (R.seg === 'land' && R.t < TSTOP + .6)) ? 1 : 0; if (R && R.seg === 'land' && R.t < .3 && gateK < 1) { setGate(1); return; } if (gateK !== want) setGate(cl(gateK + Math.sign(want - gateK) * dt / 1.7, 0, 1)); }

    // ================================================================ HIỆU ỨNG THEO CẢNH
    const VP = V3(), PL = V3(), PR = V3(), PB = V3(), VR = V3(), WARM = [1.5, .86, .34], ICE = [.75, 1.0, 1.35], GOLD = [2.0, 1.25, .45];
    const FX = stage.vfx; function onCue(c) { A3 && A3.cue(c, R); const id = c.id; if (id === 'S05C') FX.cue('windPre'); if (id === 'S05E') FX.cue('windPre', 1.5); if (id === 'S06C') FX.cue(S1n('wind') === 2 ? 'windHit' : 'windHitBad'); if (id === 'S14E') FX.cue('throw'); if (id === 'S03D') FX.cue('takeoff'); }
    function events(t) {
      const S1 = R.S; for (const a of S1.advance(t)) { if (a.type === 'open') { R.evk = a.ev; A3 && A3.play('open'); } if (a.type === 'again' && R.duo) ctx.send(a.kind, a.packet); if (a.type === 'resolve') { if (a.packet && R.duo) ctx.send('res', a.packet); resolved(a.ev); } }
      const k = ORDER.find(k => t >= EV[k].pre - .1 && t < EV[k].end + 1.2); R.evk = k || null;
    }
    function resolved(ev) { const n = S1n(ev); if (ev === 'canal') FX.cue(n === 2 ? 'canal2' : 'canal1'); if (ev === 'gift') { FX.cue('giftOk', n === 2 ? 1 : .5); rig.localToWorld(_v.set(-.30, 1.42, -1.30)); FX.shock(_v, n === 2 ? .95 : .6, .55, [1.2, .82, .38]); stage.sparks.burst(_v, n === 2 ? 26 : 10, 1.5, GOLD, .030, .8, .5); } R.outAt[ev] = R.t; A3 && A3.play('res' + n); if (R.S.out[ev].by === 'local') console.warn('[noel] không nhận được kết quả ' + ev + ' từ máy A, dùng dấu đã biết'); }
    /** dấu mới của một vai: vật thật chuyển động + tiếng của đúng vật đó, chung cho cả hai máy */
    function markFx(k, r, i) { const S1 = R.S; if (k === 'wind') FX.cue('brace'); if (k === 'canal' && r === 'A') FX.cue(turns[i] === 'right' ? 'turnR' : 'turnL'); if (k === 'gift' && r === 'B') FX.cue('tug'); if (k === 'bells') { const both = S1.marks.A.bells[i] && S1.marks.B.bells[i]; FX.cue(both ? 'wave' : 'bell'); rig.localToWorld(_v.copy(r === 'B' ? P.handBell : P.bell)); FX.shock(_v, .34, .38, [.9, .66, .30]); if (both) { rig.localToWorld(_v.set(-.17, .9, .2)); FX.shock(_v, 9, .95, [.55, .36, .14]); } } if (r === 'B' && (k === 'canal' || k === 'bells')) { G.ringHand(k === 'bells' ? 11 : 9); A3 && A3.play('bell', {i}); } if (r === 'A' && k === 'bells') { G.ring(9); A3 && A3.play('snap', {v: .8}); A3 && A3.play('jingle'); } if (r === 'A' && k === 'canal') { A3 && A3.play('snap'); } if (r === 'A' && k === 'wind') A3 && A3.play('snap'); if (r === 'B' && k === 'wind') A3 && A3.play('creak');
      if (k === 'bells' && S1.marks.A.bells[i] && S1.marks.B.bells[i]) R.fx.pulses.push({t: R.t, k: 1}); if (k === 'gift' && r === 'B') A3 && A3.play('strap', {i}); }
    const TC = T0('S14E') + 2.55, TG0 = T0('S14E') - .02, ts0 = V3(), ts1 = V3(), ts2 = V3(), ts3 = V3(), M1 = new THREE.Matrix4(), M2 = new THREE.Matrix4(), bez = (u, a, b, c, d, o) => { const v = 1 - u; return o.set(0, 0, 0).addScaledVector(a, v * v * v).addScaledVector(b, 3 * v * v * u).addScaledVector(c, 3 * v * u * u).addScaledVector(d, u * u * u); };
    const giftEnd = [0, 1, 2, 3, 4].map(i => { const a = -.86 + (i - 2) * .22, r = 13.6 + (i % 2) * 1.6; return V3(TREE.x + Math.cos(a) * r, TREE.y + Math.sin(a) * r, .55); });
    function fxStep(dt) {
      const f = R.fx, t = R.t, seg = R.seg, A = cast.A, B = cast.B, c = R.cue; for (const r of ['A', 'B']) for (const k of ORDER) { const m = R.S.marks[r][k], n = m.filter(Boolean).length, key = r + k; if ((f.seen[key] || 0) < n) { m.forEach((x, i) => { if (x && !f.hit[key + i]) { f.hit[key + i] = 1; if (t - x.at < 1.5) markFx(k, r, i); } }); } f.seen[key] = n; }
      // ---- túi quà
      if (seg === 'city') { const t0 = T0('S09A') + .55, e0 = T0('S10A') - .15, slip = sm((t - t0) / 1.6), got = R.S.marks.B.gift.filter(Boolean).length, back = Math.max(sm((t - e0) / .75), Math.min(1, got / 3) * .62 * sm((t - EV.gift.q0) / .3)), k = slip * (1 - back); const wob = k * Math.sin(t * 5.3) * .07; G.bagAt(-.03 * k, -.13 * k, -.20 * k, -.62 * k + wob * .5, .16 * k + wob); G.st.hold = t > T0('S09A') + .9 && t < T0('S10B') + .4 ? .35 + .65 * back : 0; f.grip = t > T0('S09A') + 1.0 && t < T0('S10B') + .2; if (k > .25 && Math.random() < dt * 10) { rig.localToWorld(_v.copy(P.bag)); stage.sparks.emit(_v, VR.set((Math.random() - .5), .4, (Math.random() - .5)), ICE, .035, .9); } }
      // ---- bụi vàng rơi sau hai càng trượt: đọc được đường bay ở cảnh rộng
      if ((seg === 'city' || (seg === 'roof' && t > T0('S03D'))) && R.v > 4) { const n = dt * 34; for (let i = 0; i < 2; i++) if (Math.random() < n / 2) { rig.localToWorld(_v.set(i ? -.62 : .33, .12, -1.75)); _w.set((Math.random() - .5) * .8, .1 - Math.random() * .4, -(4 + Math.random() * 6)).applyQuaternion(rig.quaternion); _w.addScaledVector(shift, 0); stage.sparks.emit(_v, _w, WARM, .045 + Math.random() * .05, 1.1 + Math.random()); } }
      // ---- hộp quà: nằm trên đệm giữa hai người từ đầu chuyến → S14A Bin nhấc lên. Ngôi sao: gắn ở mũi xe từ đầu chuyến → S14A thức dậy, lướt vào lòng tay Vy. Vị trí luôn liên tục (không sinh ra giữa cảnh)
      if (seg !== 'land' && !(seg === 'city' && t >= TG0)) { const tA = T0('S14A'), ct = seg === 'city' ? t : -1, kg = sm((ct - tA - .50) / .55), gl = sm((ct - tA - .08) / .45), ks = sm((ct - tA - .42) / .95), g0 = G.gifts[0]; g0.visible = G.star.visible = true;
        _v.copy(P.giftSeat); if (ct - tA > .30 && A && A.pl) { const u = ct - tA, k2 = sm((u - 1.36) / .35); _v.copy(giftPath(u)[0]); if (k2 > 0) { _w.copy(A.pl).add(A.pr).multiplyScalar(.5); rig.worldToLocal(_w); _v.lerp(_w, k2); } } rig.localToWorld(_v); g0.position.copy(_v); g0.quaternion.copy(rig.quaternion).multiply(_q.setFromAxisAngle(_w.set(0, 1, 0), .16 * (1 - kg) + .10 * kg)); g0.scale.setScalar(.62);
        rig.localToWorld(_v.copy(P.starProw)); if (ks > 0) { if (B && B.hl) _w.copy(B.hl).add(B.hr).multiplyScalar(.5).add(VR.set(0, .108, .060).applyQuaternion(rig.quaternion)); else rig.localToWorld(_w.set(P.seatB.x, 1.42, -.62)); _v.lerp(_w, ks); _v.y += .34 * Math.sin(Math.PI * Math.pow(ks, .8)) + (ks > .98 ? .006 * Math.sin(t * 2.2) : 0); } G.star.position.copy(_v); G.star.quaternion.copy(rig.quaternion).multiply(_q.setFromAxisAngle(_w.set(0, 1, 0), ks * (6.283 - .72) + (ks > .98 ? .18 * Math.sin(t * .8) : 0))); G.star.scale.setScalar(lerp(.62, .70, ks) * (1 + .03 * gl * Math.sin(t * 5))); G.starGlow(gl); K.star = gl;
        if (gl > .1 && Math.random() < dt * (ks < 1 ? 60 : 9)) stage.sparks.emit(G.star.position, VR.set((Math.random() - .5) * .3, .12, (Math.random() - .5) * .3), GOLD, .022, .8); } else K.star = 0;
      // ---- phóng quà + sao
      const H = W && W.hero; if (H && H.star) {
        const before = t < TG0; H.star.mesh.visible = seg === 'city' && !before;
        if (seg === 'city' && !before) {
          if (!f.s0) { G.star.visible = false; K.star = 0; f.s0 = W.toCity(G.star.position, V3()); f.g0 = W.toCity(G.gifts[0].visible ? G.gifts[0].position : rig.localToWorld(_v.copy(P.headA)), V3()); }
          const Cf = ts3.copy(H.star.local).applyMatrix4(H.base), u = cl((t - TG0 - .10) / (TC - TG0 - .10), 0, 1), ue = u < 1 ? u * u * (1.9 - .9 * u) * (1 - .0) : 1; ts0.copy(f.s0); ts1.copy(f.s0).add(_v.set(-6, 6, 9)); ts2.copy(Cf).add(_v.set(7, -8, 9)); const P0 = f.starP || (f.starP = V3()); bez(ue, ts0, ts1, ts2, ts3.copy(Cf), P0); const s1 = .30 / H.star.h, sc = lerp(s1, 1, Math.pow(sm(u), 1.35)), spin = (1 - sm(u)) * 5.2;
          M1.makeTranslation(-Cf.x, -Cf.y, -Cf.z).multiply(H.base); M2.makeScale(sc, sc, sc); M1.premultiply(M2); M2.makeRotationZ(spin); M1.premultiply(M2); M2.makeTranslation(P0.x, P0.y, P0.z); H.star.obj.copy(M1.premultiply(M2)); H.star.roy.set(1e4, u < 1 ? 1.15 : 1 + .8 * Math.exp(-(t - TC) * 2.2), 0, 1);
          if (u < 1) { const n = Math.min(8, dt * lerp(70, 260, sm(u * 2.5))); W.toScene(P0, _v); for (let i = 0; i < n; i++) stage.sparks.emit(_w.copy(_v).add(VR.set((Math.random() - .5), (Math.random() - .5), (Math.random() - .5)).multiplyScalar(.5 * sc * H.star.h)), VR.multiplyScalar(1.6), GOLD, .035 + .30 * sc, 1.0 + Math.random() * .7); }
          G.gifts.forEach((g, i) => { const v = cl((t - TG0 - i * .07) / (TC - TG0 - i * .03 + .05), 0, 1), ge = giftEnd[i]; g.visible = true; ts1.copy(f.g0).lerp(ge, .22); ts1.z += 5 + i * .6; ts2.copy(f.g0).lerp(ge, .78); ts2.z = Math.max(9, f.g0.z * .5) + i; bez(v * v * (1.75 - .75 * v), f.g0, ts1, ts2, ge, _b); W.toScene(_b, g.position); const q = 1 - v; g.rotation.set(q * (5 + i), q * 6 + i * .7, 0); g.scale.setScalar(lerp(i ? .12 : .62, 5.2 + (i % 3) * .9, sm(v))); if (v < 1 && v > 0) for (let n = 0; n < 2; n++) stage.sparks.emit(_v.copy(g.position).add(VR.set(Math.random() - .5, Math.random() - .5, Math.random() - .5).multiplyScalar(.6)), VR, i % 2 ? WARM : GOLD, .09, .9); });
          if (t >= TC && !f.touch) { f.touch = true; f.n5 = S1n('finale'); A3 && A3.play(f.n5 === 2 ? 'star2' : 'star1'); W.toScene(Cf, _v); FX.cue(f.n5 === 2 ? 'star2' : 'star1'); FX.shock(_v, f.n5 === 2 ? 15 : 9, 1.15, f.n5 === 2 ? [1.5, 1.0, .42] : [.8, .55, .24]); stage.sparks.burst(_v, f.n5 === 2 ? 150 : 60, f.n5 === 2 ? 11 : 6, GOLD, .42, 1.7, .1); giftEnd.forEach((g, i) => { W.toScene(_b.copy(g), _v); stage.sparks.burst(_v, 12, 4, i % 2 ? WARM : ICE, .28, 1.2, .8); }); }
          if (f.touch) { const tr = t - TC - .42, d = f.n5 === 2 ? 1.6 : 1.8, h = -2 + 52.5 * sm(tr / d) , y = tr > 0 ? (f.n5 === 2 ? 1 : .74) : 0; H.roy.value.set(tr > 0 ? h : -3, y, f.n5 === 2 ? sm((tr - .5) / 1.6) : .18, 2); W.U.uTreeL.value = y * sm(tr / d); if (H.halo) { H.halo.material.opacity = .30 * y * sm((tr - .1) / d) + .22 * Math.exp(-Math.max(0, tr - 1.3) * 1.6) * sm((tr - .7) / .7) * y; } K.tree = y * sm((tr - .25) / 1.5); K.kick = Math.exp(-Math.max(0, tr - 1.2) * 1.1) * sm(tr / 1.2); W.U.uPulse.value.set(TREE.x, TREE.y, 20 + 210 * sm(tr / 3.4), tr > 0 ? (f.n5 === 2 ? .85 : .45) * Math.exp(-Math.max(0, tr) * .7) : 0);
            if (f.n5 === 2 && tr > .3 && tr < 2.4) { const a0 = Math.random() * 6.283, z = h - 1; if (z > 3 && z < 47) { const rr = 12.2 * (1 - z / 50); W.toScene(_b.set(TREE.x + Math.cos(a0) * rr, TREE.y + Math.sin(a0) * rr, z), _v); stage.sparks.emit(_v, VR.set(Math.cos(a0) * 2, 1.5, -Math.sin(a0) * 2), GOLD, .30, 1.1); } } }
        }
        // ---- E4 (R3-13): khu phố TỐI tới lúc hai người rung chuông. Mỗi nhịp khớp thắp một vòng nhà quanh xe, S12D sóng chạy hết khu; đèn đã thắp thì GIỮ SÁNG tới hết chuyến. Tường không phát sáng, chỉ ô kính + đèn đường + vệt hắt trên tuyết (trễ hơn một nhịp)
        if (seg === 'city') { const D0 = W.U.uDis.value, q0 = EV.bells.q0, o = R.S.out.bells, L = f.pulses.filter(p => p.t <= t), RR = [0, 62, 120, 190]; if (!f.dO) { const c = path.pos(q0 + .6, [0, 0, 0]); f.dO = 1; W.U.uDisB.value.z = c[0]; W.U.uDisB.value.w = c[1]; }
          let rad = 0, cr = 0; L.forEach((p, i) => { const u = t - p.t, k = 1 - Math.exp(-u * 2.6); rad = lerp(rad, RR[Math.min(3, i + 1)], k); cr = Math.max(cr, .9 * sm(u / .10) * Math.exp(-u * 1.7)); });
          const tp = t - T0('S12D'), n = o ? o.n : 3; if (tp > 0) { const late = n ? 0 : .7, k = sm((tp - late) / (n >= 3 ? 3.1 : n ? 3.8 : 4.6)); rad = lerp(Math.max(rad, n ? RR[Math.min(3, n)] : 0), 760, k); cr = Math.max(cr, (n >= 3 ? 1.5 : n ? 1.0 : .5) * sm((tp - late) / .2) * (1 - sm((tp - 2.6) / 1.2))); }
          D0.set(tp > 5.2 ? 0 : 1, rad, cr, 0); W.U.uPulse.value.w = 0; }
        if (seg === 'city' && t < T0('S13E')) { const n4 = R.S.out.bells ? R.S.out.bells.n / 3 : 0; W.U.uEmK.value = (K.em || .6) + .16 * n4 * sm((t - T0('S12D')) / 1.2) * (1 - sm((t - T0('S13A')) / 5)); }
        if (seg === 'city' && t >= T0('S13E')) W.U.uEmK.value = (K.em || .6) * (1 + .28 * K.tree); if (seg === 'city' && t < TC) { H.roy.value.set(-3, 0, 0, 0); K.tree = 0; K.kick = 0; W.U.uTreeL.value = 0; if (H.halo) H.halo.material.opacity = 0; }
      }
      { const tw = t - T0('S06C'), pre = t - T0('S05C'); K.windK = seg === 'city' ? gust * (1 + (tw > 0 ? .9 * Math.exp(-tw * 2.4) : 0)) + (pre > 0 && pre < 1.6 ? .55 * Math.sin(Math.PI * pre / 1.6) : 0) : 0; } K.snowK = seg === 'city' ? .60 + .25 * gust : .5;
      stage.look(c.id, dt, R.cut, seg);      // ánh sáng riêng của cảnh (noel/look.js)
      if (seg === 'land' && R.t > TDN && !f.puff) { f.puff = 1; A3 && A3.play('land'); FX.cue('land'); G.ring(12); for (let i = 0; i < 26; i++) { rig.localToWorld(_v.set((i % 2 ? .75 : -1.05) + (Math.random() - .5) * .3, .04, -1.4 + Math.random() * 2.8)); stage.sparks.emit(_v, VR.set((i % 2 ? 1 : -1) * (.6 + Math.random()), .5 + Math.random() * .7, (Math.random() - .5)), ICE, .07, .8); } }
    }

    // ================================================================ BƯỚC MỖI KHUNG
    let idleT = 0; function step(dt) {
      if (!R || !R.live) { idleT += dt; G.stepDeer(dt, 0, 0, 0, idleT, {gnd: true}); G.update(dt, {t: idleT}); return; }
      if (R.ending) { G.update(dt, {}); return; }
      const A = cast.A, B = cast.B; fxStep(dt); const hasRein = x => x && x.on, hw = A && A.hw > .5 && A.on && (A.on[0] === 'rein' || A.on[1] === 'rein'), palm = (x, s, o) => x.palmOk ? o.copy(x['p' + s]) : o.copy(x['h' + s]).add(VP.set(0, -.026, .034).applyQuaternion(rig.quaternion)); void hasRein;
      let hd = null; if (hw) { palm(A, 'l', PL); palm(A, 'r', PR); const L0 = A.on[0] === 'rein', R0 = A.on[1] === 'rein'; if (!L0) PL.copy(PR); if (!R0) PR.copy(PL).add(VP.set(-.02, -.004, 0).applyQuaternion(rig.quaternion)); hd = {l: PL, r: PR, ls: L0 ? 'l' : 'r', rs: R0 ? 'r' : 'l'}; }
      const bh = B && B.on && B.on[1] === 'bell' && B.hw > .8 ? palm(B, 'r', PB) : null; G.st.tension = A ? A.ten || 0 : 0;
      G.update(dt, {speed: R.v, hands: hd, gripB: R.fx.grip && B && B.hr ? B.hr : null, bellHand: bh, t: R.t, wind: gust, acc: R.acc || 0, lat: R.lat || 0}); paint(dt); if (A3) A3.step(dt, R, {v: R.v, gust, warm: K.warm, shot: SHOTS[R.cue.id], out: R.S.out});
    }
    // ---- giao diện QTE
    let missT = -9, missX = '', pressT = -9; const MISS = {early: 'Hơi sớm', late: 'Hơi trễ', wrong: 'Phím kia', short: 'Giữ thêm chút'};
    function paint(dt) {
      const k = R.seg === 'city' ? R.evk : null, S1 = R.S; if (!k) { U.paint(null); if (hold.q) { hold.q = 0; hold('qte', 'ride', false); } }
      else { const e = EV[k], t = R.t, out = S1.out[k], o1 = out ? Math.max(e.end, R.outAt[k] ?? e.end) : 0, oc = out ? cueAt('city', o1) : null, o = out ? (oc.t1 - o1 < .5 ? oc.t1 : o1) : 0, r = S1.role, pr = r === 'A' ? 'B' : 'A'; const end = o + .95; if (t < e.pre || (out && t > end)) { U.paint(null); if (hold.q) { hold.q = 0; hold('qte', 'ride', false); } } else {
          if (!hold.q) { hold.q = 1; hold('qte', 'ride', true); } const mode = out && t >= o ? 'done' : t < e.q0 ? 'pre' : 'open'; const ck = R.cue.id, at = SHOTS[ck].q ? QPOS(ck) : QPOS(e.shot);
          U.paint({ev: k, c: e.roles[r], peer: e.roles[pr], role: r, t, q0: e.q0, q1: e.q1, end: o || e.end, kin: cl((t - e.pre) / .18, 0, 1), fade: out ? 1 - sm((t - end + .15) / .15) : 1, mode, hold: S1.done(r, k) && /hold/.test(e.roles[r].type) ? 1 : S1.hold && S1.hold.k === k ? S1.holdK(t) : 0, marks: S1.marks[r][k], pmarks: S1.marks[pr][k], done: S1.done(r, k), pdone: S1.done(pr, k), out, at, helper: !R.duo, sincePress: t - pressT, held: !!(S1.hold && S1.hold.k === k), miss: t - missT < .7 ? missX : '', missT: t - missT, act: actPt(k, r), grade: out ? S1.grade(k) : 0}, dt); } }
      U.result(R.seg === 'city' && R.cue.id === 'S15D' && R.t > T0('S15D') + .9 && R.t < T1('S15D') - .3 ? S1.total() : null, {A: R.role === 'A' ? me : R.duo ? them : null, B: R.role === 'B' ? me : R.duo ? them : null});
      // màn đen
      let f = 0; const t = R.t; if (R.seg === 'roof') f = t < .4 ? 1 - sm((t - .05) / .35) : sm((t - T0('S03F') - .02) / .66); else if (R.seg === 'city') f = R.wait ? 1 : t < 1 ? 1 - sm((t - .06) / .84) : sm((t - T0('S16C')) / .78); else f = R.wait ? 1 : t < .7 ? 1 - sm((t - .04) / .5) : sm((t - LEN.land + .30) / .28); U.fadeTo(R.wait ? 1 : f);
    }
    // điểm trên màn hình của vật đang thao tác (tay cầm cương, chuông, túi, sao, quà): phím và cảnh nối với nhau bằng vệt sáng bay tới đúng chỗ
    const _p = V3(); function actPt(k, r) { const o = k === 'gift' && r === 'B' ? _p.set(-.30, 1.40, -1.35) : k === 'bells' && r === 'B' ? _p.copy(P.handBell) : k === 'bells' ? _p.copy(P.bell) : k === 'canal' && r === 'B' ? _p.copy(P.handBell) : k === 'finale' ? (r === 'A' ? _p.set(P.seatA.x, 1.28, -.62) : _p.set(P.seatB.x, 1.34, -.60)) : r === 'A' ? _p.set(P.seatA.x, 1.24, -.70) : _p.set(P.seatB.x, 1.20, -.66); rig.localToWorld(o); o.project(camera); return o.z < 1 ? [cl(o.x * .5 + .5, .02, .98), cl(.5 - o.y * .5, .03, .97)] : null; }
    const typing = e => /^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '') || (e.target && e.target.isContentEditable);
    const down = (code, rep) => { if (!R || !R.live || R.ending || R.seg !== 'city' || R.wait) return false; const r = R.S.down(code, tNow(), rep); if (r.hit && R.duo) ctx.send('mark', r.hit); if (r.fb) { pressT = R.t; if (r.fb === 'ok' || r.fb === 'start') A3 && A3.play('press'); else { missT = R.t; missX = MISS[r.fb] || ''; } } return !!R.evk; };
    const up = code => { if (!R || !R.live || R.seg !== 'city') return; const r = R.S.up(code, tNow()); if (r.hit && R.duo) ctx.send('mark', r.hit); if (r.fb && r.fb !== 'ok') { missT = R.t; missX = MISS[r.fb] || ''; } else if (r.fb === 'ok') A3 && A3.play('press'); };
    const onKey = e => { if (e.code === 'Escape' && U.asking) { e.preventDefault(); e.stopPropagation(); U.closeAsk(false); return; } if (!R) return; if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); quit(); return; }
      if (typing(e) || (e.target.closest && e.target.closest('#xr .exit'))) return; if (['Space', 'KeyE', 'KeyA', 'KeyD'].includes(e.code)) { e.preventDefault(); e.stopPropagation(); down(e.code, e.repeat); } };
    const onKeyUp = e => { if (!R || typing(e)) return; if (['Space', 'KeyE', 'KeyA', 'KeyD'].includes(e.code)) { e.stopPropagation(); up(e.code); } };
    addEventListener('keydown', onKey, true); addEventListener('keyup', onKeyUp, true); addEventListener('blur', () => { if (R && R.live && R.S.hold) { const r = R.S.blur(tNow()); if (r && r.hit && R.duo) ctx.send('mark', r.hit); } });

    // ================================================================ CHUYỂN PHA
    const tNow = () => (R.anchor ? (clk.now() - R.anchor) / 1000 : 0);
    /** ROOF → [đen, tải, cả hai sẵn sàng] → CITY → [đen] → LAND → hết */
    function phase(now) {
      if ((R.duo || R.soft) && now - (R.syT || 0) > 2500) { R.syT = now; sync(); }
      if (R.wait) { R.t = 0; waitStep(now); return; }
      if (R.slew) { const lim = clamp1(now - (R.slT || now), 100) * .10, k = Math.abs(R.slew) <= lim ? R.slew : Math.sign(R.slew) * lim; R.anchor += k; R.slew -= k; } R.slT = now;   // lệch giờ với máy kia: nắn dần 10%, không nhảy cảnh
      R.t = (now - R.anchor) / 1000;
      if (R.seg === 'roof' && R.t >= LEN.roof) { R.wait = {from: now, seg: 'city', me: false, peer: !R.duo || !!R.peerEarly}; R.t = LEN.roof - .001; gapIn(); }
      else if (R.seg === 'city' && R.t >= LEN.city) { const at = R.anchor + (LEN.city + .55) * 1000; toLand(); R.anchor = at; R.t = Math.max(0, (now - at) / 1000); R.wait = null; }
      else if (R.seg === 'land' && R.t >= LEN.land) { R.t = LEN.land - .001; end(false); }
    }
    async function gapIn() {   // màn đen: đợi thành phố, chuyển cảnh, vẽ vài khung ẩn rồi báo sẵn sàng
      const r = R; U.paint(null); try { await prep(); } catch (e) { if (R === r) { U.note('Không tải được thành phố, quay về sân thượng', 4000); r.fail = true; end(true); } return; }
      if (R !== r || r.ending) return; r.seg = 'city'; r.t = 0; r.cue = null; r.v = 0; enter(); r.warmN = 0;
    }
    function waitStep(now) {
      const w = R.wait; U.fadeTo(1); U.loading(now - w.from > 350 && !(w.me && w.peer && R.anchorNext), w.me ? 1 : .04 + .94 * wK, w.me && !w.peer ? 'Chờ ' + NAME[them] : 'Đang tới Noel Expanse');
      if (R.seg === 'city' && !w.me) { R.warmN = (R.warmN || 0) + 1; if (R.warmN > 6) { w.me = true; w.rdT = 0; } }
      if (w.me && R.duo && (!w.peer || (R.role === 'B' && !R.anchorNext)) && now - (w.rdT || 0) > 900) { w.rdT = now; ctx.send('rdy', {sid: R.sid, seg: 'city'}); }   // nhắc lại tới khi máy kia đáp: mất 1 gói không làm kẹt màn đen
      if (w.me && w.peer && !R.anchorNext && (!R.duo || R.role === 'A')) { const at = now + (R.duo ? 650 : 120); R.anchorNext = at; if (R.duo) ctx.send('seg', {sid: R.sid, seg: 'city', at, off: R.off ?? null}); }
      if (!w.me && now - w.from > READY_MS * 1.5) { const r = R; U.note('Mạng chậm quá, quay về sân thượng', 4000); r.fail = true; r.wait = {...w, from: now}; end(true); return; }   // tải treo: thoát có kiểm soát, không để màn đen mãi
      if (w.me && !w.peer && R.duo && now - w.from > READY_MS) { peerLeft(' chưa tải xong, trợ lý đi cùng bạn'); w.peer = true; }
      if (R.anchorNext && now >= R.anchorNext && w.me) { R.anchor = R.anchorNext; R.anchorNext = 0; R.wait = null; R.last = now; U.loading(false); R.t = (now - R.anchor) / 1000; R.cue = null; }
    }
    function enter() { const objs = [rig, G.props, cast.A && cast.A.c.char, cast.B && cast.B.c.char]; stage.enterCity(objs); api.rideScene = stage.scene; st.roll = st.pitch = 0; for (const r of ['A', 'B']) if (cast[r]) { cast[r].st = 'seat0'; cast[r].sp.clear(); } }
    function toLand() { stage.leaveCity([rig, G.props, cast.A && cast.A.c.char, cast.B && cast.B.c.char]); api.rideScene = null; R.seg = 'land'; R.cue = null; R.evk = null; st.roll = st.pitch = 0; st.prevV = 0; G.gifts.forEach(g => { g.visible = false; g.scale.setScalar(1); }); G.star.visible = false; G.bag.visible = true; G.bagAt(0, 0, 0, 0, 0); G.st.hold = 0; stage.sparks.clear(); R.fx.grip = false; U.paint(null); gust = 0; for (const r of ['A', 'B']) if (cast[r]) cast[r].sp.clear(); }
    const cam0 = {};
    /** startAt: giờ của khung đầu tiên trên sân thượng theo đồng hồ MÁY NÀY (ms) */
    async function start(role, duo, sid, startAt, off) {
      if (R) return; const r = R = {sid, role, duo, off, anchor: startAt, seg: 'roof', t: -1, S: createSession({sid, role, duo, events: duo ? EV : EVA}), outAt: {}, last: clk.now(), live: false, v: 0, fx: {seen: {}, hit: {}, pulses: []}};
      prep().catch(() => {}); U.waiting(null); hold('cine', 'ride', true); cam0.off = camera.position.clone().sub(controls.target); cam0.ce = controls.enabled; await fadeRun(1, .22); if (R !== r || r.ending) return;
      cast[role] = castIn(role, V.local); cast[role === 'A' ? 'B' : 'A'] = (duo || window.__noelCastB) && V.remote ? castIn(role === 'A' ? 'B' : 'A', V.remote) : null; G.reset(); setGate(0); st.roll = st.pitch = 0; st.prevV = 0; if (W && W.hero) { W.hero.roy.value.set(-3, 0, 0, 0); if (W.hero.star) W.hero.star.mesh.visible = false; W.U.uPulse.value.set(0, 0, 1, 0); W.U.uDis.value.set(1, 0, 0, 0); W.U.uEmK.value = .6; W.U.uTreeL.value = 0; }
      if (!duo) r.anchor = Math.max(r.anchor, clk.now() + 60); controls.enabled = false; stage.begin(); Object.assign(api, {rideCam: camStep, rideActor: act, rideEnv: (dt, o) => { api.rideSky = R && R.live && !stage.inCity ? .74 : 1; if (R && R.live) stage.env(dt, o, _b.set(...(R.bp || [0, 0, 30]))); }, rideLight: () => { if (R && R.live) stage.chars(1); }}); U.exit(true); r.live = true;
    }
    const fadeRun = (to, d) => new Promise(res => { const a = +(U.el.querySelector('.fade').style.opacity || 0), t0 = performance.now(); const go = () => { const k = Math.min(1, (performance.now() - t0) / 1000 / d); U.fadeTo(lerp(a, to, sm(k))); if (k < 1) setTimeout(go, 16); else res(); }; go(); });
    /** kết thúc / huỷ ở bất cứ pha nào: trả nhân vật, máy quay, đèn, cổng, UI đúng như trước khi lên xe */
    async function end(aborted) {
      const r = R; if (!r || r.ending) return; r.ending = true; if (!aborted) doneSid = r.sid; A3 && A3.stop(aborted); hold.q = 0; hold('qte', 'ride', false); U.paint(null); U.result(null); await fadeRun(1, aborted ? .22 : .05); if (R !== r) return; U.loading(false);
      const live = r.live; r.live = false; for (const k of ['rideActor', 'rideEnv', 'rideLight', 'rideCam', 'rideScene']) api[k] = null;
      for (const k of ['A', 'B']) { const x = cast[k]; if (!x) continue; x.act.restore(); const c = x.c, f = c.face && c.face(); if (f && f.expr) f.expr.set('pose', .2); const OT = aborted ? OUTP : OUTL, o = OT[k], q = OT[k === 'A' ? 'B' : 'A']; c.P.mode = 'free'; c.P.level = 0; c.P.pos.set(o[0], 0, o[1]); const kept = !aborted && x.st2 === 1; if (!kept) c.P.yaw = !aborted && cast.A && cast.B ? Math.atan2(q[0] - o[0], q[1] - o[1]) : PARK_YAW; c.char.quaternion.identity(); try { if (!aborted) calm(c); if (!kept || x.clip !== standK(c)) c.play(standK(c), {fade: .2}); } catch (e) {} }   /* đáp xong: giữ nguyên hướng đứng và dáng đứng đang có, không bật sang clip khác */
      if (live) { stage.leaveCity([rig, G.props, cast.A && cast.A.c.char, cast.B && cast.B.c.char]); stage.end(); } cast.A = cast.B = null; hideGone(); G.reset(); setGate(0); rig.position.copy(PARK); rig.quaternion.setFromAxisAngle(_v.set(0, 1, 0), PARK_YAW); rig.updateMatrixWorld(true); gust = 0;
      if (live) { const p0 = V.local.P.pos; controls.target.set(p0.x, p0.y + .7, p0.z); camera.position.copy(controls.target).add(cam0.off); controls.enabled = cam0.ce !== false; camera.lookAt(controls.target); controls.update(); }
      const fin = r.S && r.S.out && r.S.out.finale, two = !!r.duo; R = null; U.exit(false); U.clear(); hold('cine', 'ride', false); await fadeRun(0, .35);
      if (live && !aborted) dispatchEvent(new CustomEvent('vl:moment', {detail: two ? {type: 'ride_landed_pair', count: fin ? (fin.A ? 1 : 0) + (fin.B ? 1 : 0) : null} : {type: 'ride_landed'}}));   // đáp thật, không phải huỷ → thoại nhân vật (count = số người đúng nhịp ở cây Royal)
    }
    function quit() { if (!R || R.ending) return; if (R.duo || R.soft) ctx.sure('quit', {sid: R.sid}); end(true); }
    const hideGone = () => { if (api.remoteParked && api.remoteParked() && V.remote) V.remote.char.visible = false; };   // người kia đã rớt mạng hẳn: rời xe thì ẩn bản sao
    /** giờ chung: A là chuẩn. Gói này còn là nhịp báo "tôi vẫn trong chuyến này"; bên kia không còn trong chuyến thì trả lời quit */
    let doneSid = null;   // chuyến vừa đáp xong ở máy này: máy kia chậm hơn vài trăm ms, đừng báo rời xe
    const clamp1 = (x, m) => Math.max(0, Math.min(m, x));
    function sync() { ctx.send('sy', {sid: R.sid, seg: R.wait ? 'wait' : R.seg, r: R.role, an: R.role === 'A' ? R.anchor : null, off: R.off ?? null}); }
    /** rớt mạng lâu: giữ nguyên ghế, trợ lý bấm giùm; họ quay lại là đi tiếp cùng nhau */
    function softLost() { if (!R || !R.duo) return; R.duo = false; R.soft = true; R.S.peerLost(R.seg === 'city' && !R.wait ? tNow() : -1); if (R.wait) R.wait.peer = true; U.note(NAME[them] + ' mất kết nối, trợ lý giúp tới khi ' + NAME[them] + ' quay lại', 3600); }
    function rejoin() { if (!R) return; if (R.lost) { clearTimeout(R.lost); R.lost = 0; } if (!R.soft) return; R.soft = false; R.duo = true; R.S.peerBack(); U.note(NAME[them] + ' đã quay lại chuyến xe', 2600); sync(); }
    function peerLeft(why) { if (!R || !(R.duo || R.soft)) return; if (R.lost) { clearTimeout(R.lost); R.lost = 0; } R.soft = false; R.duo = false; R.S.peerLost(R.seg === 'city' && !R.wait ? tNow() : -1); const o = R.role === 'A' ? 'B' : 'A', x = cast[o]; if (x) { x.act.restore(); const c = x.c; if (stage.inCity) scene.add(c.char); c.P.mode = 'free'; c.P.level = 0; c.P.pos.set(OUTP[o][0], 0, OUTP[o][1]); c.char.quaternion.identity(); const f = c.face && c.face(); if (f && f.expr) f.expr.set('pose', .2); try { c.play('REST', {fade: .2}); } catch (e) {} } hideGone(); cast[o] = null; if (R.wait) R.wait.peer = true; U.note(NAME[them] + why, 3200); }
    rig.position.copy(PARK); rig.quaternion.setFromAxisAngle(V3(0, 1, 0), PARK_YAW); api.ridePre = pre; api.rideStep = step;

    // ================================================================ GHIM + MỜI (đo lệch đồng hồ trong lúc mời → 'go' mang giờ chung)
    let pend = null, promised = null, invSid = null; const solo = () => start(window.__noelRole || 'A', false, 'solo-' + Math.random().toString(36).slice(2, 8), clk.now() + 260);
    /** ghim tuần lộc: nói rõ hai lựa chọn. Người kia online (dù ở phòng nào) → rủ đi cùng hoặc đi một mình */
    async function fromPin() {
      if (R || pend || U.asking) return; const T = window.__vlTogether, on = peerHere() || (T && T.online()); if (!on) { prep().catch(() => {}); toast(NAME[them] + ' chưa online, bạn đi một mình nhé'); setTimeout(() => { if (!R && !pend) solo(); }, 900); return; }
      const v = await U.ask('Đi xe tuần lộc cùng ' + NAME[them] + '?', 'Rủ ' + NAME[them], 'Đi một mình'); if (v === null || R || pend) return; if (!v) { prep().catch(() => {}); return solo(); } if (peerHere()) return together(); T.invite('ride');
    }
    async function together() {
      if (R || pend) return; prep().catch(() => {}); if (!peerHere()) return; const p = pend = {sid: Math.random().toString(36).slice(2, 9), t0: clk.now()};
      U.waiting('Đang mời ' + NAME[them], () => { ctx.sure('cancel', {sid: p.sid}); p.res('cancel'); }); const stopInv = ctx.sure('inv', () => ({sid: p.sid, t0: clk.now(), v: 2}), {ttl: 19000, gap: 700}); const v = await new Promise(r => { p.res = r; p.tm = setTimeout(() => r('timeout'), 20000); }); clearTimeout(p.tm); stopInv(); pend = null; U.waiting(null); if (v === 'cancel' || R) return;
      if (v === true) { const at = clk.now() + 900; ctx.sure('go', {sid: p.sid, at, off: p.ck ? p.ck.off : null, rtt: p.ck ? p.ck.rtt : null}, {ttl: 7500, gap: 200, onFail: () => { if (R && R.sid === p.sid) peerLeft(' chưa lên được xe'); }}); start('A', true, p.sid, at, p.ck ? p.ck.off : null); } else { if (v === 'timeout') ctx.sure('cancel', {sid: p.sid}); const s = await U.ask(v === false ? NAME[them] + ' hẹn lúc khác' : NAME[them] + ' chưa trả lời', 'Đi một mình', 'Thôi'); if (s && !R && !pend) solo(); }
    }
    ctx.on('inv', async d => { const t1 = clk.now(); if (!d || !d.sid) return; if (R || pend || U.asking) { ctx.sure('ans', {sid: d.sid, ok: false}); return; } prep().catch(() => {}); invSid = d.sid; const AJ = window.__vlAutoJoin, auto = AJ && AJ.g === 'ride' && Date.now() < AJ.until; window.__vlAutoJoin = null; const tm = setTimeout(() => U.closeAsk(false), 18000), v = auto ? true : await U.ask(NAME[them] + ' rủ bạn đi xe tuần lộc', 'Đi luôn', 'Để sau'); clearTimeout(tm); invSid = null; if (v === null) return;
      if (v) { promised = d.sid; U.waiting('Chờ ' + NAME[them], () => { promised = null; ctx.send('quit', {sid: d.sid}); U.waiting(null); }); setTimeout(() => { if (promised === d.sid) { promised = null; U.waiting(null); } }, 8000); } ctx.sure('ans', () => ({sid: d.sid, ok: v, t0: d.t0, t1, t2: clk.now()}), {ttl: 7500}); });
    ctx.on('cancel', d => { if (!d) return; if (invSid === d.sid) U.closeAsk(null); if (promised === d.sid) { promised = null; U.waiting(null); } });
    ctx.on('ans', d => { if (!d || !pend || pend.sid !== d.sid) return; pend.ck = clockOffset({t0: d.t0 ?? pend.t0, t1: d.t1, t2: d.t2, t3: clk.now()}); pend.res(!!d.ok); });
    ctx.on('go', d => { if (!d || promised !== d.sid || R) return; promised = null; const at = Number.isFinite(d.at) && Number.isFinite(d.off) ? d.at + d.off : NaN, n = clk.now(), ok = at > n - 3000 && at < n + 6000; if (!ok) console.warn('[noel] không đồng bộ được đồng hồ, dùng giờ nhận gói'); start('B', true, d.sid, ok ? at : n + 700, ok ? d.off : null); });
    ctx.on('rdy', d => { if (!R || !R.duo || !d || d.sid !== R.sid) return; if (R.wait) R.wait.peer = true; else if (R.seg === 'roof') R.peerEarly = true; else if (R.role === 'A') sync(); });
    ctx.on('sy', d => { if (!d || !d.sid) return; if (!R || R.sid !== d.sid || R.ending) { if ((!R || R.sid !== d.sid) && d.sid !== doneSid && d.sid !== promised) ctx.send('quit', {sid: d.sid}); return; } rejoin();
      if (R.role !== 'B' || !Number.isFinite(d.an) || !Number.isFinite(d.off)) return; const an = d.an + d.off, n = clk.now();
      if (R.wait) { if (d.seg === 'city' && R.wait.me && !R.anchorNext && an > n - 200000 && an < n + 5000) { R.wait.peer = true; R.anchorNext = an; } return; }   // lỡ gói xuất phát: vào đúng chỗ máy kia đang tới
      if (d.seg !== R.seg) return; const e = an - R.anchor; R.slew = Math.abs(e) > 45 && Math.abs(e) < 8000 ? e : 0; });
    ctx.on('seg', d => { if (!R || !R.duo || !d || d.sid !== R.sid || R.role !== 'B' || !R.wait) return; const n = clk.now(), at = Number.isFinite(d.at) && Number.isFinite(d.off) ? d.at + d.off : NaN; R.wait.peer = true; R.anchorNext = at > n - 3000 && at < n + 5000 ? at : n + 300; });
    ctx.on('mark', d => { if (!R || !R.duo || R.seg !== 'city') return; R.S.recvMark(d, tNow()); });
    ctx.on('res', d => { if (!R || !R.duo) return; if (R.S.recvRes(d).ok) resolved(d.ev); });
    ctx.on('quit', d => { if (d && pend && pend.sid === d.sid) pend.res(false); if (d && R && R.sid === d.sid) peerLeft(' đã rời xe'); });
    ctx.onPeer(p => { if (!R || !(R.duo || R.soft)) return; const r = R; if (p && p.present) { if (r.lost) { clearTimeout(r.lost); r.lost = 0; U.note(NAME[them] + ' đã kết nối lại'); } sync(); return; } if (r.lost || r.soft) return; U.note(NAME[them] + ' mất kết nối, đang chờ', 0); r.lost = setTimeout(() => { r.lost = 0; if (R === r) softLost(); }, 4000); });
    const prev = window.__vySpot; window.__vySpot = (id, d) => { if (id === 'xmas_reindeer') { setTimeout(fromPin, 450); return true; } return prev ? prev(id, d) : false; };
    addEventListener('pagehide', () => { if (R && (R.duo || R.soft)) ctx.send('quit', {sid: R.sid}); if (pend) ctx.send('cancel', {sid: pend.sid}); });
    /* R3-15: đứng gần xe tuần lộc là tải thành phố trước (một lần), để phần mở đầu trên sân thượng không phải vừa quay vừa tải */
    { const near = setInterval(() => { if (wLoad || W) return clearInterval(near); if (R || document.hidden || !V.local || !V.local.char) return; const p = V.local.char.position; if (Math.hypot(p.x - PARK.x, p.z - PARK.z) < 16 && Math.abs(p.y - PARK.y) < 3) prep().catch(() => {}); }, 1000); }
    api.rideLock = () => !!R;   /* trong chuyến xe: bộ tự co chỉ được hạ độ phân giải, KHÔNG tắt hậu kỳ giữa phim (tắt = dựng lại 29 shader trong một khung, máy đo đứng 9 giây) */
    if (/[?&]ride=1/.test(location.search)) setTimeout(solo, 1500);
    if (/[?&]bench=/.test(location.search)) { api.benchFree = /[?&]bench=[13]/.test(location.search); setTimeout(() => import('./noel/bench.js').then(m => m.mountBench(window.__xmasRide, {renderer, api, TP: V.TP})), 0); }

    // ================================================================ REVIEW (F8) + KIỂM THỬ
    /** nhảy tới đúng cảnh (id S00…S53) hoặc giây trong đoạn. Lùi trước một sự kiện → xoá kết quả sự kiện đó */
    async function jump(id, dt = 0) {
      const c = cue(id); if (!c) return false; if (!R) solo(); for (let i = 0; i < 200 && !(R && R.live); i++) await new Promise(r => setTimeout(r, 50)); if (!R) return false; const r = R;
      if (c.seg === 'city' && !stage.inCity) { await prep(); if (R !== r) return false; r.seg = 'city'; enter(); } else if (c.seg !== 'city' && stage.inCity) toLand(); if (c.seg !== 'city') { r.seg = c.seg; for (const k of ['A', 'B']) if (cast[k]) { cast[k].st = 'x'; cast[k].st2 = 0; cast[k].clip = ''; } } r.wait = null; r.anchorNext = 0; U.loading(false); setT(c.t0 + dt); return true;
    }
    function setT(t) { if (!R) return; R.S.rewind(t); for (const k of ORDER) { if (EV[k].end > t) delete R.outAt[k]; else if (!R.S.out[k]) { R.S.out[k] = {A: true, B: true, n: EV[k].roles.A.type === 'beats' ? 3 : 2, of: EV[k].roles.A.type === 'beats' ? 3 : 2, by: 'jump'}; R.outAt[k] = EV[k].end; } } R.fx = {seen: {}, hit: {}, pulses: R.fx.pulses.filter(p => p.t < t)}; if (R.seg === 'city' && t < TG0) { G.gifts.forEach(g => { g.visible = false; g.scale.setScalar(1); }); G.star.visible = false; } R.anchor = clk.now() - t * 1000; R.t = t; R.last = clk.now(); R.cue = null; R.evk = null; for (const k of ['A', 'B']) if (cast[k]) cast[k].sp.clear(); stage.sparks.clear(); }
    window.__xmasRide = {together, start: solo, get R() { return R; }, G, stage, cast, EV, turns, path, motion, curve, SHEET, LEN, clk, U, jump, setT, down, up, quit, prep, get W() { return W; }, get wK() { return wK; }, get gateK() { return gateK; }, poseOf, D, api: 2, S,
      cues: {list: [...SHEET.roof, ...SHEET.city, ...SHEET.land]}, qteAt: k => EV[k] && EV[k].q0, stepClock: on => { clk.manual = on ? clk.now() : null; }};
  },
};
