# Màn loading Giáng sinh — giấy cắt silhouette

Một camera chạy ngang (2,3 m/s) qua một không gian toạ độ mét. Mặt phẳng ở độ sâu nào có tỉ lệ `p` (px/m) nấy và cuộn đúng `p × 2,3` px/s.
Vật cùng tầng khoá cứng với nhau; chỉ hậu / trung / tiền trượt tương đối.

| Tầng | p | tốc độ so với chân chạy |
|---|---|---|
| Trời, nhà xa (vườn) | 14, 25 | 0,06×, 0,11× |
| Hậu cảnh: hàng rào 95 · tường Phòng Game 154 · tường Nhà Giáng sinh 165 | | 0,40× · 0,66× · 0,70× |
| Trung cảnh: 160 (vườn) · 208 · 205 · đồ sát lối chạy 215 | | 0,68–0,92× |
| Bin & Vy, sàn tại lối chạy | 235 | 1× |
| Tiền cảnh + cột chuyển phòng | 520 | 2,2× |

## Dựng lại hình
    NM=<node_modules có three@0.160.0> node tools/loading/server.mjs 8123
    cd tools/loading && mkdir -p raw sp
    python3 runners.py       # khung chạy từ clip gốc ACT_BIN_RUN / ACT_RUN
    python3 capture.py             # chụp ortho node thật MỘT lần → cap/ (chạy tiếp được nếu dừng giữa chừng)
    # mỗi bản màu (sepia: bỏ trống tham số ở frame_piece / build)
    python3 paint.py teal && python3 frame_piece.py teal && python3 build.py teal

## Bản màu
`themes.py`: `teal` (xa teal nhạt hơi nhoè, gần vàng cam) · `noel` (viền xanh lá + chỉ vàng, trong ngả đỏ, đèn vàng). Xem thử: `?lt=teal`, `?lt=noel`.
Chốt bản nào: ghi vào `TH` trong `src/ui/loading/boot.js`, rồi xoá atlas của các bản kia.

- `scenes.py`: phòng nào lấy node nào, ở tầng nào. `layout.py`: vị trí (mét), bề ngang phòng, vật chuyển cảnh.
- `/assets` được trình duyệt giữ 1 năm: đổi hình thì tăng `v1` → `v2` trong `build.py`, `core.js` (`ver`) và `boot.js` (`V`).
- Runtime: `src/ui/loading/boot.js` (mở / đóng theo `#load`) → `worker.js` → `core.js`.
