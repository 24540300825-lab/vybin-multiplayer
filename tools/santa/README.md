# Bộ quà Secret Santa: sửa model rồi đưa lại vào game

1. Mở `VIBELAB_SecretSanta_Gifts.blend` (Blender 5.2). Mỗi món là một object `GIFT_*`, đồ trang trí là `DECO_*`. **Giữ nguyên tên**; mesh, màu, tỉ lệ sửa thoải mái (đáy món quà ở z = 0, mặt nhìn về -Y).
2. Lưu file .blend.
3. `python3 tools/santa/pack_gifts.py VIBELAB_SecretSanta_Gifts.blend gifts_game.glb` gộp màu vào đỉnh, còn 5 vật liệu (cần `pip install bpy==5.2.*`).
4. `node tools/santa/pack.mjs gifts_game.glb assets/santa/gifts.glb` nén.
5. Mở `tools/santa/thumbs.html` để chụp lại ảnh nhỏ `assets/santa/thumbs.webp` (8 cột × 160 px, đúng thứ tự `ATLAS` trong `src/features/santa/catalog.js`).
6. `python3 tools/build_manifest.py`.
