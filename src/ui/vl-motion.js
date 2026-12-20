// Hành vi dùng chung cho mọi giao diện VIBE LAB (LUMINA, đi kèm lumina.css):
//  • input[type=range] → tô phần đã chọn (--p)
//  • tooltip gọn cho nút chỉ có icon (thay tooltip mặc định chậm của trình duyệt): đọc title / aria-label, hiện sau 350 ms
// Chỉ phản ứng khi DOM đổi (MutationObserver gom theo khung, chỉ xét phần tử MỚI chèn) — không chạy theo vòng lặp.
const ranges = new WeakSet();
function rangeFill(r) { const lo = +r.min || 0, hi = r.max === '' ? 100 : +r.max, v = +r.value; r.style.setProperty('--p', ((v - lo) / ((hi - lo) || 1) * 100).toFixed(1) + '%'); }
function bindRange(r) { if (ranges.has(r)) { rangeFill(r); return; } ranges.add(r); rangeFill(r); r.addEventListener('input', () => rangeFill(r)); r.addEventListener('change', () => rangeFill(r)); }
const scan = root => root.querySelectorAll('input[type=range]').forEach(bindRange);

const TIP_SEL = '#hTop .ib, .rb, .tg, #hMus .mc button, #hMus .cv, .lm-step button, #chGo, #hCall .pl, [data-tip]';
function mountTips() {
  const tip = document.createElement('div'); tip.id = 'lmTip'; tip.setAttribute('role', 'tooltip'); document.body.appendChild(tip);
  let cur = null, t = 0;
  const hide = () => { clearTimeout(t); tip.classList.remove('on'); if (cur && cur.dataset.lmTitle != null) { cur.setAttribute('title', cur.dataset.lmTitle); delete cur.dataset.lmTitle; } cur = null; };
  document.addEventListener('pointerover', e => {
    const el = e.target.closest && e.target.closest(TIP_SEL); if (el === cur) return; hide(); if (!el) return;
    if (el.closest('.tbMenu')) return;                                    // trong menu đã có chữ
    const txt = el.dataset.tip || el.getAttribute('title') || el.getAttribute('aria-label'); if (!txt) return;
    cur = el; if (el.hasAttribute('title')) { el.dataset.lmTitle = el.getAttribute('title'); el.removeAttribute('title'); }
    t = setTimeout(() => {
      if (cur !== el || !el.isConnected) return; tip.textContent = txt;
      const r = el.getBoundingClientRect(), w = tip.offsetWidth, h = tip.offsetHeight;
      let x = Math.round(r.left + r.width / 2 - w / 2), y = Math.round(r.bottom + 6); if (y + h > innerHeight - 8) y = Math.round(r.top - h - 6);
      x = Math.max(8, Math.min(innerWidth - w - 8, x)); tip.style.left = x + 'px'; tip.style.top = y + 'px'; tip.classList.add('on');
    }, 350);
  }, {passive: true});
  document.addEventListener('pointerdown', hide, {passive: true, capture: true});
  addEventListener('blur', hide);
}

export function mountMotion() {
  scan(document);
  let pend = new Set(), q = 0;
  new MutationObserver(list => {
    for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) pend.add(n);
    if (!pend.size || q) return;
    q = requestAnimationFrame(() => { q = 0; const s = pend; pend = new Set(); s.forEach(n => { if (!n.isConnected) return; if (n.matches('input[type=range]')) bindRange(n); else if (n.firstElementChild) scan(n); }); });
  }).observe(document.body, {childList: true, subtree: true});
  document.getElementById('hSet')?.addEventListener('pointerenter', () => document.querySelectorAll('#hSet input[type=range]').forEach(rangeFill), {passive: true});
  document.querySelectorAll('.modal').forEach(m => new MutationObserver(() => { if (m.classList.contains('on')) requestAnimationFrame(() => scan(m)); }).observe(m, {attributes: true, attributeFilter: ['class']}));
  mountTips();
}
