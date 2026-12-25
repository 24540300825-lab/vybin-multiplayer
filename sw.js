// Service worker của VIBE LAB: (1) đọc dữ liệu game đã TẢI SẴN trong máy (src/preload.js ghi vào kho 'vl-data'), (2) thông báo hệ thống.
// (1) chỉ đụng file /assets/…?v=<mã nội dung>: đổi nội dung là đổi địa chỉ nên không bao giờ trả bản cũ. Không có trong kho / có lỗi → ra mạng như thường. Code (/src, index.html) không bao giờ giữ lại.
self.addEventListener('fetch', e => {
  const q = e.request; if (q.method !== 'GET' || q.headers.has('range') || q.headers.has('x-pack')) return;   // x-pack: chính bộ tải gói đang lấy file → ra mạng thẳng, huỷ là huỷ ngay (qua service worker thì kết nối đứng không huỷ được, chiếm hết 6 đường)
  const u = new URL(q.url); if (u.origin !== self.location.origin || !u.pathname.includes('/assets/') || !(u.searchParams.has('v') || u.pathname.includes('/assets/vl/'))) return;   // vl/ = tên file chính là mã nội dung
  e.respondWith(caches.open('vl-data').then(c => c.match(u.href)).catch(() => null).then(r => r || fetch(q)));
});
// Phần dưới: THÔNG BÁO HỆ THỐNG
// - Trang gọi registration.showNotification(...) khi đang ở tab khác / thu nhỏ → thông báo nổi ở góc màn hình như Zalo/Messenger.
// - Bấm vào thông báo: đưa tab game lên trước (mở mới nếu đã đóng) và báo trang biết cần mở gì (chat, cuộc gọi…).
// - Sự kiện 'push' để sẵn cho bước sau (thông báo khi đã đóng hẳn trình duyệt — cần máy chủ gửi).
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

self.addEventListener('notificationclick', e => {
  const n = e.notification, data = n.data || {}, act = e.action || data.action || '';
  n.close();
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({type: 'window', includeUncontrolled: true});
    const scope = self.registration.scope;
    let c = all.find(w => w.url.startsWith(scope));
    if (c) { try { await c.focus(); } catch (err) {} }
    else c = await self.clients.openWindow(data.url || scope);
    if (c) c.postMessage({vyNotify: true, action: act, tag: n.tag});
  })());
});

self.addEventListener('push', e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (err) { d = {title: 'VIBE LAB', body: e.data && e.data.text()}; }
  e.waitUntil(self.registration.showNotification(d.title || 'VIBE LAB', {
    body: d.body || '', icon: d.icon || 'assets/ui/icon-noel-192.png', badge: 'assets/ui/badge-96.png', tag: d.tag || 'vy', data: d.data || {},
  }));
});
