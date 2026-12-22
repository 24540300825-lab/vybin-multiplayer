// CHUYẾN XE NOEL EXPANSE — bảng cảnh S00–S53, 5 sự kiện phối hợp E1–E5, phiên hai người. THUẦN LOGIC (node: tools/noel/ride_test.mjs).
// Hợp đồng: Direction Bible 22.12.2026 (tr. 18–60). Ba đồng hồ nối tiếp: ROOF (sân thượng, lúc đi) → [màn đen, đổi thế giới, hai máy sẵn sàng] → CITY → [màn đen] → LAND (sân thượng, lúc về).
// Cảnh có hậu tố chữ (S13b…) = cảnh thêm để người xem đi qua mốc thật của thành phố; 54 cảnh gốc giữ nguyên số hiệu.

/** [id, thời lượng (s), tên, ghi chú pha] */
const ROOF = [
  ['S00', 1.5, 'ESTABLISH'], ['S01', 2.8, 'RUN'], ['S02', 0.7, 'STEP_CONTACT'], ['S03', 2.7, 'SETTLE_IN'], ['S04', 2.0, 'TWO_SHOT'], ['S05', 2.0, 'REACTION'],
  ['S06', 0.7, 'REINS_PULL'], ['S07', 3.0, 'GROUND_ROLL'], ['S08', 1.4, 'LIFT'], ['S09', 3.0, 'AWAY'], ['S10', 0.75, 'FADE_OUT']];
const CITY = [
  ['S11', 0.9, 'FADE_IN'], ['S12', 5.6, 'CITY_REVEAL'], ['S13', 4.0, 'MEDIUM_FLIGHT'], ['S13b', 4.0, 'ROOF_SKIM'], ['S13c', 4.8, 'SQUARE_TREE'],
  ['S14', 2.8, 'WIND_SIGNS', 'pre'], ['S15', 1.4, 'WIND_GLANCE', 'pre'], ['S16', 0.75, 'WIND_INSERT', 'pre'], ['S17', 3.6, 'WIND_OPEN', 'open'], ['S18', 1.5, 'WIND_CONSEQUENCE', 'post'], ['S19', 3.0, 'WIND_RECOVERY', 'post'],
  ['S19b', 4.2, 'MARKET_PASS'], ['S20', 3.6, 'CANAL_ESTABLISH'], ['S21', 4.0, 'CANAL_LOW'], ['S22', 1.4, 'CANAL_PREVIEW', 'pre'], ['S23', 3.5, 'CANAL_OPEN', 'open'], ['S24', 2.2, 'CANAL_PASS', 'post'], ['S25', 3.4, 'CANAL_PULLAWAY', 'post'],
  ['S25b', 3.8, 'EXCHANGE_PASS'], ['S26', 2.2, 'BAG_LOOSE', 'pre'], ['S27', 0.9, 'STRAP_INSERT', 'pre'], ['S28', 0.8, 'GIFT_PREP', 'pre'], ['S29', 3.55, 'GIFT_OPEN', 'open'], ['S30', 1.0, 'GIFT_CONTACT', 'post'], ['S31', 3.2, 'GIFT_REACTION', 'post'],
  ['S32', 3.6, 'COZY_TWO'], ['S33', 6.0, 'THEIR_VIEW'], ['S33b', 4.4, 'LAKE_PASS'],
  ['S34', 2.8, 'BELLS_SETUP', 'pre'], ['S35', 1.1, 'BELLS_INSERT', 'pre'], ['S36', 4.7, 'BELLS_OPEN', 'open'], ['S37', 3.0, 'BELLS_PAYOFF', 'post'], ['S37b', 4.4, 'NORTH_QUARTER'],
  ['S38', 6.4, 'FESTIVAL_REVEAL'], ['S39', 2.6, 'FESTIVAL_EYELINE'], ['S39b', 4.8, 'ROYAL_AVENUE'], ['S39c', 4.4, 'AVENUE_STARS'], ['S40', 4.6, 'TREE_ESTABLISH'], ['S41', 3.0, 'TREE_TWO'],
  ['S42', 1.1, 'FINALE_PRE', 'pre'], ['S43', 3.2, 'FINALE_OPEN', 'open'], ['S44', 1.4, 'GIFT_LAUNCH', 'post'], ['S45', 1.0, 'STAR_RISE', 'post'], ['S46', 0.95, 'CONTACT', 'post'], ['S47', 5.6, 'GRAND_REVEAL', 'post'],
  ['S48', 3.8, 'FACES_LIT'], ['S49', 5.2, 'QUIET_WIDE'], ['S50', 3.8, 'DEPART'], ['S51', 0.85, 'FADE_HOME']];
const LAND = [['S52', 3.8, 'TOUCHDOWN'], ['S53', 3.9, 'DISMOUNT']];
const chain = (L, seg) => { let t = 0; return L.map(([id, d, name, phase]) => { const c = {id, name, phase: phase || '', seg, t0: t, t1: t + d, dur: d}; t += d; return c; }); };
export const SHEET = {roof: chain(ROOF, 'roof'), city: chain(CITY, 'city'), land: chain(LAND, 'land')};
export const LEN = {roof: SHEET.roof.at(-1).t1, city: SHEET.city.at(-1).t1, land: SHEET.land.at(-1).t1};
const byId = {}; for (const k in SHEET) for (const c of SHEET[k]) byId[c.id] = c;
export const cue = id => byId[id];
export const cueAt = (seg, t) => { const L = SHEET[seg]; if (t <= 0) return L[0]; for (const c of L) if (t < c.t1) return c; return L.at(-1); };
const T = id => byId[id].t0, E = id => byId[id].t1;

// ---------- mốc quãng đường (giây CITY → Y Blender) để xe tới đúng mốc thật khi cảnh cần: xem route.js buildMotion
export const KEYS = [[0, -46], [T('S13'), 112], [T('S13b'), 238], [T('S13c'), 370], [T('S14'), 530], [T('S17'), 690], [T('S18'), 796], [T('S19b'), 932], [T('S20'), 1072], [T('S21'), 1196], [T('S22'), 1330], [T('S23'), 1375], [T('S24'), 1474], [T('S25'), 1542],
  [T('S25b'), 1652], [T('S26'), 1782], [T('S29'), 1898], [T('S30'), 2002], [T('S32'), 2134], [T('S33'), 2252], [T('S33b'), 2440], [T('S34'), 2582], [T('S36'), 2706], [T('S37'), 2850], [T('S37b'), 2950], [T('S38'), 3112], [T('S39'), 3324], [T('S39b'), 3410], [T('S39c'), 3562], [T('S40'), 3680], [T('S42') - .4, 3768], [T('S50') - .2, 3768], [LEN.city, 3788]];
export const HOLD = [T('S42') - .4, T('S50') - .2];

// ---------------------------------------------------------------- 5 SỰ KIỆN
// q0 = lúc bắt đầu nhận phím; q1 = hết; chốt ở q1 + GRACE (nhận nốt gói bấm ĐÚNG GIỜ còn trên đường truyền). Thời điểm trong roles tính từ q0.
// Loại thao tác: hold {need, slack} · tap {win} · seq {steps:[{k, win}]} · mash {n, within, gap} · beats {at, tol} · holdBeat {need, beat, tol}
export const GRACE = 0.35, PREVIEW = 0.6;
export const KEYMAP = {A: {main: 'Space', left: 'KeyA', right: 'KeyD'}, B: {main: 'KeyE', bell: 'Space'}};
export const KEYNAME = {Space: 'SPACE', KeyA: 'A', KeyD: 'D', KeyE: 'E'};
export function buildEvents(turns = ['right', 'left']) {
  const ev = (id, shot, pre, dur, roles) => { const q0 = T(shot) + pre; return {id, shot, pre: q0 - Math.min(PREVIEW, pre), q0, q1: q0 + dur, end: q0 + dur + GRACE, roles}; };
  return {
    wind: ev('wind', 'S17', 0.6, 2.6, {A: {type: 'hold', key: KEYMAP.A.main, need: 1.1, slack: 0.7, act: 'Ghì cương'}, B: {type: 'tap', key: KEYMAP.B.main, win: [0.9, 1.9], act: 'Bám chắc'}}),
    canal: ev('canal', 'S23', 0.15, 3.0, {A: {type: 'seq', act: 'Lái theo dòng', steps: turns.map((d, i) => ({key: KEYMAP.A[d], dir: d, win: [0.15 + i * 1.5, 1.25 + i * 1.5]}))}, B: {type: 'seq', act: 'Lắc chuông', steps: [0.4, 1.9].map(t => ({key: KEYMAP.B.bell, win: [t, t + 1.0]}))}}),
    gift: ev('gift', 'S29', 0, 3.2, {A: {type: 'hold', key: KEYMAP.A.main, need: 1.5, slack: 0.7, act: 'Giữ thăng bằng'}, B: {type: 'mash', key: KEYMAP.B.main, n: 3, within: 2.4, gap: 0.09, act: 'Kéo túi quà'}}),
    bells: ev('bells', 'S36', 0.8, 3.55, {A: {type: 'beats', key: 'Space', at: [0.6, 1.8, 3.0], tol: 0.35, act: 'Rung chuông'}, B: {type: 'beats', key: 'Space', at: [0.6, 1.8, 3.0], tol: 0.35, act: 'Rung chuông'}}),
    finale: ev('finale', 'S43', 0, 2.8, {A: {type: 'holdBeat', key: KEYMAP.A.main, need: 1.0, beat: 2.0, tol: 0.4, act: 'Thả quà'}, B: {type: 'tap', key: KEYMAP.B.main, win: [1.6, 2.4], beat: 2.0, act: 'Đưa sao'}}),
  };
}
export const ORDER = ['wind', 'canal', 'gift', 'bells', 'finale'];
/** số dấu cần có để vai này đạt */
export const needOf = r => r.type === 'seq' ? r.steps.length : r.type === 'mash' ? r.n : r.type === 'beats' ? r.at.length : 1;
export const assisted = (evs) => { const o = JSON.parse(JSON.stringify(evs)); for (const e of Object.values(o)) for (const r of Object.values(e.roles)) { if (r.type === 'beats') r.tol = 0.5; if (r.type === 'holdBeat') r.tol = 0.55; if (r.win) r.win = [r.win[0] - .15, r.win[1] + .15]; if (r.slack) r.slack += .4; } return o; };

/** ước lượng lệch đồng hồ: inv(t0) → ans(t1,t2) nhận lúc t3; off = đồng hồ B − đồng hồ A (ms) */
export function clockOffset({t0, t1, t2, t3}) { if (![t0, t1, t2, t3].every(Number.isFinite)) return null; return {off: ((t1 - t0) + (t2 - t3)) / 2, rtt: Math.max(0, (t3 - t0) - (t2 - t1))}; }

// ---------------------------------------------------------------- PHIÊN
// A (người mời) là trọng tài: chốt mỗi sự kiện một lần và phát 'res'. Mỗi dấu (mark) = một thao tác ĐÚNG luật, mang giờ bấm; người kia kiểm lại trước khi nhận.
export function createSession({sid, role, duo, events, solo = 'helper'}) {
  const other = role === 'A' ? 'B' : 'A';
  const S = {sid, role, peer: other, duo: !!duo, events, marks: {A: {}, B: {}}, out: {}, open: null, seqOut: 0, seqIn: 0, log: [], hold: null, miss: {}, helperFrom: duo ? Infinity : -Infinity, solo};
  for (const k of ORDER) { S.marks.A[k] = []; S.marks.B[k] = []; S.miss[k] = 0; }
  const drop = (why, d) => { S.log.push({why, d}); if (S.log.length > 80) S.log.shift(); return {ok: false, why}; };
  S.authority = () => !S.duo || role === 'A'; S.helper = k => events[k].q0 >= S.helperFrom;
  const full = (r, k) => S.marks[r][k].length >= needOf(events[k].roles[r]) && S.marks[r][k].every(Boolean);
  S.done = (r, k) => events[k].roles[r].type === 'beats' ? false : full(r, k);
  /** dấu thứ i có hợp luật ở thời điểm at (giây CITY)? up = lúc nhả với loại giữ */
  S.valid = (r, k, i, at, dn) => { const e = events[k], c = e.roles[r], x = at - e.q0; if (!Number.isInteger(i) || i < 0 || i >= needOf(c) || !Number.isFinite(at) || at < e.q0 - 1e-6 || at >= e.q1) return false;
    if (c.type === 'tap') return x >= c.win[0] && x < c.win[1]; if (c.type === 'seq') return x >= c.steps[i].win[0] && x < c.steps[i].win[1]; if (c.type === 'beats') return Math.abs(x - c.at[i]) <= c.tol + 1e-6;
    if (c.type === 'mash') { const f = S.marks[r][k][0]; return i === 0 || (!!f && at - f.at <= c.within + 1e-6 && at - S.marks[r][k][i - 1].at >= c.gap - 1e-6); }
    if (!Number.isFinite(dn) || dn < e.q0 - 1e-6) return false; const h = at - dn; if (c.type === 'hold') return h >= c.need - 1e-6 && h <= c.need + c.slack + 1e-6; return h >= c.need - 1e-6 && Math.abs(x - c.beat) <= c.tol + 1e-6; };
  const put = (k, i, at, dn) => { S.marks[role][k][i] = {at, dn}; return {sid, ev: k, r: role, i, at: +at.toFixed(3), dn: dn == null ? null : +dn.toFixed(3), seq: ++S.seqOut}; };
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
    if (!Number.isInteger(d.seq) || d.seq <= S.seqIn) return drop('seq', d); if (!Number.isFinite(d.at) || d.at > t + 0.5) return drop('future', d); if (S.out[d.ev]) return drop('late', d);
    const M = S.marks[other][d.ev]; if (events[d.ev].roles[other].type === 'mash' && d.i === 0) M.length = 0; if (M[d.i]) return drop('dup', d); if (!S.valid(other, d.ev, d.i, d.at, d.dn ?? undefined)) return drop('window', d); S.seqIn = d.seq; M[d.i] = {at: d.at, dn: d.dn}; return {ok: true}; };
  const result = k => { const e = events[k]; if (e.roles.A.type === 'beats') { let m = 0; const p = [], n = needOf(e.roles.A); for (let i = 0; i < n; i++) { const ok = !!(S.marks.A[k][i] && S.marks.B[k][i]); p.push(ok); m += ok; } return {A: S.marks.A[k].filter(Boolean).length === n, B: S.marks.B[k].filter(Boolean).length === n, pairs: p, n: m, of: n}; } const A = full('A', k), B = full('B', k); return {A, B, n: +A + +B, of: 2}; };
  S.recvRes = d => { if (!d || d.sid !== sid) return drop('sid', d); if (S.authority()) return drop('authority', d); if (!events[d.ev] || !d.out || typeof d.out.A !== 'boolean' || typeof d.out.B !== 'boolean' || !Number.isInteger(d.out.n)) return drop('event', d);
    if (S.out[d.ev]) { if (S.out[d.ev].n !== d.out.n) S.log.push({why: 'desync', d}); return {ok: false, why: 'dup'}; } S.out[d.ev] = {...d.out, by: 'A'}; return {ok: true}; };
  S.peerLost = t => { if (!S.duo) return; S.duo = false; S.helperFrom = t; };
  S.rewind = t => { for (const k of ORDER) if (events[k].end > t) { S.marks.A[k] = []; S.marks.B[k] = []; delete S.out[k]; S.miss[k] = 0; if (S.open === k) S.open = null; } S.hold = null; };
  /** trợ lý (đi một mình): thao tác thật theo luật của vai kia, có độ trễ người; không đụng tới vai của người chơi */
  const helperStep = (k, t) => { const e = events[k], c = e.roles[other], M = S.marks[other][k], x = t - e.q0, at = v => ({at: e.q0 + v}); if (c.type === 'tap' && !M[0] && x >= (c.beat || c.win[0] + .32)) M[0] = at(c.beat || c.win[0] + .32); else if (c.type === 'seq') c.steps.forEach((s, i) => { const v = s.win[0] + .38 + i * .05; if (!M[i] && x >= v) M[i] = at(v); });
    else if (c.type === 'mash') { const v = .55 + M.length * .52; if (M.length < c.n && x >= v) M.push(at(v)); } else if (c.type === 'beats') c.at.forEach((b, i) => { if (!M[i] && x >= b + .03) M[i] = at(b + .03); }); else if (c.type === 'hold' && !M[0] && x >= .35 + c.need + .2) M[0] = {at: e.q0 + .35 + c.need + .2, dn: e.q0 + .35}; else if (c.type === 'holdBeat' && !M[0] && x >= c.beat) M[0] = {at: e.q0 + c.beat, dn: e.q0 + c.beat - c.need - .15}; };
  /** gọi mỗi khung với t CITY; xử lý mọi mốc theo thứ tự kể cả khi khung bị rớt. late = số giây B chờ thêm kết quả của A trước khi tự chốt */
  S.advance = (t, late = 0.6) => { const acts = []; for (const k of ORDER) { const e = events[k]; if (t < e.q0 || (S.out[k] && S.open !== k)) continue;
    if (S.open !== k && !S.out[k] && t < e.q1) { S.open = k; acts.push({type: 'open', ev: k}); }
    if (!S.duo && S.helper(k) && !S.out[k]) helperStep(k, Math.min(t, e.q1 - .001));
    if (t >= e.q1 && S.open === k) { S.open = null; if (S.hold && S.hold.k === k) S.hold = null; acts.push({type: 'close', ev: k}); }
    if (!S.out[k] && t >= e.q1 + (S.duo ? GRACE : 0) + (S.authority() ? 0 : late)) { if (!S.authority()) S.log.push({why: 'no-res', d: {k, t}}); S.out[k] = {...result(k), by: S.authority() ? 'A' : 'local'}; acts.push({type: 'resolve', ev: k, out: S.out[k], packet: S.duo && role === 'A' ? {sid, ev: k, out: S.out[k]} : null}); } } return acts; };
  /** tổng kết thật theo từng vai */
  S.total = () => { let a = 0, b = 0, sum = 0, of = 0; for (const k of ORDER) { const o = S.out[k]; if (!o) continue; a += o.A ? 1 : 0; b += o.B ? 1 : 0; sum += o.n; of += o.of; } return {A: a, B: b, events: ORDER.length, sum, of}; };
  return S;
}
