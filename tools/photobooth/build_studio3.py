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
def _top(i, P):
    while i in P: i = P[i]
    return i
_npar = {c: i for i, n in enumerate(J['nodes']) for c in n.get('children', [])}
for zi in graft_roots:
    ni = copy_tree(zi)
    # giữ nguyên cha cũ (giọt nước Cube.002_Rig là con xương c_head.x của Vy rig.003): tìm xương cùng tên trong rig cùng tên ở file mới
    pz = par.get(zi); host = None
    if pz is not None:
        rig = zn[_top(pz, par)].get('name')
        host = next((i for i, n in enumerate(J['nodes'][:ni]) if n.get('name') == zn[pz].get('name') and J['nodes'][_top(i, _npar)].get('name') == rig), None)
        assert host is not None, ('graft: không thấy cha', zn[zi].get('name'), zn[pz].get('name'), rig)
    if host is None: J['scenes'][J.get('scene', 0)]['nodes'].append(ni)
    else: J['nodes'][host].setdefault('children', []).append(ni); print('graft', zn[zi].get('name'), '→ con của', zn[pz].get('name'), '(', rig, ')')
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

# ---------------------------------------------------------------- lông mày LazyRig: toạ độ nghỉ đúng từ .blend
# 4 mesh lông mày (Retopo_DATA 1 / .001 Vy, .002 / .003 Bin) trong GLB = toạ độ .blend bị xoay cứng (Vy 27°, Bin 97°, sai số 0, cùng thứ tự đỉnh):
# transform của BrowRig bị áp nhầm lúc xuất → lông mày nằm chéo qua mắt. Mọi mesh khác khớp .blend tuyệt đối (tools/photobooth/audit_rest.py).
# Đặt lại POSITION = toạ độ .blend, xoay NORMAL / TANGENT theo cùng phép xoay. Trọng số, xương, key không đổi.
import os
BR = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), 'brow_rest.json')))
for i, n in enumerate(J['nodes']):
    nm = (n.get('extras') or {}).get('sourceName', n.get('name'))
    if nm not in BR or 'mesh' not in n: continue
    pr = J['meshes'][n['mesh']]['primitives']; assert len(pr) == 1, nm
    at = pr[0]['attributes']; P = g.read(at['POSITION']).astype(np.float64); Q = np.array(BR[nm])
    assert P.shape == Q.shape, (nm, P.shape, Q.shape)
    a = P - P.mean(0); b = Q - Q.mean(0); U, S_, Vt = np.linalg.svd(a.T @ b); R = (U @ Vt).T   # R: GLB → đúng
    assert np.abs(a @ R.T - b).max() < 1e-4, nm
    at['POSITION'] = g.add_accessor(Q.astype(np.float32), 'VEC3', target=34962, minmax=True)
    if 'NORMAL' in at: Nn = g.read(at['NORMAL']).astype(np.float64) @ R.T; at['NORMAL'] = g.add_accessor((Nn / np.linalg.norm(Nn, axis=1, keepdims=True)).astype(np.float32), 'VEC3', target=34962)
    if 'TANGENT' in at: T4 = g.read(at['TANGENT']).astype(np.float64); T4[:, :3] = T4[:, :3] @ R.T; at['TANGENT'] = g.add_accessor(T4.astype(np.float32), 'VEC4', target=34962)
    print('brow rest fix', nm, 'xoay', round(float(np.degrees(np.arccos(np.clip((np.trace(R) - 1) / 2, -1, 1)))), 2), 'độ')

# ---------------------------------------------------------------- tim HEART 1: file lưu lúc HEART 1 scale ≈ 0 (CP6 frame 27) → exporter nướng mesh skin về
# 1 điểm (648 đỉnh trùng nhau, IBM ×1e8) = tim không bao giờ hiện. Cube_Material_0 và Cube_Material_0.001 (HEART 2) cùng dữ liệu đỉnh trong .blend
# (sai số 0, cùng thứ tự, cùng quan hệ mesh ↔ armature ↔ xương root) → đỉnh HEART 1 = toạ độ trong không gian xương root lấy từ HEART 2 (IBM2 · đỉnh2), IBM1 = I.
def _nd(nm): return next(i for i, n in enumerate(J['nodes']) if n.get('name') == nm)
_h1, _h2 = J['nodes'][_nd('Cube_Material_0')], J['nodes'][_nd('Cube_Material_0.001')]
_a1, _a2 = J['meshes'][_h1['mesh']]['primitives'][0]['attributes'], J['meshes'][_h2['mesh']]['primitives'][0]['attributes']
_P1 = g.read(_a1['POSITION']); assert np.ptp(_P1, 0).max() < 1e-6, 'HEART 1 không còn bị dồn 1 điểm?'
_I2 = g.read(J['skins'][_h2['skin']]['inverseBindMatrices']).reshape(4, 4).T.astype(np.float64)
_P2 = g.read(_a2['POSITION']).astype(np.float64); _V = (_I2 @ np.c_[_P2, np.ones(len(_P2))].T).T[:, :3]
_N2 = g.read(_a2['NORMAL']).astype(np.float64) @ _I2[:3, :3].T; _N2 /= np.linalg.norm(_N2, axis=1, keepdims=True)
_a1['POSITION'] = g.add_accessor(_V.astype(np.float32), 'VEC3', target=34962, minmax=True)
_a1['NORMAL'] = g.add_accessor(_N2.astype(np.float32), 'VEC3', target=34962)
J['skins'][_h1['skin']]['inverseBindMatrices'] = g.add_accessor(np.eye(4, dtype=np.float32).T.reshape(1, 16), 'MAT4')
print('HEART 1 mesh dựng lại từ HEART 2 (không gian xương root)')

# ---------------------------------------------------------------- action tóc có layer trên HAIR PHYSIC' nhưng chưa có link trong file đã lưu
# (người dùng xác nhận mọi dáng đều gọi tóc): nối theo tên — HAIR CPn ↔ dáng đôi n (BIN_CP_n), INTRO HAIR ↔ INTRO / INTRO_VY.
# Thời gian 1:1 theo frame của action (như tóc PTB do file link). Báo lại trong flow['added_links'].
INS0 = json.load(open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[4])), '..', 'Report', 'Blender_Source_Inspection.json')))
ACT0 = {a['name']: a for a in INS0['actions']}
SRC0 = GLB(sys.argv[1]); src0 = {a['name']: a for a in SRC0.j['animations']}
EXTRA = {'rig.004|BIN_CP_%d' % n: ['HAIR CP2.001' if n == 2 else 'HAIR CP%d' % n] for n in range(1, 7)}
EXTRA['rig.004|INTRO'] = ['INTRO HAIR']; EXTRA['rig.003|INTRO_VY'] = ['INTRO HAIR']
LK0 = json.load(open(sys.argv[4])); ADDED = []
anim0 = {a['name']: a for a in J['animations']}
for gk, acts in EXTRA.items():
    owner, master = gk.split('|'); gr = next((x for x in LK0['groups'] if x['owner'] == owner and x['master'] == master), None)
    if not gr or gr.get('combined_glb_clip') not in anim0: continue
    a = anim0[gr['combined_glb_clip']]; f0 = next(x for x in gr['actions'] if x['owner'] == owner and x['action'] == master)['frames'][0]
    have = {(c['target']['node'], c['target']['path']) for c in a['channels']}
    for an in acts:
        if an in [x['action'] for x in gr['actions']] or an not in src0: continue
        sa = src0[an]; fr = ACT0[an]['frame_range']; off = (fr[0] - f0) / 30.0; nadd = 0
        for c in sa['channels']:
            key = (c['target']['node'], c['target']['path'])
            if key in have: continue
            s_ = sa['samplers'][c['sampler']]; t = SRC0.read(s_['input']).reshape(-1).astype(np.float64); v = SRC0.read(s_['output']).astype(np.float32)
            t = t - t[0] + max(0.0, off)
            a['samplers'].append({'input': g.add_accessor(t.astype(np.float32).reshape(-1, 1), 'SCALAR', minmax=True), 'output': g.add_accessor(v, SRC0.j['accessors'][s_['output']]['type']), 'interpolation': s_.get('interpolation', 'LINEAR')})
            a['channels'].append({'sampler': len(a['samplers']) - 1, 'target': {'node': c['target']['node'], 'path': c['target']['path']}}); nadd += 1
        gr['actions'].append({'owner': "HAIR PHYSIC'", 'action': an, 'availability': 'glb_clip', 'frames': fr})
        ADDED.append([gk, an, nadd]); print('nối tóc', gk, an, 'kênh', nadd, 'offset', round(off * 30, 1), 'frame')
json.dump(LK0, open('/tmp/links_plus.json', 'w'))

# ---------------------------------------------------------------- shape key theo TỪNG key của action được link
# Mỗi Action shape key chỉ key vài key block (vd Key 1 → 'INTRO SUB', Key 2 → 'INTRO SUB 2'), nhưng kênh weights glTF chứa cả vector:
# clip gom lấy nguyên vector của action sau cùng → action khác trên cùng mesh bị đè, key không được gọi mang giá trị lúc xuất.
# Dựng lại: key được action thành viên gọi = giá trị của action đó (đúng offset frame); key không ai gọi = giá trị mặc định (tắt link).
INS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[4])), '..', 'Report', 'Blender_Source_Inspection.json')))
ACT = {a['name']: a for a in INS['actions']}
LK = LK0
anim_by = {a['name']: a for a in J['animations']}
# clip lẻ của GLB gốc (đã bỏ khỏi danh sách giữ lại) → đọc từ file gốc
SRC = GLB(SRC_PATH) if 'SRC_PATH' in dir() else GLB(sys.argv[1]); src_by = {a['name']: a for a in SRC.j['animations']}
def chan(gg, a, ni, path):
    for c in a['channels']:
        if c['target']['node'] == ni and c['target']['path'] == path:
            s_ = a['samplers'][c['sampler']]; t = gg.read(s_['input']).reshape(-1).astype(np.float64)
            return t, gg.read(s_['output']).astype(np.float64).reshape(len(t), -1)
    return None
node_of = {n.get('name'): i for i, n in enumerate(J['nodes'])}
KEYED = {}   # (clip, node) → mask key được gọi
nmerge = 0
for gr in LK['groups']:
    comb = gr.get('combined_glb_clip'); a = anim_by.get(comb)
    if a is None: continue
    main = next(x for x in gr['actions'] if x['owner'] == gr['owner'] and x['action'] == gr['master']); f0 = main['frames'][0]
    per_mesh = {}
    for m in gr['actions']:
        if not m['availability'].startswith('glb_'): continue
        sk = (ACT.get(m['action'], {}).get('channels') or {}).get('shape_keys')
        if sk: per_mesh.setdefault(m['owner'], []).append((m, sk))
    for owner, mems in per_mesh.items():
        ni = node_of.get(owner)
        if ni is None or 'mesh' not in J['nodes'][ni]: continue
        mesh = J['meshes'][J['nodes'][ni]['mesh']]; names = (mesh.get('extras') or {}).get('targetNames') or []
        cur = chan(g, a, ni, 'weights')
        if cur is None or not names: continue
        nt = len(names); dflt = np.array(mesh.get('weights') or [0.0] * nt, np.float64)
        srcs = []
        for m, sk in mems:
            ch = chan(SRC, src_by[m['action']], ni, 'weights') if m['action'] in src_by else None
            if ch is None: continue
            off = (m['frames'][0] - f0) / 30.0
            for k in sk:
                if k in names: srcs.append((names.index(k), ch, off))
        if not srcs: continue
        T = np.unique(np.concatenate([cur[0]] + [ch[0] - ch[0][0] + off for _, ch, off in srcs]))
        T = T[T >= 0]
        V = np.tile(dflt, (len(T), 1)); mask = np.zeros(nt, bool)
        for ti, ch, off in srcs:
            tt = ch[0] - ch[0][0] + off; V[:, ti] = np.interp(T, tt, ch[1][:, ti]); mask[ti] = True
        for c in a['channels']:
            if c['target']['node'] == ni and c['target']['path'] == 'weights':
                s_ = a['samplers'][c['sampler']]
                s_['input'] = g.add_accessor(T.astype(np.float32).reshape(-1, 1), 'SCALAR', minmax=True)
                s_['output'] = g.add_accessor(V.astype(np.float32).reshape(-1), 'SCALAR'); s_['interpolation'] = 'LINEAR'
        KEYED[(comb, ni)] = mask; nmerge += 1
print('shape key theo từng key: kênh dựng lại', nmerge)

# ---------------------------------------------------------------- trạng thái đầu = "BIN_CP_6 vừa tắt"
# File lưu lúc đang bật BIN_CP_6 (frame 27) → TRS / shape key mặc định của GLB = CP6 ở frame 27. Tắt link AnimationFlow (off_mode 0, off_frame 1)
# = phần đó về frame 1 của action vừa tắt → mọi kênh của nhóm BIN_CP_6 lấy giá trị đầu clip gom làm trạng thái mặc định. Kênh khác giữ nguyên file.
CP6 = next(a for a in J['animations'] if a['name'] == 'AnimationFlow | rig.004 | BIN_CP_6')
changed = []
for c in CP6['channels']:
    s_ = CP6['samplers'][c['sampler']]; t = g.read(s_['input']).reshape(-1); V = g.read(s_['output']).astype(np.float64).reshape(len(t), -1)[0]
    ni, path = c['target']['node'], c['target']['path']; nd = J['nodes'][ni]
    if path == 'weights':
        mi = nd.get('mesh')
        if mi is None: continue
        old = np.array(nd.get('weights') or J['meshes'][mi].get('weights') or [0.0] * len(V), float)
        nd.pop('weights', None); J['meshes'][mi]['weights'] = [float(x) for x in V]
    else:
        old = np.array(nd.get(path, {'translation': [0, 0, 0], 'rotation': [0, 0, 0, 1], 'scale': [1, 1, 1]}[path]), float)
        if path == 'rotation': V = V / max(1e-9, np.linalg.norm(V))
        if path == 'scale': V = np.where(np.abs(V) < 1e-6, 1e-6, V)
        nd[path] = [float(x) for x in V]
    d = np.abs(old - V).max() if old.shape == V.shape else 9
    if path == 'rotation' and old.shape == V.shape: d = min(d, np.abs(old + V).max())
    if d > 1e-3: changed.append((nd.get('name'), path, np.round(old, 3).tolist(), np.round(V, 3).tolist()))
print('CP6 off → frame 1: kênh đổi', len(changed))
for x in changed:
    if not any(k in str(x[0]) for k in ('.l', '.r', '.x', 'Bone', 'c_', 'thigh', 'leg', 'arm', 'spine', 'neck', 'hand', 'foot', 'toes', 'shoulder', 'root_')): print('   ', x)

# key không được gọi trong nhóm → giá trị mặc định (sau khi nướng "CP6 vừa tắt")
for (comb, ni), mask in KEYED.items():
    a = anim_by[comb]; mesh = J['meshes'][J['nodes'][ni]['mesh']]; d = np.array(mesh.get('weights') or [0.0] * len(mask))
    for c in a['channels']:
        if c['target']['node'] == ni and c['target']['path'] == 'weights':
            s_ = a['samplers'][c['sampler']]; V = g.read(s_['output']).astype(np.float64).reshape(-1, len(mask)); V[:, ~mask] = d[~mask]
            s_['output'] = g.add_accessor(V.astype(np.float32).reshape(-1), 'SCALAR')

# ---------------------------------------------------------------- sửa key lạc + cắt đuôi hằng số
def node_name(i): return J['nodes'][i].get('name')
EPS = {'translation': 2e-5, 'rotation': 2e-5, 'scale': 2e-5, 'weights': 2e-4}
report = []; REST = {}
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
        # kênh 1 key đứng đúng giá trị mặc định của node (TRS) → không ghi vào GLB (JSON nhỏ ~10 lần), runtime dựng lại y hệt từ danh sách 'rest'
        p_ = c['target']['path']
        if len(t) == 1 and p_ in ('translation', 'rotation', 'scale') and a['name'].startswith(('AnimationFlow | ', 'RUNIN')):
            nd = J['nodes'][c['target']['node']]; dv = np.array(nd.get(p_, {'translation': [0, 0, 0], 'rotation': [0, 0, 0, 1], 'scale': [1, 1, 1]}[p_]), np.float32)
            d = np.abs(dv - V[0]).max()
            if p_ == 'rotation': d = min(d, np.abs(dv + V[0]).max())
            if d <= 1e-6 + 1e-5 * max(1.0, float(np.abs(dv).max())):
                c['drop'] = True; REST.setdefault(a['name'], []).append([c['target']['node'], p_[0]]); continue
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
nm_ = prune_nodes(g, {i for i, n in enumerate(J['nodes']) if n.get('name') in drop})
REST = {k: [[nm_[i], p] for i, p in v if i in nm_] for k, v in REST.items()}
print('rest channels', sum(len(v) for v in REST.values()))
drop_unused(g)
g.save(OUT)

# ---------------------------------------------------------------- studio_flow.json: clip gom → thời lượng Action chính, miệng runtime, asset hiện theo nhóm
L = LK0
names = {a['name'] for a in J['animations']}
SETT = json.load(open(os.path.join(os.path.dirname(os.path.abspath(sys.argv[4])), '..', 'Report', 'AnimationFlow_Source_Settings.json')))
OFFMODE = {}
for _o in SETT['Object'].values():
    for l in _o.get('al_links', []): OFFMODE[(l['dst_obj']['name'], l['dst_action']['name'])] = l.get('off_mode')
anim_by = {a['name']: a for a in J['animations']}; OFFV_BY = {}
flow = {'fps': L['fps'], 'asset_groups': L['asset_groups'], 'groups': {}, 'rest': REST, 'added_links': ADDED}
for gr in L['groups']:
    clip = gr.get('combined_glb_clip')
    if clip not in names: continue
    main = next((a for a in gr['actions'] if a['owner'] == gr['owner'] and a['action'] == gr['master']), None)
    f0, f1 = (main['frames'] if main else [0, 0])
    mouth = [{'c': 'BIN' if a['owner'].endswith('.002') else 'VY', 'a': a['action'], 'o': max(0, (a['frames'][0] - f0) / L['fps'])}
             for a in gr['actions'] if a['availability'] in ('runtime_mouth_curves', 'glb_and_runtime')]
    assets = sorted({a['owner'] for a in gr['actions'] if a['owner'] in L['asset_groups']})
    objs = sorted({a['owner'] for a in gr['actions'] if a['availability'].startswith('glb_')} | {gr['owner']})   # object có action trong nhóm
    # chế độ tắt link (al_links: off_mode) → giá trị khi object không còn action: 1 = rest, 5 = shape key về Basis (0) cho key action đó gọi; 0 / không đặt = frame 1
    offv = []
    for m in gr['actions']:
        mode = OFFMODE.get((m['owner'], m['action']))
        if mode not in (1, 5): continue
        di = next((i for i, n in enumerate(J['nodes']) if n.get('name') == m['owner']), None)
        if di is None: continue
        sub = set(g.subtree(di))
        if mode == 1:   # rest: mọi kênh của object (và xương con) = giá trị mặc định
            for c in anim_by[clip]['channels'] if clip in anim_by else []:
                ni, pth = c['target']['node'], c['target']['path']
                if ni not in sub: continue
                nd = J['nodes'][ni]
                if pth == 'weights': val = [0.0] * len((J['meshes'][nd['mesh']].get('extras') or {}).get('targetNames') or J['meshes'][nd['mesh']].get('weights') or [])
                else: val = nd.get(pth, {'translation': [0, 0, 0], 'rotation': [0, 0, 0, 1], 'scale': [1, 1, 1]}[pth])
                offv.append([ni, pth[0], [float(x) for x in val]])
        else:           # 5: key block của action → 0, key khác giữ giá trị đầu clip
            nd = J['nodes'][di]
            if 'mesh' not in nd: continue
            tnames = (J['meshes'][nd['mesh']].get('extras') or {}).get('targetNames') or []
            sk = (ACT0.get(m['action'], {}).get('channels') or {}).get('shape_keys') or []
            idx = [tnames.index(k) for k in sk if k in tnames]
            if idx: offv.append([di, 'k', idx])
    OFFV_BY[gr['owner'] + '|' + gr['master']] = offv
    flow['groups'][gr['owner'] + '|' + gr['master']] = {'clip': clip, 'dur': (f1 - f0) / L['fps'], 'mouth': mouth, 'assets': assets, 'objs': objs, 'off': offv}   # J đã prune → chỉ số node là chỉ số cuối (không map lại)
json.dump(flow, open(sys.argv[5], 'w'), separators=(',', ':'))
print('flow groups', len(flow['groups']))
