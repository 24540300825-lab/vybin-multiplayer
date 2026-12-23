# Noel Expanse — Round 2 (23.12.2026)

Tài liệu gốc: `VIBELAB_Noel_Expanse_Round2_Quality_Directive.pdf` (45 trang). Trạng thái: **đang chờ duyệt, chưa merge `main`**. Bản thử: https://vibelab-world.vercel.app (nhánh `feat/xmas-rooftop`).

## Đã thay gì
| Phần | Tệp | Nội dung |
|---|---|---|
| Đường bay | `route.js`, `timeline.js` | Bay thấp hơn: giữa hai dãy nhà bờ kênh, sát mặt hồ băng, dọc đại lộ. 69 cảnh con trong S01–S16, 198,7 s (thêm S16F, S16G: lượn trên đỉnh cây rồi hướng về trăng) |
| Máy quay | `shots.js` | Viết lại toàn bộ. Cảnh lia có ống kính tele bám cỡ xe (`zf`), không quay vòng, không cắt trong lúc nhận phím |
| Đèn | `look.js`, `stage.js`, `char-hana.js` | Mỗi cảnh một bộ key / shade / rim / phơi. Chỉ là phép tô ở đầu ra, tắt hẳn ngoài chuyến xe |
| Dàn cảnh | `dress.js` (sinh bởi `tools/noel/dress_gen.py`) | 19 món mượn lưới có sẵn của thành phố, 36 vũng đèn; đã kiểm khoảng hở |
| Rig phụ | `rig.js` | Tay vịn chung, chuông kéo của Vy, khuyên dẫn cương, đèn lồng lắc, ruy băng, sao gắn mũi xe, quà đặt trên ghế, tuần lộc có dáng đứng |
| Diễn xuất | `perf.js`, `actor.js` | Bảng thế tay có khai vật đang giữ; đích tay nằm trong tầm với của vai |
| QTE | `ui.js` | Phím to nền đặc, chữ GIỮ / THẢ / NHẤN / RẼ / KÉO, vòng dữ liệu thật; "Đã nhận" tách khỏi "thành công" |
| Âm thanh | `audio.js`, `audio-cues.js`, `assets/noel-audio/*` | Nhạc gốc 3 đoạn khớp bảng cảnh, 51 tiếng động tổng hợp, bước chân và vó bắt từ xương / clip |

**Không đụng:** lưới, xương, trọng số, action, shape key của Bin và Vy. Pháp tuyến chùm lông tuần lộc được tính lại lúc chạy (chỉ để tô bóng).

## Công cụ
- `node tools/noel/manifest.mjs` → `SHOT_MANIFEST.md` (bảng cảnh sinh từ dữ liệu đang chạy)
- `node tools/noel/ride_test.mjs` — logic phiên và sự kiện
- `survey.mjs/.py`, `cam_survey.mjs/.py`, `los_survey.mjs/.py` — khoảng hở đường bay, máy quay, tầm nhìn
- `tools/noel/contact.js` — báo cáo tiếp xúc tay / hông / chân
- `tools/noel/audio/score.py`, `sfx.py`, `mix.py` — nhạc, tiếng động, trộn tiếng cho phim quay

## Bản quyền âm thanh
Giai điệu và phối khí viết mới. Mẫu nhạc cụ: FluidR3 GM (Frank Wen, giấy phép MIT) qua `gleitz/midi-js-soundfonts`. Tiếng động tổng hợp hoàn toàn trong `sfx.py`.

## Quay lại bản trước
`git revert 002acb9 f0e6cce` trên nhánh `feat/xmas-rooftop`, hoặc deploy lại commit `e9d80bc`. `main` chưa bị chạm.

## Nhạc của chủ dự án (23.12.2026, chờ duyệt)
- `tools/noel/audio/ride_music.py` phối từ RIDING (RIDING 1.5 là cùng một tệp) và RIDING 2 (MAYBE FINAL). Nhạc tự viết trước đó còn trong lịch sử git (`002acb9`).
- Sân thượng tới S10: RIDING chạy liền, cú vào ở 15,15 s (nhấc bánh). S11–S12 (hồ, chuông): RIDING 2 từ 37 s. S13–S15: RIDING đoạn cuối, cú mạnh ở 136,1 s CITY (sao chạm ngọn cây). S16 về nhà: RIDING 2 đoạn mở đầu, cú dâng ở khung đầu của cảnh hạ cánh.
