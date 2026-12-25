// SECRET SANTA — CHỖ NGỒI Ở BÀN LÀM: mỗi bàn (gói quà, viết thiệp) một người một lúc.
// Người đang ngồi nhắc "đang dùng" mỗi 1,2 giây; im 5 giây (rớt mạng, tắt máy) thì bàn tự trống, không ai bị kẹt. Hai người ngồi cùng một tích tắc: ai ngồi trước theo giờ máy chủ thì giữ, người kia được mời qua bàn khác.
export function createSeat({ctx, me, now, onFree = () => {}, BEAT = 1200, DEAD = 5000, YIELD = 4000}) {
  const tag = Math.random().toString(36).slice(2, 8); let mine = null, peer = null, last = {tag: '', n: 0}, n = 0, tm = 0, was = null;
  const pack = () => ({tag, n: ++n, k: mine ? mine.k : null, t0: mine ? mine.t0 : 0}), say = () => ctx.send('seat', pack());
  const fresh = () => { if (peer && now() - peer.at > DEAD) peer = null; const k = peer ? peer.k : null; if (was && !k) { const w = was; was = null; onFree(w); } else was = k; return k; };
  const seat = {
    lost: false,
    busy: k => fresh() === k, get peer() { return fresh(); }, get mine() { return mine && mine.k; },
    take(k) { if (seat.busy(k)) return false; mine = {k, t0: now()}; seat.lost = false; say(); clearInterval(tm); tm = setInterval(say, BEAT); return true; },
    leave() { if (!mine) return; mine = null; clearInterval(tm); ctx.sure('seat', pack(), {ttl: 4000}); },
    tick: fresh,
  };
  ctx.on('seat', d => { if (!d || typeof d.n !== 'number') return; if (d.tag === last.tag && d.n <= last.n) return; last = {tag: d.tag, n: d.n};
    if (d.k && mine && mine.k === d.k) { const iWin = mine.t0 < d.t0 || (mine.t0 === d.t0 && me === 'bin'); if (iWin) { say(); return; } if (now() - mine.t0 < YIELD) { seat.lost = true; mine = null; clearInterval(tm); } }
    peer = d.k ? {k: d.k, at: now()} : null; fresh(); });
  return seat;
}
