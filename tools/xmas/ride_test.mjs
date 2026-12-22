// Test tất định cho dòng thời gian + phiên cưỡi tuần lộc:  node tools/xmas/ride_test.mjs
import {readFileSync, writeFileSync} from 'fs'; import {tmpdir} from 'os'; import {join} from 'path'; import {pathToFileURL} from 'url';
const tmp = join(tmpdir(), 'xr_timeline.mjs'); writeFileSync(tmp, readFileSync(new URL('../../src/features/xmas-ride/timeline.js', import.meta.url)));
const {buildCues, windowsOf, createSession, clockOffset, COMMIT_GRACE} = await import(pathToFileURL(tmp).href);
let n = 0, bad = 0; const T = (name, c) => { n++; if (!c) { bad++; console.log('FAIL', name); } else if (process.argv.includes('-v')) console.log('ok  ', name); };
const m = {WIND: 20.04, GIFT: 27.6, FIN: 42.98, CONTACT: 47.4, FLY: 75.31, END: 83.51}, win = windowsOf(m), cues = buildCues(m);
// --- cue sheet
let prev = null, order = []; for (let t = -2.39; t < m.END + 0.6; t += 1 / 120) { const c = cues.at(t); if (!c) T('hở cue tại ' + t, false); if (c.id !== prev) { order.push(c.id); prev = c.id; } }
T('thứ tự cue', order.join() === 'S00,S01,S02,S03,S02,S04,S05,S06a,S06,S02,S07,S08,S02,S09,S10,S11,S12a,S12,S13,S14,S02,S15');
const st = []; prev = null; for (let t = -2.39; t < m.END + 0.6; t += 1 / 120) { const s = cues.at(t).state; if (s !== prev) st.push(s), prev = s; }
T('thứ tự trạng thái', st.join() === 'boarding,launch,cruise,pre,open,resolve,post,cruise,gift,cruise,approach,finPre,finOpen,finResolve,finPost,return,land');
T('cửa sổ bấm = đúng cue OPEN', ['S05', 'S11'].every((id, i) => { const c = cues.list.find(x => x.id === id), w = win[['wind', 'fin'][i]]; return Math.abs(c.t0 - w[0]) < 1e-9 && Math.abs(c.t1 - w[1]) < 1e-9; }));
T('GIFT không có cửa sổ bấm', !cues.list.some(c => c.anchor === 'GIFT' && c.inputWindowId));
T('chốt FINALE trước lúc chạm', win.fin[1] + COMMIT_GRACE < m.CONTACT); T('hết cửa sổ trước khi quà rời tay', win.fin[1] < m.FIN + 2.0);
T('thiếu khoảng → bỏ S03', !buildCues({...m, WIND: 8}).list.some(c => c.id === 'S03'));
const w0 = win.wind[0], w1 = win.wind[1], run = (S, a, b, dl) => { const out = []; for (let t = a; t < b; t += 1 / 60) out.push(...S.advance(t, dl)); return out; };
const mk = (role, duo = true) => createSession({sid: 'x', role, duo, win});
// --- biên cửa sổ
{ const S = mk('A', false); T('bấm sớm bị bỏ', S.tapLocal(w0 - 1e-6) === null); T('đúng mép đầu nhận', !!S.tapLocal(w0)); T('bấm lặp bị bỏ', S.tapLocal(w0 + .1) === null); }
{ const S = mk('A', false); T('đúng mép cuối bị bỏ [start,end)', S.tapLocal(w1) === null); T('sát mép cuối nhận', !!S.tapLocal(w1 - 1e-6)); }
// --- một mình
{ const S = mk('A', false); run(S, w0 - 1, w0 + .5); S.tapLocal(w0 + .5); run(S, w0 + .5, w1 + 1); T('một mình bấm = 2/2 (trợ lý)', S.out.wind.count === 2); }
{ const S = mk('A', false); run(S, w0 - 1, w1 + 1); T('một mình không bấm = 1/2', S.out.wind.count === 1 && !S.out.wind.A); }
// --- hai người: đủ 4 trường hợp, hai máy cùng kết quả, trễ mạng 120 ms
for (const [a, b] of [[1, 1], [1, 0], [0, 1], [0, 0]]) for (const lat of [0.02, 0.12, 0.3]) for (const ev of ['wind', 'fin']) {
  const A = mk('A'), B = mk('B'), net = [], [q0, q1] = win[ev]; let ra = null, rb = null;
  for (let t = q0 - .5; t < q1 + 2; t += 1 / 60) {
    if (a && t >= q0 + .4 && A.taps.A[ev] == null) { const p = A.tapLocal(t); p && net.push([t + lat, 'B', 'tap', p]); }
    if (b && t >= q1 - .05 && t < q1 && B.taps.B[ev] == null) { const p = B.tapLocal(t); p && net.push([t + lat, 'A', 'tap', p]); }
    for (const x of net) if (!x.d && t >= x[0]) { x.d = 1; const S = x[1] === 'A' ? A : B; x[2] === 'tap' ? S.recvTap(x[3], t) : S.recvRes(x[3]); }
    for (const x of A.advance(t)) if (x.packet) net.push([t + lat, 'B', 'res', x.packet]); B.advance(t, {[ev]: q1 + 1.2});
  }
  ra = A.out[ev]; rb = B.out[ev]; T(`đôi ${ev} A=${a} B=${b} trễ ${lat}`, ra.count === a + b && rb.count === ra.count && ra.A === rb.A && ra.B === rb.B && rb.by === 'A');
}
// --- gói xấu
{ const S = mk('A'), g = {sid: 'x', ev: 'wind', r: 'B', at: w0 + .3, seq: 1}, R = d => S.recvTap({...g, ...d}, w0 + .4).why;
  T('sai sid', R({sid: 'y'}) === 'sid'); T('sai sự kiện', R({ev: 'gift'}) === 'event'); T('giả vai mình', R({r: 'A'}) === 'role'); T('ngoài cửa sổ', R({at: w1}) === 'window' && R({at: w0 - .01}) === 'window'); T('thiếu giờ bấm', R({at: undefined}) === 'window'); T('từ tương lai', R({at: w0 + 1.2}) === 'future');
  T('gói đúng nhận', S.recvTap(g, w0 + .4).ok); T('gói trùng bị bỏ', R({}) === 'seq'); T('seq mới nhưng đã bấm', R({seq: 2}) === 'dup'); run(S, w0, w1 + 1); T('gói muộn sau khi chốt', S.recvTap({...g, seq: 3, at: w1 - .1}, w1 + 1).why === 'late'); const c = S.out.wind.count; S.tapLocal(w0 + .5); T('chốt rồi không đổi', S.out.wind.count === c);
  T('A không nhận res', S.recvRes({sid: 'x', ev: 'fin', A: true, B: true}).why === 'authority'); }
{ const B = mk('B'); B.tapLocal(w0 + .2); run(B, w0 + .2, w1 + 2, {wind: w1 + 1.2}); T('mất res → tự chốt theo cái biết + ghi log', B.out.wind.by === 'local' && B.out.wind.count === 1 && B.log.some(l => l.why === 'no-res')); B.recvRes({sid: 'x', ev: 'wind', A: true, B: true}); T('res muộn không đổi payoff, có log desync', B.out.wind.count === 1 && B.log.some(l => l.why === 'desync')); }
// --- rớt mạng
{ const A = mk('A'); run(A, w0 - 1, w0 + .5); A.peerLost(w0 + .5); run(A, w0 + .5, w1 + 1); T('rớt giữa cửa sổ: không giả dấu người kia', A.out.wind.B === false); run(A, win.fin[0] - 1, win.fin[1] + 1); T('sự kiện sau do trợ lý lo', A.out.fin.B === true); }
{ const B = mk('B'); B.peerLost(5); run(B, w0 - 1, w0 + .2); B.tapLocal(w0 + .2); run(B, w0 + .2, w1 + 1); T('A rớt sớm → B tự chốt 2/2 cùng trợ lý', B.out.wind.count === 2); }
// --- tab ngủ: nhảy qua cả cửa sổ
{ const A = mk('A'); A.advance(w0 - 2); const r = A.advance(w1 + 5); T('nhảy qua cửa sổ vẫn chốt 0/2, không mở lại', r.some(x => x.type === 'resolve' && x.out.count === 0) && !r.some(x => x.type === 'open') && A.open === null); }
T('lệch đồng hồ', (o => Math.abs(o.off - 5000) < 1e-6 && Math.abs(o.rtt - 80) < 1e-6)(clockOffset({t0: 1000, t1: 6040, t2: 9040, t3: 4080}))); T('thiếu mốc → null', clockOffset({t0: 1}) === null);
console.log(`${n - bad}/${n} đạt`); process.exit(bad ? 1 : 0);
