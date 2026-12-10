// Tab bị ẩn (chuyển tab / thu nhỏ): trình duyệt DỪNG requestAnimationFrame và bóp setTimeout xuống ≥1 s (sau 5 phút: 1 phút).
// → tiến trình tải / logic game không được đứng chờ khung hình. Đồng hồ trong Web Worker không bị bóp như vậy.
let W = null; const subs = new Set();
function worker() {
  if (W) return W;
  try {
    const src = 'let t=0;onmessage=e=>{clearInterval(t);if(e.data>0)t=setInterval(()=>postMessage(0),e.data)}';
    W = new Worker(URL.createObjectURL(new Blob([src], {type: 'text/javascript'})));
    W.onmessage = () => { for (const f of subs) { try { f(); } catch (e) { console.warn('[bg-tick]', e); } } };
  } catch (e) { W = null; }
  return W;
}
// gọi fn đều đặn (mặc định 10 lần/giây) CHỈ khi tab đang ẩn; trả về hàm huỷ
export function onHiddenTick(fn, ms = 100) {
  subs.add(fn); const w = worker();
  const sync = () => { if (w) w.postMessage(document.hidden && subs.size ? ms : 0); };
  document.addEventListener('visibilitychange', sync); sync();
  return () => { subs.delete(fn); document.removeEventListener('visibilitychange', sync); sync(); };
}
// "chờ 1 khung hình" dùng trong lúc tải: tab ẩn thì không có khung hình nào → nhường luồng bằng MessageChannel thay vì đứng chờ mãi
export function nextFrame() {
  return new Promise(res => {
    let done = false; const go = () => { if (!done) { done = true; res(); } };
    if (!document.hidden) requestAnimationFrame(() => setTimeout(go, 0));
    const ch = new MessageChannel(); ch.port1.onmessage = () => { if (document.hidden) go(); }; ch.port2.postMessage(0);
    const off = () => { if (document.hidden) go(); }; document.addEventListener('visibilitychange', off, {once: true});
  });
}
