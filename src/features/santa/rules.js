// SECRET SANTA — LUẬT CHƠI (thuần logic, không DOM, không mạng). Bible 23.12.2026 trang 60.
// Đây là bản JS của hàm máy chủ `santa_op` (supabase/migrations/016_secret_santa.sql). Sandbox (?review=1) chạy bản này; bản thật chạy SQL. Hai bản cùng qua một bộ kiểm thử: tools/santa/rules_test.mjs
// R3 (24.12.2026): bỏ hẳn giấu / tìm. Gói + viết xong → niêm phong (món quà trên tay) → đặt lên bàn tập kết → chờ → cả hai đồng ý → mở tại bàn.
// Nguyên tắc bí mật: view() là NƠI DUY NHẤT quyết định một người được biết gì. Nháp, mã nhiệm vụ, món quà bên trong và thiệp của người kia không bao giờ có trong kết quả trước lúc được phép.
export const PREP_MS = 360000, COUNT_MS = 3600, INVITE_MS = 30000, OPEN_LEAD = 5200;
export const MISSIONS = ['laugh', 'blush', 'remember', 'surprise'];
const other = s => (s === 'bin' ? 'vy' : 'bin'), str = (v, n) => String(v == null ? '' : v).slice(0, n), fail = m => { const e = new Error(m); e.santa = m; throw e; };
const LIVE = ['invite', 'brief', 'prep', 'table', 'open'], OLD = ['hide', 'hunt', 'tree'];
const seat = () => ({mission: null, ready: false, gift: null, gv: 0, gd: false, card: null, cv: 0, cd: false, sealed: 0, placed: 0, agree: false, step: 0, react: null, fin: false});
export const blank = () => ({v: 1, cur: null, past: []});
/** ván lưu từ bản R2 (đang giấu / đang tìm / đang ra cây): món quà đã niêm phong trở về tay chủ nhân, chưa đặt lên bàn. Không mất quà, không mất thiệp, không tự mở */
export function recover(S) { const R = S.cur; if (R) for (const q of Object.values(R.seats)) { if (q.placed === undefined) q.placed = 0; if (q.agree === undefined) q.agree = false; for (const k of ['anchor', 'hint', 'found', 'hintLv', 'tree']) delete q[k]; } if (!R || !OLD.includes(R.phase)) return S; R.phase = 'prep'; R.at.prep = Math.min(R.at.prep || 0, R.at[R.phase] || R.at.prep || 0); for (const q of Object.values(R.seats)) { q.placed = 0; q.agree = false; } for (const k of OLD) delete R.at[k]; R.back = 1; R.ver++; return S; }
/** phần VỎ của quà: người nhận thấy được từ lúc quà được niêm phong (hộp đã gói nằm trên tay người tặng, rồi trên bàn). Bỏ món, lời phiếu, tờ giấy trêu và số lớp */
export function shellOf(g) { if (!g) return null; const {item, voucher, prank, ...o} = g; void item; void voucher; void prank; return o; }

/** áp một lệnh. S bị sửa tại chỗ. Trả {extra} hoặc ném lỗi có .santa = mã lỗi */
export function apply(S, me, op, a = {}, now = Date.now(), rnd = Math.random) {
  recover(S); let R = S.cur; const pe = other(me); if (me !== 'bin' && me !== 'vy') fail('no_player');
  if (R && R.phase === 'invite' && now > R.at.invite + INVITE_MS) { R.phase = 'void'; R.why = 'timeout'; }
  if (op === 'state') return null;
  if (op === 'mem') return {mem: memories(S, me)};
  if (op === 'invite') {
    if (R && LIVE.includes(R.phase)) fail('busy'); if (R && R.phase === 'done') S.past.unshift(R);
    S.cur = {id: Math.floor(rnd() * 1e9).toString(36) + now.toString(36), ver: 1, phase: 'invite', by: me, at: {invite: now}, deadline: 0, seats: {bin: seat(), vy: seat()}}; return null;
  }
  if (!R || a.rid !== R.id) fail('no_round'); const m = R.seats[me], p = R.seats[pe], go = (ph, at = now) => { R.phase = ph; R.at[ph] = at; };
  const need = (...ph) => { if (!ph.includes(R.phase)) fail('phase'); }; let out = null;
  switch (op) {
    case 'answer': need('invite'); if (me === R.by) fail('own_invite'); if (a.ok) { go('brief'); const i = Math.floor(rnd() * 4), j = (i + 1 + Math.floor(rnd() * 3)) % 4; R.seats.bin.mission = MISSIONS[i]; R.seats.vy.mission = MISSIONS[j]; } else { go('void'); R.why = 'declined'; } break;
    case 'any': need('brief', 'prep'); m.mission = 'any'; break;
    case 'ready': need('brief'); if (!m.ready) { m.ready = true; if (p.ready) { go('prep', now + COUNT_MS); R.deadline = now + COUNT_MS + PREP_MS; } } break;
    case 'draft': { need('prep'); if (m.sealed) fail('sealed'); const g = a.kind === 'gift', vk = g ? 'gv' : 'cv', dk = g ? 'gd' : 'cd'; if (!g && a.kind !== 'card') fail('bad_kind');
      if ((+a.base || 0) !== m[vk]) fail('stale'); if (!a.body || typeof a.body !== 'object') fail('bad_body'); if (JSON.stringify(a.body).length > (g ? 40000 : 600000)) fail('too_big'); m[a.kind] = JSON.parse(JSON.stringify(a.body)); m[vk]++; m[dk] = !!a.done; out = {[vk]: m[vk]}; break; }
    case 'seal': need('prep'); if (m.sealed) break; if (!m.gd || !m.gift) fail('no_gift'); if (!m.cd || !m.card) fail('no_card'); if (+a.gv !== m.gv || +a.cv !== m.cv) fail('stale'); m.sealed = now; break;   // niêm phong = nhấc món quà lên tay, từ đây không sửa được nữa
    case 'place': need('prep', 'table', 'open'); if (m.placed) break; if (R.phase !== 'prep') fail('phase'); if (!m.sealed) fail('not_sealed'); m.placed = now; if (p.placed) go('table'); break;   // đặt lên bàn: mỗi món đúng một lần. CHƯA phải là đồng ý mở
    case 'agree': need('table', 'open'); if (R.phase === 'open') { if (a.ok === false) fail('locked'); break; } m.agree = a.ok !== false; if (m.agree && p.agree) go('open', now + OPEN_LEAD); break;   // rút lại được cho tới khi cả hai cùng đồng ý
    case 'open': { need('open'); if (now < R.at.open - 400) fail('phase'); const s = +a.step | 0; if (s > m.step + 1 || s > 4) fail('order'); if (s > m.step) m.step = s; break; }   // 1 nơ · 2 giấy · 3 nắp (thấy món) · 4 thiệp
    case 'react': need('open'); if (m.step < 3) fail('order'); m.react = str(a.id, 12); break;
    case 'finish': need('open'); if (m.step < 4) fail('order'); m.fin = true; if (p.fin) go('done'); break;
    case 'abort': if (LIVE.includes(R.phase)) { const had = R.seats.bin.step >= 3 || R.seats.vy.step >= 3; go(had ? 'done' : 'void'); R.why = 'abort'; R.whoAbort = me; } break;
    default: fail('bad_op');
  }
  R.ver++; return out;
}
export const status = (R, s) => { const q = R.seats[s]; switch (R.phase) { case 'invite': return s === R.by ? 'host' : 'asked'; case 'brief': return q.ready ? 'ready' : 'choosing'; case 'prep': return q.placed ? 'placed' : q.sealed ? 'carrying' : 'making'; case 'table': return q.agree ? 'ready' : 'thinking'; case 'open': return q.fin ? 'done' : q.step >= 3 ? 'reading' : 'opening'; default: return R.phase; } };
/** những gì `me` được phép biết ngay lúc này */
export function view(S, me, now = Date.now()) {
  recover(S); const R = S.cur; if (!R) return {now, round: null}; const m = R.seats[me], p = R.seats[other(me)];
  const recv = {shell: p.sealed ? shellOf(p.gift) : null, sealWax: p.sealed && p.card ? {env: p.card.env, wax: p.card.wax} : null, gift: m.step >= 3 ? p.gift : null, prank: m.step >= 2 && p.gift ? p.gift.prank || null : null, card: m.step >= 4 ? p.card : null};
  return {now, round: {id: R.id, ver: R.ver, phase: R.phase, by: R.by, at: {...R.at}, deadline: R.deadline, why: R.why || null, whoAbort: R.whoAbort || null}, me: {...m}, peer: {status: status(R, other(me)), placed: p.placed, react: p.react}, recv};
}
/** kỷ niệm: các vòng đã mở quà — cái mình nhận + cái mình tặng (không đổi được nữa) */
export function memories(S, me) { return [S.cur && S.cur.phase === 'done' ? S.cur : null, ...S.past].filter(R => R && (R.seats[me].step >= 3 || R.seats[other(me)].step >= 3)).slice(0, 20).map(R => { const m = R.seats[me], p = R.seats[other(me)]; return {id: R.id, at: R.at.open, got: m.step >= 3 ? {gift: p.gift, card: m.step >= 4 ? p.card : null, react: m.react} : null, sent: {gift: m.gift, card: m.card, react: p.step >= 3 ? p.react : null}}; }); }
