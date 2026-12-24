# HANA lite — nướng graph HANA ra texture

Graph HANA (BL_GROUPS / BL_MATS trong npr-graphs.js) được tách làm 2 phần:
- **tĩnh**: chỉ phụ thuộc toạ độ Object ở rest pose / UV / hằng số (noise, voronoi: pigment, nét cọ, breakup) → nướng ra texture
- **động**: ánh sáng (Shader to RGB), rim, gloss, AO, bóng đổ, hạt giấy màn hình, đọc ảnh da / makeup / mắt → giữ nguyên graph lúc chạy

Quy trình (đường dẫn trong script là của máy build):
1. `bakeprep.py` — UV atlas riêng `_BAKEUV` cho mọi primitive dùng graph HANA (1 atlas / vật liệu, chart theo pháp tuyến, có đệm chống seam).
   Card tóc (`--hair=HAIR_Hair`): mỗi card 1 chart theo UV card chuẩn hoá 0–1, giãn không đẳng hướng (vân pigment chạy dọc card).
   `setprep.py` — 8 tấm rèm chung 1 hình học + 1 atlas, 2 lớp Solidify dùng chung texel.
2. `codegen.py` — phân tích luồng dữ liệu graph (gập hằng, bỏ nhánh tắt) → GLSL nướng + GLSL runtime.
3. `bake.mjs` + `bake.html` — nướng trên GPU (headless), PCA (sai số < 1.6/255 / kênh) → ảnh RGB; rèm 7 màu PCA chung 1 bộ ảnh.
4. `finalize.py` — module `src/features/photobooth/hana-lite*.js` + ảnh webp (tên có hash).
5. `quant.py` / `squeeze.py` — KHR_mesh_quantization: morph int16/int8 (hệ số ở `extras.morphScale`, `dequantMorphs()` nhân lại lúc tải), quaternion animation int16, normal int8, UV uint16.

Xem bản graph gốc để so: thêm `?pbgraph` vào URL (photobooth).
