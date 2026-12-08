# Nén thêm thuộc tính đỉnh (chuẩn glTF + KHR_mesh_quantization): NORMAL → int8, TEXCOORD (trong 0..1) → uint16, COLOR → uint8,
# WEIGHTS → uint8 (tổng đúng 255). Ảnh GLB đã có bản riêng (hana/*_tex.png) → thay ảnh 1×1.
# python3 -I squeeze.py in.glb out.glb [--drop-images=MAKE UP,SKIN Layer 1] [--drop-uv-mats=PBR_Custom.017,...]
import sys
import numpy as np, cv2
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB
args = [a for a in sys.argv[1:] if not a.startswith('--')]
opt = {a.split('=')[0][2:]: a.split('=', 1)[1] for a in sys.argv[1:] if a.startswith('--')}
g = GLB(args[0]); J = g.j
drop_img = set(filter(None, opt.get('drop-images', '').split(',')))
drop_uv = set(filter(None, opt.get('drop-uv-mats', '').split(',')))
done = {}
def conv(ai, kind):
    if (ai, kind) in done: return done[(ai, kind)]
    a = J['accessors'][ai]
    if a.get('componentType') != 5126: done[(ai, kind)] = ai; return ai
    d = g.read(ai).astype(np.float64); r = ai
    if kind == 'NORMAL':
        r = g.add_accessor(np.clip(np.round(d * 127), -127, 127).astype(np.int8), typ='VEC3', normalized=True)
    elif kind == 'TEXCOORD' and d.size and d.min() >= 0 and d.max() <= 1:
        r = g.add_accessor(np.round(d * 65535).astype(np.uint16), typ='VEC2', normalized=True)
    elif kind == 'COLOR' and d.size and d.min() >= 0 and d.max() <= 1:
        r = g.add_accessor(np.round(d * 255).astype(np.uint8), typ=a['type'], normalized=True)
    elif kind == 'WEIGHTS':
        s = d.sum(1, keepdims=True); d = np.where(s > 0, d / np.maximum(s, 1e-12), d)
        q = np.floor(d * 255 + 0.5).astype(np.int32); err = 255 - q.sum(1)
        has = d.sum(1) > 0
        k = np.argmax(d, 1); q[np.arange(len(q)), k] += np.where(has, err, 0)
        r = g.add_accessor(np.clip(q, 0, 255).astype(np.uint8), typ='VEC4', normalized=True)
    done[(ai, kind)] = r; return r
for m in J['meshes']:
    for p in m['primitives']:
        mat = J['materials'][p['material']]['name'] if 'material' in p else ''
        at = p['attributes']
        for k in list(at):
            if k == 'TEXCOORD_0' and mat in drop_uv: del at[k]; continue
            kind = k.split('_')[0] if k[0] != '_' else None
            if kind in ('NORMAL', 'TEXCOORD', 'COLOR', 'WEIGHTS'): at[k] = conv(at[k], kind)
for im in J.get('images', []):
    if im.get('name') in drop_img:
        ok, png = cv2.imencode('.png', np.full((1, 1, 4), 255, np.uint8)); im['bufferView'] = g.add_view(png.tobytes())
J.setdefault('extensionsUsed', [])
if 'KHR_mesh_quantization' not in J['extensionsUsed']: J['extensionsUsed'].append('KHR_mesh_quantization')
g.save(args[1])
