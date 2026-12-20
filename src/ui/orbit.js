// VÒNG KHÁM PHÁ (Figma "Menu quỹ đạo"): bấm Tab → các lối tắt xếp quanh avatar, Tab / Esc / bấm nền để đóng.
// Mỗi mục chỉ "bấm hộ" nút sẵn có trên thanh công cụ → không nhân bản logic, tính năng mới thêm vẫn dùng như cũ.
// Phím: ← → (hoặc ↑ ↓) chọn, Enter mở, 1–6 mở nhanh.
import {ic} from './icons.js';
const ITEMS = [
  ['iMap', 'pin', 'Bản đồ', 'Chuyển khu vực'],
  ['iCam', 'camera', 'Khoảnh khắc', 'Chụp ảnh'],
  ['iChat', 'chat', 'Trò chuyện', 'Nhắn cho nhau'],
  ['iQuest', 'tasks', 'Hoạt động', 'Nhiệm vụ hôm nay'],
  ['iBag', 'bag', 'Túi đồ', 'Vật phẩm & xu'],
  ['iSet', 'gear', 'Cài đặt', 'Tuỳ chỉnh'],
];
export function mountOrbit() {
  if (document.getElementById('vlOrbit')) return;
  const el = document.createElement('div'); el.id = 'vlOrbit'; el.setAttribute('role', 'dialog'); el.setAttribute('aria-label', 'Vòng khám phá');
  el.innerHTML = '<div class="ob-ring"><div class="ob-core"><img alt="" draggable="false"><b></b><small>Khám phá</small></div></div><div class="ob-hint"><kbd>Tab</kbd>đóng<kbd>← →</kbd>chọn<kbd>Enter</kbd>mở</div>';
  document.body.appendChild(el);
  const ring = el.querySelector('.ob-ring');
  let items = [], hot = -1;
  function build() {
    ring.querySelectorAll('.ob-it').forEach(n => n.remove());
    items = ITEMS.filter(([id]) => document.getElementById(id));
    const R = ring.offsetWidth * 0.4 || 220;
    items.forEach(([id, icon, name, sub], i) => {
      const a = -Math.PI / 2 + i / items.length * Math.PI * 2;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'ob-it';
      b.style.setProperty('--x', (Math.cos(a) * R).toFixed(1) + 'px'); b.style.setProperty('--y', (Math.sin(a) * R).toFixed(1) + 'px'); b.style.setProperty('--i', i);
      b.innerHTML = `<i class="ic">${ic(icon) || ic('stars')}</i><span>${name}</span><small>${sub}</small>`;
      b.onclick = () => go(i); b.onmouseenter = () => mark(i);
      ring.appendChild(b);
    });
    const av = document.getElementById('pAv'); el.querySelector('.ob-core img').src = av ? av.src : '';
    el.querySelector('.ob-core b').textContent = (document.getElementById('pNm') || {}).textContent || '';
  }
  function mark(i) { hot = i; ring.querySelectorAll('.ob-it').forEach((b, k) => b.classList.toggle('hot', k === i)); }
  function go(i) { const it = items[i]; open(false); if (it) setTimeout(() => document.getElementById(it[0])?.click(), 30); }
  function open(v) {
    if (v === el.classList.contains('on')) return;
    if (v) { el.classList.add('on'); build(); mark(-1); ring.querySelector('.ob-it')?.focus({preventScroll: true}); }
    else el.classList.remove('on');
  }
  el.addEventListener('click', e => { if (e.target === el || e.target === ring) open(false); });
  addEventListener('keydown', e => {
    const T = e.target; const typing = T && (/INPUT|TEXTAREA|SELECT/.test(T.tagName) || T.isContentEditable);
    const on = el.classList.contains('on');
    if (e.code === 'Tab' && !e.ctrlKey && !e.altKey && !e.metaKey && (on || !typing)) {
      if (!on && document.querySelector('.modal.on,#mpGate.on,#cine.on,#pb.on')) return;
      e.preventDefault(); open(!on); return;
    }
    if (!on) return;
    if (e.code === 'Escape') { e.preventDefault(); e.stopPropagation(); open(false); }
    else if (/^Arrow/.test(e.code)) { e.preventDefault(); const d = (e.code === 'ArrowRight' || e.code === 'ArrowDown') ? 1 : -1; mark((hot + d + items.length) % items.length); ring.querySelectorAll('.ob-it')[hot]?.focus({preventScroll: true}); }
    else if (e.code === 'Enter' && hot >= 0) { e.preventDefault(); go(hot); }
    else if (/^Digit[1-6]$/.test(e.code)) { e.preventDefault(); go(+e.code.slice(5) - 1); }
  }, true);
  window.__vlOrbit = open;
}
