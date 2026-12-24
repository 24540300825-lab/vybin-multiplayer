#!/usr/bin/env python3
"""Đóng gói GLB bản handcrafted (V7) cho web: giữ nguyên mesh/vật liệu PBR/AO/animation, chỉ làm gọn dữ liệu.
Dùng: python3 tools/xmas/pack_v7.py in.glb out.glb
• ảnh: gộp ảnh trùng byte, nén WebP (EXT_texture_webp), giới hạn cạnh theo vai trò:
    baseColor 512 · normal 512 · metal/rough 256 · AO atlas (*_AO) 1024 · emissive 256
• bỏ TANGENT (three tự tính tangent bằng đạo hàm màn hình khi có normalMap); giữ TEXCOORD_2 (normal bake high→low dùng kênh UV 2)
• đóng gói lại bufferView liền mạch (căn 4 byte); sau đó chạy tools/quantize_normals.py để NORMAL thành int8
"""
import sys, os, io, json, hashlib
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from optimize_anim import load, save

CAP = {'base': 512, 'normal': 512, 'mr': 256, 'ao': 1024, 'emi': 256}
_c = os.environ.get('CAPS')   # vd CAPS=256,256,128,512,128 (base,normal,mr,ao,emi) cho bản vỏ ngoài nhìn từ xa
if _c: CAP = dict(zip(('base', 'normal', 'mr', 'ao', 'emi'), map(int, _c.split(','))))
Q = {'base': 84, 'normal': 90, 'mr': 80, 'ao': 86, 'emi': 84}


def main(src, dst):
    j, binc = load(src)
    BV, A = j['bufferViews'], j['accessors']
    # --- vai trò ảnh
    role = {}
    def mark(ti, r):
        if ti is None: return
        im = j['textures'][ti]['source']
        prev = role.get(im)
        order = ['ao', 'normal', 'base', 'emi', 'mr']           # vai trò cần độ nét/ít nén hơn thắng
        if prev is None or order.index(r) < order.index(prev): role[im] = r
    for m in j['materials']:
        p = m.get('pbrMetallicRoughness', {})
        mark(p.get('baseColorTexture', {}).get('index'), 'base')
        mark(p.get('metallicRoughnessTexture', {}).get('index'), 'mr')
        mark(m.get('normalTexture', {}).get('index'), 'normal')
        if 'occlusionTexture' in m:
            ti = m['occlusionTexture']['index']; nm = j['images'][j['textures'][ti]['source']].get('name', '')
            mark(ti, 'ao' if nm.endswith('_AO') or m['occlusionTexture'].get('texCoord', 0) > 0 else 'mr')        # occlusion của vật liệu gốc = kênh R của ảnh ORM → coi như mr
        mark(m.get('emissiveTexture', {}).get('index'), 'emi')
    # --- bỏ thuộc tính thừa
    for me in j['meshes']:
        for p in me['primitives']:
            p['attributes'].pop('TANGENT', None)
    # vật liệu dùng normal bake ở kênh UV 2 nhưng primitive không có TEXCOORD_2 (cùng vật liệu, mesh khác) → bản sao không normalMap
    alt = {}
    for me in j['meshes']:
        for p in me['primitives']:
            mi = p.get('material')
            if mi is None: continue
            m = j['materials'][mi]
            for key in ('normalTexture', 'occlusionTexture'):
                tc = m.get(key, {}).get('texCoord', 0)
                if key in m and tc > 0 and f'TEXCOORD_{tc}' not in p['attributes']:
                    k2 = (mi, key)
                    if k2 not in alt:
                        nm = json.loads(json.dumps(m)); nm.pop(key); nm['name'] = m.get('name', '') + ('_noNB' if key == 'normalTexture' else '_noAO')
                        j['materials'].append(nm); alt[k2] = len(j['materials']) - 1
                    p['material'] = mi = alt[k2]; m = j['materials'][mi]
    used_acc = set()
    for me in j['meshes']:
        for p in me['primitives']:
            used_acc.update(p['attributes'].values())
            if 'indices' in p: used_acc.add(p['indices'])
            for t in p.get('targets', []): used_acc.update(t.values())
    for an in j.get('animations', []):
        for s in an['samplers']: used_acc.update((s['input'], s['output']))
    for sk in j.get('skins', []):
        if 'inverseBindMatrices' in sk: used_acc.add(sk['inverseBindMatrices'])
    # --- ảnh: nén + gộp trùng
    out = bytearray(); newBV = []
    def put(raw, extra=None):
        while len(out) % 4: out.append(0)
        d = {'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw)}
        if extra: d.update(extra)
        out.extend(raw); newBV.append(d); return len(newBV) - 1
    def raw_of(bi):
        v = BV[bi]; o = v.get('byteOffset', 0); return binc[o:o + v['byteLength']]
    seen, remap, newImgs, saved = {}, {}, [], [0, 0]
    for ii, im in enumerate(j['images']):
        raw = raw_of(im['bufferView']); h = hashlib.md5(raw).hexdigest()
        r = role.get(ii, 'base')
        key = (h, r)
        if key in seen: remap[ii] = seen[key]; continue
        img = Image.open(io.BytesIO(raw)); img.load()
        hasA = 'A' in img.getbands() and img.getchannel('A').getextrema()[0] < 250
        img = img.convert('RGBA' if hasA else ('L' if r == 'ao' else 'RGB'))
        if r == 'ao' and img.mode == 'L': img = img.convert('RGB')
        cap = CAP[r]; w, hh = img.size; s = min(1.0, cap / max(w, hh))
        if s < 1: img = img.resize((max(4, round(w * s)), max(4, round(hh * s))), Image.LANCZOS)
        b = io.BytesIO(); img.save(b, 'WEBP', quality=Q[r], method=6); nb = b.getvalue()
        saved[0] += len(raw); saved[1] += len(nb)
        bi = put(nb)
        newImgs.append({'name': im.get('name', ''), 'mimeType': 'image/webp', 'bufferView': bi})
        seen[key] = remap[ii] = len(newImgs) - 1
    # textures → nguồn webp
    for t in j['textures']:
        src_i = remap[t.pop('source')]
        t.setdefault('extensions', {})['EXT_texture_webp'] = {'source': src_i}
    j['images'] = newImgs
    # --- accessor: chép lại từng bufferView dùng tới (giữ stride)
    bvMap = {}
    for ai in sorted(used_acc):
        a = A[ai]
        if 'bufferView' not in a: continue
        ob = a['bufferView']
        if ob not in bvMap:
            v = BV[ob]; ex = {k: v[k] for k in ('byteStride', 'target') if k in v}
            bvMap[ob] = put(raw_of(ob), ex)
    accMap, newAcc = {}, []
    for ai in sorted(used_acc):
        a = dict(A[ai])
        if 'bufferView' in a: a['bufferView'] = bvMap[a['bufferView']]
        accMap[ai] = len(newAcc); newAcc.append(a)
    for me in j['meshes']:
        for p in me['primitives']:
            p['attributes'] = {k: accMap[v] for k, v in p['attributes'].items()}
            if 'indices' in p: p['indices'] = accMap[p['indices']]
            if 'targets' in p: p['targets'] = [{k: accMap[v] for k, v in t.items()} for t in p['targets']]
    for an in j.get('animations', []):
        for s in an['samplers']: s['input'] = accMap[s['input']]; s['output'] = accMap[s['output']]
    for sk in j.get('skins', []):
        if 'inverseBindMatrices' in sk: sk['inverseBindMatrices'] = accMap[sk['inverseBindMatrices']]
    j['accessors'] = newAcc; j['bufferViews'] = newBV
    j['buffers'] = [{'byteLength': len(out)}]
    eu = set(j.get('extensionsUsed', [])); eu.add('EXT_texture_webp'); j['extensionsUsed'] = sorted(eu)
    er = set(j.get('extensionsRequired', [])); er.add('EXT_texture_webp'); j['extensionsRequired'] = sorted(er)
    save(dst, j, bytes(out))
    print(f'{os.path.basename(src)}: ảnh {saved[0]/1e6:.1f}MB → {saved[1]/1e6:.1f}MB · {len(newImgs)} ảnh · file {os.path.getsize(dst)/1e6:.1f}MB')


if __name__ == '__main__':
    main(sys.argv[1], sys.argv[2])
