// Cấu hình runtime. Giá trị lấy từ /config.js (window.VYBIN_CONFIG) + tham số URL.
// Supabase URL + anon key là THÔNG TIN CÔNG KHAI theo thiết kế (bảo mật nằm ở RLS). Không bao giờ để service_role ở đây.
const c = window.VYBIN_CONFIG || {};
const q = new URLSearchParams(location.search);
export const CONFIG = {
  supabaseUrl: c.supabaseUrl || '',
  supabaseAnonKey: c.supabaseAnonKey || '',
  supabaseJs: c.supabaseJs || 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2.45.4/+esm',
  room: (q.get('room') || c.room || 'main').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 32) || 'main',
  privateChannels: c.privateChannels !== false,
  snapshotHz: c.snapshotHz || 10,           // tần số gửi vị trí khi đang di chuyển
  idleHz: c.idleHz || 0.4,                  // khi đứng yên
  ice: c.ice || [{urls: 'stun:stun.l.google.com:19302'}, {urls: 'stun:stun1.l.google.com:19302'}, {urls: 'stun:stun.cloudflare.com:3478'}],
  turn: c.turn || null,                    // {urls:[...], username, credential}
  mock: q.get('mock') || c.mock || '',     // dev: đường dẫn module Supabase giả lập
  mockAccount: q.has('mockacct'),           // dev: giả lập kèm 'tài khoản' (test luồng đăng nhập/nhân vật/tiến trình)
  solo: q.has('solo'),
  noshell: q.has('noshell'),
  as: q.get('as') || '',
  perf: q.has('perf'),
  test: /[?&]test/.test(location.search),
};
// UI Review Mode (?review=1): chỉ khi trang đầu đã bật lớp tách dữ liệu (index.html → window.__VL_RV, tức đúng tên miền preview).
// Dùng máy chủ GIẢ LẬP trong trình duyệt (dev/review-backend.js): không đăng nhập Google, không đọc/ghi Supabase thật, không giữ slot thật.
// Còn một bước chặn nữa trước khi kết nối: hỏi /api/review-env — bản production luôn bị từ chối (src/review/gate.js).
CONFIG.review = q.get('review') === '1' && !!window.__VL_RV;
if (CONFIG.review) { CONFIG.mock = '/dev/review-backend.js'; CONFIG.mockAccount = true; CONFIG.room = 'review'; CONFIG.solo = false; }
CONFIG.multiplayer =!CONFIG.solo && !!((CONFIG.supabaseUrl && CONFIG.supabaseAnonKey) || CONFIG.mock);
