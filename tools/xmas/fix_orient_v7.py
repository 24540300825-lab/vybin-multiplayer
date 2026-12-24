#!/usr/bin/env python3
"""Sửa mặt bị LẬT HƯỚNG trong bản handcrafted (V7) bằng cách so với bản game cũ (đã kiểm chứng hiển thị đúng).
Dùng: python3 tools/xmas/fix_orient_v7.py v7.glb old.glb out.glb
Vì sao: Blender render QA tắt backface culling nên mặt lật vẫn hiện; trong game (culling bật) chúng biến mất
— vd cánh cửa chính XM_Door_Main mất mặt trước, hốc photobooth, sàn bãi phải.
Cách làm:
 1) chỉ xét node có ở CẢ hai bản, cùng transform, mà tổng diện tích theo hướng (±x ±y ±z) lệch rõ
 2) mỗi tam giác V7: tìm tam giác bản cũ gần nhất (tâm cách ≤ 6 cm, cùng mặt phẳng |cos| > 0.8);
    nếu mọi tam giác khớp đều NGƯỢC hướng → lật (đảo thứ tự đỉnh + đảo normal, nhân bản đỉnh để không ảnh hưởng mặt kề)
 Không đụng hình dạng, UV, vật liệu, animation. Node mới (không có ở bản cũ) giữ nguyên.
"""
import sys, os, struct
import numpy as np
from scipy.spatial import cKDTree
sys.path.insert(0, os.path.join(os.path.dirname(os.path.abspath(__file__)), '..'))
from optimize_anim import load, save, read_acc


def tri_geo(P, I):
    a, b, c = P[I[:, 0]], P[I[:, 1]], P[I[:, 2]]
    g = np.cross(b - a, c - a); ar = np.linalg.norm(g, axis=1)
    return (a + b + c) / 3, g / np.maximum(ar, 1e-12)[:, None], ar / 2


def dir_area(P, I):
    _, n, ar = tri_geo(P, I); g = n * ar[:, None]
    return np.array([g[g[:, a] > 0][:, a].sum() if (g[:, a] > 0).any() else 0 for a in range(3)] + [-g[g[:, a] < 0][:, a].sum() if (g[:, a] < 0).any() else 0 for a in range(3)])


def main(src, ref, dst):
    j, binc = load(src); r, rb = load(ref)
    rnodes = {n.get('name'): n for n in r['nodes'] if 'mesh' in n}
    out = bytearray(binc); A = j['accessors']; nfix = 0; report = []
    def add(arr, comp, typ, target=34962, mm=False):
        while len(out) % 4: out.append(0)
        raw = arr.tobytes(); j['bufferViews'].append({'buffer': 0, 'byteOffset': len(out), 'byteLength': len(raw), 'target': target})
        out.extend(raw)
        a = {'bufferView': len(j['bufferViews']) - 1, 'componentType': comp, 'count': int(arr.shape[0] if arr.ndim > 1 else arr.size), 'type': typ}
        if mm: a['min'] = arr.min(0).tolist(); a['max'] = arr.max(0).tolist()
        A.append(a); return len(A) - 1
    for n in j['nodes']:
        nm = n.get('name')
        if 'mesh' not in n or nm not in rnodes: continue
        o = rnodes[nm]
        if any(not np.allclose(n.get(k, d), o.get(k, d), atol=1e-4) for k, d in (('translation', [0, 0, 0]), ('rotation', [0, 0, 0, 1]), ('scale', [1, 1, 1]))): continue
        # tam giác bản cũ của node này
        OC, ON = [], []
        for p in r['meshes'][o['mesh']]['primitives']:
            if 'indices' not in p: continue
            P = read_acc(r, rb, p['attributes']['POSITION']).astype(np.float64); I = read_acc(r, rb, p['indices']).reshape(-1, 3).astype(np.int64)
            c, nn, _ = tri_geo(P, I); OC.append(c); ON.append(nn)
        if not OC: continue
        OC, ON = np.concatenate(OC), np.concatenate(ON)
        prims = j['meshes'][n['mesh']]['primitives']
        newA = np.zeros(6); oldA = np.zeros(6)
        for p in prims:
            if 'indices' in p: newA += dir_area(read_acc(j, binc, p['attributes']['POSITION']).astype(np.float64), read_acc(j, binc, p['indices']).reshape(-1, 3).astype(np.int64))
        for p in r['meshes'][o['mesh']]['primitives']:
            if 'indices' in p: oldA += dir_area(read_acc(r, rb, p['attributes']['POSITION']).astype(np.float64), read_acc(r, rb, p['indices']).reshape(-1, 3).astype(np.int64))
        tot = oldA[:3] + oldA[3:]
        if not any(tot[a] > 0.2 and abs((oldA[a] - oldA[a + 3]) - (newA[a] - newA[a + 3])) > 0.3 * max(tot[a], 0.1) for a in range(3)): continue
        tree = cKDTree(OC); flipped_node = 0
        for p in prims:
            if 'indices' not in p or p.get('targets'): continue
            at = p['attributes']
            P = read_acc(j, binc, at['POSITION']).astype(np.float64); I = read_acc(j, binc, p['indices']).reshape(-1, 3).astype(np.int64)
            c, nn, _ = tri_geo(P, I)
            d, k = tree.query(c, k=6, distance_upper_bound=0.06)
            flip = np.zeros(len(I), bool)
            for t in range(len(I)):
                ok = d[t] < np.inf
                if not ok.any(): continue
                dots = ON[k[t][ok]] @ nn[t]
                par = np.abs(dots) > 0.8
                if par.any() and (dots[par] < 0).all(): flip[t] = True
            nf = int(flip.sum())
            if not nf: continue
            # nhân bản đỉnh của tam giác lật, đảo normal + đảo thứ tự
            fi = I[flip].reshape(-1); base = P.shape[0]
            attrs = {}
            for key, ai in at.items():
                v = read_acc(j, binc, ai)
                acc = A[ai]
                if acc.get('normalized') or acc['componentType'] != 5126: v = v.astype(np.float32)   # bản V7 gốc là float — phòng hờ
                dup = v[fi].astype(np.float32).copy()
                if key == 'NORMAL': dup = -dup
                if key == 'TANGENT': dup[:, :3] = -dup[:, :3]
                attrs[key] = np.concatenate([v.astype(np.float32), dup])
            nI = I.copy(); m = np.arange(nf * 3).reshape(-1, 3) + base
            nI[flip] = m[:, [0, 2, 1]]
            typ = {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4'}
            for key, arr in attrs.items():
                at[key] = add(arr.astype(np.float32), 5126, typ[arr.shape[1]], mm=(key == 'POSITION'))
            idx = nI.reshape(-1); big = idx.max() >= 65535
            p['indices'] = add(idx.astype(np.uint32 if big else np.uint16), 5125 if big else 5123, 'SCALAR', 34963)
            flipped_node += nf
        if flipped_node: nfix += flipped_node; report.append((nm, flipped_node))
    j['buffers'] = [{'byteLength': len(out)}]
    save(dst, j, bytes(out))
    for nm, c in report: print(f'  {nm}: lật lại {c} mặt')
    print(f'{os.path.basename(src)}: tổng {nfix} mặt')


if __name__ == '__main__':
    main(*sys.argv[1:4])
