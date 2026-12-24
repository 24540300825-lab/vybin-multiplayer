# studio_chars.glb từ ROLL_PAPER_2_FULL_RIG (rig, clip, weight, LazyRig mới) + clip PTB_* (chụp 1 mình) ghép từ studio_chars cũ theo tên node
import json, sys, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB, prune_nodes
OUT = '/home/claude/24540300825-lab/vybin-multiplayer/assets/photobooth'
g = GLB('/home/claude/pb/full/GLB/ROLL_PAPER_2_FULL_RIG.glb'); J = g.j
Z = GLB('/tmp/old_studio_chars.glb'); zn = Z.j['nodes']
have = {a['name'] for a in J['animations']}; added = []
# tên xương Bin và Vy TRÙNG nhau (arm_stretch.l…): map theo (nhân vật, tên) — trước đây lấy node đầu tiên trùng tên → PTB_BIN chạy vào xương của Vy
def owners(j, roots):
    par = {}
    for i, n in enumerate(j['nodes']):
        for c in n.get('children', []): par[c] = i
    out = {}
    for i in range(len(j['nodes'])):
        k = i
        while k in par: k = par[k]
        out[i] = roots.get(j['nodes'][k].get('name'))
    return out
zo = owners(Z.j, {'char_grp.001': 'bin', 'char_grp': 'vy'}); no = owners(J, {'rig.004': 'bin', 'rig.003': 'vy'})
nidx = {}
for i, n in enumerate(J['nodes']): nidx.setdefault((no[i], n.get('name')), i); nidx.setdefault((None, n.get('name')), i)
def map_node(zi):
    nm = zn[zi].get('name'); o = zo.get(zi)
    return nidx.get((o, nm)) if o else g.node(nm)
# props FX bay lên lúc Bin té (FX_Coin_* / FX_Star_*): owner ẩn nên FULL_RIG không xuất — ghép mesh + vật liệu + node từ studio_chars cũ
matmap = {}
def copy_mat(mi):
    if mi in matmap: return matmap[mi]
    m = json.loads(json.dumps(Z.j['materials'][mi])); m.pop('extensions', None)
    pbr = m.get('pbrMetallicRoughness', {}); pbr.pop('baseColorTexture', None); pbr.pop('metallicRoughnessTexture', None); m.pop('normalTexture', None); m.pop('emissiveTexture', None)
    J['materials'].append(m); matmap[mi] = len(J['materials']) - 1; return matmap[mi]
for zi, zn_ in enumerate(zn):
    if not zn_.get('name', '').startswith('FX_') or 'mesh' not in zn_ or g.node(zn_['name']) is not None: continue
    zm = Z.j['meshes'][zn_['mesh']]; prims = []
    for p in zm['primitives']:
        at = {}
        for k, ai in p['attributes'].items():
            if k.startswith(('JOINTS', 'WEIGHTS')): continue
            arr = Z.read(ai, raw=True); a0 = Z.j['accessors'][ai]
            at[k] = g.add_accessor(arr, a0['type'], target=34962, minmax=(k == 'POSITION'), normalized=a0.get('normalized', False))
        np_ = {'attributes': at, 'mode': p.get('mode', 4)}
        if 'indices' in p: np_['indices'] = g.add_accessor(Z.read(p['indices'], raw=True).reshape(-1), 'SCALAR', target=34963)
        if 'material' in p: np_['material'] = copy_mat(p['material'])
        prims.append(np_)
    J['meshes'].append({'name': zm.get('name', zn_['name']), 'primitives': prims})
    nn = {k: v for k, v in zn_.items() if k in ('name', 'translation', 'rotation', 'scale')}; nn['mesh'] = len(J['meshes']) - 1; nn['extras'] = {'sourceName': zn_['name']}
    J['nodes'].append(nn); J['scenes'][J.get('scene', 0)]['nodes'].append(len(J['nodes']) - 1)
print('FX nodes', sum(1 for n in J['nodes'] if n.get('name', '').startswith('FX_')))
for a in Z.j['animations']:
    nm = a['name']
    if not (nm.startswith('PTB_') or nm.startswith('FX_') or nm in ('Heart_PTB_Vy_3', 'CAPE_11', 'geometry_0.001Action', 'mesh.034Action', 'Retopo_geometry_0.003Action')) or nm in have: continue
    chans, samps, miss = [], [], 0
    for c in a['channels']:
        di = map_node(c['target']['node'])
        if di is None: miss += 1; continue
        s = a['samplers'][c['sampler']]
        if c['target']['path'] == 'weights':
            dm = J['nodes'][di].get('mesh')
            if dm is None: miss += 1; continue
            nt = len(J['meshes'][dm]['primitives'][0].get('targets', [])); out = Z.read(s['output']); tin = Z.read(s['input'])
            if nt == 0 or out.size != len(tin) * nt: miss += 1; continue
        tin = Z.read(s['input']).astype(np.float32); tout = Z.read(s['output']).astype(np.float32)
        ia = g.add_accessor(tin.reshape(-1, 1), 'SCALAR', minmax=True); oa = g.add_accessor(tout, Z.j['accessors'][s['output']]['type'])
        samps.append({'input': ia, 'output': oa, 'interpolation': s.get('interpolation', 'LINEAR')})
        chans.append({'sampler': len(samps) - 1, 'target': {'node': di, 'path': c['target']['path']}})
    if chans: J['animations'].append({'name': nm, 'channels': chans, 'samplers': samps}); added.append((nm, len(chans), miss))
print('PTB added', len(added), added[:3])
drop = {'Camera.002', 'Cube.001', 'heart1.fbx', 'Object_2', 'Object_5', 'Retopo_Screenshot 2026-11-09 213115', 'Retopo_Screenshot 2026-11-09 213115.001'}
prune_nodes(g, {i for i, n in enumerate(J['nodes']) if n.get('name') in drop})
g.save('/tmp/studio_chars_raw.glb')
