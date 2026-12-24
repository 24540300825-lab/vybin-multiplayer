# Nén GLB nhân vật (KHR_mesh_quantization): morph target → int16 (vị trí) / int8 (pháp tuyến) chuẩn hoá theo biên độ từng target
# (hệ số trong extras.morphScale của mesh — studio nhân lại lúc tải), quaternion animation → int16, _BAKEUV → uint16.
# python3 -I quant.py in.glb out.glb
import sys, json
import numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB
g = GLB(sys.argv[1]); J = g.j
def q(arr, dt, s):
    m = {np.int16: 32767, np.int8: 127, np.uint16: 65535}[dt]
    return np.clip(np.round(arr / s * m), -m if dt != np.uint16 else 0, m).astype(dt)
seen = {}
for m in J['meshes']:
    ms = []
    for p in m['primitives']:
        e = {'p': [], 'n': []}
        for t in p.get('targets', []):
            for k, key, dt in (('POSITION', 'p', np.int16), ('NORMAL', 'n', np.int8)):
                if k not in t: continue
                ai = t[k]
                if ai in seen: t[k], s = seen[ai]; e[key].append(s); continue
                d = g.read(ai).astype(np.float64); s = float(np.abs(d).max()) or 1.0
                na = g.add_accessor(q(d, dt, s), typ='VEC3', normalized=True, minmax=(k == 'POSITION')); seen[ai] = (na, s); t[k] = na; e[key].append(s)
        if 'TEXCOORD_9' in p['attributes']: pass
        if '_BAKEUV' in p['attributes']:
            ai = p['attributes']['_BAKEUV']
            if ai not in seen:
                d = g.read(ai).astype(np.float64); seen[ai] = (g.add_accessor(q(d, np.uint16, 1.0), typ='VEC2', normalized=True), 1)
            p['attributes']['_BAKEUV'] = seen[ai][0]
        ms.append(e)
    if any(x['p'] or x['n'] for x in ms):
        m.setdefault('extras', {})['morphScale'] = ms
nq = 0
for a in J.get('animations', []):
    for ch in a['channels']:
        if ch['target']['path'] != 'rotation': continue
        s = a['samplers'][ch['sampler']]
        if s.get('interpolation', 'LINEAR') == 'CUBICSPLINE': continue
        ai = s['output']
        if ai in seen: s['output'] = seen[ai][0]; continue
        d = g.read(ai).astype(np.float64)
        na = g.add_accessor(q(d, np.int16, 1.0), typ='VEC4', normalized=True); seen[ai] = (na, 1); s['output'] = na; nq += 1
J.setdefault('extensionsUsed', [])
if 'KHR_mesh_quantization' not in J['extensionsUsed']: J['extensionsUsed'].append('KHR_mesh_quantization')
g.save(sys.argv[2])
print('rot channels', nq)
