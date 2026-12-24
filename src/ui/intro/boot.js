/* MỞ ĐẦU: logo NO. 14 STUDIO → intro VIBE LAB Santa Edition → (bấm Click to Play) → màn loading → game.
   Script thường, chạy ngay đầu <body>, chỉ ở trang ngoài cùng. main.js chờ window.__intro.done rồi mới khởi động game (không tranh máy với phim);
   __intro.idle = phim đã chạy êm → tải trước dữ liệu game vào cache mạng.
   Chiếu 1 lần cho mỗi tab (F5, đổi nhân vật, quay về từ đăng nhập Google thì không chiếu lại). ?intro=1 ép chiếu · ?nointro tắt.
   Trình duyệt cấm tự phát tiếng khi người chơi chưa bấm gì → phim vẫn chạy, có nút bật tiếng; cú bấm đầu tiên chỉ bật tiếng.
   Bấm lúc đang chiếu = sang cảnh kế (mốc do chủ dự án chốt: khung 72 · 222 · 300 · 408); sau khung 408 không bỏ qua được.
   Lỗi / mạng đứng ở bất cứ bước nào → bỏ qua bước đó, không bao giờ chặn đường vào game. */
(function () {
  var R = document.documentElement, q = location.search, force = /[?&]intro=1\b/.test(q), KEY = 'vlIntro', go = !force ? false : true;
  try { if (window.parent !== window) go = false; else if (!force) go = !/[?&](nointro|test|mock|solo|noshell|g)\b/.test(q) && !sessionStorage.getItem(KEY) } catch (e) { go = force }
  if (!go) return;
  try { sessionStorage.setItem(KEY, '1') } catch (e) {}
  var D = document, DIR = 'assets/ui/intro/', FPS = 30, MARKS = [72, 222, 300, 408].map(function (f) { return f / FPS }), HOLD = 28.2, END = HOLD + 500 / FPS, BTN = 18.9;
  var okDone, okIdle, I = window.__intro = {done: new Promise(function (r) { okDone = r }), idle: new Promise(function (r) { okIdle = r }), step: 'logo'};
  R.classList.add('vlintro');
  var root = D.createElement('div'); root.id = 'vlIntro'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-label', 'Mở đầu VIBE LAB');
  root.innerHTML = '<div class="vi-st"><video class="vi-a" playsinline preload="auto" disablepictureinpicture></video><video class="vi-m" playsinline muted preload="auto" disablepictureinpicture></video><video class="vi-h" playsinline muted loop preload="none" disablepictureinpicture></video></div><i class="vi-k"></i>' +
    '<button type="button" class="vi-p" tabindex="-1">Click to Play</button><button type="button" class="vi-s"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9.5v5h3.5L12 18.5v-13L7.5 9.5H4z" fill="currentColor"/><path d="M16 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/></svg>Bấm để bật tiếng</button>';
  D.body.appendChild(root);
  var $ = function (s) { return root.querySelector(s) }, A = $('.vi-a'), M = $('.vi-m'), H = $('.vi-h'), K = $('.vi-k'), P = $('.vi-p'), S = $('.vi-s');
  /* AV1 10 bit nhẹ hơn khoảng 5 lần cùng chất lượng; máy không giải mã được thì dùng H.264 */
  function src(v, n) { v.innerHTML = '<source src="' + DIR + n + '.av1.v1.mp4" type=\'video/mp4; codecs="av01.0.08M.10"\'><source src="' + DIR + n + '.v1.mp4" type="video/mp4">' }
  A.src = DIR + 'logo.v1.mp4'; src(M, 'intro'); src(H, 'hold');

  /* ---------- tiếng intro: Web Audio để đoạn chờ lặp khít từng mẫu ---------- */
  var AC = null, buf = null, G = null, node = null, at0 = 0, off0 = 0, sound = false;
  try { AC = new (window.AudioContext || window.webkitAudioContext)(); G = AC.createGain(); G.connect(AC.destination);
    fetch(DIR + 'intro.v1.m4a').then(function (r) { if (!r.ok) throw r.status; return r.arrayBuffer() }).then(function (b) { return AC.decodeAudioData(b) }).then(function (b) { buf = b; sync(true) }).catch(function (e) { console.warn('[intro] tiếng', e) }) } catch (e) {}
  function vt() { return I.step === 'hold' ? HOLD + H.currentTime : M.currentTime }
  function apos() { var t = off0 + AC.currentTime - at0; return t < END ? t : HOLD + (t - HOLD) % (END - HOLD) }
  function hush(s) { if (!node) return; var n = node; node = null; try { n.g.gain.setTargetAtTime(0, AC.currentTime, s || .02); n.stop(AC.currentTime + (s || .02) * 6) } catch (e) {} }
  function sync(hard) { if (!buf || !sound || AC.state !== 'running' || (I.step !== 'main' && I.step !== 'hold') || (M.paused && H.paused)) return;
    var t = vt(); if (node && !hard && (I.step === 'hold' || Math.abs(apos() - t) < .12)) return; hush();
    var n = AC.createBufferSource(); n.buffer = buf; n.loop = true; n.loopStart = HOLD; n.loopEnd = Math.min(END, buf.duration); n.g = AC.createGain(); n.g.gain.value = 0; n.g.gain.setTargetAtTime(1, AC.currentTime, .012); n.connect(n.g); n.g.connect(G); n.start(0, t); at0 = AC.currentTime; off0 = t; node = n }
  function soundOn() { if (sound) return; sound = true; A.muted = false; root.classList.remove('mute'); if (AC) AC.resume().then(function () { sync(true) }).catch(function () {}) }

  /* ---------- trình tự ---------- */
  var dead = false, wd = 0, last = -1, still = 0;
  function black(on) { K.classList.toggle('on', on) }
  function play(v) { var p = v.play(); return p && p.then ? p : Promise.resolve() }
  function logo() {
    play(A).then(soundOn, function (e) { if (e && e.name !== 'NotAllowedError') throw e; root.classList.add('mute'); A.muted = true; return play(A) }).then(function () { black(false); M.load() }).catch(function () { if (!D.hidden) main() });
    A.onended = main; A.onerror = main }
  function main() { if (I.step !== 'logo' || dead) return; I.step = 'cut'; black(true);
    setTimeout(function () { if (dead) return; A.pause(); A.classList.add('off'); I.step = 'main'; last = -1; still = 0; M.onerror = null; play(M).then(function () { black(false); sync(true); setTimeout(okIdle, 2500) }).catch(function () { finish() }) }, 420) }
  function hold() { if (I.step !== 'main' || dead) return; show(); I.step = 'hold';
    var on = function () { H.classList.add('on') }; play(H).then(function () { H.requestVideoFrameCallback ? H.requestVideoFrameCallback(on) : setTimeout(on, 60) }).catch(function () {}) }   /* hỏng đoạn lặp: đứng yên ở khung cuối, nút vẫn bấm được */
  M.onended = hold; M.addEventListener('waiting', function () { hush() }); M.addEventListener('playing', function () { sync(true) }); M.addEventListener('seeked', function () { sync(true) });
  function show() { if (I.play) return; I.play = true; root.classList.add('ready'); P.tabIndex = 0; try { P.focus({preventScroll: true}) } catch (e) {} place() }
  function finish() { if (dead) return; dead = true; I.step = 'done'; clearInterval(wd); okIdle(); root.classList.add('out');
    if (AC) { try { G.gain.setTargetAtTime(0, AC.currentTime, .28) } catch (e) {} }
    R.classList.remove('vlintro'); D.dispatchEvent(new Event('vlintro:done')); okDone();
    setTimeout(function () { hush(); [A, M, H].forEach(function (v) { v.pause(); v.removeAttribute('src'); v.innerHTML = ''; v.load() }); root.remove(); if (AC) AC.close().catch(function () {}); off() }, 1500) }
  /* cứ .25 s: nạp trước đoạn chờ, hiện nút, canh phim đứng */
  wd = setInterval(function () { if (D.hidden) { still = 0; return }
    var v = I.step === 'logo' ? A : M;
    if (I.step === 'main') { if (M.currentTime > 9 && H.preload !== 'auto') { H.preload = 'auto'; H.load() } if (M.currentTime >= BTN) show(); sync(false) }
    if (I.step === 'logo' || I.step === 'main') { if (v.currentTime === last) { if ((still += .25) > 9) { still = 0; I.step === 'logo' ? main() : finish() } } else { last = v.currentTime; still = 0 } } }, 250);

  /* ---------- bấm / phím ---------- */
  function act() {
    if (dead) return; if (!sound) return soundOn();
    if (I.play) return finish();
    if (I.step === 'logo') return main();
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
