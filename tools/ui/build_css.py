#!/usr/bin/env python3
"""tools/ui/lumina.src.css (px thiết kế) → lumina.css (rem, 1rem = 12px × --ui-scale).
Giữ nguyên: 1px (đường kẻ), px trong @media, chuỗi url(...). Chạy: python3 tools/ui/build_css.py"""
import re, os
R = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(os.path.dirname(R))
src = open(os.path.join(R, 'lumina.src.css'), encoding='utf-8').read()
def conv(m):
    v = float(m.group(1))
    if v == 1: return m.group(0)
    r = v / 12
    s = ('%.4f' % r).rstrip('0').rstrip('.')
    return s + 'rem'
out = []
for line in src.split('\n'):
    if 'KEEP-PX' in line or line.lstrip().startswith('html{font-size'):
        out.append(line); continue
    if line.lstrip().startswith('@media'):
        head, _, rest = line.partition('{')
        out.append(head + '{' + re.sub(r'(?<![\w.#-])(\d+(?:\.\d+)?)px', conv, rest) if rest else line); continue
    parts = re.split(r'(url\([^)]*\))', line)
    out.append(''.join(p if p.startswith('url(') else re.sub(r'(?<![\w.#-])(\d+(?:\.\d+)?)px', conv, p) for p in parts))
hdr = '/* SINH TỰ ĐỘNG từ tools/ui/lumina.src.css — đừng sửa tay. */\n'
tail = open(os.path.join(R, 'lumina.tail.css'), encoding='utf-8').read()   # màn loading + mở đầu: giữ nguyên px / vh, không đổi đơn vị
open(os.path.join(ROOT, 'lumina.css'), 'w', encoding='utf-8').write(hdr + '\n'.join(out) + tail)
print('lumina.css', len(hdr + '\n'.join(out)), 'bytes')
