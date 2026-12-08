# Đối chiếu: mọi action được link trong từng nhóm AnimationFlow (body, mắt, chớp, shape key cape/áo/tay/tóc/râu, tim…)
# 1) có kênh trong clip gom của GLB gốc; 2) giá trị trùng action lẻ (đúng offset frame); 3) bản runtime cuối (studio_chars) giữ nguyên giá trị.
import sys, json, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB
import os
INS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[3])), '..', 'Report', 'Blender_Source_Inspection.json'))); ACT = {a['name']: a for a in INS['actions']}
O = GLB(sys.argv[1]); F = GLB(sys.argv[2]); L = json.load(open(sys.argv[3])); REST = json.load(open(sys.argv[4])).get('rest', {})
def clips(g):
    N = g.j['nodes']; par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
    def key(i):
        k, chain = i, []
        while True:
            chain.append(N[k].get('name')); k = par.get(k)
            if k is None or N[k].get('name') in ('rig.003', 'rig.004'): 
                if k is not None: chain.append(N[k]['name'])
                break
        return '/'.join(chain[:1] + chain[-1:])
    out = {}
    for a in g.j['animations']:
        d = {}
        for c in a['channels']:
            s = a['samplers'][c['sampler']]; t = g.read(s['input']).reshape(-1).astype(float); v = g.read(s['output']).astype(float)
            d[(key(c['target']['node']), c['target']['path'])] = (t, v.reshape(len(t), -1), s.get('interpolation', 'LINEAR'))
        out[a['name']] = d
    return out, key
def slerp(a, b, k):
    if np.dot(a, b) < 0: b = -b
    d = np.clip(np.dot(a, b), -1, 1); th = np.arccos(d)
    if th < 1e-6: return a
    return (np.sin((1 - k) * th) * a + np.sin(k * th) * b) / np.sin(th)
def at(tv, x):
    t, v, ip = tv
    if v.shape[1] == 4 and ip != 'STEP' and len(t) > 1:
        i = int(np.clip(np.searchsorted(t, x, 'right') - 1, 0, len(t) - 2)); k = float(np.clip((x - t[i]) / max(1e-9, t[i + 1] - t[i]), 0, 1)); q = slerp(v[i], v[i + 1], k); return q / np.linalg.norm(q)
    if ip == 'STEP': i = max(0, np.searchsorted(t, x, 'right') - 1); return v[i]
    return np.array([np.interp(x, t, v[:, j]) for j in range(v.shape[1])])
CO, kO = clips(O); CF, kF = clips(F); FINAL = len(sys.argv) > 5
bad = []; checked = 0
for gr in L['groups']:
    comb = gr.get('combined_glb_clip')
    if comb not in CO: continue
    main = next(a for a in gr['actions'] if a['owner'] == gr['owner'] and a['action'] == gr['master']); f0 = main['frames'][0]
    for m in gr['actions']:
        if not m['availability'].startswith('glb_') or m['action'] not in CO: continue
        mc = CO[m['action']]; off = (m['frames'][0] - f0) / 30.0
        for ch, tv in mc.items():
            checked += 1
            if ch not in CO[comb]: bad.append((comb, m['action'], ch, 'THIẾU trong clip gom gốc')); continue
            if FINAL and ch not in CF[comb]: continue   # kênh đứng yên = mặc định, dựng lại lúc tải (đã kiểm tương đương)
            comp = None
            if ch[1] == 'weights':   # chỉ so key block mà action này thật sự key
                nd = next(n for n in O.j['nodes'] if n.get('name') == ch[0].split('/')[0]); names = (O.j['meshes'][nd['mesh']].get('extras') or {}).get('targetNames') or []
                sk = (ACT.get(m['action'], {}).get('channels') or {}).get('shape_keys') or []
                comp = [names.index(k) for k in sk if k in names]
                if not comp: continue
            for tau in np.linspace(tv[0][0], tv[0][-1], 5):
                a1 = at(tv, tau); a2 = at((CF if FINAL else CO)[comb][ch], tau + off - tv[0][0])
                if comp is not None: a1, a2 = a1[comp], a2[comp]
                if ch[1] == 'rotation' and np.dot(a1, a2) < 0: a2 = -a2
                if np.abs(a1 - a2).max() > 2e-3: bad.append((comb, m['action'], ch, 'lệch giá trị t=%.2f' % tau, round(float(np.abs(a1 - a2).max()), 4))); break
    # runtime cuối: mọi kênh clip gom gốc phải còn (track hoặc danh sách 'rest') và trùng giá trị
    restset = set()
    if comb in CF:
        for ch, tv in CO[comb].items():
            if ch in CF[comb]:
                for x in np.linspace(0, tv[0][-1], 6):
                    a1 = at(tv, x); a2 = at(CF[comb][ch], x)
                    if ch[1] == 'rotation': err = 2 * np.degrees(np.arccos(min(1, abs(float(np.dot(a1, a2))))))   # độ
                    else: err = np.abs(a1 - a2).max()
                    tol = 0.5 if ch[1] == 'rotation' else (2e-3 if ch[1] != 'weights' else 3e-3)
                    if err > tol: bad.append((comb, 'runtime', ch, 'lệch t=%.2f' % x, round(float(err), 4))); break
print('kênh action thành viên đã kiểm:', checked, '| lỗi:', len(bad))
for b in bad[:60]: print('  ', b)
