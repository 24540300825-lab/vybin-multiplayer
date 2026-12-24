// UI Review Mode (?review=1): trình duyệt hỏi máy chủ "đây có phải bản preview không" trước khi bật chế độ xem thử.
// Chỉ trả về loại môi trường Vercel (production / preview / development) — không có bí mật nào ở đây.
// Bản production luôn trả "production" → Review Mode bị chặn kể cả khi mở bằng địa chỉ riêng của bản deploy production.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.statusCode = 200;
  // Project xem thử công khai "vibelab-world" (tách hẳn project thật): địa chỉ của nó luôn là sandbox → 'review'.
  // Vercel định tuyến theo Host nên bản production thật không bao giờ nhận được Host này.
  const pub = /^vibelab-(?:world|review|ai)(?:-[a-z0-9-]+)?\.vercel\.app$/.test(String(req.headers.host || ''));
  res.end(JSON.stringify({env: pub ? 'review' : process.env.VERCEL_ENV || 'development'}));
};
