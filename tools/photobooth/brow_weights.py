# Trọng số lông mày = CHỈ xương LZB_* (modifier "LazyRig_BrowRig" của .blend). Modifier đầu ("rig", nhóm head.x) chạy trước rồi BrowRig
# biến dạng tiếp — BrowRig là con của c_head.x nên LZB_* đã mang chuyển động đầu; cộng head.x vào sẽ chia đôi biên độ biểu cảm.
#  python3 -I brow_weights.py glb W_in_prefix W_out_prefix
import sys, json, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB
g = GLB(sys.argv[1]); J = g.j; N = J['nodes']
src = lambda n: (n.get('extras') or {}).get('sourceName', n.get('name'))
W = json.load(open(sys.argv[2] + '.json')); b = bytearray(open(sys.argv[2] + '.bin', 'rb').read())
for n in N:
    if 'skin' not in n or src(n) not in W['meshes']: continue
    jn = [src(N[j]) for j in J['skins'][n['skin']]['joints']]
    for p in W['meshes'][src(n)]['prims']:
        c, K = p['count'], p['k']
        Jx = np.frombuffer(b, np.uint16, c * K, p['j']).reshape(c, K).copy(); Wx = np.frombuffer(b, np.float32, c * K, p['w']).reshape(c, K).copy()
        lz = np.vectorize(lambda j: jn[j].startswith('LZB_'))(Jx) & (Wx > 0)
        if not lz.any(): continue
        Wx[~lz] = 0; s = Wx.sum(1, keepdims=True); assert (s > 0).all(), src(n)
        Wx /= s; Jx[~lz] = 0
        b[p['j']:p['j'] + Jx.nbytes] = Jx.tobytes(); b[p['w']:p['w'] + Wx.nbytes] = Wx.astype(np.float32).tobytes()
        print('brow LZB-only', src(n), c)
json.dump(W, open(sys.argv[3] + '.json', 'w')); open(sys.argv[3] + '.bin', 'wb').write(bytes(b))
