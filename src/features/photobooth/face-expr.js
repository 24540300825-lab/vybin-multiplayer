// Biểu cảm khuôn mặt = lông mày (rig BrowRig của LazyRig) + mắt (narrow / nhắm) + miệng (ô atlas decal), dùng chung cho photobooth và gameplay.
//  • Lông mày: chuỗi CTRL_L_0…n / CTRL_R_0…n (0 = đầu trong, n = đuôi), trượt theo trục Z local của xương (= hướng lên trên mặt, đã kiểm cả Vy và Bin).
//    Tham số mỗi bên: up (cả mày, m) · inn (đầu trong) · out (đuôi) → nội suy dọc chuỗi.
//  • Mắt hẹp: Vy có shape key narrow_l / narrow_r (FaceBoard); Bin chưa có → khép mi một phần bằng Blink.
//    Mắt hẹp kéo lông mày xuống tương ứng (Vy: đúng action narrow_l / narrow_r của file; Bin: cùng biên độ 1.5 cm).
//  • Miệng: chỉ số ô atlas (0–23 = khung nói của file: 9 cười mím răng · 12 cười hé răng · 13 cười há · 7 / 18 há to) hoặc Emote_NN (ô mới).
// Mày luôn vẽ sau tóc và kéo sâu 4 mm về phía camera (LazyRigThree.layerBrows) → không bao giờ lún mất vào da.

const E = n => 'Emote_' + n;   // tiền tố, tìm theo startsWith
const S = (up = 0, inn = 0, out = 0) => ({up, inn, out});
// preset: brow {L, R} (hoặc {both}), nar [trái, phải] 0..1, close 0..1 (nhắm), mouth
export const EMOTES = [
  {id: 'pose', ico: '✨', name: 'Theo dáng'},
  {id: 'smile', ico: '😊', name: 'Vui', brow: {both: S(0.004, -0.001, 0.003)}, nar: [0.15, 0.15], mouth: 12},
  {id: 'laugh', ico: '😆', name: 'Cười tít', brow: {both: S(0.008, 0.002, 0.004)}, close: 1, mouth: 13},
  {id: 'squeal', ico: '🤩', name: 'Phấn khích', brow: {both: S(0.012, 0.004, 0.006)}, mouth: E(18)},
  {id: 'snicker', ico: '🤭', name: 'Phì cười', brow: {both: S(0.004, 0.004, -0.002)}, nar: [0.55, 0.55], mouth: E(19)},
  {id: 'cocky', ico: '😏', name: 'Đắc ý', brow: {L: S(0.008, -0.002, 0.004), R: S(-0.004, -0.004, 0)}, nar: [0.2, 0.45], mouth: E(17)},
  {id: 'vamp', ico: '🧛', name: 'Ma cà rồng', brow: {both: S(-0.002, -0.009, 0.006)}, nar: [0.35, 0.35], mouth: E(35)},
  {id: 'tongue', ico: '😜', name: 'Tinh nghịch', brow: {L: S(0.01, 0.004, 0.004), R: S(-0.004, -0.002, -0.002)}, nar: [0, 0.8], mouth: E(36)},
  {id: 'cat', ico: '😺', name: 'Mèo con', brow: {both: S(0.005, 0.003, 0.001)}, nar: [0.35, 0.35], mouth: E(37)},
  {id: 'kiss', ico: '😘', name: 'Hôn gió', brow: {both: S(0.006, 0.004, 0.001)}, close: 1, mouth: E(38)},
  {id: 'shy', ico: '😳', name: 'Ngượng', brow: {both: S(0.004, 0.007, -0.003)}, nar: [0.2, 0.2], mouth: E(16)},
  {id: 'wow', ico: '😮', name: 'Ngạc nhiên', brow: {both: S(0.016, 0.004, 0.004)}, mouth: E(23)},
  {id: 'shout', ico: '😱', name: 'Hét', brow: {both: S(0.014, 0.008, -0.002)}, mouth: E(31)},
  {id: 'hmm', ico: '🤨', name: 'Nghi ngờ', brow: {L: S(0.012, 0.002, 0.006), R: S(-0.006, -0.006, 0)}, nar: [0, 0.55], mouth: E(21)},
  {id: 'meh', ico: '😑', name: 'Cạn lời', brow: {both: S(-0.004, -0.001, -0.001)}, nar: [0.6, 0.6], mouth: E(24)},
  {id: 'pout', ico: '😤', name: 'Hờn dỗi', brow: {both: S(-0.003, -0.01, 0.004)}, nar: [0.3, 0.3], mouth: E(29)},
  {id: 'angry', ico: '😠', name: 'Giận', brow: {both: S(-0.004, -0.014, 0.006)}, nar: [0.45, 0.45], mouth: E(33)},
  {id: 'grit', ico: '😬', name: 'Nghiến răng', brow: {both: S(-0.002, -0.012, 0.004)}, nar: [0.5, 0.5], mouth: E(34)},
  {id: 'worry', ico: '😟', name: 'Lo lắng', brow: {both: S(0.004, 0.012, -0.004)}, mouth: E(26)},
  {id: 'sad', ico: '😢', name: 'Buồn', brow: {both: S(0, 0.012, -0.006)}, nar: [0.3, 0.3], mouth: E(30)},
  {id: 'sob', ico: '😭', name: 'Mếu', brow: {both: S(0.002, 0.016, -0.006)}, nar: [0.65, 0.65], mouth: E(28)},
  {id: 'cold', ico: '🥶', name: 'Run cầm cập', brow: {both: S(0.006, 0.012, -0.002)}, nar: [0.25, 0.25], mouth: E(40)},
  {id: 'relief', ico: '😌', name: 'Nhẹ nhõm', brow: {both: S(0.002, 0.006, -0.002)}, close: 1, mouth: E(20)},
];
export const EMOTE_BY_ID = Object.fromEntries(EMOTES.map(e => [e.id, e]));

const ZERO = {L: S(), R: S()}, NAR_DROP = 0.015;
const lerp = (a, b, t) => a + (b - a) * t;
const sideOf = (b, s) => (b ? b[s] || b.both || S() : S());

export class FaceExpr {
  // face: LazyRigThree · who: 'VY' | 'BIN'
  constructor(face, who) {
    this.face = face; this.who = who; const part = face.parts[who]; this.part = part;
    const chain = s => [...part.browBones.keys()].filter(n => new RegExp('^CTRL_' + s + '_\\d+$').test(n)).sort((a, b) => +a.split('_').pop() - +b.split('_').pop());
    this.chain = {L: chain('L'), R: chain('R')};
    this.hasNarrow = part.boardControls.has('narrow_l') && part.boardControls.has('narrow_r');
    // Vy: action narrow_l / narrow_r của file = lông mày đi theo khi mắt hẹp
    this.narBrow = {};
    for (const [s, a] of [['L', 'narrow_l'], ['R', 'narrow_r']]) { try { if (part.browActions[a]) this.narBrow[s] = face.browAction(who, a); } catch (e) {} }
    this.cells = part.atlas.expressions;
    this.id = 'pose'; this.baseBrow = null;
    this.cur = {L: S(), R: S(), nar: [0, 0], close: 0}; this.from = null; this.to = null; this.t = 1; this.mouth = null;
  }
  cellIndex(m) {
    if (m == null) return null; if (typeof m === 'number') return m;
    const c = this.cells.find(e => e.name === m) || this.cells.find(e => e.name.startsWith(m + '_')); return c ? c.index : null;
  }
  // dáng nền khi preset = 'pose' (photobooth: action BrowRig của dáng, vd 'BROW UP') — null = nghỉ
  setBase(action) { try { this.baseBrow = action ? this.face.browAction(this.who, action) : null; } catch (e) { this.baseBrow = null; } }
  set(id, dur = 0.2) {
    const e = EMOTE_BY_ID[id] || EMOTE_BY_ID.pose; this.id = e.id;
    const to = e.id === 'pose' ? {...ZERO, nar: [0, 0], close: 0} : {L: sideOf(e.brow, 'L'), R: sideOf(e.brow, 'R'), nar: e.nar || [0, 0], close: e.close || 0};
    this.from = {L: {...this.cur.L}, R: {...this.cur.R}, nar: [...this.cur.nar], close: this.cur.close}; this.to = to; this.t = dur > 0 ? 0 : 1; this.dur = Math.max(1e-3, dur);
    this.mouth = e.id === 'pose' ? null : this.cellIndex(e.mouth);
    this.override = e.id !== 'pose';
    if (this.t >= 1) this._step(1);
  }
  _step(k) {
    const f = this.from, t = this.to; if (!f || !t) return;
    const e = k * k * (3 - 2 * k);
    for (const s of ['L', 'R']) for (const q of ['up', 'inn', 'out']) this.cur[s][q] = lerp(f[s][q], t[s][q], e);
    this.cur.nar = [lerp(f.nar[0], t.nar[0], e), lerp(f.nar[1], t.nar[1], e)]; this.cur.close = lerp(f.close, t.close, e);
  }
  // mức khép mi thêm (0..1) mà caller trộn với chớp mắt: nhắm hẳn, hoặc Bin (không có narrow) = khép một phần
  eyeBase() { const c = this.cur; return Math.max(c.close, this.hasNarrow ? 0 : 0.42 * Math.max(c.nar[0], c.nar[1])); }
  // gọi mỗi khung TRƯỚC face.update(); applyMouth sau khi các action miệng của clip đã áp
  update(dt) {
    if (this.t < 1) { this.t = Math.min(1, this.t + dt / this.dur); this._step(this.t); }
    const pose = {}, c = this.cur;
    const add = (b, l, r) => { const e = (pose[b] ||= {l: [0, 0, 0], r: [0, 0, 0]}); for (let i = 0; i < 3; i++) { e.l[i] += l[i]; e.r[i] += r ? r[i] : 0; } };
    if (this.baseBrow && this.id === 'pose') for (const [b, v] of Object.entries(this.baseBrow)) add(b, v.l, v.r);
    for (const [s, i] of [['L', 0], ['R', 1]]) {
      const p = c[s], ch = this.chain[s], n = Math.max(1, ch.length - 1);
      ch.forEach((b, j) => { const u = j / n; add(b, [0, 0, p.up + p.inn * (1 - u) + p.out * u]); });
      const nv = c.nar[i];
      if (nv > 0) { const nb = this.narBrow[s]; if (nb) for (const [b, v] of Object.entries(nb)) add(b, v.l.map(x => x * nv), v.r.map(x => x * nv)); else add('CTRL_' + s, [0, 0, -NAR_DROP * nv]); }
    }
    this.face.setBrowPose(this.who, pose);
    if (this.hasNarrow && (this.override || this.t < 1)) { this.face.setFaceBoard(this.who, 'narrow_l', c.nar[0]); this.face.setFaceBoard(this.who, 'narrow_r', c.nar[1]); }
  }
  // ô miệng của preset (đè lên ô do action miệng của clip đặt); uốn / vát / nghiêng của action về mặc định để ô mới không bị méo
  applyMouth() {
    if (!this.override || this.mouth == null) return;
    try { this.face.setExpression(this.who, this.mouth); const p = this.part.props, d = this.part.defaultProps; for (const k of ['curve', 'taper', 'slant', 'roll', 'opacity']) p[k] = d[k]; } catch (e) {}
  }
}

// gameplay: thỉnh thoảng đổi nét mặt theo tình huống, giữ 1.6–3.4 s rồi về tự nhiên
const POOL = {
  free: ['smile', 'smile', 'snicker', 'cocky', 'cat', 'tongue', 'hmm', 'wow', 'shy', 'meh', 'pout', 'laugh', 'kiss', 'relief', 'worry'],
  run: ['squeal', 'laugh', 'wow', 'shout', 'grit', 'smile', 'tongue', 'vamp'],
  work: ['hmm', 'meh', 'grit', 'angry', 'worry', 'relief', 'smile', 'snicker', 'cold', 'pout', 'sob'],
};
export class FaceExprAuto {
  constructor(expr) { this.e = expr; this.next = 3 + Math.random() * 5; this.hold = 0; this.on = false; this.last = null; }
  // ctx: 'free' | 'run' | 'work' | 'off' (ngủ / đang chuyển tư thế / đang nói: không đổi)
  update(dt, ctx) {
    if (ctx === 'ride') { this.on = false; this.next = Math.max(this.next, 3); this.e.update(dt); return; }   // chuyến xe Noel tự đặt nét mặt
    if (ctx === 'off') { if (this.on) { this.e.set('pose', 0.25); this.on = false; } this.next = Math.max(this.next, 2); this.e.update(dt); return; }
    if (this.on) { this.hold -= dt; if (this.hold <= 0) { this.e.set('pose', 0.3); this.on = false; this.next = 5 + Math.random() * 9; } }
    else if ((this.next -= dt) <= 0) {
      const p = POOL[ctx] || POOL.free; let id; do id = p[Math.floor(Math.random() * p.length)]; while (id === this.last && p.length > 1);
      this.last = id; this.e.set(id, 0.18); this.on = true; this.hold = 1.6 + Math.random() * 1.8;
    }
    this.e.update(dt);
  }
}
