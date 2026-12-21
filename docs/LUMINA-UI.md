# VIBE LAB · LUMINA — Compact premium PC UI

Hợp đồng thiết kế: `VIBELAB_PC_UI_Final_Reference_Guideline.pdf` (21.12.2026) + handoff. Figma gốc: `LUMINA / 02 Game screens` (359:56).

## File
- `tools/ui/lumina.src.css` — nguồn (px thiết kế). `python3 tools/ui/build_css.py` → `lumina.css` (rem, 1rem = 12px × `--ui-scale`).
- `src/ui/icons.js` — Lucide duy nhất, sinh bởi `node tools/ui/gen_icons.cjs` (bản đồ tên: `tools/ui/lucide_map.json`; cần `NR=$(npm root -g)` có react-icons ≥ 5).
- `src/ui/vl-settings.js` — tab + dòng + stepper (bấm hộ chip cũ của hud.js), cỡ giao diện / phụ đề.
- `src/ui/dialogue.js` — phụ đề hội thoại "Tên: lời" bottom-center.
- `src/ui/vl-motion.js` — tô thanh trượt + tooltip cho nút icon.
- `src/ui/orbit.js` — vòng khám phá (Tab).

## Token chính
Chữ: Manrope 600 (tiêu đề) + Inter 400/500/600 (còn lại). Màu: #123236 / #173F41 / #F4F7F3 / mint #B9E7D8 (Vy, chọn) / champagne #E7C889 (Bin, phần thưởng) / coral #F1A8A4 (lỗi).
Control 32 · hit 32 · CTA 34 · radius 4 (surface 8) · HUD inset 28 · modal 420–600 · drawer 280–360.

## Bố cục
Trạng thái trái trên (avatar, chỉ số, vị trí · giờ · thời tiết, người kia) · tiện ích phải trên (icon rời) · hội thoại giữa dưới ·
chat (lịch sử + nhập, Enter / T) trái dưới khi mở · nhạc trái dưới · hành động ngữ cảnh phải dưới · toast trên giữa.
Cưỡi tuần lộc / cutscene: `html.lm-cine` ẩn HUD.

## Hiệu năng
HUD không backdrop-filter; blur 8px chỉ cho hộp thoại / vòng khám phá (tắt ở chế độ Nhẹ); game vẽ ~20 fps khi hộp thoại mở.

## Revision 02 (21.12) — typography + motion
- Display: **Barlow Condensed 500/600** (tiêu đề màn 24/29, địa điểm / sự kiện 32/36, nhóm 13–14 +0.04em hoa). Body / HUD / số: Inter (tabular nums).
  So sánh trên gameplay: thêm `?disp=oswald` hoặc `?disp=fraunces` vào URL (chỉ để đánh giá; mặc định Barlow).
- Motion tokens `--m-*` / easing `--e-*` / lớp chồng `--z-*` ở đầu `tools/ui/lumina.src.css`.
- Loading: không thẻ — wordmark reveal từng chữ (mask), dòng trạng thái thật + % thật, cung quay 1.2 s khi đang chờ, thanh 2px mép dưới theo tiến độ thật.
- Tương tác: `src/ui/pins.js` = lời nhắc theo khoảng cách (phím E / bấm), 1 mục tiêu, ưu tiên hướng nhìn, trễ 0.45 m, ẩn khi bị che / menu / cinematic. Không còn ghim.
- HUD (`src/ui/hud-fx.js`): chỉ số = icon + thanh 10 đoạn + vệt hao hụt + nhãn "thấp"; XP 3px 10 đoạn + đếm số + "+XP" + lên cấp 1 lần; người kia đổi trạng thái có chuyển; tên địa điểm hiện 1 lần khi vào map.
- Photobooth: lưu xong → check vẽ nét; chớp chụp 130 ms. QTE: kết quả có icon + chữ, trượt có rung ngang nhẹ.
