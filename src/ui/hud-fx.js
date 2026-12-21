// HUD — đồ hoạ dữ liệu + chuyển động phản hồi (LUMINA Revision 02). Không đổi dữ liệu / logic: chỉ ĐỌC những gì hud.js,
// progress-ui.js… đã ghi vào DOM rồi diễn tả nó (đếm số, vệt hao hụt, +XP, lên cấp, đổi trạng thái, hiện tên địa điểm).
// Mọi hiệu ứng chạy 1 lần theo sự kiện rồi đứng yên; không vòng lặp khi rảnh. prefers-reduced-motion → đổi tức thì.
import {ic} from './icons.js';
const $ = id => document.getElementById(id);
const RM = () => matchMedia('(prefers-reduced-motion: reduce)').matches || document.documentElement.dataset.fx === 'lite' || document.documentElement.classList.contains('lm-rm');   // lm-rm: xem trước giảm chuyển động (Review Mode)
const nf = n => Math.round(n).toLocaleString('vi-VN');
const ease = t => 1 - Math.pow(1 - t, 3);

// đếm số từ giá trị cũ → mới (chữ dạng "94 / 350 XP", "1.250"…: thay từng số theo vị trí)
function counter(el, ms = 320) {
  if (!el || el._cnt) return; el._cnt = true;
  let shown = el.textContent, own = false, raf = 0;
  const nums = s => (s.match(/\d[\d.]*/g) || []).map(x => +x.replace(/\./g, ''));
  new MutationObserver(() => {
    if (own) return; const target = el.textContent; if (target === shown) return;
    const a = nums(shown), b = nums(target);
    if (RM() || a.length !== b.length || !b.length || a.every((x, i) => x === b[i])) { shown = target; return; }
    cancelAnimationFrame(raf); const t0 = performance.now();
    const step = now => {
      const k = Math.min(1, (now - t0) / ms), e = ease(k); let i = 0;
      own = true; el.textContent = target.replace(/\d[\d.]*/g, () => { const v = a[i] + (b[i] - a[i]) * e; i++; return nf(v); }); own = false;
      if (k < 1) raf = requestAnimationFrame(step); else { own = true; el.textContent = target; own = false; shown = target; }
    };
    raf = requestAnimationFrame(step);
  }).observe(el, {childList: true, characterData: true, subtree: true});
}
const once = (el, cls, ms) => { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); clearTimeout(el['_t' + cls]); el['_t' + cls] = setTimeout(() => el.classList.remove(cls), ms); };

export function mountHudFx() {
  // ---- chỉ số: icon thống nhất + vệt hao hụt + trạng thái thấp (chữ, không chỉ màu) ----
  const STAT = {Hp: ['heart', 'Sức khỏe'], St: ['bolt', 'Thể lực'], Mo: ['smile', 'Tâm trạng'], Fo: ['bulb', 'Tập trung']};
  for (const id in STAT) {
    const row = $('r' + id), bar = $('b' + id); if (!row || !bar) continue;
    const lb = row.querySelector('.lb'); if (lb && !lb.dataset.icOk) { lb.dataset.txt = lb.textContent; lb.innerHTML = ic(STAT[id][0]) + '<span class="sr">' + lb.dataset.txt + '</span>'; lb.dataset.icOk = 1; lb.title = STAT[id][1]; }
    const tr = document.createElement('i'); tr.className = 'tr'; bar.before(tr);
    const lowT = document.createElement('em'); lowT.className = 'lowt'; lowT.textContent = 'thấp'; row.appendChild(lowT);
    let prev = parseFloat(bar.style.width) || 0;
    new MutationObserver(() => {
      const w = parseFloat(bar.style.width); if (!isFinite(w) || w === prev) return;
      if (w < prev - 0.6 && !RM()) { tr.style.transition = 'none'; tr.style.width = prev + '%'; tr.style.opacity = 1; void tr.offsetWidth; tr.style.transition = ''; requestAnimationFrame(() => { tr.style.width = w + '%'; tr.style.opacity = 0; }); }
      row.classList.toggle('low', w < 20); prev = w;
    }).observe(bar, {attributes: true, attributeFilter: ['style']});
  }
  // ---- XP + cấp: thanh phân đoạn (CSS), +XP thoáng qua, lên cấp 1 lần ----
  const wireXp = () => {
    const xpT = $('pXpT'), lv = $('pLv'), bar = $('pXpb'); if (!xpT || xpT._w) return !!xpT; xpT._w = true;
    counter(xpT, 340); counter($('pXu'), 320); counter($('rXu'), 320);
    const plus = document.createElement('span'); plus.className = 'xpplus tnum'; bar.appendChild(plus);
    const into = () => { const m = xpT.textContent.match(/([\d.]+)\s*\/\s*([\d.]+)/); return m ? +m[1].replace(/\./g, '') : null; };
    let lastInto = into(), lastLv = lv && lv.textContent;
    new MutationObserver(() => {
      const L = lv && lv.textContent;
      if (L && lastLv && L !== lastLv && parseInt(L.replace(/\D/g, '')) > parseInt(lastLv.replace(/\D/g, ''))) { once(document.getElementById('hProf'), 'lvup', 700); }
      lastLv = L;
    }).observe(lv, {childList: true, characterData: true, subtree: true});
    let pend = 0;
    new MutationObserver(() => {
      clearTimeout(pend); pend = setTimeout(() => {   // chờ bộ đếm chạy xong mới đọc số đích
        const n = into(); if (n == null) return;
        if (lastInto != null && n > lastInto) { plus.textContent = '+' + nf(n - lastInto) + ' XP'; once(plus, 'on', 900); }
        lastInto = n;
      }, 380);
    }).observe(xpT, {childList: true, characterData: true, subtree: true});
    return true;
  };
  if (!wireXp()) { const mo = new MutationObserver(() => { if (wireXp()) mo.disconnect(); }); mo.observe($('hProf') || document.body, {childList: true, subtree: true}); }
  // ---- người kia: đổi trạng thái → mờ chuyển 160 ms; vừa vào → dấu check hiện 1 lần ----
  const peer = $('hPeer');
  if (peer) {
    let off = peer.classList.contains('off');
    new MutationObserver(() => { const o = peer.classList.contains('off'); if (o !== off) { off = o; once(peer, 'chg', 400); if (!o) once(peer, 'joined', 900); } }).observe(peer, {attributes: true, attributeFilter: ['class']});
  }
  // ---- toast: thêm trạng thái vào/ra để CSS dịch nhẹ (code cũ chỉ đổi opacity) ----
  const t = $('toast');
  if (t) new MutationObserver(() => t.classList.toggle('show', parseFloat(t.style.opacity) > 0.5)).observe(t, {attributes: true, attributeFilter: ['style']});
  // ---- tên địa điểm: hiện 1 lần khi vào map (sau khi màn loading tắt) ----
  const load = $('load'), loc = document.querySelector('#lmLoc b');
  const reveal = () => {
    if (!loc || !loc.textContent || window.__vlLocShown) return; window.__vlLocShown = true;
    const el = document.createElement('div'); el.id = 'lmReveal'; el.setAttribute('aria-hidden', 'true');
    el.innerHTML = '<span class="ey">VIBE LAB</span><b></b><i class="ln"></i>';
    el.querySelector('b').textContent = loc.textContent; document.body.appendChild(el);
    requestAnimationFrame(() => el.classList.add('in'));
    setTimeout(() => { el.classList.add('out'); setTimeout(() => el.remove(), 400); }, RM() ? 1800 : 2600);
  };
  window.__vlLocReplay = () => { window.__vlLocShown = false; const o = $('lmReveal'); if (o) o.remove(); reveal(); };   // UI Review Mode (F8): phát lại
  // màn loading có thể nằm ở trang vỏ (shell, cùng origin) chứ không ở khung game → chờ CẢ HAI tắt
  let pl = null; try { if (parent !== window) pl = parent.document.getElementById('load'); } catch (e) {}
  const gone = l => !l || l.style.display === 'none' || l.classList.contains('out') || !l.isConnected;
  const chk = () => { if (gone(load) && gone(pl)) { setTimeout(reveal, 350); return true; } return false; };
  if (!chk()) { const mo = new MutationObserver(() => { if (chk()) mo.disconnect(); }); [load, pl].filter(Boolean).forEach(l => mo.observe(l, {attributes: true, attributeFilter: ['style', 'class']})); if (pl && pl.parentNode) mo.observe(pl.parentNode, {childList: true}); }
}
