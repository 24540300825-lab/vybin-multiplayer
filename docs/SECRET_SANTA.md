# Secret Santa (Nhà Giáng sinh, hai người)

Bản R3 (24.12.2026), theo Production Master Bible R3. Chỉ chạy ở map `xmasin`. Báo cáo: `docs/santa-r3/REPORT.md`; toạ độ, sơ đồ trạng thái: `docs/santa-r3/ANCHORS.md`.

**Vòng chơi:** bàn tập kết bấm E → mời / nhận lời → cảnh giao nhiệm vụ → thẻ riêng → gói quà ở bàn gói, viết thiệp ở bàn viết (thứ tự tự do, không đồng hồ) → ôm quà đi tới bàn tập kết, đặt xuống → đợi đủ hai món → cả hai bấm sẵn sàng (rút lại được) → mở quà tại bàn → đọc thiệp → chụp ảnh (tuỳ chọn) → cuốn kỷ niệm → về lại game. Không còn giấu / tìm.

## File

| File | Việc |
|---|---|
| `src/features/secret-santa.js` | đạo diễn: pha chơi, máy quay, lời nhắc E, phím, dọn dẹp |
| `src/features/santa/rules.js` | luật + quyền xem (bản JS cho sandbox, giống hệt SQL) |
| `supabase/migrations/016_secret_santa.sql` | luật thật trên máy chủ: một hàm `santa_op`, hai bảng khoá RLS |
| `santa/net.js` | gọi `santa_op`, lệch đồng hồ; realtime chỉ báo "có gì mới", không gửi nội dung |
| `santa/stations.js` | ba bàn thật trong nhà: toạ độ, dựng bàn viết và bàn tập kết, ẩn đồ cũ cùng chỗ, lưới đi lại |
| `santa/mat.js` | chất toon chung, ngưỡng sáng riêng từng loại chất liệu |
| `santa/bench.js`, `wrap.js`, `giftdesk.js` | góc nhìn cận mặt bàn thật, giấy gấp, băng keo, nơ, đồ trang trí |
| `santa/memory.js` | cuốn kỷ niệm (3 kiểu a / b / c), ảnh chung lưu trong máy người chơi |
| `santa/carddesk.js`, `card3d.js`, `paint.js` | bàn viết: chữ, bút, sticker, dấu, băng keo, phong bì, sáp |
| `santa/opendesk.js` | mở quà (dùng đúng món quà người kia đã gói) |
| `santa/film.js`, `cinema.js` | máy quay, chuyển nét, ánh sáng từng cảnh; các cảnh quay (bảng: `docs/SANTA_SHOTS.md`) |
| `santa/acting.js`, `fx.js` | diễn theo mốc, việc đang làm (gói, viết), ôm quà khi đi, dáng đứng tĩnh của Vy; chỉ thêm lên xương, trả lại sau mỗi khung. `fx` chỉ còn mảnh sáp, vụn giấy, pháo giấy |
| `santa/props.js` | đồ cận cảnh dùng chung phòng + bàn; ẩn đồ nhỏ cũ của map lúc chơi, trả lại khi thoát |
| `santa/snd.js`, `voice.js`, `assets/santa/vo/` | tiếng tổng hợp + 45 câu tiếng Anh, phụ đề Việt (hoặc Anh theo cài đặt thoại) |
| `assets/santa/gifts.glb`, `tools/santa/` | 35 món + 12 đồ trang trí; cách sửa model: `tools/santa/README.md` |
| `dev/santa-ghost.js` | người chơi thứ hai giả lập, chỉ có ở bản xem thử |

File có sẵn bị sửa: `game.js`, `toon.js`, `char-hana.js`, `photobooth/hana-char.js` (đèn chính và tóc trong phim, mặc định tắt; lớp tay ôm quà), `ui/pins.js` (lời nhắc E đang là việc phải làm thì vẫn hiện khi bị tường che), `bgm.js` (thêm nhạc `santa`), `registry.js` (+1 dòng), `dialogue/context.js` (thoại tự động im khi đang chơi), `season/calendar.js` (mùa Giáng sinh tới hết 06/01), `dev/review-backend.js` + `review/panel.js` (chỉ bản xem thử), `manifest.js` (tự sinh).

## Ghép + bật

1. Ghép patch, chạy `python3 tools/build_manifest.py`.
2. Chạy `016_secret_santa.sql` trên Supabase (chạy lại nhiều lần vẫn an toàn). **Chưa chạy thì game tự ẩn Secret Santa**, hai bàn trở về như cũ.
3. Tắt: xoá dòng `secret-santa.js` trong `registry.js`.

Hook dùng chung với chuyến xe Noel: `api.ridePre / rideActor / rideStep / rideEnv / rideCam / rideScene`. Hai tính năng ở hai map khác nhau. Nếu chat kia thêm tính năng dùng các hook này **trong map `xmasin`** thì phải nối chuỗi, không ghi đè.

## Thử

- Một mình: `?review=1`, vào Nhà Giáng sinh, F8 → QTE & cảnh → Secret Santa → "Chơi với … giả lập".
- Hai người: hai tab cùng trình duyệt, `&as=bin` và `&as=vy`.
- Luật: `node tools/santa/rules_test.mjs [đường dẫn pglite]` (JS, và SQL thật nếu có PGlite).

## Riêng tư

Trước khi ôm quà: người kia chỉ thấy "đang chuẩn bị". Từ lúc ôm quà: thấy vỏ hộp, màu phong bì, dấu sáp. Món quà gửi sang sau khi mở nắp, thiệp sau khi mở phong bì.

Chưa có so với bible: ảnh photobooth trên thiệp (game chưa có album để chọn).
