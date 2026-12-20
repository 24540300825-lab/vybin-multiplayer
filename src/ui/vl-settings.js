// Cài đặt: chia các trang <section class="vs-page"> trong #vsContent thành tab dọc (#vsNav).
// Chỉ BẬT/TẮT hiển thị trang — mọi điều khiển giữ nguyên ID + trình xử lý của hud.js (không nhân bản).
// Chỉ báo tab là 1 phần tử trượt bằng transform (không layout lại), trang mới hiện lần lượt từng khối (vibe.css: .vs-page.in).
import {ic} from './icons.js';
export function mountSettings() {
  const nav = document.getElementById('vsNav'), box = document.getElementById('vsContent');
  if (!nav || !box || nav._done) return; nav._done = true;
  const ind = nav.querySelector('.vs-ind');
  const pages = [...box.querySelectorAll(':scope > .vs-page')], btns = [];
  let cur = -1;
  const place = () => { const b = btns[cur]; if (b && ind) ind.style.transform = `translateY(${b.offsetTop}px)`; };
  function select(i, focus) {
    if (i === cur) return; cur = i;
    pages.forEach((p, k) => { p.hidden = k !== i; p.classList.toggle('in', k === i); });
    [...pages[i].children].forEach((c, k) => c.style.setProperty('--i', k));
    btns.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    box.scrollTop = 0; place(); if (focus) btns[i].focus();
    try { sessionStorage.setItem('vsPage', i); } catch (e) {}
  }
  pages.forEach((p, i) => {
    if (p.dataset.sep) nav.appendChild(document.createElement('hr'));
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'vsTab' + i;
    p.id = p.id || 'vsPage' + i; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); b.setAttribute('aria-controls', p.id);
    b.style.setProperty('--i', i);
    b.innerHTML = `<i class="ic">${ic(p.dataset.icon || 'gear')}</i><span>${p.dataset.name}</span>`;
    b.onclick = () => select(i);
    b.onkeydown = e => { const d = {ArrowDown: 1, ArrowUp: -1}[e.key]; if (d) { e.preventDefault(); select((i + d + pages.length) % pages.length, true); } };
    nav.appendChild(b); btns.push(b);
  });
  let s0 = 0; try { s0 = +sessionStorage.getItem('vsPage') || 0; } catch (e) {}
  select(Math.min(s0, pages.length - 1));
  // hộp thoại mở lại: vị trí chỉ báo tính lại (lúc ẩn offsetTop = 0)
  const modal = document.getElementById('hSet');
  new MutationObserver(() => { if (modal.classList.contains('on')) requestAnimationFrame(place); }).observe(modal, {attributes: true, attributeFilter: ['class']});
  const close = () => document.getElementById('sX').click();
  document.getElementById('vsDone').onclick = close;
  // Khôi phục mặc định: đưa các lựa chọn chính về mặc định bằng chính điều khiển của chúng (bấm chip / đặt giá trị + phát sự kiện)
  document.getElementById('vsReset').onclick = () => {
    const chip = (id, txt) => { const c = [...(document.getElementById(id)?.children || [])].find(x => x.textContent.trim().startsWith(txt)); if (c && !c.classList.contains('on')) c.click(); };
    chip('sGfx', 'Tự động'); chip('sAO', 'Vừa'); chip('sFx', 'Đồ họa cao');
    const set = (id, v) => { const e = document.getElementById(id); if (!e) return; if (e.type === 'checkbox') { if (e.checked === v) return; e.checked = v; e.dispatchEvent(new Event('change', {bubbles: true})); } else { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); } };
    set('sBgmOn', true); set('sBgm', 0.45); set('sVolS', 0.5); set('sSfxOn', true); set('sSfx', 0.8); set('sAmb', true);
    const t = document.getElementById('toast'); if (t) { t.textContent = 'Đã khôi phục cài đặt mặc định'; t.style.opacity = 1; clearTimeout(t._t); t._t = setTimeout(() => t.style.opacity = 0, 1800); }
  };
}
