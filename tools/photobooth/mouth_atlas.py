# Thêm 23 miệng VIBELAB_Mouth_Emotes (16–40) vào atlas decal miệng LazyRig (870×610, 5×5 ô 172×120): atlas mới 870×1.00
# (nửa trên = atlas cũ nguyên vẹn, nửa dưới = ô mới). Đổi màu như miệng cũ: nét đen → mận #541D2D (lưỡi #AB3D61, răng trắng giữ nguyên), bỏ nền.
# Cùng tỉ lệ / neo cho mọi ô mới (SVG (110, 95) → ô (86, 35), ×1.0) để to nhỏ giữa các miệng giữ đúng như sheet.
#  python3 -I mouth_atlas.py <dir_SVG> <atlas_cũ.png> <out.png> <out_cells.json>
import sys, os, re, json, subprocess, tempfile, io
from PIL import Image
SVG, OLD, OUT, OJ = sys.argv[1:5]
old = Image.open(OLD).convert('RGBA'); W, H = old.size; assert (W, H) == (870, 610)
CW, CH, S, SS = 172, 120, 1.0, 4
atlas = Image.new('RGBA', (W, H * 2), (0, 0, 0, 0)); atlas.paste(old, (0, 0))
cells = []
files = sorted(f for f in os.listdir(SVG) if f.endswith('.svg'))
for k, f in enumerate(files):
    s = open(os.path.join(SVG, f)).read()
    s = re.sub(r'<rect width="220" height="220" fill="#F5F5F5"/>', '', s).replace('stroke="black"', 'stroke="#541D2D"').replace('fill="black"', 'fill="#541D2D"')
    with tempfile.NamedTemporaryFile('w', suffix='.svg', delete=False) as t: t.write(s)
    png = subprocess.run(['rsvg-convert', '-z', str(S * SS), t.name], capture_output=True, check=True).stdout; os.unlink(t.name)
    im = Image.open(io.BytesIO(png)).convert('RGBA')
    big = Image.new('RGBA', (CW * SS, CH * SS), (0, 0, 0, 0))
    big.alpha_composite(im, (int(86 * SS - 110 * S * SS), int(35 * SS - 95 * S * SS))) if False else big.paste(im, (int(86 * SS - 110 * S * SS), int(35 * SS - 95 * S * SS)), im)
    bb = im.getbbox(); x0 = 86 - 110 * S + bb[0] / SS; x1 = 86 - 110 * S + bb[2] / SS; y0 = 35 - 95 * S + bb[1] / SS; y1 = 35 - 95 * S + bb[3] / SS
    assert x0 >= 2 and x1 <= CW - 2 and y0 >= 2 and y1 <= CH - 2, (f, x0, x1, y0, y1)
    cell = big.resize((CW, CH), Image.LANCZOS)
    col, row = k % 5, 5 + k // 5; px, py = 1 + col * 174, 1 + row * 122 - (0 if row < 5 else 0)
    # lưới cũ: ô ở (1 + c·174, 1 + r·122) trên ảnh 870×610 (offset 0.00115 / 0.00164, bước 0.2 / 0.2)
    px, py = round(0.0011494252873563218 * W + col * 0.2 * W), round(0.0016393442622950616 * H + (row - 5) * 0.2 * H) + H
    atlas.alpha_composite(cell, (px, py))
    name = re.sub(r'^Mouth_\d+_', '', f[:-4])
    cells.append({'name': 'Emote_' + f[6:8] + '_' + name, 'px': [px, py]})
    print(f, 'bbox ô', round(x0), round(x1), round(y0), round(y1))
atlas.save(OUT, optimize=True)
json.dump({'size': [W, H * 2], 'cell': [CW, CH], 'cells': cells}, open(OJ, 'w'), indent=1)
