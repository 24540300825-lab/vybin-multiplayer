// SECRET SANTA — LỚP GIAO DIỆN: chỉ vẽ trạng thái được đưa vào. Không giữ luật chơi, không tự suy ra kết quả.
import {ic} from './icons.js';
import {vurl} from '../../manifest.js';
import {calm} from './fx.js';
import {ATLAS, ACOLS, MISSION} from './catalog.js';
export const NAME = {bin: 'Bin', vy: 'Vy'}, el = (t, c, h) => { const e = document.createElement(t); if (c) e.className = c; if (h != null) e.innerHTML = h; return e; };
export const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
export const fmt = ms => { const s = Math.max(0, Math.ceil(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
/** ảnh nhỏ từ atlas làm nền của phần tử (px = cạnh ô, đơn vị CSS) */
export function thumb(e, id, px = '100%') { const i = ATLAS.indexOf(id); if (i < 0) return e; const rows = Math.ceil(ATLAS.length / ACOLS); e.style.backgroundImage = `url(${vurl('assets/santa/thumbs.webp')})`; e.style.backgroundSize = `${ACOLS * 100}% ${rows * 100}%`; e.style.backgroundPosition = `${(i % ACOLS) / (ACOLS - 1) * 100}% ${Math.floor(i / ACOLS) / (rows - 1) * 100}%`; void px; return e; }
const wait = ms => new Promise(r => setTimeout(r, ms));

export function mountUi({me, them}) {
  if (!document.getElementById('ssCss')) { const l = el('link'); l.id = 'ssCss'; l.rel = 'stylesheet'; l.href = new URL('./santa.css', import.meta.url).href; document.head.appendChild(l); }
  const root = el('div'); root.id = 'ss'; root.dataset.me = me; document.body.appendChild(root); const fade = el('div', 'fade'), area = el('div', 'area'), mk = el('div', 'mk', '<svg></svg><span></span>'), mis = el('div', 'mis'), sub = el('div', 'sub vl-gta'), ttl = el('div', 'ttl', '<b></b><i></i><span></span>'), cnt = el('div', 'cnt'), flm = el('div', 'flm'), waitE = el('div', 'wait'); [area, mk, waitE].forEach(e => { e.hidden = true; }); sub.setAttribute('role', 'status'); mis.setAttribute('role', 'status'); root.append(fade, area, mk, mis, ttl, cnt, sub, waitE, flm);
  let misK = '', askRes = null, askEl = null, tT = 0;
  const self = {
    root, el: root,
    /** cỡ giao diện bàn theo chiều cao màn: 720 → 1,16 · 1080 trở lên → tối đa 1,35 (rem của game đã tự co theo màn) */ fit() { root.style.setProperty('--dz', Math.max(1, Math.min(1.35, 1.16 * Math.min(1, innerWidth / 1100))).toFixed(3)); },
    fadeTo: k => { fade.style.opacity = k; },
    /** thẻ nhiệm vụ. m = null hoặc {title, sub, quote, checks:[[nhãn, 'ok'|'now'|'']], left (ms)|null, total, late, peer:'chữ', hint:{label, on, fn}, quit:fn} */
    mission(m) {
      if (!m) { mis.classList.remove('on'); misK = ''; return; } const k = JSON.stringify([m.title, m.sub, m.quote, m.checks, m.peer, m.hint && [m.hint.label, m.hint.on], m.left != null]); const nt = mis._t !== m.title;
      if (k !== misK) { misK = k; mis._t = m.title; mis.innerHTML = `<small><span>Secret Santa</span><button type="button" class="q">Dừng chơi</button></small><b class="${nt ? 'go' : ''}">${esc(m.title)}</b>${m.sub ? `<p>${esc(m.sub)}</p>` : ''}${m.quote ? `<p><q>${esc(m.quote)}</q></p>` : ''}${m.checks ? `<div class="chk">${m.checks.map(c => `<span class="${c[1]}"><i>${c[1] === 'ok' ? '✓' : ''}</i>${esc(c[0])}</span>`).join('')}</div>` : ''}${m.left != null ? '<div class="tm"><em></em><span></span></div><div class="bar"><i></i></div>' : ''}${m.hint ? `<button type="button" class="hb"${m.hint.on ? '' : ' disabled'}>${esc(m.hint.label)}${m.hint.on ? '<kbd>H</kbd>' : ''}</button>` : ''}<div class="peer"><img alt="" src="assets/ui/avatars/${them}.v1.png"><span><b>${NAME[them]}</b> · ${esc(m.peer)}</span></div>`; mis.querySelector('.q').onclick = m.quit; const h = mis.querySelector('.hb'); if (h) h.onclick = m.hint.fn; mis.classList.add('on'); }
      if (m.left != null) { const e = mis.querySelector('.tm em'), t = m.left > 0 ? fmt(m.left) : fmt(-m.left); if (e._v !== t) { e._v = t; e.textContent = m.left > 0 ? t : '+' + t; } mis.querySelector('.tm').classList.toggle('low', m.left < 60000); mis.querySelector('.tm span').textContent = m.left > 0 ? 'còn lại' : 'cứ làm cho xong nhé'; mis.querySelector('.bar i').style.transform = `scaleX(${Math.max(0, Math.min(1, m.left / m.total)).toFixed(4)})`; }
    },
    /** mốc chỉ đường: x, y px; ngoài màn hình thì bám mép 28 px + mũi tên hướng */
    marker(p, text, icon = 'map-pin') { if (!p) { mk.hidden = true; return; } mk.hidden = false; if (mk._k !== text + icon) { mk._k = text + icon; mk.innerHTML = ic(icon) + `<span>${esc(text)}</span>`; mk._w = 0; } const w = mk._w || (mk._w = mk.offsetWidth), W = innerWidth, H = innerHeight, m = 28; let x = p.x, y = p.y, off = p.z > 1 || x < m || x > W - m || y < m + 40 || y > H - m; if (p.z > 1) { x = W - x; y = H; } x = Math.max(m + w / 2, Math.min(W - m - w / 2, x)); y = Math.max(m + 60, Math.min(H - m, y)); mk.classList.toggle('edge', off); const k = mk._x == null ? 1 : .22; mk._x = mk._x == null ? x : mk._x + (x - mk._x) * k; mk._y = mk._y == null ? y : mk._y + (y - mk._y) * k; const bob = calm() || off ? 0 : Math.sin(performance.now() / 350) * 3; mk.style.transform = `translate(${(mk._x - w / 2).toFixed(1)}px,${(mk._y + bob).toFixed(1)}px)`; },
    area(r) { area.hidden = !r; if (r) { area.style.cssText = `left:${r.x - r.w / 2}px;top:${r.y - r.h / 2}px;width:${r.w}px;height:${r.h}px`; } },
    say(who, text, ms) { const p = el('p', 'on'); const b = el('b', who); b.textContent = NAME[who] + ': '; p.append(b, text); while (sub.children.length > 0) sub.firstChild.remove(); sub.appendChild(p); setTimeout(() => p.remove(), ms); },
    hush() { sub.innerHTML = ''; },
    async title(a, b, hold = 1200) { const id = ++tT; ttl.querySelector('b').textContent = a; ttl.querySelector('span').textContent = b || ''; ttl.classList.remove('on'); void ttl.offsetWidth; ttl.classList.add('on'); await wait(300 + hold); if (id === tT) ttl.classList.remove('on'); await wait(160); },
    /** tên phim: chữ nằm ở góc dưới trái khung hình, không phủ mặt ai; null = tan đi */
    film(a, b) { if (!a) { flm.classList.remove('on'); return; } flm.innerHTML = `<b>${esc(a)}</b><span>${esc(b || '')}</span>`; void flm.offsetWidth; flm.classList.add('on'); },
    count(t) { if (cnt._t === t) return; cnt._t = t; cnt.innerHTML = t ? `<b>${t}</b>` : ''; },
    waiting(text, cancel) { waitE.hidden = !text; if (text) { waitE.innerHTML = `<svg class="larc" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/></svg><span>${esc(text)}</span>${cancel ? '<button type="button" class="bt">Huỷ</button>' : ''}`; if (cancel) waitE.querySelector('button').onclick = cancel; } },
    /** hỏi: btns [[giá trị, nhãn, chính?]] ; input = {ph, max, val} → {v, text} */
    ask({title, text, btns, low = false, input = null, area: ta = false}) { self.closeAsk(null); return new Promise(res => { const p = el('div', 'ask' + (low ? ' low' : ''), `<b>${esc(title)}</b>${text ? `<p>${esc(text)}</p>` : ''}${input ? (ta ? '<textarea></textarea>' : '<input type="text">') : ''}<div class="row">${btns.map((b, i) => `<button type="button" class="bt${b[2] ? ' p' : ''}" data-i="${i}">${esc(b[1])}</button>`).join('')}</div>`); p.setAttribute('role', 'dialog'); p.setAttribute('aria-label', title); root.appendChild(p); askEl = p; const inp = p.querySelector('input,textarea'); if (inp) { inp.placeholder = input.ph || ''; inp.maxLength = input.max || 80; inp.value = input.val || ''; setTimeout(() => inp.focus(), 60); inp.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); done(btns.findIndex(b => b[2])); } if (e.key === 'Escape') done(btns.findIndex(b => !b[2])); }); inp.addEventListener('keyup', e => e.stopPropagation()); } const done = i => { if (askEl !== p) return; askEl = askRes = null; const v = i >= 0 ? btns[i][0] : null, text = inp ? inp.value : ''; p.remove(); res(inp ? {v, text} : v); }; askRes = v => { if (askEl === p) { askEl = askRes = null; p.remove(); res(inp ? {v, text: ''} : v); } }; p.addEventListener('click', e => { const b = e.target.closest('[data-i]'); if (b) done(+b.dataset.i); }); if (!inp) setTimeout(() => { const b = p.querySelector('.p') || p.querySelector('.bt'); if (b) b.focus({preventScroll: true}); }, 30); }); },
    get asking() { return !!askEl; }, closeAsk(v) { if (askRes) askRes(v); },
    get typing() { const a = document.activeElement; return !!(a && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)); },
    clear() { self.mission(null); self.marker(null); self.area(null); self.count(''); self.waiting(null); self.closeAsk(null); self.hush(); ttl.classList.remove('on'); root.querySelectorAll('.env,.envb,.rx,.got,.mem').forEach(x => x.remove()); },
    dispose() { root.remove(); }};
  return self;
}
