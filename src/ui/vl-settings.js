// Cài đặt (LUMINA): tab ngang + 1 vạch chọn mint; mỗi trang là các DÒNG "nhãn trái — giá trị phải".
// Nhóm chip cũ (hud.js dựng, giữ nguyên ID + trình xử lý) được ẩn và điều khiển qua stepper "‹ giá trị ›" — bấm stepper = bấm đúng chip cũ,
// nên mọi logic lưu / áp dụng của hud.js không đổi. Thêm: Cỡ giao diện 90/100/110/125% và Cỡ phụ đề (lưu localStorage).
import {ic} from './icons.js';
const $ = id => document.getElementById(id);
const store = (k, v) => { try { if (v === undefined) return localStorage.getItem(k); localStorage.setItem(k, v); } catch (e) {} return null; };

// cỡ giao diện / phụ đề (cũng được đặt sớm trong <head> của index.html để không nháy)
export const UI_SCALES = [0.9, 1, 1.1, 1.25], SUB_SIZES = [[0.9, 'Nhỏ'], [1, 'Vừa'], [1.15, 'Lớn'], [1.3, 'Rất lớn']];
export function applyScale(v) { document.documentElement.style.setProperty('--ui-scale', v); }
export function applySub(v) { document.documentElement.style.setProperty('--sub', v); }

function stepper(host, getList, getIdx, setIdx) {
  host.innerHTML = `<button type="button" aria-label="Lựa chọn trước">${ic('left')}</button><output></output><button type="button" aria-label="Lựa chọn sau">${ic('right')}</button>`;
  const [prev, out, next] = host.children;
  const paint = () => { const L = getList(), i = getIdx(); out.textContent = i >= 0 && L[i] ? L[i] : 'Tuỳ chỉnh'; };
  const go = d => { const L = getList(); if (!L.length) return; const i = getIdx(); setIdx(((i < 0 ? 0 : i) + d + L.length) % L.length); paint(); };
  prev.onclick = () => go(-1); next.onclick = () => go(1);
  host.tabIndex = 0; host.setAttribute('role', 'spinbutton');
  host.onkeydown = e => { if (e.key === 'ArrowLeft') { e.preventDefault(); go(-1); } else if (e.key === 'ArrowRight') { e.preventDefault(); go(1); } };
  paint(); return paint;
}

export function mountSettings() {
  const nav = $('vsNav'), box = $('vsContent');
  if (!nav || !box || nav._done) return; nav._done = true;
  const ind = nav.querySelector('.vs-ind');
  const pages = [...box.querySelectorAll(':scope > .vs-page')], btns = [];
  let cur = -1;
  const place = () => { const b = btns[cur]; if (b && ind && b.offsetWidth) { ind.style.width = b.offsetWidth + 'px'; ind.style.transform = `translateX(${b.offsetLeft}px)`; } };
  function select(i, focus) {
    if (i === cur) return; cur = i;
    pages.forEach((p, k) => { p.hidden = k !== i; p.classList.toggle('in', k === i); });
    btns.forEach((b, k) => { b.setAttribute('aria-selected', String(k === i)); b.tabIndex = k === i ? 0 : -1; });
    box.scrollTop = 0; place(); if (focus) btns[i].focus();
    try { sessionStorage.setItem('vsPage', i); } catch (e) {}
  }
  pages.forEach((p, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'tab'); b.id = 'vsTab' + i;
    p.id = p.id || 'vsPage' + i; p.setAttribute('role', 'tabpanel'); p.setAttribute('aria-labelledby', b.id); b.setAttribute('aria-controls', p.id);
    b.textContent = p.dataset.name; b.onclick = () => select(i);
    b.onkeydown = e => { const d = {ArrowRight: 1, ArrowLeft: -1}[e.key]; if (d) { e.preventDefault(); select((i + d + pages.length) % pages.length, true); } };
    nav.appendChild(b); btns.push(b);
  });
  let s0 = 0; try { s0 = +sessionStorage.getItem('vsPage') || 0; } catch (e) {}
  select(Math.min(s0, pages.length - 1));
  const modal = $('hSet');
  // stepper cho từng nhóm chip
  const painters = [];
  document.querySelectorAll('#sBox .lm-step[data-for]').forEach(host => {
    const g = $(host.dataset.for); if (!g) return;
    const chips = () => [...g.querySelectorAll('.chip')];
    const paint = stepper(host, () => chips().map(c => c.textContent.trim()), () => chips().findIndex(c => c.classList.contains('on')), i => chips()[i] && chips()[i].click());
    painters.push(paint);
    new MutationObserver(() => paint()).observe(g, {subtree: true, childList: true, attributes: true, attributeFilter: ['class']});
  });
  // cỡ giao diện + cỡ phụ đề
  let sc = +store('vlScale') || 1; if (!UI_SCALES.includes(sc)) sc = 1;
  stepper($('sUiScale'), () => UI_SCALES.map(v => Math.round(v * 100) + '%'), () => UI_SCALES.indexOf(sc), i => { sc = UI_SCALES[i]; store('vlScale', sc); applyScale(sc); requestAnimationFrame(place); });
  let sb = +store('vlSub') || 1; if (!SUB_SIZES.some(x => x[0] === sb)) sb = 1;
  stepper($('sSubSz'), () => SUB_SIZES.map(x => x[1]), () => SUB_SIZES.findIndex(x => x[0] === sb), i => { sb = SUB_SIZES[i][0]; store('vlSub', sb); applySub(sb); window.__vlDialogue && window.__vlDialogue.preview(); });
  new MutationObserver(() => { if (modal.classList.contains('on')) requestAnimationFrame(() => { place(); painters.forEach(f => f()); }); }).observe(modal, {attributes: true, attributeFilter: ['class']});
  $('vsDone').onclick = () => $('sX').click();
  // Esc đóng (game cũng có Esc riêng; chỉ đóng khi hộp thoại đang mở)
  addEventListener('keydown', e => { if (e.key === 'Escape' && modal.classList.contains('on')) { e.stopPropagation(); $('sX').click(); } }, true);
  // Khôi phục mặc định: đưa lựa chọn chính về mặc định bằng chính điều khiển của chúng
  $('vsReset').onclick = () => {
    const chip = (id, txt) => { const c = [...($(id)?.querySelectorAll('.chip') || [])].find(x => x.textContent.trim().startsWith(txt)); if (c && !c.classList.contains('on')) c.click(); };
    chip('sGfx', 'Tự động'); chip('sAO', 'Vừa'); chip('sFx', 'Đồ họa cao');
    const set = (id, v) => { const e = $(id); if (!e) return; if (e.type === 'checkbox') { if (e.checked === v) return; e.checked = v; e.dispatchEvent(new Event('change', {bubbles: true})); } else { e.value = v; e.dispatchEvent(new Event('input', {bubbles: true})); e.dispatchEvent(new Event('change', {bubbles: true})); } };
    set('sBgmOn', true); set('sBgm', 0.45); set('sVolS', 0.5); set('sSfxOn', true); set('sSfx', 0.8); set('sAmb', true);
    sc = 1; store('vlScale', 1); applyScale(1); sb = 1; store('vlSub', 1); applySub(1);
    painters.forEach(f => f()); document.querySelectorAll('#sUiScale output,#sSubSz output').forEach((o, k) => o.textContent = k ? 'Vừa' : '100%');
    const t = $('toast'); if (t) { t.textContent = 'Đã khôi phục cài đặt mặc định'; t.style.opacity = 1; clearTimeout(t._t); t._t = setTimeout(() => t.style.opacity = 0, 3000); }
  };
}
