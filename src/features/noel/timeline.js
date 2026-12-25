// CHUYẾN XE NOEL EXPANSE — bảng cảnh S01–S16 (Round 2), 5 sự kiện phối hợp E1–E5, phiên hai người. THUẦN LOGIC (node: tools/noel/ride_test.mjs).
// Hợp đồng: Direction Bible 22.12.2026 (tr. 18–60). Ba đồng hồ nối tiếp: ROOF (sân thượng, lúc đi) → [màn đen, đổi thế giới, hai máy sẵn sàng] → CITY → [màn đen] → LAND (sân thượng, lúc về).
// Cảnh có hậu tố chữ (S13b…) = cảnh thêm để người xem đi qua mốc thật của thành phố; 54 cảnh gốc giữ nguyên số hiệu.

/** [id, thời lượng (s), tên, ghi chú pha]. Số hiệu = shotbook Round 2 (S01–S16) + chữ cái cảnh con */
const ROOF = [
  ['S01A', 1.9, 'ESTABLISH'], ['S01B', 2.3, 'RUN_TRACK'], ['S01C', 0.8, 'FEET_RAIL'],
  ['S02A', 0.75, 'REACH'], ['S02B', 0.7, 'STEP_INSERT'], ['S02C', 1.7, 'SEAT_SETTLE'], ['S02D', 2.3, 'SHARED_LOOK'],
  ['S03A', 1.2, 'REIN_READY'], ['S03B', 1.1, 'TEAM_READY'], ['S03C', 2.4, 'GROUND_ROLL'], ['S03D', 2.7, 'TAKEOFF_SIDE'], ['S03E', 2.6, 'INTO_SKY'], ['S03F', 0.75, 'FADE_OUT']];
const CITY = [
  ['S04A', 5.8, 'CITY_REVEAL'], ['S04B', 4.0, 'SCALE'], ['S04C', 3.2, 'AWE'], ['S04D', 3.8, 'SHARED_VIEW'],
  ['S05A', 3.8, 'PASS_BY'], ['S05B', 3.4, 'QUIET'], ['S05C', 1.4, 'WIND_SIGN', 'pre'], ['S05D', 1.7, 'WIND_FACES', 'pre'], ['S05E', 1.6, 'WIND_POV', 'pre'],
  ['S06A', 3.7, 'WIND_OPEN', 'open'], ['S06C', 1.6, 'WIND_RESOLVE', 'post'], ['S06D', 2.8, 'WIND_PAYOFF', 'post'],
  ['S07A', 3.6, 'GEOGRAPHY'], ['S07B', 4.0, 'LEAD_DOWN'], ['S07C', 1.3, 'REIN_INSERT'], ['S07D', 4.6, 'RIVER_LEVEL'],
  ['S08A', 1.5, 'BEND_AHEAD', 'pre'], ['S08B', 3.5, 'CANAL_OPEN', 'open'], ['S08C', 2.3, 'CANAL_PASS', 'post'], ['S08E', 2.4, 'RELIEF', 'post'],
  ['S09A', 1.7, 'GIFT_SOCKET', 'pre'], ['S09B', 1.5, 'EYE_INTENT', 'pre'], ['S09C', 0.9, 'REACH', 'pre'], ['S09D', 3.55, 'GIFT_OPEN', 'open'], ['S10A', 1.1, 'GIFT_CONTACT', 'post'], ['S10B', 3.0, 'SHARED_JOY', 'post'], ['S10C', 4.4, 'PAYOFF_WIDE', 'post'],
  ['S11A', 4.6, 'LAKE_VIEW'], ['S11B', 4.6, 'LAKE_PASS'], ['S11C', 3.8, 'LAKE_QUIET'], ['S11D', 1.4, 'BELL_STIR', 'pre'],
  ['S12A', 1.2, 'BELL_SETUP', 'pre'], ['S12B', 4.7, 'BELLS_OPEN', 'open'], ['S12D', 3.6, 'BELLS_PAYOFF', 'post'], ['S12E', 1.8, 'BELLS_GLANCE', 'post'],
  ['S13A', 5.6, 'ORIENTATION'], ['S13B', 5.6, 'LAYERED_REVEAL'], ['S13C', 2.6, 'REACTION'], ['S13D', 3.4, 'TREE_POV'], ['S13E', 5.6, 'GROUND_WIDE'],
  ['S14A', 2.2, 'TAKE_PROPS'], ['S14B', 2.4, 'EYELINE'], ['S14C', 1.1, 'FINALE_PRE', 'pre'], ['S14D', 3.2, 'FINALE_OPEN', 'open'], ['S14E', 1.3, 'RELEASE', 'post'],
  ['S15A', 2.0, 'STAR_CONTACT', 'post'], ['S15B', 6.0, 'GRAND_REVEAL', 'post'], ['S15C', 3.6, 'FACES_LIT'], ['S15D', 4.8, 'SCALE_OUTRO'],
  ['S16A', 3.8, 'INTIMACY'], ['S16B', 3.8, 'DEPART'],
  ['S16F', 5.8, 'SKY_GLIDE'], ['S16G', 4.3, 'SKY_QUIET'], ['S16C', 0.85, 'FADE_HOME']];   // S16F–G: đoạn bay thong thả trên thành phố, dài theo khúc mở đầu của nhạc kết
const LAND = [['S16H', 4.55, 'HOME_HORIZON'], ['S16D', 3.35, 'TOUCHDOWN'], ['S16E', 4.0, 'DISMOUNT']];   // R3 03C: về từ chính chân trời đã bay đi (thành phố ở phía sau xe), qua cổng, mũi quay vào nhà
const chain = (L, seg) => { let t = 0; return L.map(([id, d, name, phase]) => { const c = {id, name, phase: phase || '', seg, t0: t, t1: t + d, dur: d}; t += d; return c; }); };
export const SHEET = {roof: chain(ROOF, 'roof'), city: chain(CITY, 'city'), land: chain(LAND, 'land')};
export const LEN = {roof: SHEET.roof.at(-1).t1, city: SHEET.city.at(-1).t1, land: SHEET.land.at(-1).t1};
const byId = {}; for (const k in SHEET) for (const c of SHEET[k]) byId[c.id] = c;
export const cue = id => byId[id];
export const cueAt = (seg, t) => { const L = SHEET[seg]; if (t <= 0) return L[0]; for (const c of L) if (t < c.t1) return c; return L.at(-1); };
const T = id => byId[id].t0, E = id => byId[id].t1;

// ---------- mốc quãng đường (giây CITY → Y Blender) để xe tới đúng mốc thật khi cảnh cần: xem route.js buildMotion
export const KEYS = [[0, 20], [T('S04B'), 158], [T('S04C'), 256], [T('S04D'), 334], [T('S05A'), 426], [T('S05B'), 520], [T('S05C'), 606], [T('S05D'), 646], [T('S05E'), 698], [T('S06A'), 752], [T('S06C'), 880], [T('S06D'), 936], [T('S07A'), 1012], [T('S07B'), 1100], [T('S07C'), 1200], [T('S07D'), 1234],
  [T('S08A'), 1350], [T('S08B'), 1388], [T('S08C'), 1487], [T('S08E'), 1555], [T('S09A'), 1622], [T('S09D'), 1738], [T('S10A'), 1842], [T('S10B'), 1876], [T('S10C'), 1976], [T('S11A'), 2146], [T('S11B'), 2268], [T('S11C'), 2392], [T('S11D'), 2488], [T('S12A'), 2520], [T('S12B'), 2549], [T('S12D'), 2668], [T('S12E'), 2784],
  [T('S13A'), 2846], [T('S13B'), 3092], [T('S13C'), 3344], [T('S13D'), 3450], [T('S13E'), 3582], [T('S14A') - .3, 3742], [T('S14B'), {h: 0}], [T('S14D'), {h: 15}], [T('S15A'), {h: 31}], [T('S15C'), {h: 60}], [T('S16A'), {h: 90}], [T('S16B'), {h: 104}], [T('S16F'), {h: 134}], [T('S16F') + 3.95, {h: 216}], [LEN.city, {h: 372}]];   // {h: m} = mét sau mốc vào vòng lượn quanh cây (route.js ORBIT_Y)
// R3 03D: tốc độ theo cảm xúc (ngắm phố chậm → gió gấp → kênh → quà → HỒ LẮNG LẠI → đại lộ dồn lên → lượn chậm quanh cây → bay về). Xe không bao giờ đứng yên trong thành phố.
export const HOLD = null, T50 = T('S16B');

// ---------------------------------------------------------------- 5 SỰ KIỆN
// q0 = lúc bắt đầu nhận phím; q1 = hết; chốt ở q1 + GRACE (nhận nốt gói bấm ĐÚNG GIỜ còn trên đường truyền). Thời điểm trong roles tính từ q0.
// Loại thao tác: hold {need, slack} · tap {win} · seq {steps:[{k, win}]} · mash {n, within, gap} · beats {at, tol} · holdBeat {need, beat, tol}
export const GRACE = 0.35, PREVIEW = 0.6;
export const KEYMAP = {A: {main: 'Space', left: 'KeyA', right: 'KeyD'}, B: {main: 'KeyE', bell: 'Space'}};
export const KEYNAME = {Space: 'SPACE', KeyA: 'A', KeyD: 'D', KeyE: 'E'};
export function buildEvents(turns = ['right', 'left']) {
  const ev = (id, shot, pre, dur, roles) => { const q0 = T(shot) + pre; return {id, shot, pre: q0 - PREVIEW, q0, q1: q0 + dur, end: q0 + dur + GRACE, roles}; };
  return {
    wind: ev('wind', 'S06A', 0.7, 2.6, {A: {type: 'hold', key: KEYMAP.A.main, need: 1.1, slack: 0.7, act: 'Ghì cương'}, B: {type: 'tap', key: KEYMAP.B.main, win: [0.9, 1.9], act: 'Bám chắc'}}),
    canal: ev('canal', 'S08B', 0.15, 3.0, {A: {type: 'seq', act: 'Lái theo dòng', steps: turns.map((d, i) => ({key: KEYMAP.A[d], dir: d, win: [0.15 + i * 1.5, 1.25 + i * 1.5]}))}, B: {type: 'seq', act: 'Lắc chuông', steps: [0.4, 1.9].map(t => ({key: KEYMAP.B.bell, win: [t, t + 1.0]}))}}),
    gift: ev('gift', 'S09D', 0, 3.2, {A: {type: 'hold', key: KEYMAP.A.main, need: 1.5, slack: 0.7, act: 'Giữ thăng bằng'}, B: {type: 'mash', key: KEYMAP.B.main, n: 3, within: 2.4, gap: 0.09, act: 'Kéo túi quà'}}),
    bells: ev('bells', 'S12B', 0.8, 3.55, {A: {type: 'beats', key: 'Space', at: [0.6, 1.8, 3.0], tol: 0.35, act: 'Rung chuông'}, B: {type: 'beats', key: 'Space', at: [0.6, 1.8, 3.0], tol: 0.35, act: 'Rung chuông'}}),
    finale: ev('finale', 'S14D', 0, 2.8, {A: {type: 'holdBeat', key: KEYMAP.A.main, need: 1.0, beat: 2.0, tol: 0.4, act: 'Thả quà'}, B: {type: 'tap', key: KEYMAP.B.main, win: [1.6, 2.4], beat: 2.0, act: 'Đưa sao'}}),
  };
}
export const ORDER = ['wind', 'canal', 'gift', 'bells', 'finale'];
/** số dấu cần có để vai này đạt */
export const needOf = r => r.type === 'seq' ? r.steps.length : r.type === 'mash' ? r.n : r.type === 'beats' ? r.at.length : 1;
/** R3-12 điểm chất lượng một vai: 0 = lỡ · 1 = tốt · 2 = hoàn hảo. Tính từ GIỜ BẤM đã ghi (hai máy ra cùng kết quả). x = giây từ lúc bắt đầu nhận phím */
export const gradeOf = (e, r, marks, ok) => { const c = e.roles[r], M = marks.filter(Boolean); if (!ok) return c.type === 'beats' && M.length >= 2 ? 1 : 0; const x = M.map(m => m.at - e.q0); if (!M.length) return 1; const near = (v, m, h) => Math.abs(v - m) <= h + 1e-6;
  if (c.type === 'tap') return near(x[0], c.beat ?? (c.win[0] + c.win[1]) / 2, (c.win[1] - c.win[0]) * .22) ? 2 : 1; if (c.type === 'hold') return M[0].at - (M[0].dn ?? M[0].at) - c.need <= c.slack * .55 ? 2 : 1; if (c.type === 'holdBeat') return near(x[0], c.beat, c.tol * .45) ? 2 : 1;
  if (c.type === 'seq') return marks.every((m, i) => m && m.at - e.q0 - c.steps[i].win[0] <= (c.steps[i].win[1] - c.steps[i].win[0]) * .55) ? 2 : 1; if (c.type === 'mash') return x.at(-1) - x[0] <= c.within * .62 ? 2 : 1;
  if (c.type === 'beats') return marks.reduce((a, m, i) => a + (m ? Math.abs(m.at - e.q0 - c.at[i]) : 1), 0) / c.at.length <= c.tol * .42 ? 2 : 1; return 1; };
/** xếp hạng: mỗi vai mỗi sự kiện 0–2 điểm, tổng 20 → 5 sao (4 điểm một sao, tính nửa sao) */
export const starsOf = pts => Math.round(pts / 4 * 2) / 2;
export const assisted = (evs) => { const o = JSON.parse(JSON.stringify(evs)); for (const e of Object.values(o)) for (const r of Object.values(e.roles)) { if (r.type === 'beats') r.tol = 0.5; if (r.type === 'holdBeat') r.tol = 0.55; if (r.win) r.win = [r.win[0] - .15, r.win[1] + .15]; if (r.slack) r.slack += .4; } return o; };

/** ước lượng lệch đồng hồ: inv(t0) → ans(t1,t2) nhận lúc t3; off = đồng hồ B − đồng hồ A (ms) */
export function clockOffset({t0, t1, t2, t3}) { if (![t0, t1, t2, t3].every(Number.isFinite)) return null; return {off: ((t1 - t0) + (t2 - t3)) / 2, rtt: Math.max(0, (t3 - t0) - (t2 - t1))}; }

// ---------------------------------------------------------------- PHIÊN
// A (người mời) là trọng tài: chốt mỗi sự kiện một lần và phát 'res'. Mỗi dấu (mark) = một thao tác ĐÚNG luật, mang giờ bấm; người kia kiểm lại trước khi nhận.
export function createSession({sid, role, duo, events, solo = 'helper'}) {
  const other = role === 'A' ? 'B' : 'A';
  const S = {sid, role, peer: other, duo: !!duo, events, marks: {A: {}, B: {}}, out: {}, open: null, seqOut: 0, log: [], hold: null, miss: {}, helperFrom: duo ? Infinity : -Infinity, solo};
  for (const k of ORDER) { S.marks.A[k] = []; S.marks.B[k] = []; S.miss[k] = 0; }
  const drop = (why, d) => { S.log.push({why, d}); if (S.log.length > 80) S.log.shift(); return {ok: false, why}; };
  S.authority = () => !S.duo || role === 'A'; S.helper = k => events[k].q0 >= S.helperFrom;
  const full = (r, k) => S.marks[r][k].length >= needOf(events[k].roles[r]) && S.marks[r][k].every(Boolean);
  S.done = (r, k) => events[k].roles[r].type === 'beats' ? false : full(r, k);
  /** dấu thứ i có hợp luật ở thời điểm at (giây CITY)? up = lúc nhả với loại giữ */
  S.valid = (r, k, i, at, dn) => { const e = events[k], c = e.roles[r], x = at - e.q0; if (!Number.isInteger(i) || i < 0 || i >= needOf(c) || !Number.isFinite(at) || at < e.q0 - 1e-6 || at >= e.q1) return false;
    if (c.type === 'tap') return x >= c.win[0] && x < c.win[1]; if (c.type === 'seq') return x >= c.steps[i].win[0] && x < c.steps[i].win[1]; if (c.type === 'beats') return Math.abs(x - c.at[i]) <= c.tol + 1e-6;
    if (c.type === 'mash') { const f = S.marks[r][k][0]; const p = S.marks[r][k][i - 1]; return i === 0 || (!!f && !!p && at - f.at <= c.within + 1e-6 && at - p.at >= c.gap - 1e-6); }
    if (!Number.isFinite(dn) || dn < e.q0 - 1e-6) return false; const h = at - dn; if (c.type === 'hold') return h >= c.need - 1e-6 && h <= c.need + c.slack + 1e-6; return h >= c.need - 1e-6 && Math.abs(x - c.beat) <= c.tol + 1e-6; };
  // mỗi gói mang MỌI dấu của nhịp đang mở (all) + số lượt (seq): gói mới nhất thắng, nên mất hoặc đảo thứ tự gói nào cũng tự khớp; nhắc lại tới khi nhịp được chốt (xem advance → 'again')
  const f3 = v => (v == null ? null : v), pack = k => ({sid, ev: k, r: role, all: Array.from(S.marks[role][k], m => (m ? [f3(m.at), f3(m.dn)] : null)), seq: ++S.seqOut}); S.sent = {}; S.inSeq = {}; S.resT = {};
  const put = (k, i, at, dn, t = at) => { S.marks[role][k][i] = {at, dn}; S.sent[k] = t; return pack(k); };
  const cur = t => ORDER.find(k => t >= events[k].q0 && t < events[k].q1);
  /** phím xuống / lên. Trả {hit: gói gửi đi | null, fb: 'ok' | 'start' | 'early' | 'wrong' | 'short' | null} */
  S.down = (code, t, repeat) => {
    if (repeat) return {hit: null, fb: null}; const k = cur(t); if (!k || S.out[k] || !Number.isFinite(t)) return {hit: null, fb: null}; const c = events[k].roles[role], x = t - events[k].q0, M = S.marks[role][k];
    if (c.type === 'hold' || c.type === 'holdBeat') { if (code !== c.key || M[0] || S.hold) return {hit: null, fb: null}; S.hold = {k, t}; return {hit: null, fb: 'start'}; }
    if (c.type === 'tap') { if (code !== c.key || M[0]) return {hit: null, fb: null}; return S.valid(role, k, 0, t) ? {hit: put(k, 0, t), fb: 'ok'} : (S.miss[k]++, {hit: null, fb: x < c.win[0] ? 'early' : 'late'}); }
    if (c.type === 'mash') { if (code !== c.key || M.length >= c.n) return {hit: null, fb: null}; if (M.length && t - M[0].at > c.within) { M.length = 0; } const i = M.length; return S.valid(role, k, i, t) ? {hit: put(k, i, t), fb: 'ok'} : {hit: null, fb: null}; }
    if (c.type === 'beats') { if (code !== c.key) return {hit: null, fb: null}; const i = c.at.findIndex((b, n) => !M[n] && Math.abs(x - b) <= c.tol + 1e-6); return i >= 0 ? {hit: put(k, i, t), fb: 'ok'} : (S.miss[k]++, {hit: null, fb: 'early'}); }
    const i = c.steps.findIndex((s, n) => x >= s.win[0] && x < s.win[1]); if (i < 0) return {hit: null, fb: c.steps.some(s => s.key === code) ? 'early' : null}; if (M[i]) return {hit: null, fb: null};
    const keys = new Set(c.steps.map(s => s.key)); if (c.steps[i].key !== code) return {hit: null, fb: keys.has(code) || code === 'KeyA' || code === 'KeyD' ? 'wrong' : null}; return {hit: put(k, i, t), fb: 'ok'};
  };
  S.up = (code, t) => { const h = S.hold; if (!h) return {hit: null, fb: null}; const e = events[h.k], c = e.roles[role]; if (code !== c.key) return {hit: null, fb: null}; S.hold = null; if (S.out[h.k]) return {hit: null, fb: null};
    if (S.valid(role, h.k, 0, t, h.t)) return {hit: put(h.k, 0, t, h.t), fb: 'ok'}; S.miss[h.k]++; return {hit: null, fb: t - h.t < c.need ? 'short' : 'late'}; };
  /** mất tiêu điểm cửa sổ khi đang giữ phím: coi như nhả */
  S.blur = t => (S.hold ? S.up(events[S.hold.k].roles[role].key, t) : null);
  /** tiến độ giữ thật 0..1 (đo từ lúc nhấn, không tự chạy) */
  S.holdK = t => { if (!S.hold) return 0; const c = events[S.hold.k].roles[role]; return Math.max(0, Math.min(1, (t - S.hold.t) / c.need)); };
  S.recvMark = (d, t) => {
    if (!d || d.sid !== sid) return drop('sid', d); if (!S.duo) return drop('solo', d); if (!events[d.ev]) return drop('event', d); if (d.r !== other) return drop('role', d);
    if (!Number.isInteger(d.seq) || d.seq <= (S.inSeq[d.ev] || 0)) return drop('seq', d); if (S.out[d.ev]) return drop('late', d);
    const c = events[d.ev].roles[other], L = d.all; if (!Array.isArray(L) || L.length > needOf(c)) return drop('event', d); const old = S.marks[other][d.ev]; S.marks[other][d.ev] = [];
    for (let i = 0; i < L.length; i++) { const m = L[i]; if (!m) continue; if (!Array.isArray(m) || !Number.isFinite(m[0]) || m[0] > t + 0.5) { S.marks[other][d.ev] = old; return drop('future', d); } if (!S.valid(other, d.ev, i, m[0], m[1] ?? undefined)) { S.marks[other][d.ev] = old; return drop('window', d); } S.marks[other][d.ev][i] = {at: m[0], dn: m[1]}; }
    S.inSeq[d.ev] = d.seq; return {ok: true}; };
  const result = k => { const e = events[k]; if (e.roles.A.type === 'beats') { let m = 0; const p = [], n = needOf(e.roles.A); for (let i = 0; i < n; i++) { const ok = !!(S.marks.A[k][i] && S.marks.B[k][i]); p.push(ok); m += ok; } return {A: S.marks.A[k].filter(Boolean).length === n, B: S.marks.B[k].filter(Boolean).length === n, pairs: p, n: m, of: n}; } const A = full('A', k), B = full('B', k); return {A, B, n: +A + +B, of: 2}; };
  S.recvRes = d => { if (!d || d.sid !== sid) return drop('sid', d); if (S.authority()) return drop('authority', d); if (!events[d.ev] || !d.out || typeof d.out.A !== 'boolean' || typeof d.out.B !== 'boolean' || !Number.isInteger(d.out.n)) return drop('event', d);
    if (S.out[d.ev]) { const o = S.out[d.ev]; if (o.by === 'local') S.out[d.ev] = {...d.out, by: 'A'}; else if (o.n !== d.out.n) S.log.push({why: 'desync', d}); return {ok: false, why: 'dup'}; }   /* máy B đã tạm tự chốt: lấy lại đúng kết quả của A */ S.out[d.ev] = {...d.out, by: 'A'}; return {ok: true}; };
  S.peerLost = t => { if (!S.duo) return; S.duo = false; S.helperFrom = t; };
  /** người kia nối lại được: các mốc chưa mở trả về cho họ, mốc trợ lý đang làm dở thì để trợ lý làm nốt */
  S.peerBack = () => { if (S.duo) return; S.duo = true; S.helperFrom = Infinity; };
  S.rewind = t => { for (const k of ORDER) if (events[k].end > t) { S.marks.A[k] = []; S.marks.B[k] = []; delete S.out[k]; delete S.resT[k]; delete S.sent[k]; S.miss[k] = 0; if (S.open === k) S.open = null; } S.hold = null; };
  /** trợ lý (đi một mình): thao tác thật theo luật của vai kia, có độ trễ người; không đụng tới vai của người chơi */
  const helperStep = (k, t) => { const e = events[k], c = e.roles[other], M = S.marks[other][k], x = t - e.q0, at = v => ({at: e.q0 + v}); if (c.type === 'tap' && !M[0] && x >= (c.beat || c.win[0] + .32)) M[0] = at(c.beat || c.win[0] + .32); else if (c.type === 'seq') c.steps.forEach((s, i) => { const v = s.win[0] + .38 + i * .05; if (!M[i] && x >= v) M[i] = at(v); });
    else if (c.type === 'mash') { const v = .55 + M.length * .52; if (M.length < c.n && x >= v) M.push(at(v)); } else if (c.type === 'beats') c.at.forEach((b, i) => { if (!M[i] && x >= b + .03) M[i] = at(b + .03); }); else if (c.type === 'hold' && !M[0] && x >= .35 + c.need + .2) M[0] = {at: e.q0 + .35 + c.need + .2, dn: e.q0 + .35}; else if (c.type === 'holdBeat' && !M[0] && x >= c.beat) M[0] = {at: e.q0 + c.beat, dn: e.q0 + c.beat - c.need - .15}; };
  /** gọi mỗi khung với t CITY; xử lý mọi mốc theo thứ tự kể cả khi khung bị rớt. late = số giây B chờ thêm kết quả của A trước khi tự chốt */
  S.advance = (t, late = 0.6) => { const acts = []; if (S.duo) for (const k of ORDER) { if (S.marks[role][k].length && !S.out[k] && t >= events[k].q0 && t - (S.sent[k] ?? -9) > .25) { S.sent[k] = t; acts.push({type: 'again', kind: 'mark', packet: pack(k)}); } const z = S.resT[k]; if (z && z.n < 6 && t >= z.t) { z.n++; z.t = t + .35 * z.n; acts.push({type: 'again', kind: 'res', packet: {sid, ev: k, out: S.out[k]}}); } } for (const k of ORDER) { const e = events[k]; if (t < e.q0 || (S.out[k] && S.open !== k)) continue;
    if (S.open !== k && !S.out[k] && t < e.q1) { S.open = k; acts.push({type: 'open', ev: k}); }
    if (!S.duo && S.helper(k) && !S.out[k]) helperStep(k, Math.min(t, e.q1 - .001));
    if (t >= e.q1 && S.open === k) { S.open = null; if (S.hold && S.hold.k === k) S.hold = null; acts.push({type: 'close', ev: k}); }
    if (!S.out[k] && t >= e.q1 + (S.duo ? GRACE : 0) + (S.authority() ? 0 : late)) { if (!S.authority()) S.log.push({why: 'no-res', d: {k, t}}); S.out[k] = {...result(k), by: S.authority() ? 'A' : 'local'}; if (S.duo && role === 'A') S.resT[k] = {n: 0, t: t + .3}; acts.push({type: 'resolve', ev: k, out: S.out[k], packet: S.duo && role === 'A' ? {sid, ev: k, out: S.out[k]} : null}); } } return acts; };
  /** tổng kết thật theo từng vai */
  S.total = () => { let a = 0, b = 0, sum = 0, of = 0, pts = 0; for (const k of ORDER) { const o = S.out[k]; if (!o) continue; a += o.A ? 1 : 0; b += o.B ? 1 : 0; sum += o.n; of += o.of; pts += S.grade(k); } return {A: a, B: b, events: ORDER.length, sum, of, pts, stars: starsOf(pts)}; };
  /** 0..4 điểm của một sự kiện (hai vai cộng lại) */
  S.grade = k => { const o = S.out[k]; if (!o) return 0; if (o.by === 'jump') return 4; return gradeOf(events[k], 'A', S.marks.A[k], o.A) + gradeOf(events[k], 'B', S.marks.B[k], o.B); };
  return S;
}
