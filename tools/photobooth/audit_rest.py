# So toạ độ nghỉ của từng mesh trong GLB với .blend (đỉnh Blender → world Y-up), khoảng cách tới đỉnh gần nhất
import sys, json, struct, numpy as np
from ext import extract, world, mesh_of_object
from scipy.spatial import cKDTree
GLBF = sys.argv[1]
raw = open(GLBF, 'rb').read(); l = struct.unpack('<I', raw[12:16])[0]; g = json.loads(raw[20:20 + l]); B = raw[28 + l:]
def acc(i):
    a = g['accessors'][i]; bv = g['bufferViews'][a['bufferView']]; n = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}[a['type']]
    return np.frombuffer(B, np.float32, a['count'] * n, bv.get('byteOffset', 0) + a.get('byteOffset', 0)).reshape(a['count'], n)
N = g['nodes']
par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
def trs(n):
    t = np.array(n.get('translation', [0, 0, 0]), float); x, y, z, w = n.get('rotation', [0, 0, 0, 1]); s = np.array(n.get('scale', [1, 1, 1]), float)
    R = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]])
    M = np.eye(4); M[:3, :3] = R * s; M[:3, 3] = t; return M
def wm(i): return (wm(par[i]) if i in par else np.eye(4)) @ trs(N[i])
rows = []
for i, n in enumerate(N):
    if 'mesh' not in n: continue
    nm = (n.get('extras') or {}).get('sourceName', n['name'])
    try: Pb, W, G = extract(nm)
    except Exception as e: rows.append((nm, 'no blend', str(e)[:40])); continue
    me, ob = mesh_of_object(nm); M = world(ob); Pb = np.array(Pb)
    Pw = (M @ np.c_[Pb, np.ones(len(Pb))].T).T[:, :3]; Pg = np.stack([Pw[:, 0], Pw[:, 2], -Pw[:, 1]], 1)
    P = np.concatenate([acc(p['attributes']['POSITION']) for p in g['meshes'][n['mesh']]['primitives']])
    if 'skin' not in n: P = (wm(i) @ np.c_[P, np.ones(len(P))].T).T[:, :3]   # mesh thường: theo node; mesh skin: toạ độ đã ở world (IBM)
    d, _ = cKDTree(Pg).query(P)
    rows.append((nm, 'skin' if 'skin' in n else 'node', len(P), len(Pb), round(float(d.max()), 4), round(float(np.median(d)), 4)))
for r in sorted(rows, key=lambda r: -(r[4] if len(r) > 4 else 0)): print(r)
