# char-bin.glb (Bin ngoài map) từ handoff Bin_Personal_FULL: mesh / rig / trọng số / clip ACT_ của file mới — tách hẳn với Bin photobooth (studio_chars.glb)
#  python3 -I build_char_bin.py <Bin_Personal_FULL.glb> <out.glb> <brow_rest_bin.json>
#  - chỉ giữ rig.004 (+ mọi thứ con của nó); bỏ rác ngoài rig (widget cs_*, camera, Sketchfab, tim HEART 1/2, black_mesh…)
#  - bỏ mesh nguồn Data Transfer ("data transfer", "DATA TRANSFER") và Retopo_geometry_0.003 (vật dư ở gốc toạ độ, không thuộc Bin) — theo xác nhận của người dùng
#  - rig về gốc toạ độ (game đặt vị trí bằng node gốc); lông mày LazyRig về toạ độ nghỉ đúng từ .blend
#  - clip: chỉ ACT_ (bỏ hậu tố .001 của Blender; bỏ ACT_BIN_FALL — chưa dùng)
import json, sys, re, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB, prune_nodes, drop_unused
SRC, OUT, BROW = sys.argv[1], sys.argv[2], sys.argv[3]
g = GLB(SRC); J = g.j
src = lambda n: (n.get('extras') or {}).get('sourceName', n.get('name'))
def nd(nm): return next(i for i, n in enumerate(J['nodes']) if n.get('name') == nm)
scene = J['scenes'][J.get('scene', 0)]
rig = nd('rig.004')
for n in J['nodes']:   # rig thành node gốc (cha char_grp.001 là nhóm rỗng, biến đổi đơn vị)
    if rig in n.get('children', []):
        assert not any(k in n for k in ('translation', 'rotation', 'scale', 'matrix')), n.get('name'); n['children'].remove(rig)
keep = set(g.subtree(rig))
drop = set(r for r in scene['nodes'] if r != rig)
TRASH = {'data transfer', 'DATA TRANSFER', 'Retopo_geometry_0.003'}
for i in list(keep):
    if src(J['nodes'][i]) in TRASH: drop |= set(g.subtree(i))
print('bỏ mesh rác trong rig', sorted(src(J['nodes'][i]) for i in drop if i in keep and 'mesh' in J['nodes'][i]))
scene['nodes'] = [rig]
J['nodes'][rig].pop('translation', None)
# lông mày LazyRig: toạ độ nghỉ đúng từ .blend (GLB ghi lệch xoay)
BR = json.load(open(BROW))
for i, n in enumerate(J['nodes']):
    nm = src(n)
    if nm not in BR or 'mesh' not in n: continue
    pr = J['meshes'][n['mesh']]['primitives']; assert len(pr) == 1
    at = pr[0]['attributes']; P = g.read(at['POSITION']).astype(np.float64); Q = np.array(BR[nm])
    a = P - P.mean(0); b = Q - Q.mean(0); U, S_, Vt = np.linalg.svd(a.T @ b); R = (U @ Vt).T
    err = np.abs(a @ R.T - b).max(); assert err < 1e-4, (nm, err)
    at['POSITION'] = g.add_accessor(Q.astype(np.float32), 'VEC3', target=34962, minmax=True)
    if 'NORMAL' in at:
        Nn = g.read(at['NORMAL']).astype(np.float64) @ R.T
        at['NORMAL'] = g.add_accessor((Nn / np.linalg.norm(Nn, axis=1, keepdims=True)).astype(np.float32), 'VEC3', target=34962)
    print('brow rest fix', nm)
# clip
anims = []
for a in J['animations']:
    if not a['name'].startswith('ACT_') or a['name'] == 'ACT_BIN_FALL': continue
    a['name'] = re.sub(r'\.\d{3}$', '', a['name'])
    a['channels'] = [c for c in a['channels'] if c['target']['node'] not in drop]
    anims.append(a)
J['animations'] = anims
print('clip', sorted(a['name'] for a in anims))
prune_nodes(g, drop)
drop_unused(g)
g.save(OUT)
print('nodes', len(J['nodes']), 'meshes', len(J['meshes']), 'anims', len(J['animations']))
