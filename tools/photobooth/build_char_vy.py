# char-vy.glb (Vy ngoài map) từ handoff Vy_Personal_FULL: mesh / rig / trọng số / clip ACT_ của file mới
#  + ghép hộp bắp POPCORN_IN / IDLE / OUT (+ 2 clip của chúng) từ char-vy.glb cũ — file mới không có
#  python3 -I build_char_vy.py <Vy_Personal_FULL.glb> <char-vy cũ.glb> <out.glb> <.blend đã giải nén cho rest xương tóc>
import json, sys, os, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB, prune_nodes, drop_unused
SRC, OLD, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
g = GLB(SRC); J = g.j
Z = GLB(OLD); ZJ = Z.j; zn = ZJ['nodes']
def nd(nm): return next(i for i, n in enumerate(J['nodes']) if n.get('name') == nm)

# ---------------------------------------------------------------- chỉ giữ nhân vật (rig.003); bỏ kính đen Sketchfab, custom shape cs_*
scene = J['scenes'][J.get('scene', 0)]
drop_roots = [r for r in scene['nodes'] if J['nodes'][r].get('name') != 'rig.003']
print('bỏ root', [J['nodes'][r]['name'] for r in drop_roots])
drop = set()
for r in drop_roots: drop |= set(g.subtree(r))

# rig.003 trong file đặt ở z = 3.0 (chỗ đứng trong cảnh photobooth) → về gốc toạ độ như char-vy cũ (game đặt vị trí bằng node gốc)
J['nodes'][nd('rig.003')].pop('translation', None)

# ---------------------------------------------------------------- xương gốc tóc ("Bone" của HAIR PHYSIC'): GLB ghi pose của frame lúc xuất
# (dời 0.8 m, xoay 90° — tóc bay khỏi đầu khi clip ACT không key tóc). Pose trong .blend = đơn vị → mặc định node = rest:
# arm_mat (Blender, không gian armature) → glTF (x, z, -y), xoay đơn vị (đúng như file photobooth)
hp = nd("HAIR PHYSIC'"); bi = next(c for c in J['nodes'][hp]['children'] if J['nodes'][c].get('name') == 'Bone')
J['nodes'][bi]['translation'] = [0.004606005270034075, 0.44556090235710144, -0.02707529067993164]
J['nodes'][bi]['rotation'] = [0.0, 0.0, 0.0, 1.0]
print('HAIR Bone → rest')

# ---------------------------------------------------------------- lông mày LazyRig: toạ độ nghỉ đúng từ .blend (cùng lỗi xoay cứng như file photobooth)
BR = json.load(open('/home/claude/pbtool/brow_rest.json'))
for i, n in enumerate(J['nodes']):
    nm = (n.get('extras') or {}).get('sourceName', n.get('name'))
    if nm not in ('Retopo_DATA 1', 'Retopo_DATA 1.001') or 'mesh' not in n: continue
    pr = J['meshes'][n['mesh']]['primitives']; assert len(pr) == 1
    at = pr[0]['attributes']; P = g.read(at['POSITION']).astype(np.float64); Q = np.array(BR[nm])
    a = P - P.mean(0); b = Q - Q.mean(0); U, S_, Vt = np.linalg.svd(a.T @ b); R = (U @ Vt).T
    assert np.abs(a @ R.T - b).max() < 1e-4, nm
    at['POSITION'] = g.add_accessor(Q.astype(np.float32), 'VEC3', target=34962, minmax=True)
    if 'NORMAL' in at: Nn = g.read(at['NORMAL']).astype(np.float64) @ R.T; at['NORMAL'] = g.add_accessor((Nn / np.linalg.norm(Nn, axis=1, keepdims=True)).astype(np.float32), 'VEC3', target=34962)
    print('brow rest fix', nm)

# ---------------------------------------------------------------- ghép hộp bắp từ file cũ (mesh thường, vật liệu cũ, clip Action / Action.001)
matmap = {}
def copy_acc(ai, target=None):
    a0 = ZJ['accessors'][ai]; arr = Z.read(ai, raw=True)
    if a0['type'] == 'SCALAR': arr = arr.reshape(-1)
    return g.add_accessor(arr, a0['type'], target=target, minmax=('min' in a0), normalized=a0.get('normalized', False))
def copy_tex(ti):
    t = ZJ['textures'][ti]; im = ZJ['images'][t['source']]; data = Z.view_bytes(im['bufferView'])
    ii = g.add_image(data, im.get('mimeType', 'image/png'), im.get('name', 'img'))
    J.setdefault('textures', []).append({'source': ii, **({'sampler': 0} if J.get('samplers') else {})}); return len(J['textures']) - 1
def copy_mat(mi):
    if mi in matmap: return matmap[mi]
    m = json.loads(json.dumps(ZJ['materials'][mi])); m.pop('extensions', None)
    pbr = m.get('pbrMetallicRoughness', {})
    if 'baseColorTexture' in pbr: pbr['baseColorTexture'] = {'index': copy_tex(pbr['baseColorTexture']['index'])}
    pbr.pop('metallicRoughnessTexture', None)
    for k in ('normalTexture', 'emissiveTexture', 'occlusionTexture'): m.pop(k, None)
    J['materials'].append(m); matmap[mi] = len(J['materials']) - 1; return matmap[mi]
def copy_mesh(mi):
    zm = ZJ['meshes'][mi]; prims = []
    for p in zm['primitives']:
        q = {'attributes': {k: copy_acc(ai, 34962) for k, ai in p['attributes'].items() if not k.startswith(('JOINTS', 'WEIGHTS'))}, 'mode': p.get('mode', 4)}
        if 'indices' in p: q['indices'] = copy_acc(p['indices'], 34963)
        if 'material' in p: q['material'] = copy_mat(p['material'])
        prims.append(q)
    J['meshes'].append({'name': zm.get('name', ''), 'primitives': prims}); return len(J['meshes']) - 1
nodemap = {}
for zi, n0 in enumerate(zn):
    if 'POPCORN' not in n0.get('name', ''): continue
    n = {k: v for k, v in n0.items() if k in ('name', 'translation', 'rotation', 'scale', 'extras')}
    if 'mesh' in n0: n['mesh'] = copy_mesh(n0['mesh'])
    J['nodes'].append(n); nodemap[zi] = len(J['nodes']) - 1; scene['nodes'].append(nodemap[zi])
print('ghép', [zn[k]['name'] for k in nodemap])

# ---------------------------------------------------------------- clip: chỉ nhóm ACT_ (2 clip nhảy đặt nhầm tên ACT_BIN_* → ACT_JUMP / ACT_DOUBLEJUMP) + clip hộp bắp
REN = {'ACT_BIN_JUMP': 'ACT_JUMP', 'ACT_BIN_DOUBLEJUMP': 'ACT_DOUBLEJUMP'}
keep = []
for a in J['animations']:
    if not a['name'].startswith('ACT_'): continue
    a['name'] = REN.get(a['name'], a['name']); keep.append(a)
for a in ZJ['animations']:
    if not all(c['target']['node'] in nodemap for c in a['channels']): continue
    samps, chans = [], []
    for c in a['channels']:
        s = a['samplers'][c['sampler']]
        samps.append({'input': copy_acc(s['input']), 'output': copy_acc(s['output']), 'interpolation': s.get('interpolation', 'LINEAR')})
        chans.append({'sampler': len(samps) - 1, 'target': {'node': nodemap[c['target']['node']], 'path': c['target']['path']}})
    keep.append({'name': 'POPCORN_' + a['name'], 'channels': chans, 'samplers': samps})
J['animations'] = keep
print('clip', sorted(a['name'] for a in keep))

nm_ = prune_nodes(g, drop)
drop_unused(g)
g.save(OUT)
print('nodes', len(J['nodes']), 'meshes', len(J['meshes']), 'anims', len(J['animations']))
