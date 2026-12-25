// NHẠC CHUYẾN XE: hai tệp liền nhau ride-roof (24,4 s) → ride-city. 3,2 s cuối của roof (từ giây LEN.roof) trùng y nguyên 3,2 s đầu của city.
// Ba luật (25/12, sau khi nghe thử bị giật + tắt nhạc lúc đổi cảnh):
//  1. KHÔNG BAO GIỜ IM: tới giây LEN.roof của BÀI NHẠC thì city vào đúng chỗ tương ứng (hai tệp giống nhau ở đoạn đó → không nghe thấy mối nối), rồi chạy tự do xuyên qua màn đen.
//  2. KHÔNG GIẬT: chỉ đổi tốc độ theo vài nấc, tối đa 1 lần / 1,2 s. Đổi tốc độ mỗi khung hình làm bộ kéo giãn của trình duyệt vấp tiếng.
//  3. KHÔNG NGHE LẠI: không tua lùi. Nhạc chạy trước hình thì đi chậm lại; chỉ tua TỚI khi trễ hơn 3 s.
export function rideMusic(M, LEN, {now = () => performance.now() / 1000, log = () => {}} = {}) {
  const X = .18; let cur = '', rate = 1, rT = -9, hand = 0, held = 0, startT = 0, tries = {roof: 0, city: 0};
  const cl = (x, a, b) => Math.max(a, Math.min(b, x)), len = LEN.roof;
  const play = k => { const e = M[k]; if (!e.paused || e.ended || now() < tries[k]) return; tries[k] = now() + .6; const p = e.play(); if (p && p.catch) p.catch(() => {}); };
  const seek = (k, t) => { try { M[k].currentTime = Math.max(0, t); } catch (e) {} };
  /** chuyến mới = nghe lại TỪ ĐẦU bản phối: trả cả hai đầu phát về giây 0 (thoát giữa chừng rồi vào lại, kể cả khi bài cũ còn đang nhỏ dần) */
  function reset() { cur = ''; rate = 1; rT = -9; hand = held = 0; tries = {roof: 0, city: 0}; for (const k in M) { const e = M[k]; e.volume = 0; if (!e.paused) e.pause(); e.playbackRate = 1; e._al = 0; if (e.currentTime > 0) seek(k, 0); } }
  /** s: 'roof' | 'city' | 'land' · t: giây của cảnh · wait: đang ở màn đen chờ người kia · V: âm lượng cuối (0..1) · tail: 1 → 0 khi nhường bài kết */
  function step(s, t, wait, V, dt) {
    if (s === 'land' || !(s in M)) { for (const k in M) { const e = M[k]; if (e.paused) continue; e.volume = Math.max(0, e.volume - dt * V / 1.6 - .0005); if (e.volume <= .002) { e.pause(); e.playbackRate = 1; } } return; }
    if (t < 0) return;
    if (V <= 0) { for (const k in M) if (!M[k].paused) M[k].pause(); if (cur) hand = 0; return; }
    if (s === 'roof' && cur === 'city' && !wait && t < len - 2) reset();      // quay lại đầu chuyến mà không qua stop()
    if (!cur) { cur = s; startT = now(); if (Math.abs(M[s].currentTime - t) > .1) seek(s, t); log('vào', s, t); }
    let e = M[cur];
    if (cur === 'roof') {
      const c = e.currentTime;
      if (c >= len - .6) M.city.preload = 'auto';
      if (c >= len || s === 'city' && c < len - 3 || e.ended) {      // tới mối nối (hoặc vào thẳng thành phố khi nhạc còn xa: chuyển mềm)
        const at = c >= len && !e.ended ? c - len : s === 'city' ? t : 0; seek('city', at); M.city.volume = 0; M.city.playbackRate = rate; tries.city = 0; cur = 'city'; hand = 1e-6; e = M.city; log('nối', at, t);
      }
    }
    if (!(held >= 1 && wait)) play(cur);
    if (hand) {      // city đã thật sự chạy rồi mới hạ roof → không có khoảng im khi đầu phát khởi động chậm
      if (!M.city.paused && M.city.readyState >= 3 && !M.city.seeking) hand = Math.min(1, hand + dt / X);
      const r = M.roof, off = r.currentTime - len - M.city.currentTime; if (hand < .02 && !r.paused && Math.abs(off) > .03 && off < 2.6 && off > -1) { if (!M.city._al) { M.city._al = 1; seek('city', r.currentTime - len + .02); } }
      M.city.volume = V * Math.sin(hand * Math.PI / 2); if (!r.paused) r.volume = V * Math.cos(hand * Math.PI / 2);
      if (hand >= 1) { hand = 0; M.city._al = 0; r.pause(); r.playbackRate = 1; }
    } else e.volume = V * cl((now() - startT) / .25, 0, 1);
    // bám cảnh: d > 0 = nhạc trễ. Đồng hồ chung = giây roof, hoặc len + giây city
    const T = s === 'roof' ? t : len + t, P = cur === 'roof' ? e.currentTime : len + e.currentTime, d = T - P;
    // máy tải quá lâu ở màn đen (nhạc đã đi trước > 8 s, không còn kéo khớp kịp trước cảnh ngôi sao): nhỏ dần rồi chờ, hình lên thì to dần lại từ đúng chỗ đó
    if (wait && cur === 'city' && !hand && e.currentTime > 8 || held && wait) { held = Math.min(1, held + dt / 2); e.volume = V * (1 - held) * (1 - held); if (held >= 1) e.pause(); return; } else if (held) { held = Math.max(0, held - dt / .8); e.volume = V * (1 - held); }
    if (!wait && !e.seeking && !hand) {
      if (d > 3 && s === cur && !e.ended) { seek(cur, t); log('tua tới', d); }
      else if (now() - rT > 1.2) { const a = Math.abs(d), hold = rate !== 1 && Math.sign(rate - 1) === Math.sign(d) && a > .06, w = a < .14 && !hold ? 1 : d > 0 ? (d > .8 ? 1.05 : 1.025) : (d < -2.5 ? .94 : d < -.8 ? .955 : .975); if (w !== rate) { rate = w; e.playbackRate = w; rT = now(); log('tốc độ', w, d); } }
    }
  }
  return {step, reset, get state() { return {cur, rate, hand}; }};
}
