// UI Review Mode — cổng thứ hai (cổng thứ nhất là tên miền, kiểm ở index.html).
// Hỏi máy chủ Vercel đây là môi trường gì. Chỉ "preview" (hoặc chạy cục bộ trên máy) mới được vào. Production → luôn từ chối.
// Không hỏi được (mạng lỗi, không có hàm) → từ chối: thà không mở còn hơn mở nhầm.
let verdict = null;
export function reviewAllowed() {
  if (verdict) return verdict;
  const h = location.hostname;
  if (h === 'localhost' || h === '127.0.0.1') return (verdict = Promise.resolve(true));
  verdict = fetch('/api/review-env', {cache: 'no-store'}).then(r => r.ok ? r.json() : null).then(j => !!j && (j.env === 'preview' || j.env === 'review')).catch(() => false);
  return verdict;
}
