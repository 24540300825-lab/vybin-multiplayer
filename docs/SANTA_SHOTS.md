# Secret Santa — soát hiện trạng, danh sách cú máy, mốc âm thanh

Theo Quality Directive 42 trang. Tài liệu này đi cùng **cổng duyệt A** (3 cảnh mẫu). Trạng thái: `MẪU` = đã làm lại, chờ duyệt · `CHỜ` = còn là bản cũ, làm sau khi duyệt mẫu.

## 1. Mốc so sánh

Bản trước: commit `612938c` (nhánh máy này `feat/secret-santa`), nền `e9d80bc`. Ảnh "trước" lấy từ phim `SecretSanta_ChoiThu.mp4` của đúng bản đó.

| Cảnh | Bản trước (đo trên phim) | Lỗi gốc | Mức |
|---|---|---|---|
| Mở đầu | toàn cảnh xa, viền trắng cháy sáng, đếm 3-2-1 | không có ánh sáng riêng cho cảnh quay; ống kính chung một cỡ | P0 |
| Phong bì | tấm HTML phẳng nổi trên màn hình | không phải vật trong phòng, không có bóng, không dính bàn | P0 |
| Vào / ra bàn | màn khói che cả hình, 4 lần mỗi ván | che chỗ nối thay vì nối | P0 |
| Thắt nơ | nơ phình ra từ cục tròn; dải quấn ngược chiều tay kéo | nút là quả cầu; đường quấn sinh ngược | P1 |
| Sáp | cục sáp phóng to đều, con dấu là hình in | không có rót, ấn, giữ, nhấc | P1 |
| Mở quà | hộp biến mất sau khói, quà bay lơ lửng và xoay vòng | không có nguyên nhân vật lý, không có sức nặng | P0 |
| Phản ứng | không có mặt nhân vật nào giữa lúc thấy quà và lúc đọc thiệp | thiếu cảnh | P0 |
| Đồng hồ 6:00 | hiện suốt lúc làm quà, gõ nhịp 15 giây cuối | tạo áp lực sai chỗ | P1 |
| Chữ công cụ | 12–13 px ở 720p | cỡ chữ theo rem của game, không phóng cho bàn | P1 |

## 2. Danh sách cú máy

Ống kính quy về cảm biến cao 24 mm. Giờ tính từ đầu cảnh, giây.

### Mở đầu (chung hai máy, mốc giờ máy chủ)

| Mã | Giờ | Ống kính | Trước / giữa / sau | Diễn xuất | Tiếng | Cắt | TT |
|---|---|---|---|---|---|---|---|
| S01 | 0 – 2,1 | 31→33, đẩy nhẹ | thảm / hai người + bàn trà / cây thông, lò sưởi | Bin giấu tay sau lưng; Vy ngó nến rồi quay sang | chuông nhỏ | thẳng | MẪU |
| S02 | – 4,15 | 44 | bàn nến / hai người, trục 180° / lò sưởi, cửa sổ xanh | Bin nghiêng tới gọi; Vy khựng, quay sang | "Ê!" | theo ánh mắt | MẪU |
| S02V | – 5,35 | 47 | nến mờ / Vy / đèn cây | tay lên cằm, nghiêng đầu | | ngược góc | MẪU |
| S02B | – 7,35 | 47 | nến mờ / Bin / cây thông | lấy phong bì từ sau lưng | giấy, "Rồi nha…" | ngược góc | MẪU |
| S02V′ | – 8,45 | 47 | | che miệng cười | "Ai nói ai đó!" | phản ứng | MẪU |
| S03 | – đọc xong | 50→53 | phong bì / nến, bánh / ghế đỏ tối | tay Bin đẩy phong bì trượt vào khung | giấy trượt, dấu sáp bật, nắp mở | theo vật | MẪU |
| Thẻ | người đọc tự bấm | | thẻ giấy thật 60% khung | | gấp giấy | | MẪU |
| S04 | 1,45 | 44 | như S02 | gật đầu, mỗi người ngoảnh về bàn của mình | chuông | | MẪU |
| S04b | 1,15 | 40→37, đi cùng người chơi | | bước đi | | cắt trên động tác quay người | MẪU |
| Trả máy | 0,95 | | | | | HUD chỉ hiện khi đã điều khiển được | MẪU |

### Bàn gói quà: nơ

| Mã | Giờ | Máy | Vật / động tác | Tiếng | TT |
|---|---|---|---|---|---|
| D00 | 0 – 1,15 | qua vai 38→41, rồi lao vào mặt bàn | mắt xuống → người cúi → hai tay lần lượt đặt bàn | | MẪU |
| C05a | tay kéo | xéo 20° / 60° | cuộn vải lăn ở đầu dải, dải còn chùng → cắt → siết, hộp nhún | cuộn lăn, kéo cắt, siết | MẪU |
| C05b | tay kéo | 53 mm, tiến 0,45 | hai đầu dựng → hai vòng phồng lệch → kéo gọn, nút quấn thật | vải theo tốc độ tay | MẪU |
| C05c | 0,39 | tiến gần | giữ căng 0,2 → giật 0,185 → vòng nảy, đuôi đung đưa 1,35 | rít dần → khựng → nảy | MẪU |
| C06 | 2,0 | 60 mm, thấp 11,5°, nền đèn mờ | vệt sáng lướt qua lụa một lần; giao diện lùi hết | leng keng rất nhỏ | MẪU |

### Bàn viết thiệp: sáp

| Mã | Giờ | Máy | Vật / động tác | Tiếng | TT |
|---|---|---|---|---|---|
| W03a | 1,1 | trên cao | thiệp vào bao → nắp gập | giấy, gấp | MẪU |
| W03b | giữ 1,35 | 60 mm, 41° | muỗng nghiêng, dòng sáp chảy, vũng loang chậm dần | sáp sánh | MẪU |
| W04a | 0,3 | 60 mm, 35° | con dấu nhấc lấy đà → ấn thẳng xuống | | MẪU |
| W04b | 0,54 + giữ 0,12 | tiến nhẹ | sáp phình mép, dấu lắc rất nhẹ | trầm, mềm | MẪU |
| W04c | 0,23 → bật | | sáp níu lại, nắp thư nhấc theo 2°, rồi bật ra | kéo dính → bật | MẪU |
| W04d | 1,8 | cận 60 mm | hình nổi thật, đèn chiếu xiên 21°, không pháo giấy | leng keng | MẪU |

### Mở quà + phản ứng

| Mã | Giờ | Máy | Diễn xuất / vật | Tiếng | TT |
|---|---|---|---|---|---|
| R01 | −5,2 – −3,15 | 31→33 | hai người bên cây, hai hộp dưới chân | chuông | MẪU |
| R02 | – −1,15 | 44, chuyển nét Bin → Vy | nhìn nhau, gật | "Sẵn sàng chưa?" "Khoan khoan… rồi!" | MẪU |
| R02b | – 0 | 46→50 | hộp của mình; không đếm ngược | | MẪU |
| R03a | tay kéo | 47 mm | tháo nơ, giấy mở ra nằm phẳng dưới hộp, nhấc nắp | vải, băng keo, giấy | MẪU |
| R03b | 0,43 | tiến | nắp dừng trên tay, ánh ấm trong hộp | lặng | MẪU |
| R03c | 1,2 | 60 mm nhìn vào lòng hộp | nắp đặt sang bên có nảy; món quà nằm trong giấy lót | nắp chạm | MẪU |
| R03d | 1,18 | hạ thấp ra trước | bốn vách ngả lần lượt, món quà nhún rồi đứng vững | 4 tiếng chạm | MẪU |
| R03e | 0,48 rồi 1,5 | 60 mm | giữ yên → tên ở góc dưới trái → pháo giấy hai bên, phía sau | tiếng riêng của món | MẪU |
| R04a | 1,9 | 40, người nhận ôm món | nhìn quà → cười → mắt lên trước, đầu theo | câu thoại nhận quà | MẪU |
| R04b | 1,3 | 40, người tặng | mím → cười, lấy tay che | | MẪU |
| F01 | 2,35 | 44, hai người | ôm món vào ngực, nghiêng về nhau | | MẪU |
| R05 | người đọc tự bấm | | chọn phản ứng, rồi mới "Đọc thiệp" | | MẪU |

### Còn là bản cũ

C01–C04 (chọn món, gấp giấy, trang trí: mới bỏ khói và sửa ánh sáng), W01–W02 (viết thiệp: mới phóng chữ), F gửi quà ở bàn trà, H01 giấu, H02 tìm, thiệp lúc đọc, F01 kết ván, F02 kỷ niệm. Nhạc nền A/B/C và giọng theo bản chọn: chưa có file.

## 3. Ánh sáng

`src/features/santa/film.js` (`LIGHT`) cho phòng, `bench.js` (`LOOK`) cho bàn. Mỗi cảnh có đèn chính, đèn nền, viền sáng, độ mở ống kính riêng. Chỉ đặt lại **giá trị** đèn sẵn có sau khi game tính xong từng khung, thoát cảnh là trả nguyên; không đổi shader, mesh, xương hay vật liệu nhân vật. Suốt ván là chập tối (20:09) trên máy người chơi; đồng hồ và giờ thật của game không đổi.

## 4. Kiểm sau khi sửa (3 cảnh mẫu)

| Việc | Kết quả |
|---|---|
| Luật chơi, bản JS và bản SQL (PGlite) | ĐẠT 60/60 mỗi bản |
| Dừng ván ở 8 thời điểm, tải lại trang ở 5 pha, mở tiếp quà sau tải lại | ĐẠT |
| Vào / ra bàn 10 lần: trả điều khiển, không sót vật, số khối và ảnh đứng yên từ lần 2 | ĐẠT |
| 16 đồ trang trí dựng lại đúng; bấm gửi 10 lần chỉ ra một món | ĐẠT |
| Giảm chuyển động: gói giấy + thắt nơ xong chỉ bằng phím Space; hoàn tác nơ | ĐẠT |
| Hộp lồng 1 lớp + tờ giấy trêu + đọc thiệp + ra ngoài chờ | ĐẠT (một ván) |
| Cảnh bàn gói đủ 16 đồ | 205 lượt vẽ, 108 nghìn tam giác (trong nhà: 566 / 2,37 triệu) |
| Số khung hình / giây khi thêm chuyển nét, trên máy có card đồ hoạ | **CHƯA KIỂM** |
| Hai máy thật, mạng thật; máy của Vy ở cảnh phản ứng | **CHƯA KIỂM** (Vy trong phim là người chơi giả lập) |
| Âm lượng, cảm giác tiếng qua loa thật | **CHƯA KIỂM** (chỉ đo mức, không nghe được) |

## 5. Lỗi còn thấy trong 3 cảnh mẫu

- P2: tay Bin khi ôm quà còn lún nhẹ vào viền áo trắng; găng và thân áo cùng màu nên khó đọc bàn tay.
- P2: nhìn nghiêng, tóc Vy che khoé miệng nên nụ cười chưa rõ ở cú hai người.
- P2: đốm đèn hậu cảnh ở bàn bị bẹt ngang.
- P2: tối khoảng 0,25 giây ở mỗi lần cắt giữa phòng và bàn (che lúc đổi cảnh).
- P2: lúc đọc thiệp, thiệp mở đôi chạm mép trái màn hình và sát vách hộp phía sau (thuộc phần chưa làm).
