// Điểm khởi động: cấu hình → (multiplayer) giữ slot BIN/VY → nạp asset của map + nhân vật của mình → dựng game → gắn mạng/chat/voice.
import {APP_VERSION, RELOAD_KEY} from './version.js';
import {CONFIG} from './config.js';
import * as Assets from './assets.js';
import {MAP_LIST, DEFAULT_MAP, isMap, mapOpen, mapAssets, extAsset, goToMap, prefetchMap, mapReplacedBy} from './maps.js';
import {FILES, vurl} from './manifest.js';
import {SFX} from './sfx.js';
import './ui/overlay.js';
import {MAP_CONFIGS} from './map-configs.js';
import {APP_NAME} from './version.js';
window.SFX = SFX; SFX.init();

const $ = id => document.getElementById(id);
let LB = (p, t) => { const b = $('lb'); if (b) b.style.width = Math.round(p) + '%'; const n = $('lpct'); if (n) n.textContent = Math.round(p) + '%'; if (t) $('lmsg').textContent = t; };
const fail = e => { console.error(e); $('lmsg').textContent = 'LỖI: ' + (e && e.message || e); $('lmsg').style.color = '#ff8080'; };
addEventListener('unhandledrejection', e => console.error('[unhandled]', e.reason));

// Trang vỏ (shell.js) giữ phiên/cuộc gọi/chat/nhạc; trang này (game) chạy trong iframe của vỏ. ?noshell = chạy gộp 1 trang như cũ (test).
const SH = (() => { try { return window.parent !== window && window.parent.VYSHELL || null; } catch (e) { return null; } })();
if (SH) {
  window.__vyShell = SH;
  window.__vyToast = m => window.__vlOverlay.toast(m);
  ['pointerdown', 'keydown', 'touchstart'].forEach(ev => addEventListener(ev, () => { try { SH.gesture(ev); } catch (e) {} }, true));
  addEventListener('pagehide', () => { try { SH.purge(window); } catch (e) {} });
}

// nhạc nền game (src/bgm.js) — vỏ giữ để đổi map không cắt; chạy 1 trang (?noshell) thì tự tạo
let _bgm = null;
window.__vyBgm = sc => { try {
  if (SH) { if (SH.bgm) SH.bgm.scene(sc); else SH._bgmWant = sc; return; }   // trong vỏ: CHỈ 1 bộ nhạc duy nhất (của vỏ) — vỏ chưa dựng xong thì gửi lại khi xong (không tự tạo bộ thứ 2 → không chồng bài)
  if (window.parent === window && !CONFIG.noshell) return;   // đây là trang VỎ: vỏ tự dựng bộ nhạc của nó (shell.js) — không tạo thêm
  if (_bgm) return _bgm.scene(sc);
  const w = window.__bgmWant = sc; if (window.__bgmLoading) return; window.__bgmLoading = 1;
  import('./bgm.js').then(m => { _bgm ||= m.createBgm({}); _bgm.scene(window.__bgmWant || w); });
} catch (e) {} };
window.__vyBgm('walk');
window.__vyBgmLevel = () => { const b = (SH && SH.bgm) || _bgm; return b ? b.level : 0; };   // nhạc riêng của chuyến xe Noel theo đúng thanh nhạc + nút tắt của người chơi
window.__vyDuck = k => { const b = (SH && SH.bgm) || _bgm; if (!b || !b.duck) return; if (k >= 1) b.unduck(); else b.duck(k); };   // thoại nhân vật: nhạc lùi nhẹ (không gọi khi đang có cuộc gọi)
setTimeout(() => { const B = () => (SH && SH.bgm) || _bgm, on = $('sBgmOn'), v = $('sBgm'); const b = B();
  if (on) { if (b) on.checked = b.cfg.on; on.addEventListener('change', () => { const x = B(); x && x.setOn(on.checked); }); }
  if (v) { if (b) v.value = b.cfg.vol; v.addEventListener('input', () => { const x = B(); x && x.setVol(v.value); }); } }, 0);
async function boot() {
  let sess = null, slot, mapId, gate = null;
  if (SH && SH.first) { const l0 = LB; LB = (p, t) => { l0(p, t); try { SH.LB(p, t); } catch (e) {} }; }
  // KHỞI ĐỘNG SỚM, SONG SONG với bước chọn nhân vật / kết nối phòng: đoán map + nhân vật (hash/localStorage) rồi tải & parse ngay GLB (engine JS đã được modulepreload trong index.html).
  // Đoán đúng (gần như luôn đúng ở lần vào sau) → tới bước 2 mọi thứ đã sẵn; đoán sai chỉ tốn một ít băng thông (asset có cache bền).
  {
    let gm = (location.hash.match(/map=(\w+)/) || [])[1] || localStorage.getItem('vyMap'); if (isMap(gm) && mapReplacedBy(gm)) gm = mapReplacedBy(gm); if (!mapOpen(gm)) gm = DEFAULT_MAP;
    const gc = (CONFIG.as === 'bin' || CONFIG.as === 'vy') ? CONFIG.as : (localStorage.getItem('vyChar') || '');
    const pre = [gm]; for (const id of pre) mapAssets(id).forEach(a => Assets.load(a).catch(() => {}));
    if (gc === 'bin' || gc === 'vy') Assets.load('char-' + gc).catch(() => {});
  }
  const {mountGate} = await import('./ui/mp-ui.js');
  gate = mountGate();
  const hide = () => { $('load').classList.add('out'); setTimeout(() => $('load').style.display = 'none', 750); };   // dùng cho màn lỗi/cổng: mờ đi ngay
  // vào game: ảnh loading tối dần về đen (.5s) → đen mờ dần để lộ game (.6s)
  const reveal = () => { const l = $('load'); l.classList.add('black'); setTimeout(() => { l.classList.add('out'); setTimeout(() => l.style.display = 'none', 450); }, 280); };

  // ---------- 1) nhân vật + phiên ----------
  // Lần đầu: màn CHỌN NHÂN VẬT (BIN / VY). Máy nhớ lựa chọn (localStorage 'vyChar') → các lần sau tự vào đúng nhân vật, không hỏi lại.
  // ?as=bin|vy ép nhân vật (dùng khi test), không lưu.
  if (SH) {
    sess = SH.sess; slot = SH.slot;
    mapId = (location.hash.match(/map=(\w+)/) || [])[1] || SH.mapId; if (isMap(mapId) && mapReplacedBy(mapId)) mapId = mapReplacedBy(mapId); if (!mapOpen(mapId)) mapId = DEFAULT_MAP;
  } else {
    const {connectStep} = await import('./boot-session.js');
    const r = await connectStep({gate, hide, LB}); if (!r) return;
    ({sess, slot, mapId} = r);
  }
  window.MAPID = mapId; window.LOCAL_SLOT = slot;
  document.title = APP_NAME + ' — ' + MAP_LIST[mapId].name; if (SH) SH.setTitle(document.title);

  // ---------- 2) nạp song song: engine (JS) + asset map + nhân vật của mình ----------
  LB(10, 'Đang tải bản đồ & nhân vật ' + slot.toUpperCase() + '...');
  const enginePromise = import('./game.js');   // KHÔNG import sớm: hud.js/game.js đọc LOCAL_SLOT/MAPID lúc nạp module (file đã được modulepreload nên vẫn nhanh)
  const {activeSeason, rooftopSeason} = await import('./season/calendar.js');
  const {houseLevel} = await import('./house.js');
  const SEASON = activeSeason(), seasonAsset = SEASON && Assets.hasAsset('season-' + SEASON) ? 'season-' + SEASON : null;   // mùa lễ: đồ trang trí (nếu đã có file)
  // phần đồ thêm season-<mùa>-<phần>.glb (vd. -house = tầng Nhà Giáng sinh trên sân thượng: chỉ nạp khi tầng đó bật ở cấp nhà hiện tại)
  const seasonParts = SEASON ? Object.keys(FILES).filter(k => k.startsWith('season-' + SEASON + '-') && Assets.hasAsset(k) && (!/-house$/.test(k) || rooftopSeason(houseLevel()))) : [];
  window.__season = SEASON;
  const ids = [...mapAssets(mapId), 'char-' + slot, ...(seasonAsset ? [seasonAsset] : []), ...seasonParts, ...(Assets.hasAsset('flora-hana') && !/[?&]nohana\b/.test(location.search) ? ['flora-hana', ...(Assets.hasAsset('ground-hana') ? ['ground-hana'] : [])] : [])];
  // đồ Giáng sinh ngoài vườn (nhà L2): tải song song với map; lỗi / thiếu file → bỏ qua, vườn vẫn chạy như cũ
  const XG = SEASON === 'christmas' && rooftopSeason(houseLevel()) && FILES && !/[?&]noxg\b/.test(location.search) ? import('./season/xgarden.js') : null;
  // đồ Noel: tải + giải nén NGAY song song với map (trước đây chờ dựng cảnh xong mới bắt đầu → đứng thêm vài giây)
  const kits = {}, kitOf = k => (kits[k] ||= XG.then(M => M.loadXGarden(null, k)).catch(e => { console.warn('[xgarden]', k, e); return null; }));
  if (XG) { kitOf('kit'); kitOf('house'); kitOf('park'); if (!/^(exterior|xmas)/.test(mapId)) kitOf('indoor'); }
  const TM = [], T00 = performance.now(); let tP = T00; const mark = n => { const t = performance.now(); TM.push([n, Math.round(t - tP)]); tP = t; };   // số giây từng bước, xem ở Cài đặt → Dữ liệu game
  const files = await Assets.loadGroup(ids, p => LB(10 + p * 60));
  const eng = await enginePromise;
  // cây cỏ HANA: dựng hình học lá + vật liệu một lần (src/hana.js) — lỗi thì giữ cây cỏ cũ
  let hanaKit = null;
  if (files['flora-hana']) { try { const {buildHanaKits} = await import('./hana.js'); hanaKit = await buildHanaKits(files['flora-hana'], files['ground-hana'] || null); try { const [{addTreeVariants}, {setTreeKits}] = await Promise.all([import('./tree-var.js'), import('./hana-ext.js')]); const T = await import('./tree-var.js'); T.relodLeaves(hanaKit.kits); setTreeKits(addTreeVariants(hanaKit.kits)); T.relodLeaves(hanaKit.kits); } catch (e) { console.warn('[tree-var]', e); } } catch (e) { console.warn('[hana]', e); } }
  mark('đọc map + nhân vật'); LB(75, 'Dựng cảnh...');
  await (await import('./bg-tick.js')).nextFrame();   // tab ẩn: không đứng chờ khung hình (trình duyệt dừng rAF)
  const EXT = extAsset(), mapKey = mapId === 'exterior' ? EXT : 'map-' + mapId;
  eng.init({hold: true, xgOn: !!XG, xgIndoor: !!XG && !/^(exterior|xmas)/.test(mapId), env: files[mapKey], ext: mapId !== 'exterior' ? files[EXT] || null : null, houseL2: EXT !== 'map-exterior', houseLv: 2, localGlb: files['char-' + slot], localSlot: slot, mapId, hana: hanaKit, season: SEASON ? {id: SEASON, garden: XG ? await XG.catch(() => null) : null, glb: seasonAsset ? files[seasonAsset] : null, glbs: [seasonAsset, ...seasonParts].filter(Boolean).map(k => files[k]).filter(Boolean), rooftop: rooftopSeason(houseLevel())} : null});
  const api = eng.api; mark('dựng cảnh');
  // Đồ Noel (24 MB) KHÔNG được giữ chân người chơi: chờ tối đa vài giây (có sẵn trong cache thì kịp ngay), chưa xong thì vào game trước, tải xong tự hiện.
  // Trước đây chờ vô thời hạn → mạng chậm / máy chủ bộ giải nén bị chặn là đứng mãi ở 75% (máy Vy, 25/12).
  if (XG) {
    const load = (M, k) => kitOf(k), opt = (p, n) => p.catch(e => { console.warn('[xgarden]', n, e); return null; }), t0 = performance.now(), soon = p => Promise.race([p, new Promise(r => setTimeout(r, Math.max(0, 5000 - (performance.now() - t0))))]);
    const safe = f => { try { f(); } catch (e) { console.warn('[xgarden] dựng', e); } };
    const jobs = opt(XG, 'mã').then(M => { if (!M) { if (api.xPots) safe(() => api.mountXIndoor(null, null)); return; }
      const a = api.xPots ? load(M, 'indoor').then(g => safe(() => api.mountXIndoor(M, g))) : null, b = Promise.all([load(M, 'kit'), load(M, 'house'), load(M, 'park')]).then(([g, h, k]) => { if (g) safe(() => api.mountXGarden(M, g, h, k)); }); return Promise.all([a, b]); });
    let done = false; jobs.then(() => { done = true; }); LB(80, 'Trang trí Noel...'); await soon(jobs); if (!done) console.warn('[xgarden] chưa tải xong sau 5 s → vào game trước, đồ Noel hiện sau');
  }
  mark('đồ Noel'); LB(84, 'Chuẩn bị hình ảnh...');
  // làm từng mẻ, thanh tiến độ nhích theo việc thật. Quá 40 s (máy rất yếu) thì vào luôn, phần còn lại card làm khi nhìn tới
  { let live = true, wd = 0; const T = {'ảnh': 'Chuẩn bị hình ảnh...', shader: 'Chuẩn bị ánh sáng & chất liệu...', 'vẽ nháp': 'Hoàn thiện cảnh...'};
    try { const D = await Promise.race([api.warm((k, w) => { if (live) LB(84 + k * 15, T[w]); }, () => live), new Promise(r => { wd = setTimeout(() => r(null), 40000); })]); if (D) for (const [k, n] of [['anh', 'ảnh lên card'], ['shader', 'shader'], ['nhap', 'vẽ nháp']]) TM.push([n, Math.round(D[k])]); else TM.push(['chưa xong sau 40 s', 40000]); } catch (e) { console.warn('warm', e); }
    live = false; clearTimeout(wd); tP = performance.now(); }
  if (CONFIG.perf) window.VY.Perf.toggle(true);

  // ---------- 3) chuyển map (có fade + loading; ĐỘC LẬP từng người, không kéo người kia theo) ----------
  window.__prefetchMap = prefetchMap;
  window.__switchMap = async m => {
    if (isMap(m) && mapReplacedBy(m)) m = mapReplacedBy(m);   // mùa lễ: Vườn kính → Nhà Giáng sinh
    if (!isMap(m) || m === mapId) return;
    if (!mapOpen(m)) { try { window.__vyToast && window.__vyToast(MAP_LIST[m].name + ' chỉ mở trong mùa lễ'); } catch (e) {} return; }
    prefetchMap(m);
    goToMap(m);        // chỉ mình đổi map; người kia ở lại map của họ
  };

  // ---------- 4) mạng ----------
  if (sess) {
    const {bindSync} = await import('./net/sync.js');
    const {Chat} = await import('./net/chat.js');
    const {Voice} = await import('./net/voice.js');
    const {mountMpUi, toast} = await import('./ui/mp-ui.js');
    const other = slot === 'bin' ? 'vy' : 'bin';
    const loadChar = async s => { const g = await Assets.load('char-' + s); Assets.retain('char-' + s); return g; };
    bindSync(sess, api, loadChar);
    let peerMap = null;
    sess.on('msg', m => { if (m.k === 's' && m.mp) peerMap = m.mp; });
    api.envOut = o => sess.send({k: 'env', ...o});
    sess.on('peer', ({present}) => { if (!present) return; });
    // Mỗi người có thể ở map KHÁC nhau. Mỗi snapshot kèm map của người gửi: khác map thì ẩn nhân vật kia (toạ độ map khác sẽ làm họ "đứng giữa không trung"),
    // cùng map thì hiện. (sync.js bỏ qua mọi lệnh/vị trí của đối phương khi khác map.)
    sess.on('msg', m => {
      if (m.k !== 's' || !m.mp || !isMap(m.mp) || !api.setRemoteVisible) return;
      api.setRemoteVisible(m.mp === mapId);
    });
    sess.on('version', v => toast(v.mismatch ? `⚠️ Hai máy đang chạy bản game khác nhau — bấm ${RELOAD_KEY} (tải lại) để chơi đồng bộ` : `Đối phương đang chạy bản game khác — nếu thấy lạ, bấm ${RELOAD_KEY}`));
    const chat = SH ? SH.chat : new Chat(sess), voice = SH ? SH.voice : new Voice(sess);
    const ui = mountMpUi({sess, chat, voice});
    try { const {mountCallRing} = await import('./ui/call-ring.js'); mountCallRing({voice, sess, toast, other}); } catch (e) { console.warn('call-ring', e); }
    try { const {mountChatNotify} = await import('./ui/chat-notify.js'); mountChatNotify({chat, openChat: ui.setOpen}); } catch (e) { console.warn('chat-notify', e); }
    if (!SH) chat.start().catch(e => console.warn('chat', e));
    window.VYNET = {sess, chat, voice, api};
    // miệng nhân vật nhép theo tiếng nói trong cuộc gọi (máy mình: mic của mình; nhân vật kia: tiếng của họ)
    api.meTalk = () => !!(voice.active && voice.micOn && !voice.muted && voice.speaking);
    api.peerTalk = () => !!(voice.active && voice.peerVoice && voice.peerSpeaking);
    // tải nền byte của nhân vật kia (HTTP cache) để lúc họ vào không bị khựng
    setTimeout(() => { const f = FILES['char-' + other]; if (f) fetch(`assets/${f.file}?v=${f.v}`, {priority: 'low'}).then(r => r.arrayBuffer()).catch(() => {}); }, 4000);
    if (!SH) {     // có vỏ thì cuộc gọi sống ở vỏ — đổi map không đụng tới
      addEventListener('pagehide', () => { try { voice.leave('reload'); } catch (e) {} });
      voice.resume().catch(e => console.warn('call resume', e));
      addEventListener('pageshow', e => { if (e.persisted) voice.resume().catch(() => {}); });     // sau F5: tự vào lại cuộc gọi nếu trước đó đang gọi
    }
    $('mpLeave') && ($('mpLeave').onclick = async () => { await sess.leave(); (window.top || window).location.reload(); });

    // ---------- 4b) tiến trình người chơi (ví, XP, cấp, Hộp quà, thành tựu, phiên tập trung) — chỉ bản tài khoản ----------
    if (sess.account) {
      try {
        const {Progress} = await import('./net/progress.js');
        const prog = new Progress(sess.sb, sess); window.VYPROG = prog;
        await prog.refresh();
        const {mountProgressUi} = await import('./ui/progress-ui.js');
        const pui = mountProgressUi({prog, toast, sess}); window.__openProgress = pui.open;
        sess.on('msg', m => { if (m.k === 'eco') prog.refresh(); });
        sess.on('peer', ({present}) => { if (present) prog.refresh(); });
        $('sAcc') && ($('sAcc').textContent = (sess.user && sess.user.email) || '');
        const day = () => { const d = new Date(); return d.getFullYear() + '-' + (d.getMonth() + 1) + '-' + d.getDate(); };
        // vào map => sự kiện (máy chủ tự áp giới hạn: về nhà lần đầu, dạo vườn 1 lần/ngày…)
        const mapEv = {living: 'enter_house', house: 'enter_house', exterior: 'visit_garden', vy: 'enter_studio', bin: 'enter_studio', studio: 'enter_studio'}[mapId];
        if (mapEv) prog.report(mapEv, {map: mapId}, mapEv + ':' + day());
        // ngủ: game phát lệnh 'sleep' qua api.emit (cùng lệnh đồng bộ cho người kia)
        const emit0 = api.emit;
        api.emit = (t, a) => {
          if (t === 'sleep') prog.report('sleep', {}, 'sleep:' + Math.floor(Date.now() / 60000));
          if (t === 'sit') prog.report('sit', {}, 'sit:' + Math.floor(Date.now() / 120000));
          return emit0 ? emit0(t, a) : undefined;
        };
        // nhiệm vụ, túi đồ & kho nhà, hướng dẫn người mới (hạng mục 04 + 05)
        try { const {mountQuestsUi} = await import('./ui/quests-ui.js'); window.__vyQuests = mountQuestsUi({prog, toast, api, mapId}); }
        catch (e) { console.warn('[quests]', e); }
        // nội thất đặt thêm trong nhà (model Kenney CC0, assets/furniture/) — lỗi ở đây không ảnh hưởng game
        import('./build/furniture.js').then(m => m.mountFurniture({prog, sess, api, mapId, slot, toast})).then(f => { if (f) window.__vyFurn = f; }).catch(e => console.warn('[furn]', e));
        // chat
        if (SH) chat.on('sent', () => prog.report('chat_sent', {}, 'chat:' + Date.now()));
        else { const send0 = chat.send.bind(chat); chat.send = async (...args) => { const r = await send0(...args); if (r && r.ok !== false) prog.report('chat_sent', {}, 'chat:' + Date.now()); return r; }; }
        // gọi cho nhau (mỗi cuộc gọi tính 1 lần; máy chủ giới hạn theo ngày)
        let inCall = false;
        voice.on && voice.on('state', st => { const on = !!(st && st.active && st.peerVoice && (st.phase === 'connected' || st.phase === 'weak')); if (on && !inCall) prog.report('call_together', {}, 'call:' + Math.floor(Date.now() / 1800000)); inCall = on; });
        // ở cạnh nhau: cùng online + cùng map, cộng dồn mỗi 10 phút
        // (có trang vỏ: bộ đếm sống ở vỏ nên đổi phòng không làm mất số phút đã cộng; vẫn chỉ tính khi ở CÙNG một map)
        const TG = SH ? (SH.together ||= {n: 0}) : {n: 0};
        setInterval(() => { if (document.hidden || !sess.peer || peerMap !== mapId) return; if (++TG.n % 10 === 0) prog.report('together_10min', {map: mapId}, 'tg:' + Math.floor(Date.now() / 600000)); }, 60000);
        // "Việc hôm nay" đồng bộ giữa các máy
        const T = window.__vyTasks;
        if (T && prog.me) {
          const srv = prog.me.player.tasks || [], loc = T.get();
          if (srv.length) T.set(srv); else if (loc.length) prog.save({tasks: loc}).catch(e => console.warn('tasks', e));
          let tm = null; T.onChange = list => { clearTimeout(tm); tm = setTimeout(() => prog.save({tasks: list}).catch(e => console.warn('tasks', e)), 800); };
        }
      } catch (e) { console.warn('[progress]', e); }
    }
    // ---------- 4c) thông báo hệ thống (góc màn hình) khi đang ở tab khác ----------
    try { const {mountSysNotify} = await import('./ui/sysnotify.js'); mountSysNotify({chat, voice, sess, prog: window.VYPROG || null, other, openChat: ui.setOpen, toast}); }
    catch (e) { console.warn('[sysnotify]', e); }
  }
  // ---------- 4d) rạp chung (TV phòng khách): xem phim cùng nhau ----------
  try {
    if (api.hasTV && api.hasTV()) {
      const {mountCinema} = await import('./cinema/cinema.js');
      const {toast} = await import('./ui/mp-ui.js');
      const N = window.VYNET || {};
      api.cinema = mountCinema({api, sess, voice: N.voice || null, slot, other: slot === 'bin' ? 'vy' : 'bin', toast, music: SH ? {ytm: SH.ytm, Lofi: SH.Lofi} : null});
    }
  } catch (e) { console.warn('[cinema]', e); }
  // ---------- 5) tính năng cắm thêm (minigame…): lỗi 1 tính năng không ảnh hưởng game ----------
  try {
    const {createFeatureHost} = await import('./features/host.js'), {FEATURES} = await import('./features/registry.js');
    const {toast} = await import('./ui/mp-ui.js');
    const host = createFeatureHost({sess, api, slot, other: slot === 'bin' ? 'vy' : 'bin', mapId, toast});
    window.VYFEATURES = host;
    FEATURES.forEach(load => load().then(m => host.register(m.default)).catch(e => console.warn('[features] không nạp được', e)));
  } catch (e) { console.warn('[features]', e); }
  // ---------- 5b) "hộp đen": ghi lại tình trạng mỗi giây để biết vì sao lâu lâu web bị đứng ----------
  try {
    const BK = 'vyf:blackbox', prev = JSON.parse(localStorage.getItem(BK) || 'null');
    if (prev && prev.run && Date.now() - prev.ts < 3600e3) {   // lần trước kết thúc mà không qua 'pagehide' → bị đứng/chết tab
      window.__lastCrash = prev; console.warn('[blackbox] lần trước có thể bị đứng', prev);
      import('./ui/mp-ui.js').then(m => setTimeout(() => m.toast('⚠️ Lần trước web bị đứng — đã ghi lại thông tin để chẩn đoán (' + (prev.map || '') + ', khung hình dài nhất ' + prev.maxFrameMs + ' ms)'), 2500)).catch(() => {});
    }
    let maxFrame = 0, lastT = performance.now(), frames = 0;
    const raf = now => { const d = now - lastT; lastT = now; frames++; if (d > maxFrame) maxFrame = d; requestAnimationFrame(raf); }; requestAnimationFrame(raf);
    const V = () => window.VY, snap = () => { const v = V(), r = v && v.renderer, inf = r && r.info, m = performance.memory;
      return {run: 1, ts: Date.now(), ver: APP_VERSION, map: mapId, slot, maxFrameMs: Math.round(maxFrame), fps: frames,
        geo: inf && inf.memory.geometries, tex: inf && inf.memory.textures, calls: inf && inf.render.calls, tris: inf && inf.render.triangles,
        heapMB: m ? Math.round(m.usedJSHeapSize / 1048576) : null, scene: v && v.scene ? v.scene.children.length : null,
        hs: window.__hide && window.__hide.state && window.__hide.state(), hp: window.__potato && window.__potato.state && window.__potato.state(),
        mode: v && v.local && v.local.P && v.local.P.mode, wx: v && v.WC && v.WC.type, vis: document.visibilityState}; };
    // Worker canh luồng chính: không nhận được nhịp > 5 s (khi tab đang hiện) → ghi vào IndexedDB "bị treo lúc nào + trạng thái cuối"; nhịp trở lại thì ghi thêm treo bao lâu. (Worker vẫn sống khi luồng chính kẹt vòng lặp.)
    let wd = null;
    try {
      const src = `let last=Date.now(),snap=null,hid=false,hung=0,db=null;
const open=()=>new Promise(r=>{try{const q=indexedDB.open('vyf-bb',1);q.onupgradeneeded=()=>q.result.createObjectStore('k');q.onsuccess=()=>r(q.result);q.onerror=()=>r(null)}catch(e){r(null)}});
const put=async(k,v)=>{db=db||await open();if(!db)return;try{db.transaction('k','readwrite').objectStore('k').put(v,k)}catch(e){}};
onmessage=e=>{const m=e.data;if(m.beat){last=Date.now();snap=m.snap;hid=!!m.hid;if(hung){put('hang',{at:hung,lenMs:Date.now()-hung,recovered:1,snap:snap});hung=0}}};
setInterval(()=>{if(hid)return;const age=Date.now()-last;if(age>5000&&!hung){hung=last;put('hang',{at:hung,lenMs:age,recovered:0,snap:snap})}else if(hung&&age>5000){put('hang',{at:hung,lenMs:Date.now()-hung,recovered:0,snap:snap})}},1000);`;
      wd = new Worker(URL.createObjectURL(new Blob([src], {type: 'text/javascript'})));
      const q = indexedDB.open('vyf-bb', 1); q.onupgradeneeded = () => q.result.createObjectStore('k');
      q.onsuccess = () => { try { const g = q.result.transaction('k').objectStore('k').get('hang'); g.onsuccess = () => { const h = g.result; if (h && Date.now() - h.at < 7 * 86400e3) { window.__lastHang = h; console.warn('[watchdog] lần trước luồng chính bị treo', h);
        if (h.lenMs > 8000) import('./ui/mp-ui.js').then(m => setTimeout(() => m.toast('⚠️ Lần trước web bị treo ' + Math.round(h.lenMs / 1000) + ' s' + (h.recovered ? '' : ' (không tự hết)') + ' — đã ghi lại để chẩn đoán'), 3500)).catch(() => {});
        try { const w = q.result.transaction('k', 'readwrite').objectStore('k'); w.delete('hang'); } catch (e) {} } }; } catch (e) {} };
    } catch (e) { console.warn('[watchdog]', e); }
    // đối phương im lặng > 8 s trong khi vẫn "có mặt": máy họ có thể đang đứng
    let peerLast = Date.now(), peerWarn = 0;
    if (sess) sess.on('msg', m => { if (m.k === 's') { peerLast = Date.now(); peerWarn = 0; } });
    setInterval(() => { try { if (!sess || !sess.peer || document.hidden) return; const age = Date.now() - peerLast; window.__peerQuiet = age;
      if (age > 8000 && !peerWarn) { peerWarn = 1; import('./ui/mp-ui.js').then(m => m.toast('⚠️ ' + (slot === 'bin' ? 'Vy' : 'Bin') + ' không gửi tín hiệu hơn 8 s — máy họ có thể đang đứng/mất mạng. Nhờ họ tải lại trang (F5).')).catch(() => {}); } } catch (e) {} }, 2000);
    setInterval(() => { try { const o = snap(); maxFrame = 0; frames = 0; localStorage.setItem(BK, JSON.stringify(o)); if (wd) wd.postMessage({beat: 1, snap: o, hid: document.hidden}); } catch (e) {} }, 1000);
    addEventListener('pagehide', () => { try { const o = snap(); o.run = 0; localStorage.setItem(BK, JSON.stringify(o)); } catch (e) {} });
  } catch (e) { console.warn('[blackbox]', e); }
  mark('kết nối'); LB(99, 'Vào game...'); api.release();   // chỉ bắt đầu vẽ khi mọi thứ đã gắn xong: không vẽ thừa hàng chục khung sau màn loading
  { const {nextFrame} = await import('./bg-tick.js'); await nextFrame(); await nextFrame(); }   // khung thật đầu tiên vẽ xong phía sau màn loading rồi mới mở ra
  mark('khung đầu'); try { localStorage.setItem('vlLoadLog', JSON.stringify({map: mapId, at: Date.now(), ms: Math.round(performance.now() - T00), tm: TM})); } catch (e) {} $('sLoadLog') && ($('sLoadLog').textContent = window.__loadLog()); console.log('[load] ' + mapId + ' ' + TM.map(x => x.join(' ')).join(' · '));
  LB(100, 'Xong!');
  try { window.__vlBg && window.__vlBg.release(); SH && window.parent.__vlBg && window.parent.__vlBg.release(); } catch (e) {}   // tải xong: nhả khoá chống đóng băng tab
  // UI Review Mode (preview + ?review=1): bảng F8 cho designer / QA — không bao giờ nạp ở bản thường
  if (CONFIG.review) import('./review/panel.js').then(m => m.mountReview({api, sess, slot, mapId, SH})).catch(e => console.warn('[review]', e));
  if (SH && SH.first) { $('load').style.display = 'none'; setTimeout(() => SH.reveal(), 60); } else setTimeout(reveal, 60);
  // tải nền sẵn map mà cửa/cổng của map này dẫn tới (HTTP cache) → lúc bấm chuyển map chỉ còn dựng cảnh, vào nhanh
  setTimeout(() => { const t = (MAP_CONFIGS[mapId] || {}).doorTo; if (t) prefetchMap(t); }, 1200);
}
window.__loadLog = () => { try { const j = JSON.parse(localStorage.getItem('vlLoadLog')); return j ? 'Lần vào gần nhất ' + (j.ms / 1000).toFixed(1) + ' giây: ' + j.tm.map(([n, t]) => n + ' ' + (t / 1000).toFixed(1)).join(', ') : ''; } catch (e) { return ''; } };
const IN = window.__intro;   // logo + intro (src/ui/intro/boot.js): game khởi động khi người chơi bấm Play; trong lúc xem chỉ tải trước dữ liệu
if (!SH && window.parent === window && !CONFIG.noshell) { if (IN) { const sh = import('./shell.js');   /* có dữ liệu mới → tải ngay trong mở đầu, tải xong nút Play mới hiện */
    sh.then(m => { if (m.packWanted() && m.knownUser()) IN.lock(true); return IN.idle.then(() => { const P = m.packEarly(), f = () => IN.pack && IN.pack(P.state, P.text()); P.on(f); const st = P.start && m.packWanted() && m.knownUser() ? P.start().then(f) : null; f(); return st; }); }).catch(() => IN.lock(false)); } Promise.resolve(IN && IN.done).then(() => import('./shell.js')).then(m => m.bootShell()).catch(fail); }
else boot().catch(e => { fail(e); try { SH && SH.fail(String(e && e.message || e)); } catch (x) {} });
