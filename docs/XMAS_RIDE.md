# Chuyến xe tuần lộc: đạo diễn, QTE, đồng bộ (Director's Bible 22.12.2026)

| File | Việc |
|---|---|
| `src/features/xmas-ride.js` | asset, tuyến, xe, cổng, FINALE, mời / lên xe / xuống xe |
| `src/features/xmas-ride/timeline.js` | bảng cue S00–S15, cửa sổ QTE, phiên hai người (thuần logic) |
| `src/features/xmas-ride/shots.js` | vị trí máy, điểm nhìn, ống kính của từng cảnh |
| `src/features/xmas-ride/ride-ui.js` + mục 12 `tools/ui/lumina.src.css` | Twin Orbit, rail hành trình, kết quả, Thoát |
| `src/features/xmas-ride/clips.js` | chỗ cắm clip Blender |
| `tools/xmas/ride_test.mjs` | 58 phép thử tất định: `node tools/xmas/ride_test.mjs` |

## Khác bible (giữ theo repo thật)
- Bible chụp bản cũ: WIND = điểm 9, GIFT = 13, FINALE = 19. Tuyến hiện tại (đã duyệt 22/12): **12 / 16 / 22**. Giữ tuyến, giữ `KNOTS`, `VC` = 9 m/s.
- "+X right" trong bible là trục +X của xe = bên TRÁI người lái. Giữ đúng dấu số của bible; máy quay đứng một phía đó suốt chuyến.
- S00, S04–S08: tính lại vị trí để thấy đủ hai người (vị trí gốc chỉ thấy người ngồi ngoài). S02: còn trong lòng cổng thì máy đi giữa.
- S09: xe nằm 1/3 PHẢI, không phải trái. Muốn bên trái phải nhảy trục 180° ngay trước S10.
- S06 bắt đầu T_WIND+1,55 s (bible: sau 0,25–0,35 s): chốt muộn nhất +0,35 s vì trễ mạng, rồi giữ 0,3 s cho xem kết quả.

## Đồng bộ
- `inv(t0)` → `ans(t0,t1,t2)` đo độ lệch đồng hồ → `go(at, off)` mang giờ cất cánh chung.
- Đi đôi: thời gian chuyến = đồng hồ, tab ngủ dậy thì nhảy tới đúng chỗ. Đi một mình: khựng trên 1 s thì chuyến đứng chờ.
- `tap {sid, ev, r, at, seq}`; A chốt và phát `res {sid, ev, A, B, count}`. Bỏ gói sai sid / sự kiện / vai / thứ tự / ngoài cửa sổ / muộn.
- Cửa sổ bấm `[q0, q0+1,3)`. Sau đó chỉ chờ thêm 0,35 s cho gói bấm đúng giờ đang trên mạng. Luật điểm không đổi.
- B không nhận được `res`: gió +1,2 s, FINALE trước lúc chạm 0,1 s thì tự chốt theo dấu đã biết và ghi cảnh báo.
- Mất kết nối: chờ 4 s, rồi trợ lý đi tiếp. QTE đang mở lúc rớt không được đánh dấu hộ.

## Cắm clip cuối
Khai ở `clips.js`: `S05: {A: 'tên clip', B: 'tên clip', dur: 1.3, camera: 'CAM_S05'}`. Lệch độ dài quá 0,05 s hoặc thiếu clip thì giữ blocking và báo trong console.
**Hiện chưa có clip nào và chưa có bộ phát clip**: file này chỉ kiểm khai báo; phần phát viết khi có file thật để khớp rig.

## Review (F8 → QTE & cảnh)
Nhảy tới từng cue S00–S15 trên chuyến thật; QTE thành công / trượt; tới màn kết.
