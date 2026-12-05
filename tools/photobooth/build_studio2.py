# studio_chars.glb từ ROLL_PAPER_2_FULL_RIG (rig, clip, weight, LazyRig mới) + clip PTB_* (chụp 1 mình) ghép từ studio_chars cũ theo tên node
import json, sys, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB, prune_nodes
OUT = '/home/claude/24540300825-lab/vybin-multiplayer/assets/photobooth'
g = GLB('/home/claude/pb/full/GLB/ROLL_PAPER_2_FULL_RIG.glb'); J = g.j
Z = GLB('/tmp/old_studio_chars.glb'); zn = Z.j['nodes']
have = {a['name'] for a in J['animations']}; added = []
for a in Z.j['animations']:
    nm = a['name']
    if not (nm.startswith('PTB_') or nm in ('Heart_PTB_Vy_3', 'CAPE_11')) or nm in have: continue
    chans, samps, miss = [], [], 0
    for c in a['channels']:
        tn = zn[c['target']['node']].get('name'); di = g.node(tn)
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
