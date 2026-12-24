# Lông mày LazyRig của Bin: trong .blend có 2 modifier Armature nối tiếp — "rig" (nhóm head.x, w≈1) rồi "LazyRig_BrowRig" (LZB_*).
# Khi BrowRig ở dáng nghỉ, modifier thứ 2 không dời đỉnh → lông mày = chỉ theo head.x (game không key LZB_*).
# GLB chỉ ghi khớp LZB_* vào skin của lông mày (mất head.x, bind LZB lệch) → lông mày chui ra sau đầu.
#  python3 -I brow_head_joint.py glb in.glb out.glb                 thêm head.x vào cuối skin lông mày (IBM lấy từ skin khác cùng file)
#  python3 -I brow_head_joint.py weights glb W_in_prefix W_out_prefix  trọng số lông mày = head.x 1.0
import sys, json, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB
BROWS = ('Retopo_DATA 1.002', 'Retopo_DATA 1.003')
g = GLB(sys.argv[2]); J = g.j
src = lambda n: (n.get('extras') or {}).get('sourceName', n.get('name'))
head = next(i for i, n in enumerate(J['nodes']) if src(n) == 'head.x')
if sys.argv[1] == 'glb':
    ib = next(g.read(sk['inverseBindMatrices']).reshape(-1, 16)[sk['joints'].index(head)] for sk in J['skins'] if head in sk['joints'])
    for si in sorted({n['skin'] for n in J['nodes'] if src(n) in BROWS and 'skin' in n}):
        sk = J['skins'][si]
        if head in sk['joints']: continue
        M = np.concatenate([g.read(sk['inverseBindMatrices']).reshape(-1, 16), ib[None]]).astype(np.float32)
        sk['joints'].append(head); sk['inverseBindMatrices'] = g.add_accessor(M, 'MAT4'); print('head.x → skin', si)
    g.save(sys.argv[3])
else:
    W = json.load(open(sys.argv[3] + '.json')); b = bytearray(open(sys.argv[3] + '.bin', 'rb').read())
    for n in J['nodes']:
        if src(n) not in BROWS: continue
        hi = J['skins'][n['skin']]['joints'].index(head)
        for p in W['meshes'][src(n)]['prims']:
            c, K = p['count'], p['k']; Jn = np.zeros((c, K), np.uint16); Wn = np.zeros((c, K), np.float32); Jn[:, 0] = hi; Wn[:, 0] = 1
            b[p['j']:p['j'] + Jn.nbytes] = Jn.tobytes(); b[p['w']:p['w'] + Wn.nbytes] = Wn.tobytes()
        print('brow weights → head.x', src(n))
    json.dump(W, open(sys.argv[4] + '.json', 'w')); open(sys.argv[4] + '.bin', 'wb').write(bytes(b))
