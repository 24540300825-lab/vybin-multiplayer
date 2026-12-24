#!/usr/bin/env python3
"""Sinh src/manifest.js từ thư mục assets/ (kích thước + hash để cache-bust).
Chạy lại mỗi khi thay/ thêm file trong assets/:   python3 tools/build_manifest.py"""
import os, hashlib, json
root = os.path.join(os.path.dirname(__file__), '..')
ad = os.path.join(root, 'assets')
m = {}
for f in sorted(os.listdir(ad)):
    p = os.path.join(ad, f)
    if not os.path.isfile(p): continue
    h = hashlib.md5(open(p, 'rb').read()).hexdigest()[:8]
    m[os.path.splitext(f)[0]] = {'file': f, 'v': h, 'size': os.path.getsize(p)}
# file trong thư mục con (nhân vật HANA: LazyRig_*.json, trọng số .bin, texture nướng, texture photobooth…): assets/ cache immutable 1 năm
# → tải phải kèm ?v=hash, không thì trình duyệt giữ bản cũ lệch với GLB mới (vurl)
deep = {}
for dp, dn, fn in os.walk(ad):
    for f in sorted(fn):
        p = os.path.join(dp, f); deep[os.path.relpath(p, ad).replace(os.sep, '/')] = hashlib.md5(open(p, 'rb').read()).hexdigest()[:8]
deep = dict(sorted(deep.items()))
open(os.path.join(root, 'src', 'manifest.js'), 'w').write(
    '// TỰ SINH bởi tools/build_manifest.py — đừng sửa tay\nexport const FILES = ' + json.dumps(m, indent=1) + ';\n'
    + 'export const DEEP = ' + json.dumps(deep, separators=(',', ':')) + ';\n'
    + "// 'assets/…' → 'assets/…?v=hash' (mọi file trong assets/, kể cả thư mục con)\n"
    + "export const vurl = u => { const k = u.replace(/^\\.?\\/?assets\\//, ''), h = DEEP[k]; return h ? u + (u.includes('?') ? '&' : '?') + 'v=' + h : u; };\n")
print(json.dumps(m, indent=1))
