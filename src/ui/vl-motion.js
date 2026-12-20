// Chuyển động dùng chung cho mọi giao diện VIBE LAB (đi kèm vibe.css):
//  • .chips → segmented control có chỉ báo vàng TRƯỢT tới lựa chọn (transform + width, không layout lại cả nhóm)
//  • input[type=range] → tô phần đã chọn (--p)
//  • danh sách trong menu / bản đồ → đặt --i cho hiệu ứng xuất hiện lần lượt
// Chỉ phản ứng khi DOM thật sự đổi (MutationObserver gom theo khung hình) — không chạy theo vòng lặp.
const ranges = new WeakSet();
function rangeFill(r) { const lo = +r.min || 0, hi = r.max === '' ? 100 : +r.max, v = +r.value; r.style.setProperty('--p', ((v - lo) / ((hi - lo) || 1) * 100).toFixed(1) + '%'); }
function bindRange(r) { if (ranges.has(r)) { rangeFill(r); return; } ranges.add(r); rangeFill(r); r.addEventListener('input', () => rangeFill(r)); r.addEventListener('change', () => rangeFill(r)); }
const chipObs = new WeakMap();
function placeInd(g) {
  const ind = g._ind, on = g.querySelector(':scope > .chip.on'); if (!ind) return;
  if (!on || !on.offsetWidth) { ind.style.opacity = 0; return; }
  ind.style.opacity = 1; ind.style.width = on.offsetWidth + 'px'; ind.style.height = on.offsetHeight + 'px';
  ind.style.transform = `translate(${on.offsetLeft}px,${on.offsetTop}px)`;
}
function bindChips(g) {
  if (!g._ind) { const i = document.createElement('i'); i.className = 'vl-ind'; i.setAttribute('aria-hidden', 'true'); g.prepend(i); g._ind = i; g.classList.add('has-ind'); }
  if (!chipObs.has(g)) { const mo = new MutationObserver(() => requestAnimationFrame(() => { if (g._ind && g._ind.parentNode !== g) g.prepend(g._ind); placeInd(g); })); mo.observe(g, {subtree: true, childList: true, attributes: true, attributeFilter: ['class']}); chipObs.set(g, mo); }
  placeInd(g);
}
function scan(root) {
  root.querySelectorAll('.chips').forEach(bindChips);
  root.querySelectorAll('input[type=range]').forEach(bindRange);
  root.querySelectorAll('.tbMenu, #mpList').forEach(l => [...l.children].forEach((c, k) => c.style.setProperty('--i', k)));
}
export function mountMotion() {
  scan(document);
  // chỉ quét phần tử MỚI chèn (đồng hồ / số liệu đổi chữ mỗi giây không kích hoạt gì)
  let pend = new Set(), q = 0;
  new MutationObserver(list => {
    for (const m of list) for (const n of m.addedNodes) if (n.nodeType === 1) pend.add(n.parentElement && n.parentElement.closest('.tbMenu,#mpList') || n);
    if (!pend.size || q) return;
    q = requestAnimationFrame(() => { q = 0; const s = pend; pend = new Set(); s.forEach(n => { if (!n.isConnected) return; if (n.matches('.chips')) bindChips(n); if (n.matches('input[type=range]')) bindRange(n); if (n.matches('.tbMenu,#mpList')) [...n.children].forEach((c, k) => c.style.setProperty('--i', k)); if (n.firstElementChild) scan(n); const g = n.closest && n.closest('.chips'); if (g) bindChips(g); }); });
  }).observe(document.body, {childList: true, subtree: true});
  // hộp thoại vừa mở: chip/range trong đó mới có kích thước → đặt lại chỉ báo
  document.querySelectorAll('.modal').forEach(m => new MutationObserver(() => { if (m.classList.contains('on')) requestAnimationFrame(() => scan(m)); }).observe(m, {attributes: true, attributeFilter: ['class']}));
  addEventListener('resize', () => document.querySelectorAll('.chips').forEach(placeInd));
  // giá trị range bị code khác đặt (không phát sự kiện) → đồng bộ khi mở cài đặt
  document.getElementById('hSet')?.addEventListener('pointerenter', () => document.querySelectorAll('#hSet input[type=range]').forEach(rangeFill), {passive: true});
}
