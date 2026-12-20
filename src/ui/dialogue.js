// HỘI THOẠI (LUMINA, theo ảnh PRIMARY): "Tên: lời thoại" cùng dòng, căn giữa dưới màn hình, không khung / bong bóng / avatar.
// width min(33.33vw, 600px) · tên 13/600 (mint = Vy, champagne = Bin) · thoại 14/500 pearl · tối đa 2 lượt gần nhất.
// Hiện 160 ms, giữ 3–6 s theo độ dài (lượt mới đẩy lượt cũ nhất ra). Chỉ là lớp hiển thị: lịch sử + ô nhập vẫn ở khung chat (Enter / T).
const MAX = 2;
export function mountDialogue() {
  if (window.__vlDialogue) return window.__vlDialogue;
  const box = document.createElement('div'); box.id = 'vlDlg'; box.setAttribute('aria-live', 'polite'); box.setAttribute('role', 'log');
  document.body.appendChild(box);
  const drop = p => { if (!p || p._gone) return; p._gone = true; clearTimeout(p._t); p.classList.remove('on'); setTimeout(() => p.remove(), 200); };
  function say(slot, name, text) {
    text = String(text || '').replace(/\s+/g, ' ').trim(); if (!text) return;
    if (text.length > 220) text = text.slice(0, 219).trimEnd() + '…';
    const p = document.createElement('p'), b = document.createElement('b');
    b.className = slot === 'vy' ? 'vy' : 'bin'; b.textContent = name + ':';
    p.append(b, ' ' + text); box.appendChild(p);
    requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('on')));
    const live = [...box.children].filter(c => !c._gone); live.slice(0, Math.max(0, live.length - MAX)).forEach(drop);
    p._t = setTimeout(() => drop(p), Math.max(3000, Math.min(6000, 2200 + text.length * 45)));
  }
  // cảnh sáng: thêm scrim cục bộ sau chữ khi người dùng chọn (hoặc tự động khi phụ đề Lớn) — mặc định chỉ bóng chữ
  const api = {say, clear: () => [...box.children].forEach(drop), preview: () => say('vy', 'Vy', 'Phụ đề mẫu — cỡ chữ như thế này nhé.'), el: box};
  window.__vlDialogue = api; return api;
}
