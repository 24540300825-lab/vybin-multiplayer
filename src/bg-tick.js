// Lối vào dạng module cho src/bg-run.js (bộ chạy nền khi tab ẩn — xem giải thích ở đó).
const BG = window.__vlBg;
// gọi fn đều đặn (mặc định 10 lần/giây) CHỈ khi tab đang ẩn; trả về hàm huỷ
export const onHiddenTick = (fn, ms = 100) => (BG ? BG.add(fn, ms) : () => {});
// "chờ 1 khung hình" dùng trong lúc tải. Không bao giờ chờ mãi: quá 300 ms không có khung hình (tab ẩn, cửa sổ bị che, khung nhúng bị thu) thì đi tiếp.
export const nextFrame = () => new Promise(res => {
  let done = false; const go = () => { if (!done) { done = true; clearTimeout(tm); res(); } };
  const tm = setTimeout(go, document.hidden ? 0 : 300);
  requestAnimationFrame(() => setTimeout(go, 0));
});
