// CHẠY TIẾP KHI TAB ẨN (chuyển tab / thu nhỏ / cửa sổ bị che kín). Script thường, nạp TRƯỚC mọi thứ, ở cả trang vỏ lẫn khung game.
// Vì sao cần: tab ẩn thì trình duyệt dừng hẳn requestAnimationFrame và bóp setTimeout / setInterval xuống 1 lần/giây, sau 5 phút còn 1 lần/PHÚT
// → bước nào chờ "khung hình kế" hay chuỗi hẹn giờ là đứng ở đúng mốc đó.
// Cách làm: khi ẩn, một Web Worker (đồng hồ không bị bóp) gõ nhịp 10 lần/giây; mỗi nhịp chạy các callback rAF đang chờ + các hẹn giờ đã tới hạn.
// Khi tab đang hiện: không có worker chạy, mọi thứ đi đúng đường gốc của trình duyệt (chỉ thêm 1 lần ghi/xoá Map cho mỗi lời gọi).
// KHÔNG vẽ 3D khi ẩn: vòng vẽ của game / photobooth tự kiểm document.hidden.
(function () {
  if (window.__vlBg) return;
  var MS = 100, W = null, on = false, D = document;
  var nRaf = window.requestAnimationFrame.bind(window), nCaf = window.cancelAnimationFrame.bind(window);
  var nST = window.setTimeout.bind(window), nCT = window.clearTimeout.bind(window), nSI = window.setInterval.bind(window), nCI = window.clearInterval.bind(window);
  var rafs = new Map(), tms = new Map(), subs = new Set();
  function safe(f, a) { try { f.apply(window, a); } catch (e) { if (window.reportError) reportError(e); else console.error(e); } }

  window.requestAnimationFrame = function (f) {
    var id = nRaf(function (t) { if (rafs.delete(id)) f(t); }); rafs.set(id, f); return id;
  };
  window.cancelAnimationFrame = function (id) { rafs.delete(id); nCaf(id); };
  window.setTimeout = function (f, ms) {
    if (typeof f !== 'function') return nST.apply(null, arguments);
    var a = Array.prototype.slice.call(arguments, 2), id = nST(function () { if (tms.delete(id)) f.apply(window, a); }, ms);
    tms.set(id, {f: f, a: a, at: performance.now() + (+ms || 0), iv: 0}); return id;
  };
  window.setInterval = function (f, ms) {
    if (typeof f !== 'function') return nSI.apply(null, arguments);
    var a = Array.prototype.slice.call(arguments, 2), iv = Math.max(4, +ms || 0), o, id = nSI(function () { if (!tms.has(id)) return;
      if (on && performance.now() < o.at - 2) return;   // nhịp nền vừa chạy hộ rồi → không chạy đúp
      o.at = performance.now() + iv; f.apply(window, a); }, ms);
    tms.set(id, o = {f: f, a: a, at: performance.now() + iv, iv: iv}); return id;
  };
  window.clearTimeout = window.clearInterval = function (id) { tms.delete(id); nCT(id); nCI(id); };

  function beat() {
    if (!on) return;
    var now = performance.now(), due = [], q = Array.from(rafs);
    rafs.clear();                                                      // callback đăng ký lại trong lúc chạy → để dành nhịp sau
    q.forEach(function (e) { nCaf(e[0]); safe(e[1], [now]); });
    tms.forEach(function (o, id) { if (o.at <= now) due.push([id, o]); });
    due.sort(function (x, y) { return x[1].at - y[1].at; }).forEach(function (e) { var id = e[0], o = e[1]; if (tms.get(id) !== o) return;
      if (o.iv) o.at = now + o.iv; else { tms.delete(id); nCT(id); } safe(o.f, o.a); });
    subs.forEach(function (s) { if (now - s.t >= s.ms - 5) { s.t = now; safe(s.f, []); } });
    if (on && W) W.postMessage(MS);                                    // xin nhịp kế SAU khi xong việc → bận lâu cũng không dồn nhịp
  }
  function sync() {
    var h = D.hidden; if (h === on) return; on = h;
    if (!h) { if (W) W.postMessage(0); return; }
    if (!W) try {
      W = new Worker(URL.createObjectURL(new Blob(['let t=0;onmessage=e=>{clearTimeout(t);if(e.data>0)t=setTimeout(()=>postMessage(0),e.data)}'], {type: 'text/javascript'})));
      W.onmessage = beat;
    } catch (e) { W = null; }
    if (W) W.postMessage(1); 
  }
  D.addEventListener('visibilitychange', sync, true); sync();

  // Đang tải: giữ một Web Lock để trình duyệt không "đóng băng" tab nền (tiết kiệm pin / bộ nhớ). Tải xong thì nhả ngay.
  var free = null, held = false;
  function release() { held = false; if (free) { free(); free = null; } }
  function hold() { if (held || !navigator.locks) return; held = true;
    try { navigator.locks.request('vl-load-' + Math.random().toString(36).slice(2), function () { return held ? new Promise(function (r) { free = r; }) : null; }).catch(function () {}); } catch (e) {}
    nST(release, 600000); }
  hold();
  window.__vlBg = {hold: hold, release: release,
    add: function (f, ms) { var s = {f: f, ms: ms || MS, t: 0}; subs.add(s); return function () { subs.delete(s); }; },
    get state() { return {on: on, raf: rafs.size, timers: tms.size}; }};
})();
