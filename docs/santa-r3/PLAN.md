# Secret Santa R3 — kế hoạch và bảng theo dõi

Nhánh `santa-r3`, tách từ bản R2 đã giao (`0bd4ddf`). Không push, không deploy, không chạy SQL ở máy chủ thật.
Trạng thái chỉ ghi **ĐẠT** khi đã chạy trong game và xem khung hình thật. Còn lại ghi đúng: CHƯA LÀM / ĐÃ LÀM, CHƯA KIỂM / KHÔNG KIỂM ĐƯỢC Ở ĐÂY.

## 1. Kết quả soát R2 (G0): nguyên nhân gốc

| Lỗi | Nhóm cảnh | Nguyên nhân gốc tìm được trong mã / trong map | Cách sửa gốc |
|---|---|---|---|
| F05, U05, U06 bàn gói không khớp | S07–S16 | Lúc gói, máy quay chuyển sang một **sân khấu riêng** (`bench.js`: ván gỗ tối tự vẽ + khăn xanh + tấm lót nâu, phía sau là ảnh chụp căn phòng). Bàn thật là gỗ vàng, khăn đỏ. Hai nơi khác nhau, hai bộ vật liệu, hai bộ đèn | Bỏ sân khấu riêng. Gói ngay trên bàn thật, trong căn phòng thật, cùng đèn, cùng vật liệu |
| F07, U08–U10 bàn viết | S17–S23 | "Bàn viết" là tủ 6 ngăn, mặt cao 0,97 m, không có chỗ để chân; mặt bàn lúc viết lại là tấm da nâu ở sân khấu riêng | Dựng bàn viết thật đúng chỗ cái tủ, mặt cao 0,70 m |
| U03, U11, tay xuyên bàn | S07, S16, S17, S23 | Mặt bàn gói cao 0,79 m, mặt tủ 0,97 m; vai Bin 0,87 m, vai Vy 0,81 m; tay dài 0,24 m. Dáng "tay đặt lên bàn" hạ bàn tay xuống 0,165 m dưới vai = **thấp hơn mặt bàn** nên tay luôn nằm trong gỗ | Bục đứng 0,12 m ở bàn gói, bàn viết hạ còn 0,70 m, dáng tay tính theo cao độ mặt bàn thật |
| F02, U02 tay dính người | S01–S04 | Dáng chống hông đặt bàn tay cách trục 0,15 m trong khi thân áo rộng hơn thế, khuỷu gần như không gập: tay lẫn vào áo. Vy dùng clip IDLE có nhún | Đo bề rộng áo thật, đặt khuỷu ra ngoài, dáng đứng riêng không nhún |
| F04, U01, U04 thiệp lòi khỏi phong bì | S05, S20, S34 | Phong bì chỉ có mặt sau, lớp lót và **một** mặt túi; nắp mở ra là mặt phẳng nằm đè lên nhau; thiệp 1,60 × 1,20 trong bao 1,74 × 1,30, trượt ra sau nắp nên góc trắng lòi hai bên nắp tam giác | Dựng lại: mặt trước, mặt sau, lòng, túi, nắp là khối riêng có khe hở thật; thiệp đi trong túi, luôn trước nắp |
| F06, U07 mặt bị nhân đôi | S16, S23 và mọi chỗ hoà cảnh | Hoà cảnh = khung hình cũ mờ dần đè lên khung mới; khi chỗ cắt có **cùng khuôn mặt ở hai tư thế** thì thấy hai mặt. `release()` còn đổi nét mặt về mặc định ngay trước khi hoà xong | Cùng không gian nên máy đi liền, không cần hoà. Chỗ còn hoà: giữ nguyên người và mặt cho tới khi khung cũ tắt hẳn |
| F09 giấu / tìm | S24–S27 | Trạng thái `hide → hunt → tree` ở luật + máy chủ | Thay bằng `place` (đặt lên bàn) → `table` (hai người đồng ý) |
| F10 mở quà dưới đất cạnh cầu thang | S27–S37 | Chỗ mở cạnh (3,1; −5,45) sát lan can cầu thang | Bàn tập kết ở giữa phòng, trước lò sưởi |
| F12 ánh sáng phẳng | tất cả | Trong phòng không có đèn chính thật: mặt trời game chiếu từ ngoài, bóng 14 mm/điểm, ban đêm gần như tắt; chỉ còn vũng đèn tròn không có bóng | Dùng chính đèn có bóng của game làm đèn chính đặt trong phòng, khung bóng thu theo cảnh (1–3 mm/điểm) |
| F12 đồ chơi, giấy tối | S08–S15, S29–S32 | Ở sân khấu riêng là vật liệu PBR, ở phòng là toon: cùng món mà hai kiểu | Một kiểu toon chung, ngưỡng bóng riêng theo loại chất liệu |

## 2. Trạng thái ván chơi: cũ → mới

| Bible | Mới (rules.js + SQL) | R2 |
|---|---|---|
| INVITE | `invite` | `invite` |
| đọc nhiệm vụ | `brief` | `brief` |
| PREPARE | `prep`, chưa `sealed` | `prep` |
| GIFT_READY → CARRY | `prep`, `sealed`, chưa `placed` | `prep` (đã niêm phong) / `hide` |
| DEPOSITED, WAIT | `prep`, `placed` | `hide` (đã giấu), `hunt` |
| OPEN_CONFIRM | `table`, lệnh `agree {ok}` (rút lại được) | `tree` |
| OPENING, READ_CARD | `open`, `step` 1–4 | `open` |
| MEMORY, EXIT | `done` | `done` |

Ván cũ đang ở `hide / hunt / tree`: đưa về `prep` với món quà đã niêm phong, trên tay chủ nhân, chưa đặt lên bàn. Không mất quà, không mất thiệp. Ván cũ ở `open` và `done` giữ nguyên.

## 3. Ba trạm (toạ độ map `xmasin`, mét)

Toàn bộ mốc nằm trong `src/features/santa/stations.js` (`STATIONS`), bảng đã điền: `docs/santa-r3/ANCHORS.md`.

- **W01 bàn gói**: bàn gỗ vàng có sẵn, mặt y 0,780 (khăn 0,788), x 0,13–0,93, z −2,68…−0,72, dưới cửa sổ.
- **W02 bàn viết**: dựng mới tại chỗ cái tủ, x 10,80–11,42, z −2,07…−0,55, mặt y 0,70.
- **W03 bàn tập kết**: thay bàn trà tròn, tâm (5,70; −2,86), 1,80 × 0,80 m, mặt y 0,56. Hai chỗ quà x 5,26 và 6,14.

## 4. Thứ tự làm

G0 soát → G1 D01 luồng + D02 trạm → G2 D07 phong bì, D04 dáng, D05 tay chạm, D06 mặt → G3 D03 máy quay → G4 D09 toon, D08 đèn → G5 D10 kỷ niệm, D11 giao diện + tiếng → G6 D12 kiểm và bàn giao.
