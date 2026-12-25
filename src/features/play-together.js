// 🤝 RỦ CHƠI CÙNG — mời người kia cưỡi tuần lộc / chơi Secret Santa từ BẤT CỨ phòng nào.
// Mời → người kia thấy thẻ mời dù đang ở phòng nào → "Tới ngay" → cả hai được đưa tới đúng phòng → trò chơi tự bắt đầu, không phải mời lại lần nữa.
// Bản thân trò chơi (đồng hồ chung, luật) vẫn do xmas-ride.js / secret-santa.js lo; ở đây chỉ gom người.
import {ic} from '../ui/icons.js';
import {mapOpen} from '../maps.js';
const NAME = {bin: 'Bin', vy: 'Vy'}, KEY = 'vlJoin', TTL = 25000, WAIT = 75000;
export const GAMES = {
  ride: {map: 'xmasdeck', name: 'Cưỡi tuần lộc', verb: 'cưỡi tuần lộc', sub: 'Bay quanh thành phố Noel, khoảng 3 phút', place: 'Sân thượng Giáng sinh', icon: 'star', on: () => window.__xmasRide, busy: () => window.__xmasRide && window.__xmasRide.R},
  santa: {map: 'xmasin', name: 'Secret Santa', verb: 'chơi Secret Santa', sub: 'Gói quà, viết thiệp rồi cùng mở, khoảng 10 phút', place: 'Nhà Giáng sinh', icon: 'gift', on: () => window.__santa, busy: () => window.__santa && window.__santa.live},
};
export default {
  id: 'cungchoi',
  async init(ctx) {
    const {sess, slot: me, mapId} = ctx, them = ctx.other, V = window.VY; if (!sess || !me || !V) return;
    const root = document.createElement('div'); root.id = 'vlTg'; document.body.appendChild(root);
    const h = (c, html) => { const e = document.createElement('div'); e.className = c; e.innerHTML = html; return e; }, esc = s => String(s).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));
    const online = () => !!sess.peer, here = () => !!(V.remote && V.remote.char && V.remote.char.visible), ok = g => GAMES[g] && mapOpen(GAMES[g].map);
    let out = null, inn = null, card = null; const seen = new Set();
    const close = () => { if (card) { card.remove(); card = null; } };
    function show(title, text, btns, wait) { close(); card = h('tgc', `${wait ? '<svg class="larc" viewBox="0 0 20 20" aria-hidden="true"><circle cx="10" cy="10" r="8"/></svg>' : ''}<div><b>${esc(title)}</b>${text ? `<p>${esc(text)}</p>` : ''}</div><div class="rw">${btns.map((b, i) => `<button type="button" class="${b[2] ? 'p' : ''}" data-i="${i}">${esc(b[0])}</button>`).join('')}</div>`); card.setAttribute('role', wait ? 'status' : 'dialog'); card.querySelectorAll('button').forEach(b => { b.onclick = () => btns[+b.dataset.i][1](); }); root.appendChild(card); }
    // ---- đi tới phòng chơi
    const save = j => { try { sessionStorage.setItem(KEY, JSON.stringify({...j, t: Date.now()})); } catch (e) {} }, drop = () => { try { sessionStorage.removeItem(KEY); } catch (e) {} };
    function go(g, role, id) { close(); save({g, role, id}); if (mapId === GAMES[g].map) return join({g, role, id}); setTimeout(() => window.__switchMap && window.__switchMap(GAMES[g].map), role === 'host' ? 250 : 500); }
    /** đã ở đúng phòng: đợi người kia hiện ra rồi chủ lời mời khởi động trò; bên kia tự nhận lời */
    async function join(j) {
      drop(); const G = GAMES[j.g]; let stop = false; const t0 = performance.now(); if (j.role === 'guest') window.__vlAutoJoin = {g: j.g, until: Date.now() + WAIT + 20000};
      const quit = () => { stop = true; window.__vlAutoJoin = null; close(); ctx.send('bye', {id: j.id}); }; joinStop = why => { stop = true; window.__vlAutoJoin = null; close(); if (why) ctx.toast(why); };
      peerAt = 0; let tick = 0;   // cả hai báo 'at' đều đặn khi trò đã nạp xong ở máy mình → chủ lời mời chỉ bắt đầu khi máy kia thật sự sẵn sàng
      while (!stop) {
        const rdy = !!G.on(); if (rdy && tick++ % 3 === 0) ctx.send('at', {g: j.g}); if (rdy && here() && peerAt && Date.now() - peerAt < 4000 && (j.role === 'host' || G.busy() || tick > 24)) break;
        if (G.busy()) break; if (!card) show(here() ? 'Đang chuẩn bị ' + G.name : `Chờ ${NAME[them]} tới ${G.place}`, 'Tới nơi là bắt đầu luôn', [['Thôi', quit]], true);
        if (performance.now() - t0 > WAIT) { joinStop(`${NAME[them]} chưa tới được, rủ lại sau nhé`); return; } await new Promise(r => setTimeout(r, 300));
      }
      if (stop) return; if (j.role === 'host') await new Promise(r => setTimeout(r, 900)); if (stop) return; close(); joinStop = null;
      if (j.role === 'host') { if (j.g === 'ride') window.__xmasRide.together(); else window.__santa.invite(true); }
    }
    let joinStop = null, peerAt = 0; ctx.on('at', () => { peerAt = Date.now(); });
    // ---- mời
    function invite(g) {
      if (!ok(g)) return void ctx.toast('Trò này chỉ mở trong mùa Giáng sinh'); if (!online()) return void ctx.toast(`${NAME[them]} chưa online. Khi ${NAME[them]} vào game thì rủ lại nhé`, 3200); if (out || ctx.stale()) return;
      const id = Math.random().toString(36).slice(2, 9), G = GAMES[g]; const send = () => ctx.send('inv', {id, g}); out = {id, g, tm: setInterval(send, 2500), end: setTimeout(() => endOut(`${NAME[them]} chưa trả lời, rủ lại sau nhé`, true), TTL)}; send();
      show(`Đang rủ ${NAME[them]} ${G.verb}`, `${NAME[them]} đồng ý thì cả hai tới ${G.place}`, [['Huỷ', () => endOut('', true)]], true);
    }
    function endOut(msg, tell) { if (!out) return; clearInterval(out.tm); clearTimeout(out.end); if (tell) ctx.send('cancel', {id: out.id}); out = null; close(); if (msg) ctx.toast(msg, 3200); }
    ctx.on('ans', d => { if (!d || !out || d.id !== out.id) return; const {g, id} = out; ctx.send('got', {id}); if (!d.ok) return endOut(d.busy ? `${NAME[them]} đang bận việc khác` : `${NAME[them]} hẹn lúc khác`); endOut(''); go(g, 'host', id); });
    // ---- được mời
    const busy = () => GAMES.ride.busy() || GAMES.santa.busy() || window.__vyHold || document.querySelector('#pbUI,html.lm-cine') || document.documentElement.classList.contains('lm-cine');
    let rep = 0, repId = null; const answer = (id, okv, b) => { clearInterval(rep); repId = id; let n = 0; const s = () => { if (n++ > 5) return clearInterval(rep); ctx.send('ans', {id, ok: okv, busy: b}); }; s(); rep = setInterval(s, 700); }; ctx.on('got', d => { if (d && d.id === repId) clearInterval(rep); });
    ctx.on('inv', d => {
      if (!d || !ok(d.g) || typeof d.id !== 'string' || seen.has(d.id)) return; seen.add(d.id); if (busy()) return answer(d.id, false, true);
      if (out) { if (me === 'bin') return answer(d.id, false, true); endOut('', false); }   // hai người bấm rủ cùng lúc: lời của Bin được giữ
      const G = GAMES[d.g]; inn = {id: d.id, tm: setTimeout(() => { inn = null; close(); }, TTL)}; const done = v => { if (!inn) return; clearTimeout(inn.tm); inn = null; close(); answer(d.id, v); if (v) setTimeout(() => go(d.g, 'guest', d.id), 600); };
      show(`${NAME[them]} rủ bạn ${G.verb}`, mapId === G.map ? G.sub : `${G.sub}. Bấm là tới thẳng ${G.place}.`, [['Tới ngay', () => done(true), 1], ['Để sau', () => done(false)]]); try { window.__vySfx ? window.__vySfx('bell') : 0; } catch (e) {}
    });
    ctx.on('cancel', d => { if (d && inn && inn.id === d.id) { clearTimeout(inn.tm); inn = null; close(); ctx.toast(`${NAME[them]} đã rút lời rủ`); } });
    ctx.on('bye', () => { if (joinStop) joinStop(`${NAME[them]} không tới nữa`); });
    // ---- bảng chọn trò (menu la bàn → Chơi cùng nhau)
    function menu() { if (out || inn) return; close(); const on = online(); card = h('tgc list', `<div><b>Rủ ${NAME[them]} chơi cùng</b><p><i class="dt${on ? ' on' : ''}"></i>${NAME[them]} ${on ? 'đang online, ở phòng nào cũng mời được' : 'chưa online'}</p></div>${Object.entries(GAMES).filter(([k]) => ok(k)).map(([k, G]) => `<button type="button" class="gm" data-g="${k}"${on ? '' : ' disabled'}><i>${ic(G.icon) || ''}</i><span><b>${G.name}</b><small>${G.sub}</small></span></button>`).join('')}<div class="rw"><button type="button" data-x>Đóng</button></div>`); card.setAttribute('role', 'dialog'); card.querySelectorAll('.gm').forEach(b => { b.onclick = () => { close(); invite(b.dataset.g); }; }); card.querySelector('[data-x]').onclick = close; root.appendChild(card); }
    if (ok('ride') || ok('santa')) { const b = ctx.ui.addButton({icon: 'users', label: `Rủ ${NAME[them]} chơi`, title: `Rủ ${NAME[them]} chơi cùng`, onClick: menu}); if (b) b.id = 'iTogether'; }
    addEventListener('keydown', e => { if (e.key === 'Escape' && card && card.classList.contains('list')) close(); });
    window.__vlTogether = {invite, online, menu, get card() { return card; }};
    let j = null; try { j = JSON.parse(sessionStorage.getItem(KEY) || 'null'); } catch (e) {} if (j && GAMES[j.g] && Date.now() - j.t < 90000 && GAMES[j.g].map === mapId) join(j); else drop();
  },
};
