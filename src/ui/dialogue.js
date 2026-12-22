// HỘI THOẠI (LUMINA, theo ảnh PRIMARY): "Tên: lời thoại" cùng dòng, căn giữa dưới màn hình, không khung / bong bóng / avatar.
// width min(33.33vw, 600px) · tên 13/600 (mint = Vy, champagne = Bin) · thoại 14/500 pearl · tối đa 2 lượt gần nhất, mỗi cue tối đa 2 dòng.
// Hiện 160 ms, giữ 3–6 s theo độ dài (lượt mới đẩy lượt cũ nhất ra). Chỉ là lớp hiển thị: lịch sử + ô nhập vẫn ở khung chat (Enter / T).
const MAX = 2, Q = []; let pT = 0;
export function mountDialogue() {
  if (window.__vlDialogue) return window.__vlDialogue;
  const box = document.createElement('div'); box.id = 'vlDlg'; box.setAttribute('aria-live', 'polite'); box.setAttribute('role', 'log');
  document.body.appendChild(box);
  const drop = p => { if (!p || p._gone) return; p._gone = true; clearTimeout(p._t); p.classList.remove('on'); setTimeout(() => p.remove(), 200); };
  function say(slot, name, text) {
    text = String(text || '').replace(/\s+/g, ' ').trim(); if (!text) return;
    const turn = {slot, name, cues: split(name, text)}; Q.push(turn); pump();
  }
  // câu dài → nhiều cue nối tiếp, mỗi cue tối đa 2 dòng (đo bằng đúng phông + bề rộng đang dùng); không bỏ chữ nào
  function split(name, text) {
    const m = document.createElement('p'); m.style.cssText = 'position:absolute;visibility:hidden;left:0;right:0;transform:none'; const b = document.createElement('b'); b.textContent = name + ':'; const t = document.createTextNode(''); m.append(b, ' ', t); box.appendChild(m);
    const lh = parseFloat(getComputedStyle(m).lineHeight) || 20, fits = s => { t.data = s; return m.offsetHeight <= lh * 2 + 2; }, out = []; let cur = '';
    for (const w of text.split(' ')) { const n = cur ? cur + ' ' + w : w; if (!cur || fits(n)) { cur = n; continue; }
      const k = Math.max(cur.lastIndexOf('. '), cur.lastIndexOf('? '), cur.lastIndexOf('! '), cur.lastIndexOf(', ')); if (k > cur.length * 0.55) { out.push(cur.slice(0, k + 1)); cur = cur.slice(k + 2) + ' ' + w; } else { out.push(cur); cur = w; } }
    if (cur) out.push(cur); m.remove(); return out;
  }
  const busy = () => document.documentElement.classList.contains('lm-qte');
  function pump() {
    clearTimeout(pT); if (!Q.length) return; if (busy()) { pT = setTimeout(pump, 200); return; }
    const live = [...box.children].filter(c => !c._gone), T = Q.find(q => !live.some(c => c._turn === q)); if (!T) return;   // câu đang nói phải xong cue này mới tới cue sau
    const text = T.cues.shift(), p = document.createElement('p'), b = document.createElement('b'); if (!T.cues.length) Q.splice(Q.indexOf(T), 1);
    b.className = T.slot === 'vy' ? 'vy' : 'bin'; b.textContent = T.name + ':'; p.append(b, ' ' + text); p._turn = T; box.appendChild(p);
    requestAnimationFrame(() => requestAnimationFrame(() => p.classList.add('on')));
    const now = live.concat(p); now.slice(0, Math.max(0, now.length - MAX)).forEach(c => { if (!T.cues.length || c._turn !== T) drop(c); });
    const hold = Math.max(T.cues.length ? 2200 : 3000, Math.min(6000, 1600 + text.length * 45)); p._t = setTimeout(() => { drop(p); pump(); }, hold); if (Q.length) pump();
  }
  // cảnh sáng: thêm scrim cục bộ sau chữ khi người dùng chọn (hoặc tự động khi phụ đề Lớn) — mặc định chỉ bóng chữ
  const api = {say, clear: () => { Q.length = 0; [...box.children].forEach(drop); }, preview: () => say('vy', 'Vy', 'Phụ đề mẫu — cỡ chữ như thế này nhé.'), el: box};
  window.__vlDialogue = api; return api;
}
