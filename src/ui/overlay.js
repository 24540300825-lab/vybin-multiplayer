// ƯU TIÊN LỚP PHỦ (Director's Bible §14): cảnh phim / QTE > hội thoại > tương tác > hướng dẫn > toast.
// Một nơi duy nhất bật / tắt lớp html.lm-cine, html.lm-qte và xếp hàng toast. Không đổi nội dung hay dữ liệu.
const root = document.documentElement;
const owners = {cine: new Set(), qte: new Set()};
export const cineOn = () => owners.cine.size > 0 || root.classList.contains('lm-cine');
export function hold(level, owner, on) {
  const s = owners[level]; if (!s) return; const had = s.size > 0; on ? s.add(owner) : s.delete(owner); const now = s.size > 0;
  if (had === now) return; root.classList.toggle(level === 'qte' ? 'lm-qte' : 'lm-cine', now);
  dispatchEvent(new CustomEvent('vl:overlay', {detail: {level, on: now}})); if (level === 'cine' && !now) pump();
}
// ---- toast: 1 cái mỗi lúc, trùng nội dung thì bỏ, chờ trong lúc xem phim, quá hạn thì vứt
const Q = []; let cur = null, tm = 0;
const LIFE = 6000, MINSHOW = 900;
export function toast(m, ms = 2200) {
  const text = String(m == null ? '' : m); if (!text) return; const now = performance.now();
  if ((cur && cur.text === text) || Q.some(q => q.text === text)) return;
  Q.push({text, ms, at: now}); if (Q.length > 4) Q.shift(); pump();
}
// không đè lên khung hướng dẫn / đồng hồ tập trung: nằm ngay dưới chúng
function place(el) { let b = 0; for (const id of ['tutBox', 'fcPill']) { const n = document.getElementById(id); if (n && !n.hidden && n.offsetHeight) b = Math.max(b, n.getBoundingClientRect().bottom); } el.style.top = b ? b + 8 + 'px' : ''; }
function pump() {
  if (cineOn()) return; const el = document.getElementById('toast'); if (!el) return; const now = performance.now();
  while (Q.length && now - Q[0].at > LIFE) Q.shift();
  if (cur && Q.length && now - cur.t0 < MINSHOW) { clearTimeout(tm); tm = setTimeout(pump, MINSHOW - (now - cur.t0)); return; }
  if (!Q.length) return; const q = Q.shift(); cur = {text: q.text, t0: now}; el.textContent = q.text; place(el); el.style.opacity = 1; clearTimeout(tm);
  tm = setTimeout(() => { if (Q.length) return pump(); el.style.opacity = 0; cur = null; }, Q.length ? MINSHOW : q.ms);
}
addEventListener('vl:overlay', e => { if (e.detail.level === 'cine' && e.detail.on) { const el = document.getElementById('toast'); if (el) el.style.opacity = 0; cur = null; clearTimeout(tm); } });
window.__vlOverlay = {hold, toast, cineOn, get queue() { return Q.map(q => q.text); }};
