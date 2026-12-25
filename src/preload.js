// GÓI DỮ LIỆU GAME: ai cũng tải trọn ở màn mở đầu / loading rồi mới vào chơi (chủ dự án, 25/12). Tải xong thì mọi phòng, chuyến tuần lộc, Secret Santa đọc thẳng từ máy.
// Kho 'vl-data' (Cache Storage, xin trình duyệt giữ lâu dài), sw.js trả file từ kho. Lần sau: so danh sách, chỉ tải file mới / đổi → thường là vào thẳng. Đóng giữa chừng → lần sau tải tiếp phần còn lại.
// Không bao giờ nhốt người chơi: mạng đứng / lỗi / máy hết chỗ / quá lâu → hiện nút vào luôn, phần còn lại tải phía sau. Chạy ở trang vỏ nên đổi phòng không bị đứt.
import {LIST} from './preload-list.js';
import {vurl} from './manifest.js';
const KEY = 'vlPreload', CACHE = 'vl-data', MB = n => Math.round(n / 1048576), put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
let one = null;
export const getPreload = () => (one ||= createPreload());
export function createPreload() {
  const ok = 'caches' in window && window.isSecureContext, base = document.baseURI.split('#')[0].replace(/[^/]*(\?.*)?$/, ''), want = LIST.map(([k, n]) => ({u: new URL(k.startsWith('vl/') ? 'assets/' + k : vurl('assets/' + k), base).href, n})), total = want.reduce((a, e) => a + e.n, 0);
  const S = {state: 'idle', got: 0, total, base: 0, left: 0, fail: 0, bps: 0, eta: null, still: 0};   // state: idle · scan · run · done · fail · quota · off
  const live_ = new Set(); let sw = true, run = null, stop = false, wide = 6, el = null, mini = true; const subs = new Set(), tell = () => subs.forEach(f => { try { f(S); } catch (e) {} });
  const scan = async () => { const c = await caches.open(sw ? CACHE : CACHE + '-http'), have = new Set((await c.keys()).map(r => r.url)), need = want.filter(e => !have.has(e.u)), W = new Set(want.map(e => e.u)); for (const u of have) if (!W.has(u)) await c.delete(u); return {c, need}; };
  // trình duyệt chặn service worker → vẫn tải vào bộ nhớ đệm thường (assets/ giữ 1 năm), kho chỉ ghi dấu file nào đã tải
  const reg = async () => { try { await navigator.serviceWorker.register('sw.js', {scope: './'}); sw = true; await Promise.race([navigator.serviceWorker.ready, new Promise(r => setTimeout(r, 2500))]); } catch (e) { sw = false; console.warn('[preload] không có service worker → dùng bộ nhớ đệm thường', e); } };
  let hist = [], wd = 0; const meter = () => { const n = performance.now(); hist.push([n, S.got]); while (hist.length > 2 && n - hist[0][0] > 8000) hist.shift(); const [t0, g0] = hist[0]; S.bps = n - t0 > 900 ? Math.max(0, (S.got - g0) / (n - t0) * 1000) : 0; S.eta = S.bps > 2e4 ? (total - S.got) / S.bps : null; const l = hist.findLast ? hist.findLast(h => h[1] < S.got - 2e4) : null; S.still = l ? n - l[0] : S.still + 500; if (S.bps > 0 && hist.length > 2 && hist[hist.length - 1][1] > hist[hist.length - 2][1]) S.still = 0; tell(); };
  async function pull(e, c) {
    for (let k = 0; k < 5 && !stop; k++) { const ac = new AbortController(); live_.add(ac); let tm = 0, part = 0; const live = () => { clearTimeout(tm); tm = setTimeout(() => ac.abort(), 20000); };   // 20 giây không nhận được gì → tải lại file đó
      try { live(); const r = await fetch(e.u, {priority: 'low', signal: ac.signal, headers: {'x-pack': '1'}}); if (!r.ok || !r.body) throw Error(r.status); const rd = r.body.getReader(), L = []; for (;;) { const {done, value} = await rd.read(); if (done) break; live(); L.push(value); part += value.length; S.got += value.length; } if (part !== e.n) throw Error('thiếu ' + part + '/' + e.n);
        await c.put(e.u, new Response(sw ? new Blob(L) : null, {headers: {'content-type': r.headers.get('content-type') || 'application/octet-stream', ...(sw ? {'content-length': String(part)} : {})}})); return true; }
      catch (x) { S.got -= part; if (x && x.name === 'QuotaExceededError') { stop = true; S.state = 'quota'; return false; } if (!stop) await new Promise(r => setTimeout(r, Math.min(8000, 800 * 2 ** k))); } finally { clearTimeout(tm); live_.delete(ac); } }
    return false;
  }
  /** bắt đầu / tải tiếp. Gọi bao nhiêu lần cũng chỉ có một lượt tải chạy */
  function start() {
    if (!ok) { S.state = 'off'; return Promise.resolve(S); } if (run) return run; stop = false; S.fail = 0; S.still = 0; S.state = 'scan'; hist = [];
    return run = (async () => {
      try { await reg(); try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {}); } catch (e) {} const {c, need} = await scan(); S.left = need.length; S.got = S.base = total - need.reduce((a, e) => a + e.n, 0);
        if (need.length) { S.state = 'run'; put(KEY, 'on'); clearInterval(wd); wd = setInterval(meter, 500); const q = need.slice(), lane = async i => { while (q.length && !stop) { if (i >= wide) { await new Promise(r => setTimeout(r, 400)); continue; } const e = q.shift(); if (await pull(e, c)) S.left--; else if (!stop) S.fail++; } }; await Promise.all([0, 1, 2, 3, 4, 5].map(lane)); }
        if (S.state !== 'quota') { S.state = S.fail ? 'fail' : 'done'; if (!S.fail) put(KEY, 'done'); }
      } catch (e) { console.warn('[preload]', e); S.state = 'fail'; S.fail = S.fail || 1; }
      clearInterval(wd); run = null; tell(); return S; })();
  }
  addEventListener('online', () => { if (S.state === 'fail' && !run) start(); });   // có mạng lại → tự tải tiếp
  /** dòng chữ cho màn mở đầu / loading */
  const text = () => { const m = `${MB(S.got)}/${MB(total)} MB`; if (S.state === 'fail') return `Mạng chập chờn, còn thiếu ${S.fail} file`; if (S.state === 'quota') return 'Máy không đủ chỗ trống để lưu gói dữ liệu'; if (S.state !== 'run') return ''; const s = S.eta; return `Đang tải gói dữ liệu ${m}` + (S.still > 12000 ? ' · mạng đang đứng' : s == null ? '' : s < 50 ? ' · còn dưới 1 phút' : ` · còn khoảng ${Math.max(1, Math.round(s / 60))} phút`); };
  /** CỔNG: xong mới cho vào. ui = {lb(phần trăm, chữ), offer(nhãn, [[chữ, việc]…]) , clear()} */
  function gate(ui) {
    if (!ok) return Promise.resolve('off'); start(); const t0 = performance.now();
    return new Promise(res => { let off = null, fin = false, shown = ''; const end = v => { if (fin) return; fin = true; off(); clearInterval(iv); ui.clear(); if (v === 'skip') { wide = 2; if (S.still > 5000) live_.forEach(a => a.abort());   /* nhả các kết nối đang đứng cho game dùng */ pill(); if (!run && S.state === 'fail') start(); } res(v); };
      const paint = () => { if (fin) return; if (S.state === 'done') return end('done'); if (S.state === 'run') ui.lb(100 * S.got / total, text()); else if (S.state === 'fail' || S.state === 'quota') ui.lb(100 * S.got / total, text());
        const stuck = S.state === 'fail' || S.state === 'quota' || S.still > 12000 || !navigator.onLine, slow = S.state === 'run' && performance.now() - t0 > 60000 && (S.eta == null || S.eta > 240), k = stuck ? 'x' + (S.state === 'fail') : slow ? 's' : ''; if (k === shown) return; shown = k; if (!k) return ui.clear();
        ui.offer([...(S.state === 'fail' ? [['Tải tiếp', () => { shown = ''; ui.clear(); start(); }]] : []), ['Vào chơi luôn, tải nốt phía sau', () => end('skip')]]); };
      subs.add(paint); off = () => subs.delete(paint); const iv = setInterval(paint, 700); start().then(paint); paint(); });
  }
  // ---- thẻ nhỏ khi tải phía sau (vào trước) hoặc bấm trong Cài đặt
  const offEl = () => { if (el) { el.remove(); el = null; subs.delete(card); } };
  function card() { if (!el) return; const run_ = S.state === 'run' || S.state === 'scan', k = S.got / total; el.className = mini && run_ ? 'mini' : ''; el.children[0].textContent = run_ ? `Đang tải gói dữ liệu ${Math.floor(k * 100)}%` : S.state === 'done' ? 'Gói dữ liệu đã có đủ trong máy' : text(); el.children[1].textContent = run_ ? 'Bạn cứ chơi bình thường, phần này tải ở phía sau.' : S.state === 'done' ? 'Vào game và đổi phòng sẽ nhanh hơn.' : 'Game vẫn chơi được, phần đã tải vẫn dùng được.'; el.querySelector('.bar').style.display = run_ ? '' : 'none'; el.querySelector('.bar i').style.transform = `scaleX(${k})`; const b = el.querySelectorAll('button'); b[0].style.display = S.state === 'fail' ? '' : 'none'; b[1].textContent = run_ ? 'Thu nhỏ' : 'Đóng'; if (!run_ && S.state === 'done' && !el._t) el._t = setTimeout(offEl, 5000); }
  function pill(open) { mini = !open; if (!el) { el = document.createElement('div'); el.id = 'vlPre'; el.setAttribute('role', 'status'); el.innerHTML = '<b></b><p></p><div class="bar"><i></i></div><div class="rw"><button type="button">Tải tiếp</button><button type="button" class="p"></button></div>'; document.body.append(el); el.onclick = () => { if (mini) { mini = false; card(); } }; const b = el.querySelectorAll('button'); b[0].onclick = e => { e.stopPropagation(); start(); }; b[1].onclick = e => { e.stopPropagation(); if (S.state === 'run' || S.state === 'scan') { mini = true; card(); } else offEl(); }; subs.add(card); } card(); }
  return {total, start, scan, gate, text, on: f => { subs.add(f); return () => subs.delete(f); }, open: () => { if (!ok) return; start().then(card); pill(true); }, get state() { return {...S, run: !!run}; }};
}
