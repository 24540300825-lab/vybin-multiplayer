#!/usr/bin/env python3
"""Lưu POSITION và TEXCOORD_n của mesh dạng int16 chuẩn hoá (KHR_mesh_quantization) → mỗi thuộc tính còn ~1/2 dung lượng.
Dùng: python3 tools/quantize_attrs.py in.glb out.glb
• mỗi primitive: v = q · s + c (q ∈ [−1, 1]); c/s ghi vào primitive.extras.vyQ = {p:[cx,cy,cz,s], uv0:[cu,cv,su,sv], …}
  (GLTFLoader chép extras của primitive sang geometry.userData) → src/assets.js đổi lại Float32 ngay sau parse,
  nên merge/raycast/collision/shader thấy y như cũ; sai số ≤ kích thước primitive / 65534.
• bỏ qua primitive có morph target (toạ độ morph cộng trực tiếp vào POSITION) và accessor dùng chung nhiều primitive
• chạy SAU quantize_normals.py hoặc trước đều được (không đụng NORMAL)
"""
import sys, os
import numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from optimize_anim import load, save, read_acc


def main():
    src, dst = sys.argv[1], sys.argv[2]
    j, binc = load(src)
    A = j['accessors']; out = bytearray(binc)
    use = {}
    for m in j['meshes']:
        for p in m['primitives']:
            for k, a in p['attributes'].items(): use[a] = use.get(a, 0) + 1
            for t in p.get('targets', []):
                for a in t.values(): use[a] = use.get(a, 0) + 99
    def add(raw, stride):
        while len(out) % 4: out.append(0)
        j['bufferViews'].append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw), 'byteStride': stride, 'target': 34962})
        out.extend(raw); return len(j['bufferViews']) - 1
    n = 0; saved = 0
    for m in j['meshes']:
        for p in m['primitives']:
            if p.get('targets'): continue
            q = {}
            for key, tag in [('POSITION', 'p')] + [(f'TEXCOORD_{i}', f'uv{i}') for i in range(4)]:
                ai = p['attributes'].get(key)
                if ai is None or use.get(ai, 0) != 1: continue
                a = A[ai]
                if a['componentType'] != 5126: continue
                v = read_acc(j, binc, ai).astype(np.float64)
                lo, hi = v.min(0), v.max(0); c = (lo + hi) / 2
                if tag == 'p':
                    s = float(max((hi - lo).max() / 2, 1e-9)); sc = np.full(3, s); meta = [*map(float, c), s]
                else:
                    sc = np.maximum((hi - lo) / 2, 1e-9); meta = [*map(float, c), *map(float, sc)]
                qi = np.clip(np.round((v - c) / sc * 32767), -32767, 32767).astype(np.int16)
                nc = qi.shape[1]; stride = 8 if nc == 3 else 4
                buf = np.zeros((qi.shape[0], stride // 2), np.int16); buf[:, :nc] = qi
                na = {'bufferView': add(buf.tobytes(), stride), 'componentType': 5122, 'normalized': True, 'count': a['count'], 'type': a['type']}
                if tag == 'p':
                    na['min'] = [float(x) for x in qi.min(0) / 32767]; na['max'] = [float(x) for x in qi.max(0) / 32767]
                A.append(na); p['attributes'][key] = len(A) - 1
                q[tag] = meta; saved += a['count'] * (12 if nc == 3 else 8) - len(buf.tobytes()); n += 1
            if q: p.setdefault('extras', {})['vyQ'] = q
    # dọn bufferView/accessor cũ không còn ai dùng: để prune_glb/pack làm; ở đây chỉ gói lại phần còn dùng
    used = set()
    for m in j['meshes']:
        for p in m['primitives']:
            used.update(p['attributes'].values())
            if 'indices' in p: used.add(p['indices'])
            for t in p.get('targets', []): used.update(t.values())
    for an in j.get('animations', []):
        for s in an['samplers']: used.update((s['input'], s['output']))
    for sk in j.get('skins', []):
        if 'inverseBindMatrices' in sk: used.add(sk['inverseBindMatrices'])
    usedBV = {A[i]['bufferView'] for i in used if 'bufferView' in A[i]} | {im['bufferView'] for im in j.get('images', []) if 'bufferView' in im}
    nb = bytearray(); bvMap = {}; newBV = []
    for bi, v in enumerate(j['bufferViews']):
        if bi not in usedBV: continue
        while len(nb) % 4: nb.append(0)
        o = v.get('byteOffset', 0); raw = out[o:o + v['byteLength']]
        nv = dict(v); nv['byteOffset'] = len(nb); nb.extend(raw); bvMap[bi] = len(newBV); newBV.append(nv)
    accMap, newA = {}, []
    for i, a in enumerate(A):
        if i not in used: continue
        a = dict(a)
        if 'bufferView' in a: a['bufferView'] = bvMap[a['bufferView']]
        accMap[i] = len(newA); newA.append(a)
    for m in j['meshes']:
        for p in m['primitives']:
            p['attributes'] = {k: accMap[v] for k, v in p['attributes'].items()}
            if 'indices' in p: p['indices'] = accMap[p['indices']]
            if 'targets' in p: p['targets'] = [{k: accMap[v] for k, v in t.items()} for t in p['targets']]
    for an in j.get('animations', []):
        for s in an['samplers']: s['input'] = accMap[s['input']]; s['output'] = accMap[s['output']]
    for sk in j.get('skins', []):
        if 'inverseBindMatrices' in sk: sk['inverseBindMatrices'] = accMap[sk['inverseBindMatrices']]
    for im in j.get('images', []):
        if 'bufferView' in im: im['bufferView'] = bvMap[im['bufferView']]
    j['accessors'] = newA; j['bufferViews'] = newBV; j['buffers'] = [{'byteLength': len(nb)}]
    for k in ('extensionsUsed', 'extensionsRequired'):
        s = set(j.get(k, [])); s.add('KHR_mesh_quantization'); j[k] = sorted(s)
    save(dst, j, bytes(nb))
    print(f'{n} thuộc tính → int16 · bớt {saved/1e6:.1f}MB · file {os.path.getsize(dst)/1e6:.1f}MB')


if __name__ == '__main__':
    main()
