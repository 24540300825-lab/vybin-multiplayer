// SECRET SANTA R3 — CUỐN KỶ NIỆM. Mỗi ván một trang: khoảnh khắc chung (tấm ảnh hai người tự chụp) đứng trước, rồi tới hai món quà đi kèm đúng tấm thiệp, ghi rõ ai tặng ai.
// Dữ liệu thật của ván (server trả qua lệnh `mem`), không có chữ hay ảnh bịa. Ảnh chụp chung nằm trong IndexedDB của CHÍNH máy này, không gửi đi đâu.
// Ba bố cục dùng chung một bộ dữ liệu và một bộ phím: a = ảnh lớn bên trái (đang dùng), b = hai tấm thiệp mở giữa trang, c = dây treo. Đổi bằng LAYOUT.
import {el, esc, thumb, NAME} from './ui.js';
import {ic} from './icons.js';
import {giftName, REACT} from './catalog.js';
import {pageCanvas, PAGES, loadFonts} from './paint.js';
import {calm} from './fx.js';
import {tw} from './desk.js';
export const LAYOUT = 'a';
// ---------------- ảnh chụp chung
const db = () => new Promise((ok, no) => { const r = indexedDB.open('vybin-santa-photo', 1); r.onupgradeneeded = () => r.result.createObjectStore('p'); r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error); });
const tx = async (mode, f) => { const d = await db(); try { return await new Promise((ok, no) => { const q = f(d.transaction('p', mode).objectStore('p')); q.onsuccess = () => ok(q.result); q.onerror = () => no(q.error); }); } finally { d.close(); } };
export const photos = {put: (id, blob) => tx('readwrite', s => s.put(blob, id)), get: id => tx('readonly', s => s.get(id)).catch(() => null)};
/** chụp đúng khung hình đang thấy (16:9), không có giao diện */
export async function snap(renderer) { if (window.__composer) window.__composer.render(); const c = renderer.domElement, W = 1600, H = 900, o = document.createElement('canvas'); o.width = W; o.height = H; const k = Math.max(W / c.width, H / c.height), w = c.width * k, h = c.height * k; o.getContext('2d', {willReadFrequently: true}).drawImage(c, (W - w) / 2, (H - h) / 2, w, h); return new Promise(r => o.toBlob(r, 'image/webp', .9)); }

/** L: danh sách ván đã xong (mới nhất trước). Trả về Promise xong khi đóng */
export async function openMemory({U, L, me, them, sfx, layout = LAYOUT, at = 0}) {
  await loadFonts(); return new Promise(done => {
    let i = at, zoom = null, urls = []; const w = el('div', 'mem'), last = document.activeElement; w.innerHTML = `<div class="alb l-${layout}" role="dialog" aria-modal="true" aria-label="Kỷ niệm Secret Santa"><div class="pg"></div><div class="cov" aria-hidden="true"><i></i><b>Secret Santa</b><span>Vy &amp; Bin</span></div></div><nav class="mnav"><button type="button" class="pv" aria-label="Ván trước đó">${ic('chevron-left')}</button><span></span><button type="button" class="nxt" aria-label="Ván sau đó">${ic('chevron-right')}</button><button type="button" class="bt p cl">Đóng</button></nav>`;
    const alb = w.firstChild, pg = alb.firstChild, nav = w.lastChild, who = s => NAME[s];
    /** một lượt trao quà: q = {gift, card, react}, a tặng b */
    function trade(q, a, b, side) {
      const s = el('section', 'tr ' + side); if (!q || !q.gift) { s.append(el('p', 'mt', `${esc(who(b))} chưa kịp mở món quà này.`)); return s; } const n = giftName(q.gift.item), r = q.react && REACT.find(x => x[0] === q.react), f = el('figure', 'gf'); f.append(thumb(el('i'), q.gift.item)); f.firstChild.setAttribute('role', 'img'); f.firstChild.setAttribute('aria-label', n); s.append(f);
      s.append(el('div', 'tx', `<small>${esc(who(a))} tặng ${esc(who(b))}</small><b>${esc(n)}</b>${q.gift.item === 'phieu_qua' && q.gift.voucher ? `<q title="${esc(q.gift.voucher)}">${esc(q.gift.voucher)}</q>` : ''}${r ? `<span>Lúc mở ra, ${esc(who(b))} ${esc(r[1].toLowerCase())}</span>` : ''}`));
      if (q.card) { const c = el('button', 'cd'); c.type = 'button'; c.setAttribute('aria-label', `Đọc thiệp ${who(a)} viết cho ${who(b)}`); c.append(pageCanvas(q.card, 'cover')); if (layout === 'b' && q.card.pages.inside.length) c.append(pageCanvas(q.card, 'inside')); c.append(el('em', '', 'Đọc thiệp')); c.onclick = () => read(q.card, `${who(a)} viết cho ${who(b)}`, c); s.append(c); } return s; }
    /** bìa lật sang trái quanh gáy, rồi từng phần của trang hiện lên. Chạy bằng đồng hồ của game nên quay phim hay máy chậm đều đúng nhịp */
    let first = true; const rise = (E, wait) => { if (calm()) return; E.forEach((e, k) => { const kids = getComputedStyle(e).display === 'contents' ? [...e.children] : [e], t0 = kids.map(c => getComputedStyle(c).transform); kids.forEach(c => { c.style.opacity = 0; }); tw(wait + k * 130 + 380, q => { const T = wait + k * 130 + 380, u = Math.max(0, (q * T - wait - k * 130) / 380), z = 1 - Math.pow(1 - u, 3); kids.forEach((c, m) => { c.style.opacity = z; c.style.transform = z < 1 ? `translateY(${(1 - z) * 14}px) ${t0[m] === 'none' ? '' : t0[m]}` : ''; }); }); }); };
    async function draw() {
      urls.splice(0).forEach(u => URL.revokeObjectURL(u)); pg.innerHTML = ''; const r = L[i]; nav.querySelector('span').textContent = L.length > 1 ? `${i + 1} / ${L.length}` : ''; nav.querySelector('.pv').hidden = nav.querySelector('.nxt').hidden = L.length < 2; nav.querySelector('.pv').disabled = i >= L.length - 1; nav.querySelector('.nxt').disabled = i <= 0;
      if (!r) { pg.append(el('p', 'none', 'Chưa có ván nào. Chơi xong một ván, quà và thiệp sẽ nằm ở đây.')); return; }
      const d = new Date(r.at), shot = el('figure', 'shot'), blob = await photos.get(r.id); if (L[i] !== r) return; const day = d.toLocaleDateString('vi-VN', {day: 'numeric', month: 'long', year: 'numeric'});
      if (blob) { const u = URL.createObjectURL(blob); urls.push(u); const im = new Image(); im.alt = `Ảnh ${who('vy')} và ${who('bin')} chụp chung ngày ${day}`; im.src = u; shot.append(im); } else { shot.classList.add('np'); for (const q of [r.got, r.sent]) if (q && q.gift) shot.append(thumb(el('i'), q.gift.item)); }
      shot.append(el('figcaption', '', `<b>${esc(day)}</b>${blob ? '' : '<span>Ván này không chụp ảnh</span>'}`)); const g = trade(r.got, them, me, 'one'), s = trade(r.sent, me, them, 'two'); if (layout === 'c') pg.append(el('div', 'rope')); pg.append(shot, g, s); rise([shot, ...pg.querySelectorAll('.tr')], first ? 760 : 0); first = false;
    }
    /** đọc thiệp: ba mặt, phím ← →, Esc về trang kỷ niệm */
    function read(card, title, from) {
      const P = PAGES.filter(([k]) => k !== 'back' || card.pages.back.length), z = zoom = el('div', 'rd'); let k = 0; z.setAttribute('role', 'dialog'); z.setAttribute('aria-modal', 'true'); z.setAttribute('aria-label', title); z.innerHTML = `<div class="sheet"></div><nav class="mnav"><div class="tb">${P.map(([, n], j) => `<button type="button" data-j="${j}">${n}</button>`).join('')}</div><button type="button" class="bt p cl">Đóng thiệp</button></nav>`;
      const show = j => { k = (j + P.length) % P.length; const c = pageCanvas(card, P[k][0]); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `${title}, ${P[k][1].toLowerCase()}`); z.firstChild.replaceChildren(c); z.querySelectorAll('.tb button').forEach((b, q) => b.classList.toggle('on', q === k)); sfx('paper', {v: .4}); };
      z.close = () => { z.remove(); zoom = null; from.focus({preventScroll: true}); sfx('fold', {v: .4}); }; z.go = q => show(k + q); z.onclick = e => { const b = e.target.closest('button'); if (e.target === z || (b && b.classList.contains('cl'))) z.close(); else if (b) show(+b.dataset.j); }; w.append(z); show(0); z.querySelector('.cl').focus({preventScroll: true}); }
    const flip = q => { const n = i + q; if (n < 0 || n >= L.length) return; i = n; draw(); sfx('paper', {v: .6}); }, close = () => { if (!w.isConnected) return; urls.forEach(u => URL.revokeObjectURL(u)); w.remove(); if (last && last.focus) try { last.focus({preventScroll: true}); } catch (e) {} done(); };
    w.key = e => { if (e.code === 'Escape') { e.preventDefault(); zoom ? zoom.close() : close(); return true; } if (e.code === 'ArrowLeft' || e.code === 'ArrowRight') { const q = e.code === 'ArrowLeft' ? -1 : 1; zoom ? zoom.go(q) : flip(-q); return true; } if (e.code === 'Tab') { const F = [...(zoom || w).querySelectorAll('button')].filter(b => !b.disabled && b.offsetParent && (zoom || !b.closest('.rd'))), a = F.indexOf(document.activeElement); e.preventDefault(); F[(a + (e.shiftKey ? -1 : 1) + F.length) % F.length].focus(); return true; } return !/^(Enter|Space)$/.test(e.code); };
    nav.querySelector('.cl').onclick = close; nav.querySelector('.pv').onclick = () => flip(1); nav.querySelector('.nxt').onclick = () => flip(-1); w.onclick = e => { if (e.target === w) close(); }; w.close = close;
    U.root.appendChild(w); draw(); sfx('paper', {v: .6}); nav.querySelector('.cl').focus({preventScroll: true}); if (!calm()) { const cv = alb.lastChild; cv.style.display = 'flex'; let hit = 0; tw(1250, q => { const u = Math.max(0, (q - .20) / .80), e = u * u * (3 - 2 * u); if (u > 0 && !hit) { hit = 1; sfx('fold', {v: .5}); } cv.style.transform = `rotateY(${-112 * e}deg)`; cv.style.opacity = u > .82 ? 1 - (u - .82) / .18 : 1; }).then(() => { cv.style.display = 'none'; }); }
  });
}
