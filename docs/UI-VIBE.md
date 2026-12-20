# VIBE LAB · bộ giao diện "Sương Đèn"

File: `vibe.css` (đè lên `ui.css`, thay hoàn toàn LUMINA) + `src/ui/vl-motion.js`, `src/ui/vl-settings.js`, `src/ui/orbit.js`.
Figma `LUMINA / 02 Game screens` (359:56) chỉ dùng làm luồng chức năng (danh mục cài đặt, chân hộp thoại, menu quỹ đạo).

## Thành phần dùng chung
- Bề mặt: `.cap` (HUD), `.panel` / `.mbox` (bảng, hộp thoại) — kính đêm + viền tơ vàng (mask gradient 1 lớp).
- Nút: `.pb` chính (vàng champagne, vệt sáng lướt), `.pl` phụ (viền tơ), `.rb` tròn, `.chip` trong `.chips` (segmented, chỉ báo trượt).
- Công tắc / thanh trượt / ô chọn: style toàn cục cho `input[type=checkbox|range]`, `select`.
- Hoạ tiết: `.vl-knot` (hình thoi), `.vl-rule`, `.vl-eyebrow`.
- Token: `--vl-*` (màu), `--r-*` (bo), `--e-*` / `--d-*` (chuyển động). Photobooth, cưỡi tuần lộc, Phòng Vy dùng cùng bảng màu.

## Chuyển động
Chỉ transform + opacity: hộp thoại nổi lên (`vlRise`), khối nội dung hiện lần lượt (`--i`), chỉ báo tab / segmented trượt bằng lò xo,
menu bung từ góc. `html[data-fx=lite]` tắt hết.

## Hiệu năng
- HUD không dùng `backdrop-filter` (blur trên canvas WebGL bị tính lại mỗi khung cho từng ô — nguyên nhân giật của bản trước).
- Hộp thoại / vòng khám phá mở → game vẽ 3D ~20 fps (`uiFocus` trong `game.js`).
- `vl-motion.js` chỉ xử lý phần tử mới chèn, không quét theo vòng lặp.

## Phím
`Tab` = vòng khám phá (←/→ chọn, Enter mở, 1–6 mở nhanh, Esc/Tab đóng).
