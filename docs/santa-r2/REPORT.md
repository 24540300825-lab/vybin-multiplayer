# Secret Santa, vòng 2: báo cáo theo bộ phận

Theo Production Master Bible R2 (169 trang). Nền so sánh: `a8d2fad` (bản gate A ghép vào Noel Round 2 `002acb9`), quay trọn vòng 161,8 giây trước khi sửa.
Trạng thái: **XONG** = đã làm và đã xem trên hình · **ĐO ĐƯỢC** = có số · **CHƯA THỬ** = không kiểm được ở máy này, không tính là đạt. Không bộ phận nào tự chấm điểm; duyệt là việc của chủ dự án.

| Bộ phận | Lỗi ở bản nền | Đã làm | Trạng thái |
|---|---|---|---|
| 01 Hình tổng | phòng, bàn, phản ứng như ba game khác nhau | một bộ nguồn sáng + một bộ đồ cho mọi cảnh; hậu cảnh bàn là ảnh chụp chính căn phòng | XONG, chờ duyệt |
| 02 Phòng, đạo cụ | nến, cốc, bánh, cuộn giấy ít mặt; đồ nổi 2 cm trên bàn trà, cốc bút lún 6 cm vào tủ | bộ đồ mới (`props.js`), đặt theo cao độ đo bằng tia; tam giác đồ cũ chỉ ẩn lúc chơi, thoát là trả đủ | XONG |
| 03 Hình khối | nến bậc thang, thiệp như tờ giấy | tiện tròn, bo cạnh, có bề dày; ruy băng tuột thành dải thật trên sàn | XONG |
| 04 Vật liệu | bàn cam bóng, đệm xanh chìm với phong bì xanh | gỗ trầm, bìa kraft, da nâu; sáp và lụa giữ độ bóng riêng | XONG |
| 05 Ánh sáng | mặt phẳng, viền trắng cháy | nguồn cố định trong phòng (nến, lò sưởi, cửa sổ); mỗi người tự tính hướng sáng nên đổi góc máy đèn không nhảy | XONG |
| 06 Màu | lệch tông giữa phòng và bàn | giờ phim 20:45, cùng dải ấm / tím lạnh | XONG |
| 07 Máy quay | xoay lạ khi trang trí, ba chỗ tối đen ở chỗ cắt | hết khung đen: giữ khung cuối rồi hoà sang cảnh đang chạy; khung hình tự dịch cạnh khay; xoay tay không bị giật khi sang bước khác | XONG |
| 08 Rig | tay không chạm vật | quà bám hai bàn tay, chỉ rời khi đã nằm yên; thêm xoay cổ tay; không đổi mesh, xương, clip | XONG |
| 09 Thân người | quơ tay lặp ở giấu, tìm, làm việc | cúi, đặt, nhấc, ngó quanh, ra dấu suỵt; làm việc có tay giữ tay làm | XONG |
| 10 Nét mặt | Vy cúi, tóc che mặt | mắt đi trước, đầu quay một phần nên thấy mặt | XONG |
| 11 Chạm vật | phong bì lơ lửng, quà hiện từ khói | đặt quà, dựng thiệp, nhấc quà, cầm thiệp đọc bằng hai tay | XONG |
| 12 Gói quà | hộp lệch khung, món hiện bằng khói | món rơi nhẹ xuống bàn; mở lại thì tháo từng nếp | XONG |
| 13 Giấy, nơ, sáp | nơ biến mất, lớp hộp thứ hai nháy hình | nơ lỏng rồi tuột xuống sàn; hộp trong hộp: vách ngả ra, hộp nhỏ nằm sẵn bên trong | XONG |
| 14 Giao diện | hộp thoại đè giữa hình, kỷ niệm là bảng tối | hộp thoại ở dưới, chừa món đồ; kỷ niệm là sổ dán ảnh | XONG |
| 15 Hiệu ứng | khói trắng, sao, vệt nhoè, pháo giấy phủ hình | bỏ hết, xoá luôn mã; còn mảnh sáp vỡ và 24 mảnh pháo giấy khi người tặng bật | XONG |
| 16 Kể chuyện | giấu, tìm, đọc thiệp, kết đều cụt | thêm cảnh gửi, giấu, tìm hụt, tìm thấy, đọc thiệp xong, kết | XONG |
| 17 Giọng | giọng thử | giữ nguyên bản thử; đổi file cùng tên là xong | CHƯA THỬ: chưa có file V1/B2 được duyệt, chưa ai nghe |
| 18 Âm thanh | tiếng bùm, nhạc không lùi | tiếng vải, bút, giấy; nhạc nền lùi trong cảnh và trả lại khi ra | CHƯA THỬ bằng tai |
| 19 Hai người | – | hai tab cùng chơi, hai vai: 2 trên 3 lượt đạt 26/26, xem mục Hai máy. Luật: JS 60/60, SQL 60/60 | ĐO ĐƯỢC. CHƯA THỬ trên Supabase thật |
| 20 Tối ưu | rò 1 ảnh mỗi lần vào bàn khi có sticker | đã sửa; số ở dưới | ĐO ĐƯỢC. CHƯA THỬ FPS trên GPU |
| 21 Kiểm hình | – | xem phim trọn vòng, đủ 12 chỗ giấu, cả hai vai ở gửi / giấu / tìm | xem mục cuối |

## Số đo (phần mềm dựng hình, 1280×720)

| Lúc | Lượt vẽ | Tam giác |
|---|---|---|
| Chơi thường | 1106 | 3,34 triệu |
| Cảnh gửi quà | 454 | 0,88 triệu |
| Bàn gói quà | 116 | 57 nghìn |

Vào ra 10 lần: khối hình 784 → 784, ảnh 442 → 442 (cảnh gửi); 848 → 848, 448 → 448 (bàn gói). Vào bàn tốn thêm một lần chụp phòng sáu mặt 640 px, nằm trong lúc hoà hình; thời gian trên máy có card đồ hoạ CHƯA THỬ.

## Bỏ ván giữa chừng

28 thời điểm (gửi 3, giấu 3, tìm thấy 3, ra cây và mở quà 7, bàn gói 6, bàn thiệp 3, phản ứng 2, đọc thiệp 1): đều trả máy quay, phím, nhân vật, đồ trong phòng, giờ thật, không sót vật.
Lượt thử trước đó hỏng 1 trên 15: dừng đúng lúc máy đang lao vào bàn mở quà thì bàn vẫn mở ra. Đã sửa cho cả ba bàn rồi thử lại đủ 28.

## Hai máy

Ba lượt chạy trọn vòng: 26/26, **20/26**, 26/26. Lượt giữa kẹt ở chỗ hai người bấm tìm cùng lúc: máy Vy báo thấy quà nhưng ván vẫn ghi là đang tìm.
Nguyên nhân nhiều khả năng nằm ở bản xem thử: hai tab cùng đọc rồi cùng ghi một ô nhớ, bản ghi sau đè bản ghi trước. Chưa tái hiện lại được để khẳng định. Hàm thật trên Supabase khoá từng lượt (`pg_advisory_xact_lock`) nên không có kiểu đè này, nhưng cần thử lại đúng tình huống đó trên máy chủ thật trước khi mở cho chơi.

## Soát phim trọn vòng

4155 khung (173 giây, 24 hình/giây; cảnh phim dựng đủ từng khung, lúc ngồi bàn dựng cách một khung). Quét tự động: không có khung đen, không có khung nháy lẻ. Soát mắt bằng bảng khung cách nhau 0,25 đến 1,5 giây, chưa xem tay đủ 4155 khung.

## Chưa thử, chưa xong

- FPS, độ mượt và thời gian chụp phòng trên máy có card đồ hoạ; hai máy ở hai mạng khác nhau; rớt mạng thật.
- Nghe bằng tai: giọng, cân bằng tiếng, nhạc lùi. Ba bản nhạc A/B/C trong tài liệu chưa có file.
- `016_secret_santa.sql` chưa chạy trên Supabase thật.
- Riding Santa: mã không bị đụng, hook dùng chung vẫn nằm riêng ở map `xmasin`; chưa chơi lại cả chuyến.
