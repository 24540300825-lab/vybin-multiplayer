/* MỞ ĐẦU: logo NO. 14 STUDIO → intro VIBE LAB Santa Edition → (bấm Click to Play) → màn loading → game.
   Script thường, chạy ngay đầu <body>, chỉ ở trang ngoài cùng. main.js chờ window.__intro.done rồi mới khởi động game (không tranh máy với phim);
   __intro.idle = phim đã chạy êm → tải trước dữ liệu game vào cache mạng.
   Chiếu 1 lần cho mỗi tab (F5, đổi nhân vật, quay về từ đăng nhập Google thì không chiếu lại). ?intro=1 ép chiếu · ?nointro tắt.
   Trình duyệt cấm tự phát tiếng khi người chơi chưa bấm gì → phim vẫn chạy, có nút bật tiếng; cú bấm đầu tiên chỉ bật tiếng.
   Bấm lúc đang chiếu = sang cảnh kế (mốc do chủ dự án chốt: khung 72 · 222 · 300 · 408 của bản gốc 30 fps); sau mốc cuối không bỏ qua được.
   Phim được tải TRỌN vào bộ nhớ trong lúc chiếu logo rồi mới phát → không khựng vì mạng. Bản web khử nhiễu của chủ dự án, chép nguyên luồng hình; chỉ đổi giờ hiện khung ở 16 s đầu (24 fps gốc đóng trong 30 fps, lặp 1/5 khung → giật).
   Lỗi / mạng đứng ở bất cứ bước nào → bỏ qua bước đó, không bao giờ chặn đường vào game. */
(function () {
  var R = document.documentElement, q = location.search, force = /[?&]intro=1\b/.test(q), KEY = 'vlIntro', go = !force ? false : true;
  try { if (window.parent !== window) go = false; else if (!force) go = !/[?&](nointro|test|mock|solo|noshell|g)\b/.test(q) && !sessionStorage.getItem(KEY) } catch (e) { go = force }
  if (!go) return;
  try { sessionStorage.setItem(KEY, '1') } catch (e) {}
  var D = document, DIR = 'assets/ui/intro/', FPS = 30, MARKS = [2.375, 7.375, 10, 13.5834], HOLD = 28.2, END = HOLD + 500 / FPS, BTN = 18.9;
  var okDone, okIdle, I = window.__intro = {done: new Promise(function (r) { okDone = r }), idle: new Promise(function (r) { okIdle = r }), step: 'logo'};
  R.classList.add('vlintro');
  var root = D.createElement('div'); root.id = 'vlIntro'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Mở đầu VIBE LAB');
  root.innerHTML = '<div class="vi-st"><video class="vi-a" playsinline preload="auto" disablepictureinpicture></video><video class="vi-m" playsinline muted preload="auto" disablepictureinpicture></video><video class="vi-h" playsinline muted loop preload="auto" disablepictureinpicture></video></div><i class="vi-k"></i><i class="vi-g"></i><i class="vi-f"></i>' +
    '<button type="button" class="vi-p" tabindex="-1"><kbd>Enter</kbd><span>Click to Play</span></button><button type="button" class="vi-s"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M11 4.7a.7.7 0 0 0-1.2-.5L6.4 7.6A1.4 1.4 0 0 1 5.4 8H3a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h2.4a1.4 1.4 0 0 1 1 .4l3.4 3.4a.7.7 0 0 0 1.2-.5zM22 9l-6 6M16 9l6 6"/></svg>Bấm để bật tiếng</button><span class="vi-w" role="status"></span><span class="vi-d"><b></b><i><u></u></i></span>';
  D.body.appendChild(root);
  var $ = function (s) { return root.querySelector(s) }, A = $('.vi-a'), M = $('.vi-m'), H = $('.vi-h'), K = $('.vi-k'), P = $('.vi-p'), S = $('.vi-s'), W = $('.vi-w');
  /* AV1 10 bit nhẹ hơn cùng chất lượng; máy không giải mã được thì dùng H.264 */
  var av1 = !!M.canPlayType('video/mp4; codecs="av01.0.08M.10"'), urls = [], pct = 0;
  function file(n, h264) { return DIR + n + (av1 && !h264 ? '.av1' : '') + (n === 'intro' ? '.v3.mp4' : '.v2.mp4') }
  function pull(v, n, h264, prog) {   /* tải trọn → blob; sẵn sàng khi giải mã được khung đầu */
    var u = file(n, h264);
    return fetch(u).then(function (r) { if (!r.ok || !r.body) throw r.status; var tot = +r.headers.get('content-length') || 0, got = 0, parts = [], rd = r.body.getReader();
      return rd.read().then(function step(x) { if (x.done) return new Blob(parts, {type: 'video/mp4'}); parts.push(x.value); got += x.value.length; if (prog && tot) prog(got / tot); return rd.read().then(step) }) })
      .then(function (b) { var o = URL.createObjectURL(b); urls.push(o); return o }, function () { return u })
      .then(function (o) { return new Promise(function (ok, no) { v.oncanplaythrough = ok; v.onerror = function () { no(v.error) }; v.src = o; v.load() }) })
      .catch(function (e) { if (av1 && !h264) return pull(v, n, true, prog); throw e }) }
  /* gói dữ liệu game: có dữ liệu mới thì tải NGAY ở đây, xong mới hiện nút Play (chủ dự án, 25/12). Mạng đứng / lỗi / máy hết chỗ → nhả nút, màn loading lo tiếp, không nhốt người chơi */
  var locked = false, want = false, lockT = 0;
  I.lock = function (on) { locked = !!on; if (on) { clearTimeout(lockT); lockT = setTimeout(function () { if (!I.seen) I.lock(false) }, 45000) } else { clearTimeout(lockT); if (want) show() } };   /* 45 s mà bộ tải chưa khởi động được: nhả */
  I.pack = function (s, t) { if (dead) return; I.seen = true; var d = $('.vi-d'), stuck = s.state === 'fail' || s.state === 'quota' || s.state === 'off' || s.still > 12000, on = s.state === 'run' || s.state === 'fail';
    if (on) root.classList.add('got'); d.classList.toggle('on', on || (s.state === 'done' && d.classList.contains('on')));
    if (on) d.firstChild.textContent = (locked && !stuck ? 'Có dữ liệu mới. ' : '') + t; else if (s.state === 'done') d.firstChild.textContent = 'Đã tải xong dữ liệu'; d.querySelector('u').style.transform = 'scaleX(' + (s.got / s.total) + ')';
    if (s.state === 'done' || stuck) I.lock(false) };
  A.src = DIR + 'logo.v1.mp4';
  var ready = pull(M, 'intro', false, function (k) { pct = k; if (I.step === 'wait') W.textContent = 'Đang tải đoạn mở đầu ' + Math.round(k * 100) + '%' }), okMain = false, okHold = false;
  ready.then(function () { okMain = true; return pull(H, 'hold') }).then(function () { okHold = true; idle() }).catch(function (e) { console.warn('[intro] phim', e); idle() });
  function idle() { if (I.step === 'main' || I.step === 'hold') setTimeout(okIdle, 600); else setTimeout(idle, 500) }   /* chỉ tải dữ liệu game khi phim đã nằm trọn trong máy và đang chiếu */

  /* ---------- tiếng intro: Web Audio để đoạn chờ lặp khít từng mẫu ---------- */
  var AC = null, buf = null, G = null, node = null, at0 = 0, off0 = 0, sound = false, off3 = 0;
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); G = AC.createGain(); G.connect(AC.destination);
    fetch(DIR + 'intro.v1.m4a').then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer() }).then(function (b) { return AC.decodeAudioData(b) }).then(function (b) { buf = b; sync(true) }).catch(function (e) { console.warn('[intro] tiếng', e) }) } catch (e) {}
  function vt() { return I.step === 'hold' ? HOLD + H.currentTime : M.currentTime }
  function apos() { var t = off0 + AC.currentTime - at0; return t < END ? t : HOLD + (t - HOLD) % (END - HOLD) }
  function hush(s) { if (!node) return; var n = node; node = null; try { n.g.gain.setTargetAtTime(0, AC.currentTime, s || .02); n.stop(AC.currentTime + (s || .02) * 6) } catch (e) {} }
  function sync(hard) { if (!buf || !sound || AC.state !== 'running' || (I.step !== 'main' && I.step !== 'hold') || (M.paused && H.paused)) return;
    var t = vt(); if (node && !hard) { if (I.step === 'hold' || Math.abs(apos() - t) < .18) { off3 = 0; return } if (++off3 < 4) return } off3 = 0; hush();
    var n = AC.createBufferSource(); n.buffer = buf; n.loop = true; n.loopStart = HOLD; n.loopEnd = Math.min(END, buf.duration); n.g = AC.createGain(); n.g.gain.value = 0; n.g.gain.setTargetAtTime(1, AC.currentTime, .012); n.connect(n.g); n.g.connect(G); n.start(0, t); at0 = AC.currentTime; off0 = t; node = n }
  function soundOn() { if (sound) return; sound = true; A.muted = false; root.classList.remove('mute'); if (AC) AC.resume().then(function () { sync(true) }).catch(function () {}) }

  /* ---------- trình tự ---------- */
  var dead = false, wd = 0, last = -1, lastP = -1, still = 0;
  function black(on) { K.classList.toggle('on', on) }
  function play(v) { var p = v.play(); return p && p.then ? p : Promise.resolve() }
  function logo() {
    play(A).then(soundOn, function (e) { if (e && e.name !== 'NotAllowedError') throw e; root.classList.add('mute'); A.muted = true; return play(A) }).then(function () { black(false) }).catch(function () { if (!D.hidden) main() });
    A.onended = main; A.onerror = main }
  function main() { if (I.step !== 'logo' || dead) return; I.step = 'wait'; black(true); setTimeout(function () { if (I.step === 'wait' && !dead) root.classList.add('wait') }, 900);
    Promise.all([ready, new Promise(function (r) { setTimeout(r, 420) })]).then(function () { if (dead) return; root.classList.remove('wait'); A.pause(); A.classList.add('off'); I.step = 'main'; last = -1; still = 0;
      return play(M).then(function () { black(false); sync(true) }) }).catch(function () { finish() }) }
  function hold() { if (I.step !== 'main' || dead) return; I.step = 'hold'; show();
    var on = function () { H.classList.add('on') }; play(H).then(function () { H.requestVideoFrameCallback ? H.requestVideoFrameCallback(on) : setTimeout(on, 60) }).catch(function () {}) }   /* hỏng đoạn lặp: đứng yên ở khung cuối, nút vẫn bấm được */
  M.onended = hold; M.addEventListener('seeked', function () { sync(true) });
  function show() { want = true; if (I.play || locked) return; I.play = true; root.classList.add('ready'); P.tabIndex = 0; place() }
  /* Bấm Play: ánh sáng dâng lên từ logo → trắng hẳn → chờ Bin & Vy ĐANG CHẠY trên màn loading → trắng tan dần. Không chồng mờ hai hình lên nhau ở bất kỳ lúc nào. */
  function finish() { if (dead) return; dead = true; var glow = I.step === 'main' || I.step === 'hold'; I.step = 'done'; clearInterval(wd); okIdle(); root.classList.remove('wait', 'mute'); root.classList.add('go');
    R.classList.remove('vlintro'); D.dispatchEvent(new Event('vlintro:done'));   /* sân khấu loading khởi động ngay phía sau màn trắng */
    if (AC) { try { G.gain.setTargetAtTime(0, AC.currentTime + .25, .3) } catch (e) {} }
    var st = $('.vi-st'), g = $('.vi-g'), f = $('.vi-f'), T = glow ? 1150 : 500, an = function (el, k, o) { o.fill = 'forwards'; return el.animate(k, o) };
    if (glow) { an(st, [{filter: 'brightness(1)'}, {filter: 'brightness(1.35)', offset: .4}, {filter: 'brightness(2.6)'}], {duration: T, easing: 'cubic-bezier(.45,0,.75,.6)'});
      an(g, [{opacity: 0, transform: 'scale(.35)'}, {opacity: .85, transform: 'scale(.8)', offset: .5}, {opacity: 1, transform: 'scale(1.9)'}], {duration: T, easing: 'cubic-bezier(.4,0,.6,1)'}) }
    an(f, [{opacity: 0}, {opacity: 1}], {duration: glow ? 750 : T, delay: glow ? T - 750 : 0, easing: 'cubic-bezier(.5,0,.4,1)'});
    setTimeout(function () { st.remove(); g.remove(); hush(); urls.forEach(function (u) { URL.revokeObjectURL(u) });
      var t0 = performance.now(); (function wait() { var c = D.getElementById('lcv'), run = c && c.classList.contains('live'), t = performance.now() - t0;
        if ((run && t > 350) || t > 4500 || (!c && t > 900)) { root.style.pointerEvents = 'none'; root.style.background = 'none'; K.remove(); fade(f, 1300, function () { root.remove(); if (AC) AC.close().catch(function () {}); off(); okDone() }) }   /* trắng tan HẾT rồi mới cho game nạp: game dồn việc cho card đồ hoạ đúng lúc này thì đoạn tan bị nuốt, nhìn như cắt cảnh */
        else setTimeout(wait, 40) })() }, T + 60) }
  /* tan theo từng khung thật: khung nào trễ cũng chỉ tính tối đa 34 ms → máy khựng thì tan chậm lại, không bao giờ nhảy cóc. Tab ẩn / quá 6 s: kết thúc luôn, không giữ đường vào game */
  function fade(el, ms, cb) { var k = 0, p = 0, end = false, s0 = performance.now(), fin = function () { if (end) return; end = true; clearInterval(g); cb() }; el.getAnimations().forEach(function (a) { a.cancel() }); el.style.opacity = 1; el.style.willChange = 'opacity';
    var g = setInterval(function () { if (D.hidden || performance.now() - s0 > 6000) fin() }, 300);
    requestAnimationFrame(function f(t) { if (end) return; if (p) k = Math.min(1, k + Math.min(34, t - p) / ms); p = t; el.style.opacity = 1 - k * k * (3 - 2 * k); if (k < 1) requestAnimationFrame(f); else fin() }) }
  /* cứ .25 s: nạp trước đoạn chờ, hiện nút, canh phim đứng */
  wd = setInterval(function () { if (D.hidden) { still = 0; return }
    var v = I.step === 'logo' ? A : M;
    if (I.step === 'main') { if (M.currentTime >= BTN) show(); sync(false) }
    if (I.step === 'wait') { if (pct === lastP) { if ((still += .25) > 12) finish() } else { lastP = pct; still = 0 } }
    if (I.step === 'logo' || I.step === 'main') { if (v.currentTime === last) { if ((still += .25) > 9) { still = 0; I.step === 'logo' ? main() : finish() } } else { last = v.currentTime; still = 0 } } }, 250);

  /* ---------- bấm / phím ---------- */
  function act() {
    if (dead) return; if (!sound) return soundOn();
    if (I.play) return finish();
    if (I.step === 'logo') return main();
    if (I.step === 'wait') { if (root.classList.contains('wait')) finish(); return }
    if (I.step === 'main') { var t = M.currentTime; for (var i = 0; i < MARKS.length; i++) if (t < MARKS[i] - .15) { M.currentTime = MARKS[i] + .002; return } } }
  function key(e) { if (e.repeat || e.ctrlKey || e.metaKey || e.altKey || !/^(Enter| |Escape)$/.test(e.key)) return; e.preventDefault(); e.stopPropagation(); act() }
  root.addEventListener('click', act); addEventListener('keydown', key, true);
  function vis() { if (dead) return; var h = D.hidden; if (h) { [A, M, H].forEach(function (v) { v.pause() }); hush() } else if (I.step === 'logo') logo(); else if (I.step === 'main') play(M).catch(function () {}); else if (I.step === 'hold') play(H).then(function () { sync(true) }).catch(function () {}) }
  D.addEventListener('visibilitychange', vis);
  /* nút nằm dưới logo trong khung hình 16:9 phủ kín màn hình */
  function place() { var w = innerWidth, h = innerHeight, sh = Math.max(h, w * 9 / 16); P.style.top = Math.min((h - sh) / 2 + sh * .912, h - 34 - h * .02) + 'px' }
  addEventListener('resize', place); place();
  function off() { removeEventListener('resize', place); removeEventListener('keydown', key, true); D.removeEventListener('visibilitychange', vis) }
  if (!D.hidden) logo();
})();
