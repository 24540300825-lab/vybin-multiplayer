// PHỤ ĐỀ THOẠI TỰ ĐỘNG (LUMINA): "Tên: lời" căn giữa dưới màn hình, một dòng nói mỗi lúc. Không khung, bong bóng, avatar. Không nhận chuột. CSS: mục 14 lumina.src.css.
export function mountAmbientSubtitle() {
  document.getElementById('vlAmb')?.remove(); const box = document.createElement('div'); box.id = 'vlAmb'; box.setAttribute('aria-live', 'off'); document.body.appendChild(box); let cur = null, tm = 0;
  const drop = p => { if (!p) return; p.classList.remove('on'); setTimeout(() => p.remove(), 140); };
  return {el: box,
    show(slot, name, text, sec) { clearTimeout(tm); drop(cur); const p = document.createElement('p'), b = document.createElement('b'), s = document.createElement('span'); b.className = slot === 'vy' ? 'vy' : 'bin'; b.textContent = name + ':'; s.textContent = text; p.append(b, ' ', s); box.appendChild(p); cur = p; void p.offsetWidth; p.classList.add('on'); tm = setTimeout(() => { if (cur === p) { drop(p); cur = null; } }, sec * 1000); },
    hide() { clearTimeout(tm); drop(cur); cur = null; }, get text() { return cur ? cur.textContent : ''; }, dispose() { clearTimeout(tm); box.remove(); }};
}
