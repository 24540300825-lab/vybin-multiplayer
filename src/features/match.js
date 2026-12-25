// VÁN HAI NGƯỜI: bắt tay mời → nhận lời → "go", dùng chung cho Khoai nóng và Tắt đèn đi trốn.
// Người mời làm chủ. Bên nhận lời CHỈ vào ván khi có gói "go"; người mời CHỈ giữ ván khi "go" được báo nhận. Mất gói nào thì gói đó được gửi lại, hết hạn thì cả hai cùng không có ván.
const NAME = {bin: 'Bin', vy: 'Vy'};
export const gid = () => Math.random().toString(36).slice(2, 10);
export function matcher(ctx, {busy, ask, waiting, start, hide, note, abort, current, countdown = 3500}) {
  const me = ctx.slot, oN = NAME[ctx.other] || 'Bạn kia'; let out = null, asked = null, wait = null;
  const lat = () => Math.min(400, ((ctx.sess && ctx.sess.rtt) || 0) / 2);
  const dropOut = tell => { if (!out) return; clearTimeout(out.tm); out.stop(); if (tell) ctx.sure('cancel', {g: out.d.g}); out = null; };
  const M = {
    get pending() { return !!(out || asked || wait); },
    invite(d0) { if (out || wait || busy()) return; if (ctx.stale && ctx.stale()) return void hide(); const d = {...d0, g: gid(), from: me}; out = {d, stop: ctx.sure('inv', d, {ttl: 20000}), tm: setTimeout(() => { dropOut(true); note(oN + ' chưa nhận lời'); }, 20000)}; waiting(`Chờ ${oN} nhận lời…`, d, () => { dropOut(true); hide(); }); },
  };
  ctx.on('inv', d => {
    if (!d || !d.g) return; if (busy() || wait) return void ctx.sure('no', {g: d.g, busy: 1});
    if (out) { if (me === 'bin') return void ctx.sure('no', {g: d.g, busy: 1}); dropOut(false); }   // hai người cùng thách một lúc: giữ lời của Bin
    asked = d; ask(d, () => { if (asked !== d) return; asked = null; wait = {d, tm: setTimeout(() => { wait = null; note('Không vào được ván, thử lại nha'); }, 9000)}; ctx.sure('yes', {g: d.g}, {ttl: 8000}); waiting('Đang vào ván…', d, null); }, () => { if (asked !== d) return; asked = null; ctx.sure('no', {g: d.g}); hide(); });
  });
  ctx.on('yes', d => { if (!d) return; if (!out || out.d.g !== d.g) { const G = current(); if (!G || G.g !== d.g) ctx.sure('cancel', {g: d.g}); return; }
    const o = out.d, t0 = performance.now(); clearTimeout(out.tm); out.stop(); out = null; start(o, countdown);
    ctx.sure('go', () => ({g: o.g, el: Math.round(performance.now() - t0)}), {ttl: countdown + 1500, gap: 250, onFail: () => { const G = current(); if (G && G.g === o.g) abort('Không nối được với ' + oN + ' — huỷ ván'); }}); });
  ctx.on('go', d => { if (!d || !wait || wait.d.g !== d.g) return false; clearTimeout(wait.tm); const o = wait.d; wait = null; start(o, countdown - (d.el || 0) - lat()); });
  ctx.on('no', d => { if (d && out && out.d.g === d.g) { dropOut(false); note(d.busy ? oN + ' đang bận chơi' : oN + ' từ chối'); } });
  ctx.on('cancel', d => { if (!d) return; if (asked && asked.g === d.g) { asked = null; hide(); } if (wait && wait.d.g === d.g) { clearTimeout(wait.tm); wait = null; note(oN + ' đã huỷ'); } });
  // máy kia không còn ván này (tải lại trang, đã huỷ) → huỷ cho cả hai, không ai được ghi điểm
  const done = new Set(); M.close = g => { done.add(g); };   // ván đã chốt điểm xong ở máy này: gói cũ tới muộn không được làm máy kia tưởng ván bị huỷ
  M.has = d => { const G = current(); if (G && d && G.g === d.g) return true; if (d && d.g && !done.has(d.g) && !(wait && wait.d.g === d.g)) ctx.send('nog', {g: d.g}); return false; };
  ctx.on('nog', d => { const G = current(); if (G && d && G.g === d.g) abort(oN + ' không còn trong ván — huỷ ván'); });
  return M;
}
