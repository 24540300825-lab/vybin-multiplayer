/* Màn loading Giáng sinh (giấy cắt). Script thường, chạy ngay khi #load có mặt: chọn poster, mở sân khấu trong Worker để không khựng khi game parse GLB / biên dịch shader.
   Chỉ đổi phần HÌNH của #load. Tiến độ (#lb #lpct #lmsg), lỗi, reveal() vẫn do main.js / shell.js điều khiển như cũ. Ngoài mùa Noel → ảnh loading cũ. */
(function () {
  var L = document.getElementById('load'), I = document.getElementById('lbg'), R = document.documentElement, OLD = 'assets/ui/loading.v1.webp', DIR = 'assets/ui/loading/', V = 'v1', TH = 'noel', N = 'vlLoadRoom';
  function season() { var f = null; try { var m = (function () { try { return top.location.search } catch (e) { return location.search } })().match(/[?&]season=(\w+)/) || location.search.match(/[?&]season=(\w+)/); f = m ? m[1] : localStorage.getItem('vySeason') } catch (e) {}
    if (f) return f === 'christmas'; var d = new Date(Date.now() + 7 * 3600e3).toISOString().slice(5, 10); return d >= '12-01' || d <= '01-06' }   // giờ Việt Nam, như src/season/calendar.js
  if (!season()) { I.src = OLD; return }
  // bản màu: '' = sepia gốc · 'teal' · 'noel'. Xem thử bằng ?lt=teal / ?lt=noel ; chốt bản nào thì ghi vào TH ở trên
  try { var q = (function () { try { return top.location.search } catch (e) { return location.search } })().match(/[?&]lt=(teal|noel|sepia)/); if (q) TH = q[1] === 'sepia' ? '' : q[1] } catch (e) {}
  if (TH) { R.dataset.lt = TH; V = TH + '.' + V }
  R.classList.add('xload');
  // lần tải đầu: trang vỏ đang che bằng màn loading của nó → trang game bên trong không mở thêm sân khấu thứ hai
  try { if (parent !== window && parent.VYSHELL && parent.VYSHELL.first) { I.src = DIR + 'poster.' + V + '.webp'; return } } catch (e) {}
  var idx = 0; try { idx = +sessionStorage.getItem(N) || 0 } catch (e) {}
  // KHÔNG hiện ảnh tĩnh trước (nhìn như bị đứng hình): nền màu + chữ, rồi cảnh hiện dần khi Bin & Vy đã đang chạy. Ảnh tĩnh chỉ dùng khi lỗi / người dùng tắt chuyển động.
  var still = matchMedia('(prefers-reduced-motion: reduce)').matches; if (still) { I.src = DIR + 'poster.' + V + '.webp'; return }
  var cur = null;
  function save(i) { try { sessionStorage.setItem(N, i) } catch (e) {} idx = i }
  var intro = R.classList.contains('vlintro');
  function open(prep) {   // prep: dựng sẵn trong lúc chiếu mở đầu, chưa chạy
    if (cur) { if (!prep && cur.go) { cur.go(); cur.go = null } return } var c = document.createElement('canvas'), s = cur = {c: c, w: null, off: null}; c.id = 'lcv'; c.setAttribute('aria-hidden', 'true'); I.after(c);
    var base = new URL(DIR, document.baseURI).href, size = function () { return {w: innerWidth, h: innerHeight, dpr: devicePixelRatio || 1} };
    var live = function () { if (cur === s) c.classList.add('live') }, bad = function (e) { console.warn('[loading]', e); if (cur === s) { close(); if (!I.getAttribute('src')) I.src = DIR + 'poster.' + V + '.webp'; cur = {dead: 1} } };
    var url = new URL('src/ui/loading/', document.baseURI).href;
    if (c.transferControlToOffscreen && window.Worker) {
      var w = s.w = new Worker(url + 'worker.js?v=2', {type: 'module'}), o = c.transferControlToOffscreen(); w.onerror = bad;
      w.onmessage = function (e) { var m = e.data; if (m.k === 'live') live(); else if (m.k === 'room') save(m.i); else if (m.k === 'err') bad(m.e); else if (m.k === 'stat') window.__loadStat = m };
      w.postMessage({k: 'init', c: o, base: base, start: idx, theme: TH, s: size(), hold: !!prep, fade: intro ? 0 : .5}, [o]); if (prep) s.go = function () { w.postMessage({k: 'go'}) }; s.size = function () { w.postMessage({k: 'size', s: size()}) }; s.stop = function () { w.postMessage({k: 'stop'}); setTimeout(function () { w.terminate() }, 250) };
    } else import(url + 'core.js?v=2').then(function (M) { return M.createStage(c, base, {start: idx, theme: TH, canvasOf: function (a, b) { var k = document.createElement('canvas'); k.width = a; k.height = b; return k }}) }).then(function (st) {
      if (cur !== s) return st.dispose(); var on = 1, t0 = 0, z = size(), k = idx; st.resize(z.w, z.h, z.dpr); s.size = function () { z = size(); st.resize(z.w, z.h, z.dpr) }; s.stop = function () { on = 0; st.dispose() };
      requestAnimationFrame(function f(t) { if (!on) return; st.step(t0 ? (t - t0) / 1000 : 0); t0 = t; st.draw(); live(); if (st.index !== k) save(k = st.index); requestAnimationFrame(f) }) }).catch(bad);
    s.on = function () { s.size && s.size() }; addEventListener('resize', s.on);
  }
  function close() { if (!cur) return; var s = cur; cur = null; if (s.dead) return; removeEventListener('resize', s.on); s.stop && s.stop(); s.c.remove() }
  // mở khi #load hiện, đóng + giải phóng khi reveal() đã giấu nó (kể cả khi game sẵn sàng giữa cảnh / giữa lúc chuyển phòng)
  function sync() { if (R.classList.contains('vlintro')) return; if (L.style.display === 'none') close(); else if (!L.classList.contains('out')) open() }
  new MutationObserver(sync).observe(L, {attributes: true, attributeFilter: ['style', 'class']}); addEventListener('pagehide', close); if (intro && window.__intro && document.createElement('canvas').transferControlToOffscreen) __intro.idle.then(function () { if (R.classList.contains('vlintro')) open(true) }); document.addEventListener('vlintro:done', sync); sync();   // đang chiếu mở đầu: chờ xong mới chạy sân khấu
})();
