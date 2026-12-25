// ===== NHẠC NỀN GAME (BGM) =====
// Sống ở trang VỎ (src/shell.js) → đổi map / nạp lại iframe game KHÔNG cắt nhạc. Game gọi window.__vyBgm('walk' | 'ptb' | 'off').
//   walk : MỖI LÚC CHỈ 1 BÀI WALKTHROUGH — vào game chọn ngẫu nhiên 1 bài, hết bài đổi sang bài khác (chuyển mượt 2 s, không lặp bài vừa nghe)
//   ptb  : PHOTOBOOTH (lặp) khi vào chế độ chụp ảnh — chuyển cảnh crossfade 1.8 s, mỗi lần vào nghe từ đầu bài; ra lại nghe tiếp đúng chỗ bài walk đang dở
//   end:<giây> : NHẠC KẾT chuyến xe Noel (assets/noel-audio/ride-end.m4a) — vào ở đoạn bay về, phát tiếp tới HẾT BÀI khi đã xuống xe / đổi map, rồi mới về danh sách walk
//   santa: SECRET SANTA (lặp, tự nối đuôi vào đầu bằng crossfade) từ lúc nhận nhiệm vụ tới lúc về lại game
//   ride / unride : khoá nhạc khi đang trên chuyến xe Noel (chuyến xe tự phát nhạc của nó)
//   off  : im (Workroom tập trung làm việc)
// Ưu tiên nhạc của người chơi: khi đang bật Lofi / nhạc YouTube → nhạc nền tự nhỏ về 0, tắt nhạc của mình thì nhạc nền lên lại.
// duck(k, s): nhạc lùi xuống khi có cuộc gọi / âm báo quan trọng. Âm lượng + bật/tắt lưu localStorage 'vyBgm'.
import {vurl} from './manifest.js';

const KEY = 'vyBgm';
const TRACKS = {walk: ['walk1', 'walk2', 'walk3', 'walk4'], ptb: ['photobooth'], santa: ['santa']};
const url = id => vurl('assets/bgm/' + id + '.m4a');
export const BGM_TITLES = {walk1: 'Tuyết Đầu Mùa', walk2: 'Khu Vườn Lấp Lánh', walk3: 'Đèn Lồng Bên Hiên', walk4: 'Chiều Đông Ấm Áp', photobooth: 'Khoảnh Khắc Lung Linh', santa: 'Secret Santa', ride_end: 'RIDING 2 (Maybe Final)'};

export function createBgm({userMusic = () => false} = {}) {
  let cfg = {vol: 0.45, on: true};
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) {}
  const save = () => { try { localStorage.setItem(KEY, JSON.stringify(cfg)); } catch (e) {} };
  let scene = null, unlocked = false, duckK = 1, lastWalk = null, raf = 0;
  const decks = {};     // scene → {el, gain (0..1 mục tiêu), cur (đang), id}
  const order = [], hist = [];     // hàng đợi bài walk đã xáo · bài đã nghe (nút lùi)
  const h = {}, emit = () => (h.change || []).forEach(f => { try { f(); } catch (e) {} });

  function el() { const a = new Audio(); a.preload = 'auto'; a.crossOrigin = 'anonymous'; a.volume = 0; return a; }
  function nextWalk() {
    if (!order.length) { const s = TRACKS.walk.slice().sort(() => Math.random() - 0.5); if (s[0] === lastWalk && s.length > 1) s.push(s.shift()); order.push(...s); }
    if (lastWalk) hist.push(lastWalk); if (hist.length > 8) hist.shift();
    lastWalk = order.shift(); setTimeout(emit, 0); return lastWalk;
  }
  function deck(name) {
    if (decks[name]) return decks[name];
    const d = decks[name] = {a: el(), b: el(), act: 'a', tgt: 0, cur: 0, xf: 0, xfDur: 2, id: null};
    for (const k of ['a', 'b']) d[k].addEventListener('ended', () => {
      if (name === 'ptb') { d[k].currentTime = 0; d[k].play().catch(() => {}); return; }
      if (d.act === k && !d.xf) { const o = k === 'a' ? 'b' : 'a', y = d[o]; y.src = url(name === 'walk' ? nextWalk() : TRACKS[name][0]); y.currentTime = 0; d.act = o; d.id = name === 'walk' ? lastWalk : TRACKS[name][0]; if (scene === name && unlocked) y.play().catch(() => {}); kick(); }   // hết bài mà chưa kịp chuyển mượt → đổi bài ngay
    });
    load(d, name === 'walk' ? nextWalk() : TRACKS[name][0], name === 'ptb');
    return d;
  }
  function load(d, id, loop) { const x = d[d.act]; x.src = url(id); x.loop = !!loop; d.id = id; }
  // walk: gần hết bài → bài kế trên đầu phát còn lại, crossfade
  function checkNext(d, name) {
    const x = d[d.act]; if (!x.duration || x.loop) return;
    if (!d.xf && x.duration - x.currentTime < d.xfDur) {
      const o = d.act === 'a' ? 'b' : 'a', y = d[o]; y.src = url(name === 'walk' ? nextWalk() : TRACKS[name][0]); if (name === 'walk') d.id = lastWalk; y.currentTime = 0; y.volume = 0;
      if (scene === name && unlocked) y.play().catch(() => {});
      d.xf = performance.now(); d.from = d.act; d.act = o;
    }
  }
  const level = () => (cfg.on ? cfg.vol : 0) * duckK * (userMusic() ? 0 : 1);
  let lastT = performance.now();
  function tick() {
    raf = 0; let busy = false; const now = performance.now(), dt = Math.min(0.25, (now - lastT) / 1000); lastT = now; if (endTick(dt)) busy = true;
    for (const name in decks) {
      const d = decks[name], want = scene === name ? 1 : 0;
      d.cur += (want - d.cur) * Math.min(1, dt * (want > d.cur ? (name === 'walk' ? 1.6 : 7) : 2.2)); if (Math.abs(want - d.cur) < 0.01) d.cur = want;   // vào ~1.8 s, ra ~1.3 s (theo thời gian, không theo FPS)
      let xa = 1, xb = 0;
      if (d.xf) { const u = Math.min(1, (now - d.xf) / (d.xfDur * 1000)); xa = Math.cos(u * Math.PI / 2); xb = Math.sin(u * Math.PI / 2); if (u >= 1) { const f = d[d.from]; f.pause(); f.removeAttribute('src'); f.load(); d.xf = 0; } else busy = true; }
      const L = level() * d.cur, act = d[d.act];
      if (d.xf) { d[d.from].volume = Math.min(1, L * xa); act.volume = Math.min(1, L * xb); } else act.volume = Math.min(1, L);
      if (d.cur > 0 || want) busy = true;
      if (d.cur === 0 && !want && !act.paused) { act.pause(); if (d.xf) d[d.from].pause(); }
      else if (want && !d.xf) { const lv = level(); if (lv === 0 && !act.paused) act.pause(); else if (lv > 0 && act.paused && unlocked && act.src) act.play().catch(() => {}); }   // tạm dừng (nút ⏸ / người chơi bật nhạc riêng) → dừng hẳn, bật lại nghe tiếp đúng chỗ
      if (name !== 'ptb') checkNext(d, name);
    }
    if (busy || userMusic() !== lastUM) { lastUM = userMusic(); raf = requestAnimationFrame(tick); }
  }
  let lastUM = false;
  const kick = () => { if (!raf) { if (performance.now() - lastT > 300) lastT = performance.now() - 16; raf = requestAnimationFrame(tick); } };
  setInterval(kick, 500);   // theo dõi nhạc của người chơi bật/tắt + nối bài (rẻ: 2 lần/giây)

  // đổi bài ngay (nút ⏭ / ⏮ trên trình nhạc): chuyển mượt 1.2 s
  function skip(dir) {
    if (E && E.on) { endStop(1, true); return; } if (scene !== 'walk') return; const d = deck('walk'); if (d.xf) return;
    let id; if (dir < 0 && hist.length) { if (lastWalk) order.unshift(lastWalk); id = lastWalk = hist.pop(); setTimeout(emit, 0); } else id = nextWalk();
    const o = d.act === 'a' ? 'b' : 'a', y = d[o]; y.src = url(id); d.id = id; y.currentTime = 0; y.volume = 0;
    if (unlocked) y.play().catch(() => {});
    d.xfDur = 1.2; d.xf = performance.now(); d.from = d.act; d.act = o; setTimeout(() => { d.xfDur = 2; }, 1400); kick();
  }
  // ---- nhạc kết: một đầu phát duy nhất, không nối. Trong lúc đang phát, lệnh 'walk' (đổi map, trả nhạc nền) được GIỮ LẠI tới khi hết bài; 'ptb' / 'off' / nút đổi bài thì nhường ngay
  let E = null;
  function endStart(t) {
    if (!E) { const x = el(); x.src = vurl('assets/noel-audio/ride-end.m4a'); E = {x, k: 0, on: true}; x.addEventListener('ended', () => endStop(0, true)); }
    E.on = true; const x = E.x; if (Number.isFinite(t)) { const d = t - x.currentTime; if (d > .7 || d < -5) { try { x.currentTime = t; } catch (e) {} } else x.playbackRate = d < -.12 ? .97 : 1; }   /* máy khựng → nhạc chạy trước hình: đi chậm lại 3 % cho khớp, không tua lùi (nghe lặp) */ if (scene) { scene = null; setTimeout(emit, 0); } if (unlocked && x.paused && level() > 0) x.play().catch(() => {}); kick();
  }
  function endStop(ms, walk) { const e = E; if (!e || !e.on) return; e.on = false; if (!ms) { e.x.pause(); e.x.removeAttribute('src'); e.x.load(); if (E === e) E = null; } if (walk) setScene('walk'); setTimeout(emit, 0); kick(); }
  function endTick(dt) { const e = E; if (!e) return false; e.k += ((e.on ? 1 : 0) - e.k) * Math.min(1, dt * (e.on ? 9 : 2.6)); const L = level(), x = e.x; x.volume = Math.max(0, Math.min(1, L * 1.25 * e.k)); if (!e.on) { if (e.k < .012) { x.pause(); x.removeAttribute('src'); x.load(); E = null; } } else if (L === 0 && !x.paused) x.pause(); else if (L > 0 && x.paused && unlocked && !x.ended) x.play().catch(() => {}); return true; }
  // ĐANG TRÊN XE NOEL: chuyến xe báo 'ride' mỗi giây → mọi lệnh đổi nhạc khác (đổi map, xong Secret Santa, hết bài kết…) chỉ được GHI NHỚ, xuống xe ('unride') mới áp. Mất tín hiệu 12 s (trang game bị đóng) → tự nhả khoá
  let rideT = 0, rideWant = null; const riding = () => rideT && performance.now() - rideT < 12000;
  setInterval(() => { if (rideT && !riding()) { rideT = 0; const w = rideWant; rideWant = null; setScene(w || 'walk'); } }, 2000);
  function setScene(s) {
    if (s === 'unride') { rideT = 0; rideWant = null; return; }
    if (s === 'ride') { rideT = performance.now(); if (E && E.on) endStop(1); if (scene) { scene = null; setTimeout(emit, 0); kick(); } return; }
    if (riding() && !/^end:/.test(s)) { rideWant = s; return; }
    if (/^end:/.test(s)) { if (rideT) rideT = performance.now(); return endStart(parseFloat(s.slice(4))); }
    if (E && E.on) { if (s === 'walk') return; endStop(1); }
    s = TRACKS[s] ? s : null; if (s === scene) return; scene = s; setTimeout(emit, 0);
    // Secret Santa / Photobooth: mỗi lần vào là nghe từ ĐẦU bản phối, kể cả khi vừa thoát ra và bài cũ còn đang nhỏ dần (chủ dự án, 25/12). Chỉ nhạc đi dạo mới nghe tiếp chỗ đang dở
    if ((s === 'santa' || s === 'ptb') && decks[s]) { const d = decks[s], x = d[d.act], o = d[d.act === 'a' ? 'b' : 'a']; o.volume = x.volume = 0; if (!o.paused) o.pause(); d.xf = 0; d.cur = 0; try { x.currentTime = 0; } catch (e) {} }
    if (s) { const d = deck(s), x = d[d.act], o = d[d.act === 'a' ? 'b' : 'a']; if (!d.xf && !o.paused) o.pause(); if (unlocked && x.paused) x.play().catch(() => {}); }
    kick();
  }
  function unlock() {
    if (unlocked) return; unlocked = true;
    if (scene) { const d = deck(scene), x = d[d.act]; x.play().catch(() => { unlocked = false; }); }
    setTimeout(() => deck('ptb'), 8000);   // tải sẵn nhạc photobooth (vào chế độ chụp là có nhạc ngay)
    kick();
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, unlock, {capture: true, passive: true}));
  try { if (navigator.userActivation && navigator.userActivation.hasBeenActive) setTimeout(unlock, 1400); } catch (e) {}   // vừa bấm Play ở đoạn mở đầu: nhạc game tự nối sau khi nhạc intro tắt dần
  document.addEventListener('visibilitychange', kick);

  return {
    get level() { return level(); },      // âm lượng đang áp dụng (0 khi tắt / người chơi bật nhạc riêng / đang gọi)
    scene: setScene, unlock, skip, h, on(ev, fn) { (h[ev] ||= []).push(fn); },
    // trình nhạc HUD: đang phát gì (khi người chơi không bật nhạc riêng)
    get info() { if (E && E.on) return {id: 'ride_end', title: BGM_TITLES.ride_end, sub: 'VIBE LAB · Chuyến xe Noel', playing: !!(cfg.on && unlocked), scene: 'end'}; const d = scene && decks[scene]; const id = d ? d.id : null; return {id, title: id ? BGM_TITLES[id] || id : '', sub: scene === 'ptb' ? 'VIBE LAB · Photobooth' : scene === 'santa' ? 'VIBE LAB · Secret Santa' : 'VIBE LAB · Nhạc nền game', playing: !!(cfg.on && scene && unlocked), scene}; },
    toggle() { cfg.on = !cfg.on; save(); kick(); emit(); return cfg.on; }, get cfg() { return cfg; }, get current() { return scene; }, get track() { const d = scene && decks[scene]; return d ? d.id : null; },
    get decks() { const o = {}; for (const n in decks) { const d = decks[n]; o[n] = {act: d.act, cur: +d.cur.toFixed(4), xf: !!d.xf, a: [(d.a.src || '').split('/').pop().split('?')[0], d.a.paused, +d.a.volume.toFixed(2)], b: [(d.b.src || '').split('/').pop().split('?')[0], d.b.paused, +d.b.volume.toFixed(2)]}; } return o; },
    get end() { return E ? {on: E.on, t: +E.x.currentTime.toFixed(2), paused: E.x.paused, vol: +E.x.volume.toFixed(3), dur: E.x.duration} : null; },
    get debug() { const d = scene && decks[scene], x = d && d[d.act]; return x ? {paused: x.paused, t: +x.currentTime.toFixed(1), vol: +x.volume.toFixed(3), ready: x.readyState} : null; },
    setVol(v) { cfg.vol = Math.max(0, Math.min(1, +v)); save(); kick(); },
    setOn(v) { cfg.on = !!v; save(); kick(); emit(); },
    duck(k = 0.35, sec = 0) { duckK = k; kick(); if (sec) setTimeout(() => { duckK = 1; kick(); }, sec * 1000); },
    unduck() { duckK = 1; kick(); },
  };
}
