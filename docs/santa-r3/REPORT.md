# Secret Santa R3 — báo cáo (24.12.2026)

Ghép sẵn lên `main` 6606900. Kiểm trong game thật (bản thử dữ liệu giả), máy không có GPU. Ba mức: **ĐẠT** = đã chạy và xem hình; **MỘT PHẦN**; **CHƯA THỬ**.

## Từng phần việc

| Phần | Cảnh | Lỗi gốc | Đã làm | Kiểm | Còn lại |
|---|---|---|---|---|---|
| D01 luồng | S24–S27, S39 | trạng thái giấu → tìm → ra cây ở cả luật và máy chủ | ôm quà → đặt → chờ → cả hai xác nhận → mở; ván cũ tự chuyển, không mất quà | ĐẠT: luật 124/124; hai trang chơi trọn vòng 35/35 | |
| D02 ba bàn | S07, S17, S24, S27 | bàn cận cảnh là sân khấu riêng; "bàn viết" là tủ ngăn kéo | gói, viết, mở ngay trên bàn thật trong phòng | ĐẠT | |
| D03 máy quay | S01–S39 | cắt sang sân khấu khác rồi hoà | máy đi liền từ game vào bàn, vòng bên cạnh người; đèn tan dần theo | ĐẠT: 3.227 khung không có khung đen, không nháy | cần người duyệt nhịp phim |
| D04 dáng | S03, S06, S16, S23, S36 | tay chống hông lẫn vào áo; Vy dùng clip nhún | khuỷu ra ngoài áo; Vy đứng tĩnh suốt ván | ĐẠT cả hai nhân vật | ngoài Secret Santa Vy vẫn dùng dáng cũ của game |
| D05 tay chạm vật | S07, S24, S25, S32 | mặt bàn cao hơn vai; tay không theo vật | tay tính từ cao độ bàn thật; vật chỉ rời bàn khi tay đã chạm; ôm quà khi đi lại; đặt phong bì không xuyên tay | ĐẠT | mút bàn tay liền ngón nên không có từng ngón cầm |
| D06 mặt | S16, S23 | khung cũ mờ đè khung mới | không hoà trong cùng không gian; mặt chỉ đổi sau khi khung cũ tắt | ĐẠT | |
| D07 phong bì | S05, S20, S34 | chỉ có một mặt túi | mặt trước, sau, lòng, túi, nắp là khối riêng; thiệp đi trong túi | ĐẠT | |
| D08 ánh sáng | tất cả | không có đèn chính có bóng trong phòng | đèn có bóng của game đặt trong phòng theo từng bàn; lúc chơi thường viền lông không cháy | ĐẠT | |
| D09 toon | S08–S15, S29–S32 | hai loại vật liệu | một hệ toon, 11 nhóm chất liệu | ĐẠT: xem đủ 44 món, 10 giấy, 4 loại ruy băng; 44 món đều lọt hộp | 9 món nội thất dùng model đơn giản có sẵn của game |
| D10 kỷ niệm | S37–S39 | tấm bảng phẳng, không có ảnh | cuốn sách: ảnh chung thật, hai món quà, hai tấm thiệp đọc được | ĐẠT: có / không ảnh, chữ dài, nhiều ván, thiếu quà, màn hình thường và màn siêu rộng | chủ dự án chọn A / B / C |
| D11 giao diện, tiếng | tất cả | chữ cũ về giấu / tìm; hai nhãn chồng nhau | bỏ hết; tới bàn chỉ còn phím E; nhạc SECRET SANTA lặp suốt ván | hình ĐẠT | nghe tiếng: CHƯA THỬ |
| D12 ghép, kiểm | tất cả | | bảng dưới | | |

## Kiểm hai người (hai trang riêng, cùng máy)

| Việc | Kết quả |
|---|---|
| mời, từ chối, huỷ, mời ngược lại | ĐẠT |
| trọn vòng, mỗi người một nhịp, bấm dồn, đặt quà cùng lúc, đồng ý cùng lúc, rút đồng ý | ĐẠT |
| không lộ món quà / lời thiệp trước lúc mở (kiểm ở 6 thời điểm, cả hai phía) | ĐẠT |
| tải lại trang ở 10 thời điểm | ĐẠT 16/16 |
| dừng ván ở 32 thời điểm, gồm giữa phim và lúc đang vào bàn | ĐẠT |
| mở / dừng 10 lần, vào ra mỗi bàn 10 lần | ĐẠT, bộ nhớ hình không tăng |
| các map khác mở bình thường sau khi ghép | ĐẠT (mở map, chưa chơi lại trọn chuyến Riding Santa) |
| Supabase thật, hai máy hai mạng | CHƯA THỬ (SQL mới chạy trong PostgreSQL giả lập) |
| FPS trên máy có card đồ hoạ | CHƯA THỬ. Lượt vẽ: chơi 1.130, bàn gói 556, bàn viết 488, mở quà 671. Phần tính toán khoảng 0,45 ms mỗi khung, bằng lúc không chơi |

## Lỗi tìm ra và sửa trong lúc kiểm

Dừng ván lúc đang bước vào bàn thì kẹt máy quay · quà trên tay người kia đứng lại giữa phòng khi mình đặt quà · tay buông khi đi trong lúc hộp vẫn lơ lửng · tải lại trang thì quà biến mất khỏi tay / bàn · hộp nguyên hiện lại đè lên hộp đã mở · lời nhắc E ở bàn viết bị tường che nên không hiện · giấy cũ còn sót cắm vào hộp quà.

## Thay đổi giọng cần duyệt

F01_1 (Bin) cắt còn "Signed, sealed." vì câu cũ nhắc chuyện giấu quà. Hai câu tìm quà G01 đã bỏ. Không thu câu mới.

## Tiếng động gắn với hành động

giấy: trải, gập, bóc, vo · băng keo: kéo, xé, dán · ruy băng: quấn, cắt, siết · hộp: đặt xuống, nắp · phong bì: rút, đặt · bút, sáp rót, ấn dấu, nhấc dấu · chuông khi đủ hai người · màn trập máy ảnh. Nhạc nhỏ lại khi có thoại.

Phim trọn vòng quay từ phía Bin, Vy do máy đóng; hai đoạn máy vào và rời bàn đã được chỉnh êm hơn sau khi quay.
