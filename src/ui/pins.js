// LỜI NHẮC TƯƠNG TÁC THEO KHOẢNG CÁCH (LUMINA Revision 02 — thay ghim cũ).
// Xa: không hiện gì. Đến gần đúng đối tượng: hiện phím + tên chức năng ngay trên vật. Rời vùng: mờ đi.
// Nhiều đối tượng trong tầm: chỉ 1 lời nhắc — vật hợp lệ gần nhất, ưu tiên vật nhân vật đang hướng tới; chuột đang trỏ lời nhắc thì giữ nó.
// Logic hành động giữ NGUYÊN: lời nhắc gọi đúng it.act() như ghim cũ (đi tới rồi ngồi / ngủ / mở trò / đổi phòng…).
// Kích hoạt: phím E (phím tương tác sẵn có) hoặc bấm vào lời nhắc. Có trễ (hysteresis) vào 0 m / ra +0.45 m để không nhấp nháy ở mép vùng.
// Ẩn khi: ngoài khung nhìn, bị vật che (dò tia thưa), hộp thoại / menu / cưỡi tuần lộc / photobooth đang mở.
// Mỗi khung: chỉ phép tính khoảng cách cho vài vật + đặt transform cho 1 phần tử. DOM chỉ đổi khi đổi mục tiêu.
import * as THREE from 'three';

const RANGE = {tv: 3.0, chair: 1.9, bed: 2.3, door: 2.4, spot: 2.6};
const KEY = 'E';

export function initPins({camera, items, me, facing, occluded}) {
  const root = document.createElement('div');
  root.id = 'ixRoot'; root.setAttribute('aria-live', 'polite');
  const el = document.createElement('button');
  el.type = 'button'; el.className = 'ixp'; el.tabIndex = -1;
  el.innerHTML = '<span class="k"></span><span class="t"></span>';
  root.appendChild(el); document.body.appendChild(root);
  const kEl = el.querySelector('.k'), tEl = el.querySelector('.t'); kEl.textContent = KEY;
  const v = new THREE.Vector3(), q = new THREE.Vector3();
  const list = items.map(it => ({it, r: it.range || RANGE[it.kind || (/^door/.test(it.key) ? 'door' : /^spot/.test(it.key) ? 'spot' : it.key)] || 2.2, inR: false}));
  let cur = null, shown = false, hover = false, txt = '', occT = 0, occ = false, lx = -1e4, ly = -1e4;
  el.addEventListener('pointerenter', () => hover = true); el.addEventListener('pointerleave', () => hover = false);
  el.onclick = e => { e.stopPropagation(); fire(); };
  function fire() { if (!cur || !shown) return; el.classList.remove('hit'); void el.offsetWidth; el.classList.add('hit'); cur.it.act(); }
  // phím E: khi đang có lời nhắc, E thuộc về lời nhắc (chặn trước để không chạy thêm hành vi E mặc định → không làm 2 lần)
  addEventListener('keydown', e => {
    if (e.code !== 'KeyE' || e.repeat || !shown || !cur) return;
    const T = e.target; if (T && (/INPUT|TEXTAREA|SELECT/.test(T.tagName) || T.isContentEditable)) return;
    e.preventDefault(); e.stopImmediatePropagation(); fire();
  }, true);
  const blocked = () => document.querySelector('.modal.on,#vlOrbit.on,#pbUI,html.lm-cine,#wr.on,#mpGate.on');
  // khoảng cách ngang tới vật (tới mép hộp nếu có, không thì tới điểm neo)
  function dist(o, p) {
    const b = o.it.box && o.it.box();
    if (b) { const dx = Math.max(b.min.x - p.x, 0, p.x - b.max.x), dz = Math.max(b.min.z - p.z, 0, p.z - b.max.z), dy = Math.max(b.min.y - p.y - 2.2, 0, p.y - b.max.y - 0.4); return Math.hypot(dx, dz) + dy * 2; }
    const a = o.it.at(); if (!a) return 1e9; return Math.hypot(a.x - p.x, a.z - p.z) + Math.max(0, Math.abs(a.y - p.y) - 2.4) * 2;
  }
  function hide() { if (shown) { shown = false; el.classList.remove('on'); } }
  function update() {
    const p = me && me(); if (!p) return hide();
    if (blocked()) { cur = null; return hide(); }
    const f = facing ? facing() : null;
    let best = null, bs = 1e9;
    for (const o of list) {
      if (!o.it.at()) continue;
      const d = dist(o, p), lim = o.r + (o.inR ? 0.45 : 0);
      o.inR = d <= lim; if (!o.inR) continue;
      let s = d;
      if (f) { const a = o.it.at(), dx = a.x - p.x, dz = a.z - p.z, l = Math.hypot(dx, dz) || 1; s *= 1.35 - 0.45 * ((dx * f.x + dz * f.z) / l); }   // đang hướng tới → ưu tiên
      if (o === cur) s *= hover ? 0.2 : 0.85;   // giữ mục tiêu hiện tại một chút (không giật qua lại giữa 2 vật sát nhau)
      if (s < bs) { bs = s; best = o; }
    }
    if (best !== cur) { cur = best; occT = 0; occ = false; if (!cur) return hide(); }
    if (!cur) return hide();
    const a = cur.it.at(); v.copy(a).project(camera);
    const W = innerWidth, H = innerHeight, x = (v.x * 0.5 + 0.5) * W, y = (-v.y * 0.5 + 0.5) * H;
    if (!(v.z < 1 && x > 24 && x < W - 24 && y > 40 && y < H - 24)) return hide();
    if (occluded && (occT-- <= 0)) { occT = 8; occ = !(cur.it.see && cur.it.see()) && occluded(q.copy(a)); }   // it.see(): mục đang là việc phải làm → vẫn hiện dù tường của nhà cắt lớp che mất
    if (occ) return hide();
    const st = cur.it.state ? cur.it.state() : null, t = (st && st.label) || cur.it.label;
    if (t !== txt) { txt = t; tEl.textContent = t; el.setAttribute('aria-label', KEY + ' — ' + t); }
    el.classList.toggle('active', !!(st && st.on));
    if (Math.abs(x - lx) > 0.3 || Math.abs(y - ly) > 0.3) { lx = x; ly = y; el.style.transform = 'translate3d(' + x.toFixed(1) + 'px,' + y.toFixed(1) + 'px,0)'; }
    if (!shown) { shown = true; el.classList.add('on'); }
  }
  return {update, root, list, get target() { return cur && cur.it.key; }};
}
