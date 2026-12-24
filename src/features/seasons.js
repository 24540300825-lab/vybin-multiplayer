// MÙA LỄ: lời chào khi vào game trong mùa lễ, Giáng sinh thì cho tuyết rơi (1 lần mỗi ngày, vẫn đổi thời tiết tay được).
// Xem trước mùa khác: ?season=christmas | newyear | tet | off
import {SEASONS, activeSeason, vnDate} from '../season/calendar.js';

const HELLO = {christmas: 'Giáng sinh an lành! Nhà đã trang trí Noel', newyear: '🥂 Chúc mừng năm mới!', tet: '🧧 Chúc mừng năm mới — Tết đến rồi!'};

export default {
  id: 'seasons',
  init(ctx) {
    const s = activeSeason(), api = ctx.api;
    const today = vnDate().ymd;
    if (s && ctx.store.get('hello', '') !== s + today) { ctx.store.set('hello', s + today); setTimeout(() => ctx.toast(HELLO[s] || ''), 3000); }
    const S = SEASONS[s];
    if (S && S.weather && api && api.applyEnv && ctx.store.get('wx', '') !== today) {
      ctx.store.set('wx', today);
      setTimeout(() => { try { api.applyEnv({weather: S.weather}); window.__envChanged && window.__envChanged(); } catch (e) {} }, 4000);
    }
  },
};
