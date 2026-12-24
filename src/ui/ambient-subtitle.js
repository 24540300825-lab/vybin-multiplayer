// PHỤ ĐỀ THOẠI: "Tên: lời" căn giữa đáy màn hình trên dải đệm tối mờ dần, một câu mỗi lúc. Không khung, avatar. Không nhận chuột. CSS: .vl-gta trong lumina.css.
// Dùng chung: thoại lúc đi lại (#vlAmb) và chuyến xe Noel (#vlRideSub).
export function mountAmbientSubtitle(id = 'vlAmb') {
  document.getElementById(id)?.remove(); const box = document.createElement('div'); box.id = id; box.className = 'vl-gta'; box.setAttribute('aria-live', 'off'); document.body.appendChild(box); let cur = null, tm = 0;
  const drop = p => { if (!p) return; p.classList.remove('on'); setTimeout(() => p.remove(), 140); };
  return {el: box,
    show(slot, name, text, sec) { clearTimeout(tm); drop(cur); const p = document.createElement('p'), b = document.createElement('b'); b.className = slot === 'vy' ? 'vy' : 'bin'; b.textContent = (slot === 'vy' ? 'Vy' : 'Bin') + ': '; p.append(b, text); box.appendChild(p); cur = p; void p.offsetWidth; p.classList.add('on'); tm = setTimeout(() => { if (cur === p) { drop(p); cur = null; } }, sec * 1000); },
    hide() { clearTimeout(tm); drop(cur); cur = null; }, get text() { return cur ? cur.textContent : ''; }, dispose() { clearTimeout(tm); box.remove(); }};
}
