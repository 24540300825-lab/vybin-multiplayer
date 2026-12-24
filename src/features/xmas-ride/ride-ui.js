// GIAO DIỆN CHUYẾN XE — Twin Orbit (QTE), rail hành trình, đếm ngược, kết quả, mời / chờ, Thoát. CSS: tools/ui/lumina.src.css mục 12.
// Chỉ VẼ trạng thái được đưa vào mỗi khung (paint) — không có đồng hồ, không tự suy ra kết quả. DOM chỉ đổi khi trạng thái đổi; mỗi khung chỉ cập nhật cung thời gian.
import {ic} from '../../ui/icons.js';
const C = 2 * Math.PI * 46, H = Math.PI * 43;   // chu vi vòng giờ r46 · nửa vòng quỹ đạo r43
const NAME = {bin: 'Bin', vy: 'Vy'};

export function mountRideUi({me, onTap, onExit}) {
  const ui = document.createElement('div'); ui.id = 'xr'; ui.dataset.me = me;
  ui.innerHTML = `<div class="fade"></div>
<button type="button" class="exit" data-nosfx hidden><span>Thoát</span><kbd>Esc</kbd></button>
<div class="orbit" hidden><b class="act"></b>
  <button type="button" class="ring" data-nosfx><svg viewBox="0 0 98 98" aria-hidden="true"><circle class="tk" cx="49" cy="49" r="46"/><circle class="tm" cx="49" cy="49" r="46"/>
    <path class="ot" d="M47 6.05A43 43 0 0 0 47 91.95"/><path class="ot" d="M51 6.05A43 43 0 0 1 51 91.95"/><path class="oa l" d="M47 91.95A43 43 0 0 1 47 6.05"/><path class="oa p" d="M51 91.95A43 43 0 0 0 51 6.05"/></svg>
    <span class="key">SPACE</span><span class="res"></span></button>
  <div class="who"></div></div>
<div class="count" aria-live="assertive"><b></b></div>
<div class="rail" hidden><div class="ln"><i></i></div><span data-k="wind"><em></em>Gió lớn</span><span data-k="gift"><em></em>Túi quà</span><span data-k="fin"><em></em>Thắp cây</span></div>
<div class="note" role="status"></div>
<div class="result" role="status"></div>
<div class="wait" hidden><svg class="larc" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/></svg><span></span><button type="button" class="pl">Huỷ</button></div>
<div class="pop" role="dialog" aria-modal="false" hidden></div>`;
  document.body.appendChild(ui);
  const $ = s => ui.querySelector(s), orbit = $('.orbit'), ring = $('.ring'), tm = $('.tm'), rail = $('.rail');
  tm.style.strokeDasharray = `${C} ${C}`;
  ring.addEventListener('pointerdown', e => { e.preventDefault(); onTap(); });
  ring.addEventListener('click', e => { if (e.detail === 0) onTap(); });          // bàn phím / trợ năng (chuột đã xử lý ở pointerdown)
  $('.exit').addEventListener('click', onExit);
  const set = (el, k, v) => { if (el['_' + k] !== v) { el['_' + k] = v; return true; } return false; };
  const show = (el, on) => { if (set(el, 'on', !!on)) { if (on) { clearTimeout(el._h); el.hidden = false; void el.offsetWidth; el.classList.add('on'); } else { el.classList.remove('on'); el._h = setTimeout(() => { el.hidden = true; }, 140); } } };
  const MARK = {ok: ['check', 'đã bấm'], no: ['x', 'lỡ nhịp'], pend: ['', 'chờ']};

  /** q = null hoặc {action, mode:'pre'|'open'|'done', left 0..1, role, taps:{me,peer} (true|false|undefined), names:{me,peer}, slots, out:{count}|null, at:[x,y]} */
  function paintOrbit(q) {
    show(orbit, !!q); if (!q) return;
    if (set(orbit, 'at', q.at.join())) { orbit.style.left = q.at[0] * 100 + '%'; orbit.style.top = q.at[1] * 100 + '%'; }
    if (set(orbit, 'mode', q.mode)) orbit.dataset.mode = q.mode;
    tm.style.strokeDasharray = `${(q.left * C).toFixed(2)} ${C}`; tm.style.strokeDashoffset = (-(1 - q.left) * C).toFixed(2);
    const mine = q.out ? (q.taps.me === true ? 'ok' : 'no') : q.taps.me === true ? 'ok' : 'pend', peer = q.out ? (q.taps.peer === true ? 'ok' : 'no') : q.taps.peer === true ? 'ok' : 'pend';
    const key = [q.action, q.mode, mine, peer, q.out && q.out.count, q.names.peer].join('|'); if (!set(orbit, 'key', key)) return;
    $('.act').textContent = q.action; ring.disabled = q.mode !== 'open' || mine !== 'pend';
    ring.setAttribute('aria-label', mine === 'ok' ? 'Đã bấm' : q.action + ' — phím Space'); orbit.dataset.me = mine; orbit.dataset.peer = peer; orbit.dataset.out = q.out ? q.out.count : '';
    $('.res').innerHTML = q.out ? q.out.count + '/2' : mine === 'ok' ? ic('check') : '';
    const row = (slot, name, st, isMe) => `<span class="${st}" data-s="${slot || 'helper'}">${slot ? `<img src="assets/ui/avatars/${slot}.v1.png" alt="">` : `<i class="hp">${ic('sparkles')}</i>`}${name}<em>${MARK[st][0] ? ic(MARK[st][0]) : '<u></u>'}</em><small>${isMe && st === 'ok' ? 'Đã bấm' : st === 'no' ? 'Lỡ nhịp' : st === 'ok' ? 'Đã bấm' : 'Chờ'}</small></span>`;
    $('.who').innerHTML = row(q.slots.me, q.names.me, mine, true) + row(q.slots.peer, q.names.peer, peer, false);
  }
  /** r = null hoặc {k 0..1 vị trí trên đường, done:{wind,gift,fin}} */
  function paintRail(r) {
    show(rail, !!r); if (!r) return; rail.querySelector('.ln i').style.transform = `scaleX(${r.k.toFixed(4)})`;
    const nx = ['wind', 'gift', 'fin'].find(k => !r.done[k]); if (!set(rail, 'key', JSON.stringify(r.done))) return;
    rail.querySelectorAll('span').forEach(s => { const k = s.dataset.k; s.className = r.done[k] ? 'done' : k === nx ? 'next' : ''; s.querySelector('em').innerHTML = r.done[k] ? ic('check') : ''; });
  }
  function count(txt) { const c = $('.count'); if (!set(c, 'txt', txt || '')) return; c.classList.remove('on'); c.querySelector('b').textContent = txt || ''; if (txt) { void c.offsetWidth; c.classList.add('on'); } }
  let nT = 0; function note(txt, ms = 2600) { const n = $('.note'); clearTimeout(nT); if (!txt) { n.classList.remove('on'); return; } n.textContent = txt; n.classList.add('on'); if (ms) nT = setTimeout(() => n.classList.remove('on'), ms); }
  function result(n) { const r = $('.result'); if (!set(r, 'n', n == null ? null : n)) return; if (n == null) { r.classList.remove('on'); return; }
    r.innerHTML = `<i class="${n === 2 ? 'full' : ''}">${ic('star')}</i><b>${n}/2</b><span>${n === 2 ? 'Hai người cùng thắp sáng cây' : 'Cây đã sáng đèn'}</span>`; void r.offsetWidth; r.classList.add('on'); }
  function waiting(txt, onCancel) { const w = $('.wait'); if (!txt) { w.hidden = true; return; } w.querySelector('span').textContent = txt; w.querySelector('button').onclick = onCancel; w.hidden = false; }
  let popRes = null;
  function ask(text, yes, no) {
    closeAsk(null); const p = $('.pop');
    return new Promise(res => {
      popRes = v => { popRes = null; p.hidden = true; res(v); };
      p.innerHTML = `<b></b><div><button type="button" class="pb go"></button><button type="button" class="pl"></button></div>`; p.querySelector('b').textContent = text;
      const [g, n] = p.querySelectorAll('button'); g.textContent = yes; n.textContent = no; g.onclick = () => popRes && popRes(true); n.onclick = () => popRes && popRes(false);
      p.hidden = false;
    });
  }
  function closeAsk(v) { if (popRes) popRes(v); }
  const fade = on => new Promise(r => { $('.fade').style.opacity = on ? 1 : 0; setTimeout(r, 200); });
  return {el: ui, fade, paintOrbit, paintRail, count, note, result, waiting, ask, closeAsk, exit: on => { $('.exit').hidden = !on; },
    get asking() { return !!popRes; },
    clear() { paintOrbit(null); paintRail(null); count(''); note(''); result(null); $('.exit').hidden = true; },
    dispose() { closeAsk(null); clearTimeout(nT); ui.remove(); }, NAME};
}
