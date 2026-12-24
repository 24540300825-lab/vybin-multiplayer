# Chuyến xe Noel Expanse (S00–S53)

> **Round 2 (23.12):** bảng cảnh, đèn, giao diện QTE và âm thanh đã thay. Đọc `docs/noel/ROUND2.md` và `docs/noel/SHOT_MANIFEST.md` trước; số cảnh S00–S53 bên dưới là của Round 1.

Hợp đồng: `VIBELAB_Noel_Expanse_Cinematic_QTE_Direction_Bible` (22.12). Bản đồ: `Noel_Expanse_World.blend`.

| Tệp | Việc |
|---|---|
| `src/features/xmas-ride.js` | điều phối: mời, chuyển pha, nhân vật, xe, máy quay, 5 sự kiện, trả trạng thái |
| `src/features/noel/timeline.js` | 54 cảnh gốc + 8 cảnh phụ (hậu tố chữ), mốc quãng đường, luật 5 QTE, phiên hai người. Thuần logic |
| `src/features/noel/route.js` | tuyến C00–C05 theo toạ độ Blender, đồng hồ tối thiểu độ giật, hướng / nghiêng xe. Thuần logic |
| `src/features/noel/shots.js` | vị trí máy, điểm nhìn, tiêu cự, DOF, chỗ đặt phím từng cảnh. Thuần logic |
| `src/features/noel/perf.js` | bảng diễn xuất theo cue (nhìn, thân, tay, nét mặt) |
| `src/features/noel/actor.js` | lớp cộng thêm lên xương (thân, đầu, IK tay, nắm tay); trả xương lại mỗi khung |
| `src/features/noel/rig.js` | xe, tuần lộc, dây cương, đèn lồng, chuông, túi quà, quà, sao cầm tay |
| `src/features/noel/stage.js` | cảnh three riêng cho thành phố, đèn, hậu kỳ, DOF, tuyết / gió / hạt |
| `src/features/noel/world.js` | nạp và vẽ thành phố (`assets/noel/`, 12,8 MB + 3 ảnh) |
| `src/features/noel/ui.js` + `tools/ui/lumina.src.css` mục 12 | đồ hoạ QTE (canvas), màn đen, tổng kết |

## Pha
`IDLE → INVITE → READY → ROOF (S00–S10, 20,5 s) → đen: tải, đổi cảnh, hai máy báo rdy, A hẹn giờ → CITY (S11–S51, 152,8 s) → đen → LAND (S52–S53, 7,7 s) → trả trạng thái`.
Đi đôi chạy theo đồng hồ chung (lệch đo lúc mời). Người kia rời / rớt mạng: trợ lý lo tiếp vai đó, chuyến luôn tới đích. Đi một mình: khựng máy hoặc ẩn tab thì chuyến đứng chờ.
Thành phố là cảnh thứ hai trong cùng engine, không phải đổi map qua iframe. Cảnh sân thượng đứng yên trong bộ nhớ, không ẩn / hiện từng vật.

## Dựng lại thành phố từ .blend
```
python3 tools/noel/export_world.py world.blend dump/     # pip install bpy
python3 tools/noel/dump_to_near.py                        # gom lưới gần
node tools/noel/pack_world.mjs                            # world.bin / world.json
python3 tools/noel/bake_maps.py dump/ maps.npz light.webp # vũng đèn, bóng, độ cao mái
```
## Kiểm
```
node tools/noel/ride_test.mjs                                   # luật QTE, phiên, bảng cảnh
node tools/noel/survey.mjs s.json && python3 tools/noel/survey.py s.json maps.npz route.png
node tools/noel/cam_survey.mjs c.json && python3 tools/noel/cam_survey.py c.json maps.npz
```
F8 → "Noel Expanse · cảnh S00–S53": nhảy tới từng cảnh. `window.__xmasRide.jump('S47')` làm việc tương tự.

## Phím
| | A (người mời, cầm cương) | B |
|---|---|---|
| Gió | giữ SPACE rồi thả | E trong nhịp |
| Kênh | D rồi A theo khúc cua | SPACE × 2 |
| Túi quà | giữ SPACE | E × 3 |
| Chuông | SPACE × 3 cùng nhịp | SPACE × 3 cùng nhịp |
| Cây Royal | giữ SPACE, thả đúng nhịp | E đúng nhịp |
