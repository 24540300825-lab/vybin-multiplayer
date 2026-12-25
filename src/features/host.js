import {ic} from '../ui/icons.js';
import {PROTO, RELOAD_KEY} from '../version.js';
// Khung "tính năng" (minigame, emote, công cụ…) cắm vào game mà KHÔNG sửa code lõi.
// Mỗi tính năng là 1 module: export default {id, init(ctx)}. Lỗi trong 1 tính năng không làm sập game hay các tính năng khác.
// Mạng: ctx.send(kind, data) / ctx.on(kind, fn) — tự gắn nhãn theo id nên các tính năng không đụng nhau; bản cũ chưa có tính năng đó sẽ bỏ qua.
const MAX_PER_SEC = 12;   // chặn 1 tính năng lỡ gửi quá nhiều làm cạn hạn mức Realtime
export function createFeatureHost({sess = null, api = null, slot = null, other = null, mapId = null, toast = () => {}} = {}) {
  const feats = new Map();
  if (sess) sess.on('msg', m => {
    if (!m || m.k !== 'f') return;
    const f = feats.get(m.f); if (!f) return;
    if (m.t === '_ok') return f.acked(m.d);
    if (m.rid && f.seen.has(m.rid)) return void sess.send({k: 'f', f: m.f, t: '_ok', d: m.rid});   // gói gửi lại: chỉ báo nhận, không chạy lần hai
    let taken = true; (f.hs[m.t] || []).slice().forEach(fn => { try { if (fn(m.d) === false) taken = false; } catch (e) { console.error('[feature ' + m.f + ']', e); } });
    if (m.rid && taken) { f.seen.add(m.rid); if (f.seen.size > 300) f.seen.delete(f.seen.values().next().value); sess.send({k: 'f', f: m.f, t: '_ok', d: m.rid}); }
  });
  function makeCtx(id) {
    const hs = {}; let tokens = MAX_PER_SEC, last = performance.now();
    const key = k => 'vyf:' + id + ':' + k, live = new Map(), tag = Math.random().toString(36).slice(2, 8); let rn = 0;
    const acked = rid => { const x = live.get(rid); if (!x) return; x.stop(); x.onOk && x.onOk(); };
    const ctx = {
      id, slot, other, mapId, api, sess, toast, solo: !sess,
      send(kind, data) {
        if (!sess) return false;
        const now = performance.now(); tokens = Math.min(MAX_PER_SEC, tokens + (now - last) / 1000 * MAX_PER_SEC); last = now;
        if (tokens < 1) return false; tokens--;
        return sess.send({k: 'f', f: id, t: String(kind), d: data});
      },
      /** GỬI CHẮC CHẮN: gói có mã riêng, gửi lại tới khi máy kia báo nhận (mất gói, rớt mạng ngắn, quá hạn mức đều tự gửi lại); tới hai lần chỉ chạy một lần.
       data có thể là hàm (tính lại mỗi lần gửi, vd. giờ). Bên nhận trả về false = chưa nhận được, sẽ được gửi lại. Trả về hàm huỷ. */
      sure(kind, data, {ttl = 12000, gap = 350, onOk = null, onFail = null} = {}) {
        if (!sess) { onFail && setTimeout(onFail, 0); return () => {}; }
        const rid = tag + (++rn).toString(36), t0 = performance.now(); let tm = 0, n = 0;
        const x = {onOk, stop() { clearTimeout(tm); live.delete(rid); }}; live.set(rid, x);
        const go = () => { if (performance.now() - t0 > ttl) { x.stop(); onFail && onFail(); return; } sess.send({k: 'f', f: id, t: String(kind), d: typeof data === 'function' ? data() : data, rid}); tm = setTimeout(go, Math.min(1200, gap * (1 + n++ * .5))); };
        go(); return x.stop;
      },
      on(kind, fn) { (hs[kind] ||= []).push(fn); return () => { hs[kind] = (hs[kind] || []).filter(x => x !== fn); }; },
      /** hai máy khác giao thức (một bên chưa tải lại trang sau khi cập nhật game) → không cho mở trò chung. Trả true nếu đã chặn */
      stale() { const pv = sess && sess.peer && sess.peer.pv; if (pv == null || pv === PROTO) return false; toast(`Hai máy đang chạy hai bản game khác nhau. Cả hai tải lại trang (máy này: ${RELOAD_KEY}) rồi rủ lại nhé`, 5000); return true; },
      onPeer: fn => sess ? sess.on('peer', fn) : () => {},
      store: {
        get(k, d) { try { const v = localStorage.getItem(key(k)); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
        set(k, v) { try { localStorage.setItem(key(k), JSON.stringify(v)); } catch (e) {} },
      },
      ui: {
        // thêm nút vào thanh trên cùng
        addButton({icon = '✨', label = '', title = '', onClick}) {
          const bar = document.getElementById('hTop'); if (!bar) return null;
          // LUMINA: chỉ dùng icon Lucide — emoji cũ của các tính năng được đổi sang tên icon tương ứng
          const EMO = {'👋': 'smile', '🎆': 'party', '🏡': 'house', '📸': 'camera', '🔦': 'flashlight', '💼': 'briefcase', '🥔': 'flame', '🎄': 'tree', '👗': 'shirt', '✨': 'sparkles', '🦌': 'gift', '🎞': 'film'};
          const svg = ic(EMO[icon] || icon) || ic('sparkles');
          const b = document.createElement('button'); b.className = 'ib'; b.title = title || label; b.setAttribute('aria-label', title || label);
          b.innerHTML = `<i class="ic">${svg}</i>` + (label ? `<span class="mlb"></span>` : ''); if (label) b.querySelector('.mlb').textContent = label;
          b.onclick = onClick; bar.appendChild(b); return b;
        },
      },
    };
    return {ctx, hs, acked, seen: new Set()};
  }
  return {
    async register(def) {
      if (!def || !def.id || typeof def.init !== 'function') { console.warn('[features] định nghĩa không hợp lệ', def); return false; }
      if (feats.has(def.id)) return false;
      const x = makeCtx(def.id), {ctx} = x; feats.set(def.id, {def, ...x});
      try { await def.init(ctx); return true; } catch (e) { console.error('[feature ' + def.id + '] init lỗi — đã tắt', e); feats.delete(def.id); return false; }
    },
    list: () => [...feats.keys()],
  };
}
