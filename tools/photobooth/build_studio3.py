# studio_chars.glb từ handoff BIN_VY_MAP1_FULL (rig, mesh, clip gom AnimationFlow, UNROLL_RIG giấy, 4 camera)
# + ghép từ studio_chars cũ: props FX bay lên lúc Bin té (FX_*), giọt nước của Vy (Cube.002_Rig) — file mới không có
# + bỏ clip lẻ đã nằm trong clip gom, cắt đuôi hằng số của mọi kênh (thời lượng clip = lúc chuyển động thật sự dừng)
import json, sys, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB, prune_nodes, drop_unused
SRC, OLD, OUT = sys.argv[1], sys.argv[2], sys.argv[3]
g = GLB(SRC); J = g.j
Z = GLB(OLD); ZJ = Z.j; zn = ZJ['nodes']

# ---------------------------------------------------------------- ghép subtree từ file cũ (mesh, skin, morph, vật liệu)
matmap, nodemap = {}, {}
def copy_mat(mi):
    if mi in matmap: return matmap[mi]
    m = json.loads(json.dumps(ZJ['materials'][mi])); m.pop('extensions', None)
    pbr = m.get('pbrMetallicRoughness', {})
    for k in ('baseColorTexture', 'metallicRoughnessTexture'): pbr.pop(k, None)
    for k in ('normalTexture', 'emissiveTexture', 'occlusionTexture'): m.pop(k, None)
    J['materials'].append(m); matmap[mi] = len(J['materials']) - 1; return matmap[mi]
def copy_acc(ai, target=None):
    a0 = ZJ['accessors'][ai]; arr = Z.read(ai, raw=True)
    if a0['type'] == 'SCALAR': arr = arr.reshape(-1)
    return g.add_accessor(arr, a0['type'], target=target, minmax=('min' in a0), normalized=a0.get('normalized', False))
def copy_mesh(mi):
    zm = ZJ['meshes'][mi]; prims = []
    for p in zm['primitives']:
        np_ = {'attributes': {k: copy_acc(ai, 34962) for k, ai in p['attributes'].items()}, 'mode': p.get('mode', 4)}
        if 'indices' in p: np_['indices'] = copy_acc(p['indices'], 34963)
        if 'material' in p: np_['material'] = copy_mat(p['material'])
        if 'targets' in p: np_['targets'] = [{k: copy_acc(ai, 34962) for k, ai in t.items()} for t in p['targets']]
        prims.append(np_)
    m = {'name': zm.get('name', ''), 'primitives': prims}
    if 'weights' in zm: m['weights'] = zm['weights']
    if 'extras' in zm: m['extras'] = zm['extras']
    J['meshes'].append(m); return len(J['meshes']) - 1
def copy_tree(zi):
    n0 = zn[zi]; n = {k: v for k, v in n0.items() if k in ('name', 'translation', 'rotation', 'scale', 'matrix', 'extras', 'weights')}
    J['nodes'].append(n); ni = len(J['nodes']) - 1; nodemap[zi] = ni
    if 'mesh' in n0: n['mesh'] = copy_mesh(n0['mesh'])
    kids = [copy_tree(c) for c in n0.get('children', [])]
    if kids: n['children'] = kids
    return ni
graft_roots = [i for i, n in enumerate(zn) if (n.get('name', '').startswith('FX_') or n.get('name') == 'Cube.002_Rig')]
par = {c: i for i, n in enumerate(zn) for c in n.get('children', [])}
graft_roots = [i for i in graft_roots if par.get(i) not in graft_roots]
for zi in graft_roots: J['scenes'][J.get('scene', 0)]['nodes'].append(copy_tree(zi))
for zi, n0 in enumerate(zn):   # skin sau khi có đủ node
    if zi in nodemap and 'skin' in n0:
        s0 = ZJ['skins'][n0['skin']]
        s = {'joints': [nodemap[j] for j in s0['joints']], 'name': s0.get('name', '')}
        if 'inverseBindMatrices' in s0: s['inverseBindMatrices'] = copy_acc(s0['inverseBindMatrices'])
        if 'skeleton' in s0 and s0['skeleton'] in nodemap: s['skeleton'] = nodemap[s0['skeleton']]
        J.setdefault('skins', []).append(s); J['nodes'][nodemap[zi]]['skin'] = len(J['skins']) - 1
print('grafted nodes', len(nodemap))
for a in ZJ['animations']:
    if not (a['name'].startswith('FX_') or a['name'] == 'Cube.002_RigAction'): continue
    if not all(c['target']['node'] in nodemap for c in a['channels']): continue
    samps, chans = [], []
    for c in a['channels']:
        s = a['samplers'][c['sampler']]
        samps.append({'input': copy_acc(s['input']), 'output': copy_acc(s['output']), 'interpolation': s.get('interpolation', 'LINEAR')})
        chans.append({'sampler': len(samps) - 1, 'target': {'node': nodemap[c['target']['node']], 'path': c['target']['path']}})
    J['animations'].append({'name': a['name'], 'channels': chans, 'samplers': samps})

# ---------------------------------------------------------------- clip giữ lại
KEEP_LOOSE = {'RUNIN ( SHOOTALONE)', 'CTRL_UnrollAction', 'Cube.002_RigAction'}
keep = [a for a in J['animations'] if a['name'].startswith('AnimationFlow | ') or a['name'] in KEEP_LOOSE or a['name'].startswith('FX_')]
print('clips', len(J['animations']), '->', len(keep))
J['animations'] = keep

# ---------------------------------------------------------------- sửa key lạc + cắt đuôi hằng số
def node_name(i): return J['nodes'][i].get('name')
EPS = {'translation': 2e-5, 'rotation': 2e-5, 'scale': 2e-5, 'weights': 2e-4}
report = []
for a in J['animations']:
    new_s = []
    tmax = 0
    for c in a['channels']:
        s = a['samplers'][c['sampler']]
        t = g.read(s['input']).astype(np.float32).reshape(-1); v = g.read(s['output']).astype(np.float32)
        n = len(t); w = v.size // n; V = v.reshape(n, w)
        cub = s.get('interpolation') == 'CUBICSPLINE'
        if not cub and n > 1:
            # đuôi hằng: bỏ mọi key sau key cuối cùng còn khác giá trị cuối
            last = V[-1]; diff = np.abs(V - last).max(axis=1) > EPS[c['target']['path']]
            k = int(np.nonzero(diff)[0].max()) + 1 if diff.any() else 0   # key đầu tiên của đuôi hằng
            k = max(k, 0); t, V = t[:k + 1], V[:k + 1]
        # kênh 1 key = đúng tư thế nghỉ của node → bỏ hẳn: mixer của three tự trả về trạng thái gốc khi không clip nào bind
        # (cả khi tan dần: trọng số thiếu được trộn với giá trị gốc) → hành vi y hệt, JSON nhỏ hơn nhiều, mixer bớt hàng nghìn track/khung
        if len(t) == 1:
            nd = J['nodes'][c['target']['node']]; p = c['target']['path']
            if p == 'weights':
                mi = nd.get('mesh'); rest = np.array((nd.get('weights') or (J['meshes'][mi].get('weights') if mi is not None else None) or [0.0] * V.shape[1]), np.float32)
            else:
                rest = np.array(nd.get(p, {'translation': [0, 0, 0], 'rotation': [0, 0, 0, 1], 'scale': [1, 1, 1]}[p]), np.float32)
                if p == 'rotation' and np.dot(rest, V[0]) < 0: rest = -rest
            if rest.shape == V[0].shape and np.abs(rest - V[0]).max() <= EPS[p] * 5:
                c['drop'] = True; continue
        tmax = max(tmax, float(t[-1]))
        ia = g.add_accessor(t.reshape(-1, 1).astype(np.float32), 'SCALAR', minmax=True)
        oa = g.add_accessor((V.reshape(-1) if c['target']['path'] == 'weights' else V).astype(np.float32), g.j['accessors'][s['output']]['type'])
        new_s.append({'input': ia, 'output': oa, 'interpolation': s.get('interpolation', 'LINEAR')})
        c['sampler'] = len(new_s) - 1
    a['samplers'] = new_s
    a['channels'] = [c for c in a['channels'] if not c.get('drop')]
    report.append((a['name'], round(tmax * 30, 1)))
print('durations', report)

# ---------------------------------------------------------------- bỏ node thừa
drop = {'Camera.002', 'Cube.001', 'heart1.fbx', 'Object_2', 'Object_5'}
prune_nodes(g, {i for i, n in enumerate(J['nodes']) if n.get('name') in drop})
drop_unused(g)
g.save(OUT)

# ---------------------------------------------------------------- studio_flow.json: clip gom → thời lượng Action chính, miệng runtime, asset hiện theo nhóm
L = json.load(open(sys.argv[4]))
names = {a['name'] for a in J['animations']}
flow = {'fps': L['fps'], 'asset_groups': L['asset_groups'], 'groups': {}}
for gr in L['groups']:
    clip = gr.get('combined_glb_clip')
    if clip not in names: continue
    main = next((a for a in gr['actions'] if a['owner'] == gr['owner'] and a['action'] == gr['master']), None)
    f0, f1 = (main['frames'] if main else [0, 0])
    mouth = [{'c': 'BIN' if a['owner'].endswith('.002') else 'VY', 'a': a['action'], 'o': max(0, (a['frames'][0] - f0) / L['fps'])}
             for a in gr['actions'] if a['availability'] in ('runtime_mouth_curves', 'glb_and_runtime')]
    assets = sorted({a['owner'] for a in gr['actions'] if a['owner'] in L['asset_groups']})
    flow['groups'][gr['owner'] + '|' + gr['master']] = {'clip': clip, 'dur': (f1 - f0) / L['fps'], 'mouth': mouth, 'assets': assets}
json.dump(flow, open(sys.argv[5], 'w'), separators=(',', ':'))
print('flow groups', len(flow['groups']))
