// CƯỠI TUẦN LỘC — dòng thời gian, cửa sổ QTE, phiên hai người. THUẦN LOGIC: không three.js, không DOM → chạy được trong node (tools/xmas/ride_test.mjs).
// Hợp đồng: Director's Bible §06, §09–13, §17. Mọi mốc tính từ cue của tuyến thật (T_WIND / T_GIFT / FIN…), không có số giây tuyệt đối của cả chuyến.
export const QTE_WIN = 1.3;        // cửa sổ bấm [q0, q0 + 1.3)
export const COMMIT_GRACE = 0.35;  // sau khi cửa sổ đóng: chờ gói 'tap' bấm ĐÚNG GIỜ còn đang trên mạng (không nhận lần bấm mới)
export const PRE_ARC = 0.18;       // phím hiện mờ trước khi mở, chưa nhận bấm
export const SETTLE = 0.45;        // giữ kết quả trên màn (và luôn tắt khi hết cue RESOLVE = chốt muộn nhất + 0,3 s xem kết quả)
export const EVENTS = ['wind', 'fin'];
export const ACTIONS = {wind: {A: 'Kéo dây', B: 'Ghì người'}, fin: {A: 'Thả quà', B: 'Đưa sao'}};

// ---------------------------------------------------------------- CUE SHEET
// anchor: LAUNCH = 0 · WIND · GIFT · FIN · CONTACT · FLY (dừng ngoài cổng) · END (đậu xong). Mốc ms tương đối anchor.
// clipId: để null = BLOCKING. Khi có clip Blender: khai ở CLIPS bên clips.js, không sửa bảng này.
export const CUES = [
  {id: 'S00', name: 'BOARDING',       anchor: 'LAUNCH',  a: -2400, b: 0,    state: 'boarding',   ui: 'countdown', actionA: 'A_BOARD_SEAT',  actionB: 'B_BOARD_SEAT'},
  {id: 'S01', name: 'TAKEOFF',        anchor: 'LAUNCH',  a: 0,     b: 2500, state: 'launch',     ui: 'none', actionA: 'A_REINS_LAUNCH', actionB: 'B_HOLD_RAIL'},
  {id: 'S03', name: 'REVEAL_CITY',    anchor: 'WIND',    a: -7400, b: -5200, state: 'cruise',    ui: 'rail', optional: true, needs: 2600, actionA: 'A_LOOK_ROAD', actionB: 'B_LOOK_CITY'},
  {id: 'S04', name: 'PRE_WIND',       anchor: 'WIND',    a: -1600, b: -400, state: 'pre',        ui: 'none', actionA: 'A_REINS_READY', actionB: 'B_BRACE_READY'},
  {id: 'S05', name: 'WIND_OPEN',      anchor: 'WIND',    a: -400,  b: 900,  state: 'open',       ui: 'qte', inputWindowId: 'wind', nextOnResolve: 'S06', actionA: 'A_REINS_PULL', actionB: 'B_BRACE'},
  {id: 'S06a', name: 'WIND_RESOLVE',  anchor: 'WIND',    a: 900,   b: 1550, state: 'resolve',    ui: 'qte', shot: 'S05', actionA: 'A_REINS_HOLD', actionB: 'B_BRACE_HOLD'},
  {id: 'S06', name: 'WIND_POST',      anchor: 'WIND',    a: 1550,  b: 2850, state: 'post',       ui: 'none', actionA: 'A_RECOVER', actionB: 'B_LOOK_A'},
  {id: 'S07', name: 'GIFT_PRE',       anchor: 'GIFT',    a: -700,  b: 0,    state: 'gift',       ui: 'none', actionA: 'A_REINS_HOLD', actionB: 'B_TURN_BAG'},
  {id: 'S08', name: 'GIFT_ACTION',    anchor: 'GIFT',    a: 0,     b: 2400, state: 'gift',       ui: 'none', actionA: 'A_CATCH_BAG', actionB: 'B_REACT_BAG'},
  {id: 'S09', name: 'TREE_APPROACH',  anchor: 'FIN',     a: -2200, b: -1200, state: 'approach',  ui: 'none', actionA: 'A_LOOK_TREE', actionB: 'B_LOOK_TREE'},
  {id: 'S10', name: 'FINALE_PRE',     anchor: 'FIN',     a: -1200, b: 600,  state: 'finPre',     ui: 'none', actionA: 'A_GRAB_GIFT', actionB: 'B_LIFT_STAR'},
  {id: 'S11', name: 'FINALE_OPEN',    anchor: 'FIN',     a: 600,   b: 1900, state: 'finOpen',    ui: 'qte', inputWindowId: 'fin', nextOnResolve: 'S12', actionA: 'A_DROP_GIFT', actionB: 'B_THROW_STAR'},
  {id: 'S12a', name: 'FINALE_RESOLVE', anchor: 'FIN',    a: 1900,  b: 2600, state: 'finResolve', ui: 'qte', shot: 'S11', actionA: 'A_FOLLOW_GIFT', actionB: 'B_FOLLOW_STAR'},
  {id: 'S12', name: 'CONTACT',        anchor: 'FIN',     a: 2600,  b: {anchor: 'CONTACT', ms: 300}, state: 'finPost', ui: 'none', actionA: 'A_FOLLOW_GIFT', actionB: 'B_FOLLOW_STAR'},
  {id: 'S13', name: 'LIGHT_REVEAL',   anchor: 'CONTACT', a: 300,   b: 3900, state: 'finPost',    ui: 'none', actionA: 'A_AWE', actionB: 'B_AWE'},
  {id: 'S14', name: 'HOLD',           anchor: 'CONTACT', a: 3900,  b: 5900, state: 'finPost',    ui: 'result', actionA: 'A_LOOK_B', actionB: 'B_LOOK_A'},
  {id: 'S15', name: 'LANDING',        anchor: 'FLY',     a: 350,   b: {anchor: 'END', ms: 600}, state: 'land', ui: 'none', actionA: 'A_REINS_STOP', actionB: 'B_HOLD_RAIL'},
];
// S02 = CHASE: cảnh mặc định, lấp mọi khoảng không có cue.
const CHASE = {id: 'S02', name: 'CRUISE', state: 'cruise', ui: 'rail', shot: 'S02', actionA: 'A_LOOK_ROAD', actionB: 'B_LOOK_WORLD'};

/** m = {WIND, GIFT, FIN, CONTACT, FLY, END} (giây) → bảng cue có t0/t1 thật; cue tuỳ chọn bị bỏ nếu khoảng trống không đủ. */
export function buildCues(m) {
  const M = {LAUNCH: 0, ...m}, at = (anchor, ms) => M[anchor] + ms / 1000;
  const list = CUES.map(c => ({...c, shot: c.shot || c.id, t0: at(c.anchor, c.a), t1: typeof c.b === 'object' ? at(c.b.anchor, c.b.ms) : at(c.anchor, c.b)}));
  const fixed = list.filter(c => !c.optional);
  const out = list.filter(c => !c.optional || !fixed.some(f => f.t0 < c.t1 + 1 && f.t1 > c.t0 - 1)).sort((a, b) => a.t0 - b.t0);
  const ret = m.CONTACT + 5.9;
  return {list: out, marks: M, ret,
    at(t) {   // cue đang chạy tại t
      for (const c of out) if (t >= c.t0 && t < c.t1) return c;
      if (t < 0) return out[0];
      return {...CHASE, state: t >= ret ? 'return' : 'cruise', ui: t >= ret ? 'none' : 'rail', t0: Math.max(0, ...out.filter(c => c.t1 <= t).map(c => c.t1)), t1: Math.min(m.END + 0.6, ...out.filter(c => c.t0 > t).map(c => c.t0))};
    }};
}
export const windowsOf = m => ({wind: [m.WIND - 0.4, m.WIND - 0.4 + QTE_WIN], fin: [m.FIN + 0.6, m.FIN + 0.6 + QTE_WIN]});

// ---------------------------------------------------------------- ĐỒNG HỒ
/** ước lượng lệch đồng hồ từ inv(t0) → ans(t1,t2) nhận lúc t3: offset = đồng hồ B − đồng hồ A (ms) */
export function clockOffset({t0, t1, t2, t3}) {
  if (![t0, t1, t2, t3].every(Number.isFinite)) return null;
  return {off: ((t1 - t0) + (t2 - t3)) / 2, rtt: Math.max(0, (t3 - t0) - (t2 - t1))};
}

// ---------------------------------------------------------------- PHIÊN
// Không có máy chủ trọng tài: A (người mời) CHỐT kết quả mỗi QTE và phát 'res'. B chỉ hiện dấu của mình là "đã bấm", kết quả lấy từ A.
// Luật điểm giữ nguyên bản cũ: mỗi người bấm trong cửa sổ = 1; trợ lý (khi đi một mình) luôn trúng.
export function createSession({sid, role, duo, win}) {
  const S = {sid, role, peer: role === 'A' ? 'B' : 'A', duo: !!duo, win, seqOut: 0, seqIn: 0, taps: {A: {}, B: {}}, out: {}, open: null, helperFrom: duo ? Infinity : -Infinity, log: []};
  const drop = (why, d) => { S.log.push({why, d}); if (S.log.length > 60) S.log.shift(); return {ok: false, why}; };
  const helper = ev => win[ev][0] >= S.helperFrom;                       // trợ lý lo sự kiện này (không giả dấu cho người vừa rớt mạng giữa cửa sổ)
  const settle = ev => { const A = S.taps.A[ev] === true, B = S.taps.B[ev] === true; S.taps.A[ev] = A; S.taps.B[ev] = B; return S.out[ev] = {A, B, count: +A + +B, by: S.authority() ? 'A' : 'local'}; };
  S.authority = () => !S.duo || S.role === 'A';
  S.inWindow = (ev, t) => !!win[ev] && t >= win[ev][0] && t < win[ev][1];
  S.helper = helper;
  /** bấm tại chỗ. Trả gói để gửi, hoặc null nếu ngoài cửa sổ / đã bấm / đã chốt */
  S.tapLocal = t => {
    const ev = EVENTS.find(k => S.inWindow(k, t)); if (!ev || S.taps[S.role][ev] != null || S.out[ev]) return null;
    S.taps[S.role][ev] = true; return {sid, ev, r: S.role, at: +t.toFixed(3), seq: ++S.seqOut};
  };
  /** gói tap của người kia */
  S.recvTap = (d, t) => {
    if (!d || d.sid !== sid) return drop('sid', d);
    if (!S.duo) return drop('solo', d);
    if (!win[d.ev]) return drop('event', d);
    if (d.r !== S.peer) return drop('role', d);
    if (!Number.isInteger(d.seq) || d.seq <= S.seqIn) return drop('seq', d);
    if (!Number.isFinite(d.at) || !S.inWindow(d.ev, d.at)) return drop('window', d);
    if (d.at > t + 0.5) return drop('future', d);
    if (S.out[d.ev]) return drop('late', d);
    if (S.taps[S.peer][d.ev] != null) return drop('dup', d);
    S.seqIn = d.seq; S.taps[S.peer][d.ev] = true; return {ok: true};
  };
  /** kết quả A chốt (chỉ B nhận) */
  S.recvRes = d => {
    if (!d || d.sid !== sid) return drop('sid', d);
    if (S.authority()) return drop('authority', d);
    if (!win[d.ev] || typeof d.A !== 'boolean' || typeof d.B !== 'boolean') return drop('event', d);
    if (S.out[d.ev]) { const o = S.out[d.ev]; if (o.A !== d.A || o.B !== d.B) S.log.push({why: 'desync', d}); return {ok: false, why: 'dup'}; }
    S.taps.A[d.ev] = d.A; S.taps.B[d.ev] = d.B; S.out[d.ev] = {A: d.A, B: d.B, count: +d.A + +d.B, by: 'A'}; return {ok: true};
  };
  /** người kia rời: phần đã chốt giữ nguyên; sự kiện CHƯA mở do trợ lý lo (luật đi một mình cũ); sự kiện đang mở → tính trượt nếu chưa bấm */
  S.peerLost = t => { if (!S.duo) return; S.duo = false; S.helperFrom = t; };
  /** chỉ cho Review / test: quay lại trước t → quên kết quả các QTE từ đó về sau */
  S.rewind = t => { for (const ev of EVENTS) if (win[ev][1] > t) { delete S.taps.A[ev]; delete S.taps.B[ev]; delete S.out[ev]; if (S.open === ev) S.open = null; } };
  /** gọi mỗi khung. deadline[ev] = hạn B tự chốt nếu không nghe thấy A. Trả danh sách việc: open / close / resolve(+packet) */
  S.advance = (t, deadline = {}) => {
    const acts = [];
    for (const ev of EVENTS) {
      const [q0, q1] = win[ev]; if (S.out[ev] && S.open !== ev) continue;
      if (t < q0) continue;
      if (S.open !== ev && t < q1 && !S.out[ev]) { S.open = ev; acts.push({type: 'open', ev}); }
      if (!S.duo && helper(ev) && S.taps[S.peer][ev] == null && t >= q0 + 0.35) { S.taps[S.peer][ev] = true; acts.push({type: 'peer', ev}); }
      const both = S.taps.A[ev] === true && S.taps.B[ev] === true;
      if (!S.out[ev]) {
        if (S.authority() ? (both || t >= q1 + (S.duo ? COMMIT_GRACE : 0)) : t >= (deadline[ev] ?? q1 + 1.2)) {
          if (!S.authority()) S.log.push({why: 'no-res', d: {ev, t}});
          const o = settle(ev); acts.push({type: 'resolve', ev, out: o, packet: S.duo && S.role === 'A' ? {sid, ev, A: o.A, B: o.B, count: o.count} : null});
        }
      }
      if (S.open === ev && t >= q1) { S.open = null; acts.push({type: 'close', ev}); }
    }
    return acts;
  };
  return S;
}
