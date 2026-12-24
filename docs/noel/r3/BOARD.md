# Riding Santa, Round 3: bảng việc

Nhánh riêng `r3/riding-santa` (đã đẩy lên GitHub, bản thử riêng `vibelab-world-r3.vercel.app`; chưa vào `main`). Điểm phục hồi: tag `r3-baseline` = `b1310be`.
Nguồn: *Production Master Bible R3* (154 trang, sha256 `1a19968c…`), video baseline `Chuyen_xe_nhac_moi.mp4` (sha256 `29df39ad…`).

| Gate | Department | Trạng thái | Phụ thuộc |
|---|---|---|---|
| G0 | 16 baseline · 15 profiling · 08/13 manifest | Xong phần đo được ở đây. GPU thật: NOT TESTED | |
| G1 | 03 World continuity | Đã làm, gate chưa đóng (thiếu test máy thật), chờ duyệt. Xem `D03.md` | |
| G1 | 01 Environment art | Đã làm, gate chưa đóng (thiếu máy thật). Xem `D01_D02.md` | 03 |
| G1 | 02 Modeling & material | 48 model Meshy xong, gate chưa đóng. Xem `D01_D02.md` | 01 |
| G2 | 04 · 05 · 06 | Đã làm, gate chờ duyệt hình. Xem `D04_D17.md` | G1 |
| G3 | 07 · 08 | Đã làm, gate chờ duyệt hình | G2 |
| G3 | 17 Voice | Đã ghép, mặc định tắt, chờ nghe (`?vo=1`) | |
| G4 | 09 · 10 · 13 | Đã làm, midtone đã đo lại, chờ duyệt hình | G3 |
| G5 | 11 · 12 · 14 | Đã làm. 14 chờ tai người nghe | G4 |
| G6 | 15 Optimization | Đã đo máy thật, ổn định. Bản cuối chưa đo lại trọn chuyến | tất cả |
| G6 | 16 Release QA | Qua trên máy giả lập. Hai máy thật: NOT TESTED | tất cả |

## Phiếu lỗi đã có bằng chứng (gom lúc đo baseline)

| Mã | Mức | Dept | Cảnh | Quan sát | Nguyên nhân |
|---|---|---|---|---|---|
| R3-001 | P0 | 03 | S03D–S03F | Chân trời là 26 cụm nhà sáng trắng rời nhau | Đã xác minh: shader cho cả mảng tường phát sáng, nhà rải theo cụm. **Đã sửa** |
| R3-002 | P0 | 03 | S14C–S16B | Xe đứng yên khoảng 25 giây trước cây | Đã xác minh: tuyến có đoạn HOLD. **Đã sửa** |
| R3-003 | P1 | 03 | S11 | Hồ băng là đoạn lặng nhưng xe bay 31–36 m/s, nhanh hơn đoạn gió (26 m/s) | Đã xác minh: đồng hồ quãng đường tăng dần đều. **Đã sửa** |
| R3-004 | P0 | 03/06 | S16D | Xe rơi thẳng 4,6 m xuống sân | Đã xác minh: chỉ có 1,5 m chuyển động ngang. **Đường bay đã sửa**; vó và lực còn ở 04, 06 |
| R3-005 | P1 | 10/01 | S03D | Nền rừng xanh lá giữa cây tuyết | Đã xác minh: nền chỉ phủ 38 % tuyết ở chỗ không dựng cỏ. **Đã sửa** |
| R3-006 | P1 | 03 | màn đen | Mạng treo khi tải thành phố thì màn đen không có lối ra (đi một mình) | Đã xác minh trong mã. **Đã sửa**, nhánh này chưa chạy thử với mạng treo thật |
| R3-007 | P0 | 13 | S15A | Sao trên cây chỉ còn nửa trên, đỉnh cây còn mẩu vàng | Đã xác minh: lưới sao bị cắt ở cao độ 44,55 m, hai cánh dưới vẫn dính vào cây |
| R3-008 | P0 | 04 | S03B, S16D | Mắt tuần lộc: vừa có nét mắt nhắm cong, vừa có hốc đen bên dưới | Giả thuyết: hai lớp mắt cùng hiện hoặc lệch tâm. Cần đối chiếu GLB gốc |
| R3-009 | P0 | 13/11 | S12D | Cả khối nhà và tuyết cháy trắng khi bật đèn | Đã xác minh: sóng sáng cộng vào mọi bề mặt; cửa sổ đã sáng sẵn từ trước |
| R3-010 | P1 | 04 | toàn chuyến | Xe đỏ nâu tối, viền vàng không có ánh kim | Giả thuyết: thiếu phản xạ môi trường. Cần so với bản Blender |
| R3-011 | P1 | 07 | S12E, S15C | Vy nhắm mắt kéo dài | Cần đo khung nhắm mắt |
| R3-012 | P1 | 08 | S05E, S10B, S12E, S13D, S16F | Đảo hướng xe trên màn hình giữa hai cảnh liền nhau | Đo từ máy quay runtime |
| R3-013 | P1 | 06 | S16E | Vy đứng sau khi xuống xe dùng clip `REST` (bị xoay 90°) thay vì `IDLE` | Đã biết từ ghi chú Secret Santa |
| R3-014 | P1 | 01/02 | S07A–S08A | Cây thông tầng cứng, nhà khối hộp, ống khói đen ở tiền cảnh | Đã xác minh: cây chỉ 306 tam giác. **Đã sửa** bằng model Meshy |
| R3-015 | P2 | 01 | S16D | Dải sáng trắng nằm ngang sát sàn cạnh tường nhà | Chưa rõ vật thể |
