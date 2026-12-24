// TẢI SẴN dữ liệu game vào máy. Lần đầu vào hỏi một lần; đồng ý → tải nền vào kho 'vl-data' (Cache Storage, xin trình duyệt giữ lâu dài), vừa tải vừa chơi. sw.js trả file từ kho.
// Lần sau: tự so danh sách, chỉ tải file mới / đổi, dọn file cũ. Chạy ở trang vỏ nên đổi phòng không bị đứt. Đứt mạng / đóng trang giữa chừng → lần sau tải tiếp.
import {LIST} from './preload-list.js';
import {vurl} from './manifest.js';
const KEY = 'vlPreload', CACHE = 'vl-data', MB = n => Math.round(n / 1048576), get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) {} };
export function createPreload() {
  const ok = 'caches' in window && window.isSecureContext, base = document.baseURI.split('#')[0].replace(/[^/]*(\?.*)?$/, ''), want = LIST.map(([k, n]) => ({u: new URL(k.startsWith('vl/') ? 'assets/' + k : vurl('assets/' + k), base).href, n})), total = want.reduce((a, e) => a + e.n, 0);
  let sw = true, el = null, run = null, got = 0, stop = false, mini = false, msg = '';
  const off = () => { if (el) { el.remove(); el = null; } };
  const box = (title, sub, btns, bar) => { if (!el) { el = document.createElement('div'); el.id = 'vlPre'; el.setAttribute('role', 'status'); document.body.append(el); } el.className = mini ? 'mini' : ''; el.innerHTML = `<b></b><p></p>${bar ? '<div class="bar"><i></i></div>' : ''}<div class="rw"></div>`; el.children[0].textContent = title; el.children[1].textContent = sub; el.onclick = mini ? () => { mini = false; paint(true); } : null;
    btns.forEach(([t, f, p]) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = t; if (p) b.className = 'p'; b.onclick = e => { e.stopPropagation(); f(); }; el.lastChild.append(b); }); };
  const paint = full => { if (!run || (!el && !full)) return; const k = got / total; if (full) box('', 'Bạn cứ chơi bình thường, phần này tải ở phía sau.', [['Dừng', () => { stop = true; put(KEY, 'pause'); off(); }], ['Thu nhỏ', () => { mini = true; paint(true); }, 1]], 1); el.children[0].textContent = msg || `Đang tải sẵn ${Math.floor(k * 100)}% · ${MB(got)}/${MB(total)} MB`; const i = el.querySelector('.bar i'); if (i) i.style.transform = `scaleX(${k})`; };
  /** file còn thiếu + dọn file của bản cũ */
  const scan = async () => { const c = await caches.open(sw ? CACHE : CACHE + '-http'), have = new Set((await c.keys()).map(r => r.url)), need = want.filter(e => !have.has(e.u)), W = new Set(want.map(e => e.u)); for (const u of have) if (!W.has(u)) await c.delete(u); return {c, need}; };
  // trình duyệt chặn service worker → vẫn tải vào bộ nhớ đệm thường (assets/ giữ 1 năm), kho chỉ ghi dấu file nào đã tải
  const reg = async () => { try { await navigator.serviceWorker.register('sw.js', {scope: './'}); sw = true; } catch (e) { sw = false; console.warn('[preload] không có service worker → dùng bộ nhớ đệm thường', e); } };
  async function start(quiet) {
    if (run) { mini = false; paint(true); return run; } stop = false; put(KEY, 'on'); mini = !!quiet; msg = '';
    return run = (async () => { let fail = 0;
      try { await reg(); try { navigator.storage && navigator.storage.persist && await navigator.storage.persist(); } catch (e) {} const {c, need} = await scan(); got = total - need.reduce((a, e) => a + e.n, 0); if (need.length) paint(true);
        const q = need.slice(), one = async () => { while (q.length && !stop) { const e = q.shift(); let done = false; for (let k = 0; k < 4 && !done && !stop; k++) { const ac = new AbortController(); let tm = 0; const live = () => { clearTimeout(tm); tm = setTimeout(() => ac.abort(), 25000); };   // 25 giây không nhận được gì → tải lại
              let part = 0; try { live(); const r = await fetch(e.u, {priority: 'low', signal: ac.signal}); if (!r.ok || !r.body) throw Error(r.status); const rd = r.body.getReader(), L = []; for (;;) { const {done: d, value} = await rd.read(); if (d) break; live(); L.push(value); part += value.length; got += value.length; paint(); } if (part !== e.n) throw Error('thiếu ' + part + '/' + e.n);
                await c.put(e.u, new Response(sw ? new Blob(L) : null, {headers: {'content-type': r.headers.get('content-type') || 'application/octet-stream', ...(sw ? {'content-length': String(part)} : {})}})); done = true; } catch (x) { got -= part; if (x && x.name === 'QuotaExceededError') { stop = true; msg = 'quota'; } else if (!stop) await new Promise(r => setTimeout(r, 1500 * (k + 1))); } finally { clearTimeout(tm); } } if (!done && !stop) fail++; } };
        await Promise.all([one(), one(), one(), one()]);
        const full = msg === 'quota', any = need.length > 0; run = null; if (full) { mini = false; box('Máy không đủ chỗ trống', 'Game vẫn chơi bình thường, phần đã tải vẫn dùng được.', [['Đóng', off, 1]]); } else if (stop) off(); else if (fail) { mini = false; put(KEY, 'on'); box('Mạng chập chờn, còn thiếu ' + fail + ' file', 'Lần sau mở game sẽ tự tải tiếp.', [['Để sau', off], ['Tải tiếp', () => { off(); start(); }, 1]]); }
        else { put(KEY, 'done'); if (any || !quiet) { mini = false; box('Đã tải sẵn xong', 'Từ lần sau vào game và đổi phòng sẽ nhanh hơn.', [['Đóng', off, 1]]); setTimeout(() => { if (!run) off(); }, 6000); } }
        return {fail, stop, need: need.length};
      } catch (e) { run = null; console.warn('[preload]', e); mini = false; box('Chưa tải sẵn được', 'Game vẫn chơi bình thường. Bạn thử lại trong Cài đặt, mục Hình ảnh.', [['Đóng', off, 1]]); return {err: String(e)}; } })();
  }
  const ask = () => { mini = false; box('Tải sẵn dữ liệu vào máy này?', `Khoảng ${MB(total)} MB, chỉ tải một lần. Sau đó vào game, đổi phòng và bay cùng tuần lộc đều nhanh hơn. Bạn vẫn chơi được trong lúc tải.`, [['Để sau', () => { put(KEY, 'later:' + Date.now()); off(); }], ['Tải sẵn', () => { off(); start(); }, 1]]); };
  return {total, start, scan, ask, open: () => (ok ? start() : null), get state() { return {run: !!run, got, total, key: get(KEY)}; },
    /** gọi khi đã vào game lần đầu trong phiên */
    auto() { if (!ok) return; const s = get(KEY) || ''; if (s === 'on' || s === 'done') return start(true); if (s === 'pause' || (s.startsWith('later:') && Date.now() - s.slice(6) < 20 * 3600e3)) return; ask(); }};
}
