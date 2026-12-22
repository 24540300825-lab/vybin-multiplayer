# Link xem thử cố định

**https://vibelab-world.vercel.app** — công khai, không đăng nhập, luôn là sandbox (dữ liệu giả trong trình duyệt).

- Project Vercel riêng `vibelab-world`, cùng repo, chỉ build nhánh `feat/xmas-rooftop`. Project thật `vybin-multiplayer` không đổi.
- Vào thẳng: `?as=bin` hoặc `?as=vy`. Bản đồ sân thượng: thêm `#map=xmasdeck`. Công cụ không có WebGL: `?uiOnly=1`. Bảng công cụ thử: F8.
- Tên miền được nhận ở `index.html` (biến `PUB`) và `api/review-env.js`. Gắn tên miền riêng (mua) thì phải thêm vào cả hai chỗ, nếu không trang sẽ hiện màn đăng nhập thật.
- Không thêm biến môi trường hay khoá bí mật vào project này.
