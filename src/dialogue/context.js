// DỮ KIỆN THẬT cho thoại tự động: đọc trạng thái game đang chạy, không đoán. Không chắc → không trả dữ kiện đó (đạo diễn coi là sai).
import {CFG} from './director.js';
import {activeSeason} from '../season/calendar.js';
import {GARDEN} from '../season/xmas-garden-data.js';
/** cây thông thật trong từng map (đã đo trong cảnh): vị trí, cao, có đèn, có sao. Map không có trong bảng = không có cây */
export const TREES = {
  exterior: GARDEN.filter(p => p[0] === 'WG_01_Grand_Christmas_Fir').map(p => ({x: p[1], y: p[2], z: p[3], h: 4.37 * p[4], star: true, lit: 'night'})),
  xmasin: [{x: 1.05, y: 0, z: -6.3, h: 2.9, star: true, lit: 'always'}],
  xmasdeck: [{x: 25.35, y: 0, z: -5.57, h: 2.56, star: false, lit: 'night'}, {x: 29.45, y: 0, z: -12.15, h: 1.9, star: false, lit: 'night'}],   // sao cây nhỏ quay cạnh, nhìn không rõ → không nói về sao
};
const OUTDOOR = {xmasdeck: true, exterior: true};
const ZONES = {xmasdeck: P => (Math.abs(P.pos.y) < 1.2 && P.level === 0 ? 'rooftop' : null)};       // sàn sân thượng nhà L2 (y ≈ 0)
// chỗ nhìn xa thật: sát lan can ngoài của sân thượng, hướng mặt ra ngoài trời
const OVERLOOK = {xmasdeck: P => (P.pos.x > 28.4 && P.pos.x < 31.2 && Math.sin(P.yaw) > .35) || (P.pos.z > -5.6 && P.pos.z < -4.4 && P.pos.x > 22.6 && Math.cos(P.yaw) > .35) || (P.pos.z > -2.0 && P.pos.x < 20.5 && P.pos.x > 9.5 && Math.cos(P.yaw) > .35)};

export function createContext({V, api, sess, slot, mapId, now}) {
  const st = {act: 'other', since: 0, walk: 0, lastWalk: -1e9, zone: null, zoneAt: -1e9, input: now(), px: 0, pz: 0, pair: false, both: 0, peerFresh: 0, pTogether: 0, last: now(), peerAct: 'other', peerSince: 0, ppx: 0, ppz: 0, ds: 0};
  for (const e of ['keydown', 'pointerdown', 'wheel']) addEventListener(e, () => { st.input = now(); }, {passive: true, capture: true});
  if (sess) sess.on('msg', m => { if (m && m.k === 's' && m.mp === mapId) st.peerFresh = now(); if (m && m.k === 'i') st.peerFresh = now(); });
  const actOf = (c, sp) => { const m = c.P.mode; if (c.busy || (c.air && c.air())) return 'other'; if (m === 'sit') return 'sit'; if (m === 'watch') return api.cinema && api.cinema.playing && api.cinema.playing() ? 'other' : 'sit'; if (m !== 'free') return 'other'; return sp < .06 ? 'idle' : sp < 3.3 ? 'walk' : 'run'; };
  const q = s => document.querySelector(s), html = document.documentElement;
  /** gọi 2–4 lần / giây */
  function sample() {
    const t = now(), dt = Math.min(1, Math.max(.001, t - st.last)); st.last = t; const L = V.local, P = L.P, sp = Math.hypot(P.pos.x - st.px, P.pos.z - st.pz) / dt; st.px = P.pos.x; st.pz = P.pos.z; const jump = sp > 12;
    let a = jump ? 'other' : actOf(L, sp); const mv = x => x === 'walk' || x === 'run'; if (a !== st.act) { if (!mv(a)) st.walk = 0; if (!(mv(a) && mv(st.act))) st.since = t; st.act = a; } if (mv(a)) {   /* đi hay chạy đều là đang dạo */ st.walk += dt; st.lastWalk = t; }
    const z = ZONES[mapId] ? ZONES[mapId](P) : null; if (z !== st.zone) { st.zone = z; st.zoneAt = z ? t : -1e9; }
    const R = V.remote; let near = false, hold = false; if (R && R.char.visible && sess && sess.peer && t - st.peerFresh < 6) { const d = Math.hypot(R.P.pos.x - P.pos.x, R.P.pos.z - P.pos.z), lv = R.P.level === P.level && Math.abs(R.P.pos.y - P.pos.y) < 1.2; const ps = Math.hypot(R.P.pos.x - st.ppx, R.P.pos.z - st.ppz) / dt; st.ppx = R.P.pos.x; st.ppz = R.P.pos.z; const pa = actOf(R, ps); if (pa !== st.peerAct) { st.peerAct = pa; st.peerSince = t; } near = lv && d < CFG.near && pa !== 'other' && a !== 'other'; hold = lv && d < CFG.leave && pa !== 'other'; } else st.peerAct = 'other';
    st.pair = near; st.hold = hold; st.pTogether = near && mv(a) && mv(st.peerAct) ? st.pTogether + dt : 0;
  }
  function treeOf(P) { let b = null; if (window.__seasonOn !== 'christmas') return null; for (const T of TREES[mapId] || []) { const d = Math.hypot(T.x - P.pos.x, T.z - P.pos.z), f = Math.cos(Math.atan2(T.x - P.pos.x, T.z - P.pos.z) - P.yaw); if (d < 9 && Math.abs(T.y - P.pos.y) < 2 && f > .25 && (!b || d < b.d)) b = {...T, d}; } return b; }
  /** đang có thứ gì quan trọng hơn? trả lý do hoặc null */
  function blocked() {
    const t = now(), L = V.local, m = L.P.mode; if (document.hidden) return 'ẩn tab'; if (window.__santa && window.__santa.live) return 'secret santa'; if (t - st.input > CFG.afk) return 'AFK'; if (m === 'ride' || api.rideScene || (window.__xmasRide && window.__xmasRide.R)) return 'xe'; if (m === 'bed') return 'ngủ'; if (m === 'type') return 'làm việc';
    if (html.classList.contains('lm-cine') || html.classList.contains('lm-qte')) return 'phim'; if (api.cineActive && api.cineActive()) return 'máy quay'; if (html.classList.contains('vy-arrange')) return 'xếp nhà';
    const N = window.VYNET, v = N && N.voice; if (v && (v.active || v.incoming || v.outgoing)) return 'cuộc gọi'; if ((api.meTalk && api.meTalk()) || (api.peerTalk && api.peerTalk())) return 'đang nói';
    const f = document.activeElement; if (f && (/^(INPUT|TEXTAREA|SELECT)$/.test(f.tagName) || f.isContentEditable) && f.offsetParent !== null) return 'gõ chữ'; if (q('.modal.on')) return 'hộp thoại';
    const ph = q('#vyPhoto'); if (ph && ph.style.display !== 'none') return 'chụp ảnh'; if (q('#pbUI')) return 'photobooth';
    if ((window.__hide && window.__hide.state()) || (window.__potato && window.__potato.state())) return 'minigame'; if (api.lowDraw) return 'workroom'; const wd = q('#vyWard.on,#vyWard .on'); if (wd && wd.offsetParent !== null) return 'tủ đồ'; const cn = q('#cine.on'); if (cn) return 'rạp'; const ld = document.getElementById('load'); if (ld && getComputedStyle(ld).display !== 'none' && !ld.classList.contains('out')) return 'đang tải';
    const dl = q('#vlDlg'); if (dl && dl.childElementCount) return 'tin nhắn'; return null;
  }
  function facts() {
    const t = now(), P = V.local.P, R = V.remote, a = st.act === 'run' ? 'walk' : st.act, F = {speaker: slot, activity: a, stateSec: t - st.since, walkElapsedMinSec: a === 'walk' ? st.walk : 0, recentWalk: t - st.lastWalk < 25, pairHold: !!st.hold};
    const out = !!OUTDOOR[mapId]; if (out) F.outdoor = true; const s = activeSeason(); if (s) F.season = s; if (V.WC && V.WC.snow > .3 && out) F.weather = 'snow'; const h = V.TP.time; if (h >= 19.5 || h < 5) F.timeBand = 'night';
    if (st.zone) { F.zone = st.zone; if (t - st.zoneAt < 12) F.zoneRecentlyEntered = true; } if (OVERLOOK[mapId] && st.zone && OVERLOOK[mapId](P)) F.viewOverlook = true; const T = treeOf(P); if (T) { F.objectVisible = 'christmas_tree'; if (T.h > 2.7) F.treeLarge = true; if (T.lit === 'always' || h >= 17.7 || h < 6.3) F.treeLit = true; if (T.star) F.treeStarVisible = true; }
    if (st.pair && R) { F.pairPresent = true; if (a !== 'other' && a === (st.peerAct === 'run' ? 'walk' : st.peerAct)) F.activityBoth = a; F.sameZone = !!st.zone && (!ZONES[mapId] || ZONES[mapId](R.P) === st.zone); F.walkTogetherMinSec = st.pTogether; F.walkElapsedBothMinSec = st.pTogether; if (out) F.outdoorBoth = true; if (OVERLOOK[mapId] && F.viewOverlook && OVERLOOK[mapId](R.P)) F.viewOverlookBoth = true; const T2 = treeOf(R.P); if (T && T2) F.objectVisibleBoth = 'christmas_tree'; }
    return F;
  }
  return {sample, blocked, facts, st};
}
