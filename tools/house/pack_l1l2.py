#!/usr/bin/env python3
"""Gói VibeLab L1/L2 (22/12) → asset game.   python3 pack_l1l2.py <thư mục đã giải nén 3 zip> <repo> <GLB ngoại thất L2 gốc>
 - KHÔNG đổi lưới / UV / animation / transform. Texture: mỗi ảnh khác nhau lưu 1 file (assets/vl/<md5>), 7 map dùng chung; PNG → WebP LOSSLESS (từng điểm ảnh y hệt), JPEG giữ nguyên byte.
 - tên vật liệu trả về tên gốc (extras.vlOriginalMaterial) để mọi luật theo tên của game (đèn, kính, tường khoét, tuyết…) chạy như cũ; tên đầy đủ ở extras.vl.
 - ngoại thất: bỏ 22 node VLX_ (thành kit instancing riêng, build_garden_kit.mjs KIT=house) và trả lại hoa bồn cửa sổ gốc cho 3 L2_Upgrade_*_Front (mùa Noel game tự ẩn, dùng VLX)."""
import sys, json, struct, hashlib, io, os, glob, re
import numpy as np
from PIL import Image
SRC, REPO, BASE = sys.argv[1:4]
OUT = os.path.join(REPO, 'assets/vl'); os.makedirs(OUT, exist_ok=True)
def load(f):
    b = open(f, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), memoryview(b)[20 + n + 8:]
def view(j, b, i): v = j['bufferViews'][i]; o = v.get('byteOffset', 0); return bytes(b[o:o + v['byteLength']])
done = {}
def ext(data, mime):
    h = hashlib.md5(data).hexdigest()[:12]
    if h in done: return done[h]
    old = glob.glob(os.path.join(OUT, h + '.*'))
    if old: done[h] = 'assets/vl/' + os.path.basename(old[0]); return done[h]
    if mime == 'image/png':
        im = Image.open(io.BytesIO(data)); im = im.convert('RGBA' if im.mode in ('RGBA', 'LA', 'P') else 'RGB'); s = io.BytesIO(); im.save(s, 'WEBP', lossless=True, quality=100, method=4, exact=True)
        assert Image.open(io.BytesIO(s.getvalue())).convert(im.mode).tobytes() == im.tobytes(), 'webp không khớp'
        fn, out = h + '.webp', s.getvalue()
        if len(out) >= len(data): fn, out = h + '.png', data
    else: fn, out = h + ('.jpg' if mime == 'image/jpeg' else '.webp'), data
    open(os.path.join(OUT, fn), 'wb').write(out); done[h] = 'assets/vl/' + fn; return done[h]
def shrink(j, b):
    """bỏ mesh / accessor / texture / vật liệu / bufferView không còn dùng, xếp lại buffer"""
    um = sorted({n['mesh'] for n in j['nodes'] if 'mesh' in n}); mm = {k: i for i, k in enumerate(um)}; j['meshes'] = [j['meshes'][k] for k in um]
    for n in j['nodes']:
        if 'mesh' in n: n['mesh'] = mm[n['mesh']]
    ut = sorted({p['material'] for m in j['meshes'] for p in m['primitives'] if 'material' in p}); tm = {k: i for i, k in enumerate(ut)}; j['materials'] = [j['materials'][k] for k in ut]; use = set()
    for m in j['meshes']:
        for p in m['primitives']:
            if 'material' in p: p['material'] = tm[p['material']]
    def tex(o, f):
        if isinstance(o, dict):
            for k, v in o.items():
                if k.endswith('Texture') and isinstance(v, dict) and 'index' in v: v['index'] = f(v['index'])
                else: tex(v, f)
        elif isinstance(o, list): [tex(x, f) for x in o]
    tex(j['materials'], lambda i: (use.add(i), i)[1]); us = sorted(use); xm = {k: i for i, k in enumerate(us)}; tex(j['materials'], lambda i: xm[i]); j['textures'] = [j['textures'][k] for k in us]
    ui = sorted({t['source'] for t in j['textures']}); im = {k: i for i, k in enumerate(ui)}
    for t in j['textures']: t['source'] = im[t['source']]
    j['images'] = [j['images'][k] for k in ui]
    A = set()
    def acc(f):
        for m in j['meshes']:
            for p in m['primitives']:
                for k in p['attributes']: p['attributes'][k] = f(p['attributes'][k])
                if 'indices' in p: p['indices'] = f(p['indices'])
                for t in p.get('targets', []):
                    for k in t: t[k] = f(t[k])
        for n in j['nodes']:
            I = n.get('extensions', {}).get('EXT_mesh_gpu_instancing')
            if I:
                for k in I['attributes']: I['attributes'][k] = f(I['attributes'][k])
        for a in j.get('animations', []):
            for s in a['samplers']: s['input'] = f(s['input']); s['output'] = f(s['output'])
        for s in j.get('skins', []):
            if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = f(s['inverseBindMatrices'])
    acc(lambda i: (A.add(i), i)[1]); ua = sorted(A); am = {k: i for i, k in enumerate(ua)}; acc(lambda i: am[i]); j['accessors'] = [j['accessors'][k] for k in ua]
    vs = []; vm = {}
    for a in j['accessors']:
        for o in [a] + [a['sparse'][k] for k in ('indices', 'values') if 'sparse' in a]:      # accessor toàn 0 / sparse (shape key) không có bufferView
            if 'bufferView' not in o: continue
            if o['bufferView'] not in vm: vm[o['bufferView']] = len(vs); vs.append(o['bufferView'])
            o['bufferView'] = vm[o['bufferView']]
    buf = bytearray(); nv = []
    for i in vs:
        v = dict(j['bufferViews'][i]); d = b[i] if isinstance(b, dict) else view(j, b, i)
        while len(buf) % 4: buf.append(0)
        v['buffer'] = 0; v['byteOffset'] = len(buf); buf += d; nv.append(v)
    while len(buf) % 4: buf.append(0)
    j['bufferViews'] = nv; j['buffers'] = [{'byteLength': len(buf)}]; return buf
def save(j, buf, f):
    s = json.dumps(j, ensure_ascii=False, separators=(',', ':')).encode(); s += b' ' * (-len(s) % 4)
    open(f, 'wb').write(struct.pack('<4sII', b'glTF', 2, 12 + 8 + len(s) + 8 + len(buf)) + struct.pack('<I4s', len(s), b'JSON') + s + struct.pack('<I4s', len(buf), b'BIN\0') + bytes(buf))
for f in sorted(glob.glob(SRC + '/*/models/map-*.glb')):
    j, b = load(f); name = os.path.basename(f); B = {i: view(j, b, i) for i in range(len(j['bufferViews']))}
    if 'exterior' in name:
        J, bb = load(BASE); bn = {n.get('name'): i for i, n in enumerate(j['nodes'])}
        drop = [i for i, n in enumerate(j['nodes']) if n.get('name', '').startswith('VLX_')]
        assert drop == list(range(len(j['nodes']) - len(drop), len(j['nodes'])))       # node thêm nằm cuối → bỏ không làm lệch chỉ số
        for s in j['scenes']: s['nodes'] = [i for i in s['nodes'] if i not in drop]
        j['nodes'] = j['nodes'][:len(j['nodes']) - len(drop)]; mats = {}
        def cp(ai):
            a = dict(J['accessors'][ai]); v = {k: x for k, x in J['bufferViews'][a['bufferView']].items()}; k = len(j['bufferViews']); B[k] = view(J, bb, a['bufferView']); j['bufferViews'].append(v); a['bufferView'] = k; j['accessors'].append(a); return len(j['accessors']) - 1
        # LỖI bản bàn giao: mái ngói 'Stylized Brick Wall' bị thay bằng thạch cao trắng phẳng → trả lưới + vật liệu gốc (game vẽ ngói có parallax)
        nb = 0
        def cm(m):      # chép vật liệu gốc kèm texture (exterior.js nhận ra mái ngói qua chính texture này)
            m = json.loads(json.dumps(m))
            def go(o):
                for k, v in o.items():
                    if k.endswith('Texture') and isinstance(v, dict) and 'index' in v:
                        t = dict(J['textures'][v['index']]); im = dict(J['images'][t['source']]); k2 = len(j['bufferViews']); B[k2] = view(J, bb, im['bufferView']); j['bufferViews'].append({'buffer': 0, 'byteLength': len(B[k2])}); im['bufferView'] = k2
                        j['images'].append(im); t['source'] = len(j['images']) - 1
                        if 'sampler' in t: j['samplers'].append(J['samplers'][t['sampler']]); t['sampler'] = len(j['samplers']) - 1
                        j['textures'].append(t); v['index'] = len(j['textures']) - 1
                    elif isinstance(v, dict): go(v)
            go(m); return m
        for n in J['nodes']:
            if 'mesh' not in n: continue
            for q, p in zip(j['meshes'][j['nodes'][bn[n['name']]]['mesh']]['primitives'], J['meshes'][n['mesh']]['primitives']):
                if 'material' not in p or J['materials'][p['material']]['name'] != 'Stylized Brick Wall' or 'done' in q: continue
                assert j['materials'][q['material']]['name'].startswith('Stylized Brick Wall')
                m = J['materials'][p['material']]
                if m['name'] not in mats: mats[m['name']] = len(j['materials']); j['materials'].append(cm(m))
                q.clear(); q.update({'attributes': {k: cp(v) for k, v in p['attributes'].items()}, 'indices': cp(p['indices']), 'material': mats[m['name']], 'mode': p.get('mode', 4), 'done': 1}); nb += 1
        for me in j['meshes']:
            for q in me['primitives']: q.pop('done', None)
        print('  trả mái ngói gốc:', nb)
        for n in J['nodes']:
            if re.match(r'L2_Upgrade_(Living|Bin|Vy)_Front$', n.get('name', '')):
                me = j['meshes'][j['nodes'][bn[n['name']]]['mesh']]
                for p in J['meshes'][n['mesh']]['primitives']:
                    m = J['materials'][p['material']]
                    if not re.match(r'M_L2_(Leaf|Bloom)', m['name']): continue
                    if m['name'] not in mats: assert 'Texture' not in json.dumps(m); mats[m['name']] = len(j['materials']); j['materials'].append(m)
                    me['primitives'].append({'attributes': {k: cp(v) for k, v in p['attributes'].items()}, 'indices': cp(p['indices']), 'material': mats[m['name']], 'mode': p.get('mode', 4)})
    # LỖI bản bàn giao: vật liệu gốc chỉ có màu trong texture → bản mới dùng texture vân trung tính + hệ số trắng nên mất màu (gỗ nâu ngoài nhà thành trắng) → nhuộm lại đúng màu trung bình gốc
    if 'exterior' in name:
        lin = lambda t, jj, bbuf: (np.asarray(Image.open(io.BytesIO(view(jj, bbuf, jj['images'][jj['textures'][t]['source']]['bufferView']))).convert('RGB').resize((64, 64)), float) / 255.) ** 2.2
        om = {m['name']: m for m in J['materials']}
        for m in j['materials']:
            o = m.get('extras', {}).get('vlOriginalMaterial', '')
            if not o.startswith('Stylized  wood'): continue
            a = lin(om[o]['pbrMetallicRoughness']['baseColorTexture']['index'], J, bb).mean((0, 1)); pb = m['pbrMetallicRoughness']; c = lin(pb['baseColorTexture']['index'], j, b).mean((0, 1)); pb['baseColorFactor'] = [round(float(x), 4) for x in np.clip(a / c, 0, 1)] + [1]; print('  nhuộm lại', m['name'], pb['baseColorFactor'])
    for m in j['materials']:
        e = m.setdefault('extras', {}); o = e.pop('vlOriginalMaterial', None)
        if o: e['vl'] = m['name']; m['name'] = o
    if name == 'map-game.glb':      # máy bóng rổ: tấm lưới trong suốt trùng mặt với tấm khung → nhấp nháy (có từ bản cũ) → phồng 3 mm mỗi bên quanh tâm từng tấm
        for n in j['nodes']:
            if not n.get('name', '').startswith('Basketball'): continue
            for p in j['meshes'][n['mesh']]['primitives']:
                if not j['materials'][p['material']].get('alphaMode'): continue
                a = j['accessors'][p['attributes']['POSITION']]; assert a['componentType'] == 5126; k = a['bufferView']; v = j['bufferViews'][k]; B[k] = bytearray(B[k]); st = (v.get('byteStride') or 12) // 4
                q = np.frombuffer(B[k], np.float32, offset=a.get('byteOffset', 0))[:st * a['count'] - st + 3]; x = q[::st]; mid = (x.min() + x.max()) / 2
                for s in (x < mid, x >= mid):
                    c = (x[s].min() + x[s].max()) / 2; x[s] += np.sign(x[s] - c) * .003
                a['min'][0] = float(x.min()); a['max'][0] = float(x.max()); print('  tách lưới máy bóng rổ', n['name'])
    n0 = len(j['images']); uri = [ext(bytes(B[im['bufferView']]), im['mimeType']) for im in j['images']]; j['images'] = [{'name': im.get('name', ''), 'uri': u} for im, u in zip(j['images'], uri)]
    buf = shrink(j, B); out = os.path.join(REPO, 'assets', name); save(j, buf, out); print(name, '%.1f MB' % (os.path.getsize(out) / 1e6), n0, '→', len(j['images']), 'ảnh', len(j['materials']), 'vật liệu')
print('assets/vl:', len(done), 'file %.1f MB' % (sum(os.path.getsize(os.path.join(REPO, x)) for x in done.values()) / 1e6))
