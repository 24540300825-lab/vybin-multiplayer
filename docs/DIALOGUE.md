# Thoại tự động của nhân vật (Bin / Vy)

116 mục · 159 câu (79 Bin, 80 Vy). Lời gốc: `src/dialogue/bank.en-vo.json` (giữ nguyên văn). Giọng luôn là tiếng Anh; phụ đề EN hoặc VI.

| File | Việc |
|---|---|
| `src/dialogue/director.js` | chọn câu, nhịp nghỉ, chống lặp, sự kiện, bắt tay hai máy — thuần logic |
| `src/dialogue/context.js` | dữ kiện thật đọc từ game + danh sách trạng thái chặn. Thiếu dữ kiện → coi như sai |
| `src/dialogue/voice.js` | phát file thu sẵn (opus, dự phòng m4a), giữ tối đa 20 câu trong bộ nhớ |
| `src/ui/ambient-subtitle.js` | phụ đề `#vlAmb` |
| `src/features/ambient-dialogue.js` | nối vào game: khẩu hình, nét mặt, cài đặt, mạng, sự kiện |
| `assets/dialogue/en/` | 159 clip × 2 định dạng + `manifest.json` (thời lượng thật) |
| `tools/dialogue/test.mjs` | kiểm thử đồng hồ giả: `node tools/dialogue/test.mjs` |
| `tools/dialogue/pack_voice.py` | wav đã duyệt → opus / m4a / manifest |

- **Hai người:** Bin dẫn. `prop` → `ack` (kèm đo lệch đồng hồ) → `go` (lịch chung). Không nhận được `ack` thì bỏ. Rời nhau quá 6 m → cả hai dừng.
- **Chặn:** xe / QTE / phim, cuộc gọi, đang gõ, hộp thoại, chụp ảnh, photobooth, workroom, rạp, minigame, ẩn tab, 90 s không chạm máy. Đang nói thì ngắt trong khoảng 0,1 s.
- **Sự kiện:** `dispatchEvent(new CustomEvent('vl:moment', {detail: {type}}))` với `photo_saved`, `photo_saved_pair`, `ride_landed`, `ride_landed_pair` (kèm `count` = số người đúng nhịp ở cây Royal). Chỉ phát khi việc đã xảy ra thật.
- **Không bao giờ nói:** 3 mục cần thấy ảnh xem trước sau khi thoát (`photoPreviewVisibleAfterSafeExit`) vì game hiện không có màn đó.
- **Khẩu hình:** mở / khép theo năng lượng âm thanh, dùng bảng miệng có sẵn. Không phải khớp từng âm.
- **Giọng:** Vy = V1 "Nắng sớm", Bin = B2 "Bối rối" (ZipVoice-distill, Apache-2.0, giọng tổng hợp). Chủ dự án chốt 24.12.2026, bật mặc định. Thu lại: `tools/dialogue/voice_v1b2.py`; đóng gói: `pack_voice.py` rồi `tools/build_manifest.py`.
- **Tắt:** Cài đặt → Âm thanh → Thoại tự động nhân vật; hoặc xoá dòng `ambient-dialogue.js` trong `registry.js`.
- **Nghe lần lượt:** F8 → Chơi thử → Thoại nhân vật.
