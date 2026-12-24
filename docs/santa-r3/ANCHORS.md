# Secret Santa R3 — ba trạm, mốc toạ độ, sơ đồ trạng thái

Nguồn duy nhất: `STATIONS` trong `src/features/santa/stations.js`. Mọi cảnh quay, dáng đứng, vật trên bàn đọc từ đây; sửa một chỗ là cả vòng theo. Đơn vị mét, map `xmasin`, `yaw` radian (0 = nhìn về +z).

## Trạm

| | W01 bàn gói quà | W02 bàn viết thiệp | W03 bàn tập kết |
|---|---|---|---|
| Vật | bàn gỗ vàng có sẵn dưới cửa sổ | bàn viết dựng mới, chỗ tủ ngăn kéo cũ | bàn dài dựng mới, chỗ bàn trà tròn cũ |
| Tâm mặt làm việc | 0,525 · 0,7935 · −1,68 | 11,075 · 0,7055 · −1,31 | 5,70 · 0,6105 · −2,86 |
| Khung bàn (x; z) | 0,13…0,93; −2,68…−0,72 | 10,80…11,42; −2,07…−0,55 | 4,74…6,66; −3,26…−2,46 |
| Người chơi đứng | 1,115 · −1,68, nhìn về bàn, trên bục 0,12 | 10,635 · −1,31 | sau bàn: Bin 5,20 · −3,45, Vy 6,20 · −3,45 |
| Chỗ người kia nếu cùng lúc tới | 1,12 · −0,86 | 10,60 · −2,02 | |
| Lời nhắc E | 0,75 · 1,30 · −1,68 | 10,95 · 1,18 · −1,31 | 5,70 · 1,02 · −2,86 |
| Nguồn sáng thấy được | đèn bàn cạnh cửa sổ | đèn chao xanh | nến giữa bàn, lò sưởi |

W03, trước mặt mỗi người (toạ độ x · z; mặt bàn y 0,61):

| | Bin mở | Vy mở |
|---|---|---|
| món quà | 5,20 · −3,115 | 6,20 · −3,115 |
| phong bì | 5,51 · −3,10 | 5,89 · −3,10 |
| nắp hộp đã nhấc | 4,93 · −3,10 | 6,47 · −3,10 |
| giấy vo | 4,94 · −2,66 | 6,46 · −2,66 |

Cỡ thật: món quà `GS` = 0,172 (hộp 21,5 × 17,2 × 21,5 cm), thiệp `CS` = 0,115 (18,4 × 13,8 cm). Cùng một con số khi ở bàn, trên tay và lúc mở.

Người tặng đứng ở chỗ người nhận sẽ đứng, nên quà đặt xuống là đúng chỗ, không phải dời.

## Trạng thái

```mermaid
stateDiagram-v2
  [*] --> invite
  invite --> brief: nhận lời
  invite --> void: từ chối / hết hạn
  brief --> prep: cả hai "Sẵn sàng"
  state prep {
    [*] --> lam: gói quà, viết thiệp (thứ tự tự do)
    lam --> om: seal (ôm quà lên, không sửa được nữa)
    om --> dat: place (đặt lên bàn tập kết)
  }
  prep --> table: cả hai đã đặt
  table --> table: agree / rút lại
  table --> open: cả hai agree
  open --> done: cả hai đọc xong (bước 1 nơ, 2 giấy, 3 nắp, 4 thiệp)
  done --> [*]: lưu kỷ niệm
  prep --> void: dừng ván
  table --> void: dừng ván
  open --> void: dừng ván
```

Vào lại trang ở pha nào thì đứng tiếp ở pha đó: quà đang ôm vẫn trên tay, quà đã đặt vẫn trên bàn. Riêng lúc đang chờ người kia ở bàn mà tải lại: tự rút đồng ý, tới bàn bấm lại (vì người chơi không còn đứng ở bàn).

## Thứ người kia nhìn thấy

| Pha | Người kia thấy | Không bao giờ gửi đi |
|---|---|---|
| chuẩn bị | "đang chuẩn bị", dáng đang gói / đang viết | món gì, thiệp gì, nháp |
| ôm quà, đã đặt | vỏ hộp: giấy, nơ, đồ trang trí; màu phong bì, dấu sáp | món bên trong, lời thiệp, có mấy lớp hộp |
| mở nắp (bước 3) | món quà | lời thiệp |
| mở phong bì (bước 4) | thiệp | |
