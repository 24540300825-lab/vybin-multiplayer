# Rig lông mày LazyRig (BrowRig: LZB_root / CTRL_* / LZB_*) trong GLB bị xuất lệch: file .blend lưu lúc c_head.x đang có pose
# → exporter tính bind (IBM) và transform node của armature BrowRig (cha = xương c_head.x, theo ĐUÔI xương) theo dáng đó.
# Sửa: lấy rest thật từ .blend (c_head.x ở rest, Bone.arm_mat) → đặt lại TRS node BrowRig + các xương của nó, và IBM của LZB_*
# cho khớp đúng toạ độ nghỉ của mesh lông mày. Kiểm: LZB nằm trên lông mày (như Blender), skin ở dáng nghỉ = toạ độ nghỉ.
# Một số file (Vy) lưu parent-bone của BrowRig không khớp (world tính ra lệch ~0.9 m) → kiểm bằng khớp cứng (Procrustes) vị trí LZB_* với
# trọng tâm có trọng số của đỉnh lông mày theo từng nhóm LZB_*: lệch nhiều thì dùng kết quả khớp (Bin: khớp ≈ .blend, sai 3 mm).
#  python3 -I brow_rig_fix.py in.glb out.glb rig.blend "<BrowRig>[,<BrowRig2>]" [rig_bỏ_translation (vd rig.004) | -] "<BrowRig>=<mesh>+<mesh>;.."
import sys, json, struct, numpy as np
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB
from scipy.spatial.transform import Rotation as Rr
import os
IN, OUT, BLEND = map(os.path.abspath, sys.argv[1:4]); ARMS = sys.argv[4].split(",")
RIGT = sys.argv[5] if len(sys.argv) > 5 and sys.argv[5] != '-' else None
BM = {k: v.split('+') for k, v in (x.split('=') for x in sys.argv[6].split(';'))} if len(sys.argv) > 6 else {}
import os; os.chdir(os.path.dirname(os.path.abspath(BLEND))); sys.argv = [sys.argv[0]]
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bl; B = bl.Blend(BLEND)
from ext import _quat, _eul, extract, mesh_of_object
idn = lambda o: B.get(o, 'ID', 'name')
def obj(name): return next(x for x in B.blocks if x[0][:2] == b'OB' and idn(x[5]) == 'OB' + name)
def bones(armx):
    ad = B.at(B.get(armx[5], 'Object', 'data')); out = {}
    def walk(lb):
        fo = struct.unpack_from('<Q', B.d, lb)[0]
        while fo:
            c = B.at(fo); out[B.get(c[5], 'Bone', 'name')] = c; walk(c[5] + B.layout('Bone')['childbase'][0]); fo = B.get(c[5], 'Bone', 'next')
    walk(ad[5] + B.layout('bArmature')['bonebase'][0]); return out
def rest(armx):
    return {k: (np.array(B.get(c[5], 'Bone', 'arm_mat')).reshape(4, 4).T, B.get(c[5], 'Bone', 'length')) for k, c in bones(armx).items()}
def obmat(x):   # world lúc rig ở REST (xương cha của parent-bone dùng arm_mat, không dùng pose đang lưu)
    o = x[5]; R = _quat(B.get(o, 'Object', 'quat')) if B.get(o, 'Object', 'rotmode') == 0 else _eul(B.get(o, 'Object', 'rot'))
    M = np.eye(4); M[:3, :3] = R @ np.diag(B.get(o, 'Object', 'size')); M[:3, 3] = B.get(o, 'Object', 'loc')
    p = B.get(o, 'Object', 'parent')
    if p:
        px = B.byold[p]; PI = np.array(B.get(o, 'Object', 'parentinv')).reshape(4, 4).T; PW = obmat(px)
        if B.get(o, 'Object', 'partype') == 7:
            am, ln = rest(px)[B.get(o, 'Object', 'parsubstr')]; T = np.eye(4); T[1, 3] = ln; PW = PW @ am @ T
        M = PW @ PI @ M
    return M
Y = np.array([[1, 0, 0, 0], [0, 0, 1, 0], [0, -1, 0, 0], [0, 0, 0, 1]], float)
tx = (Y @ obmat(obj(RIGT)))[:3, 3] if RIGT else np.zeros(3)
Tm = np.eye(4); Tm[:3, 3] = -tx
g = GLB(IN); J = g.j; N = J['nodes']
src = lambda n: (n.get('extras') or {}).get('sourceName', n.get('name'))
par = {c: i for i, n in enumerate(N) for c in n.get('children', [])}
def trs(n):
    M = np.eye(4); M[:3, :3] = Rr.from_quat(n.get('rotation', [0, 0, 0, 1])).as_matrix() * n.get('scale', [1, 1, 1]); M[:3, 3] = n.get('translation', [0, 0, 0]); return M
def W(i): return (W(par[i]) if i in par else np.eye(4)) @ trs(N[i])
def depth(i): return 0 if i not in par else 1 + depth(par[i])
def fit(R, meshes):
    C = {}
    for m in meshes:
        P, Wg, G = extract(m); me, ob = mesh_of_object(m); M = Y @ obmat(ob); Pw = (M @ np.c_[np.array(P), np.ones(len(P))].T).T[:, :3]
        for v, ws in enumerate(Wg):
            for gn, w in ws:
                if gn in R and gn.startswith('LZB_') and w > 0: s_ = C.setdefault(gn, [np.zeros(3), 0.]); s_[0] += w * Pw[v]; s_[1] += w
    nm = sorted(C); Q = np.array([C[n][0] / C[n][1] for n in nm]); Pa = np.array([R[n][0][:3, 3] for n in nm])
    mp, mq = Pa.mean(0), Q.mean(0); U, S_, Vt = np.linalg.svd((Pa - mp).T @ (Q - mq)); D = np.diag([1, 1, np.sign(np.linalg.det(Vt.T @ U.T))])
    X = np.eye(4); X[:3, :3] = Vt.T @ D @ U.T; X[:3, 3] = mq - X[:3, :3] @ mp
    return X, np.abs((Pa @ X[:3, :3].T + X[:3, 3]) - Q).max()
for arm in ARMS:
    ax = obj(arm); A = Y @ obmat(ax); R = rest(ax)
    if arm in BM:
        X, res = fit(R, BM[arm]); d = np.abs(X - A).max()
        print(arm, 'kiểm khớp: lệch so với .blend', round(d, 4), 'sai số khớp', round(res, 4), '→', 'dùng .blend' if d < 0.02 else 'dùng KHỚP')
        if d >= 0.02: A = X
    ai = next(i for i, n in enumerate(N) if src(n) == arm and 'mesh' not in n)
    sub = []; st = [ai]
    while st:
        i = st.pop(); sub.append(i); st += N[i].get('children', [])
    tgt = {ai: Tm @ A}
    for i in sub:
        if i != ai and src(N[i]) in R and 'mesh' not in N[i]: tgt[i] = Tm @ A @ R[src(N[i])][0]
    for i in sorted(tgt, key=depth):
        L = np.linalg.inv(W(par[i])) @ tgt[i]; S = np.linalg.norm(L[:3, :3], axis=0)
        N[i]['translation'] = L[:3, 3].tolist(); N[i]['rotation'] = Rr.from_matrix(L[:3, :3] / S).as_quat().tolist(); N[i]['scale'] = S.tolist()
        N[i].pop('matrix', None)
    err = max(np.abs(W(i) - t).max() for i, t in tgt.items())
    for si, sk in enumerate(J['skins']):
        if not any(j in tgt for j in sk['joints']): continue
        I = g.read(sk['inverseBindMatrices']).reshape(-1, 4, 4).transpose(0, 2, 1).copy()
        for k, j in enumerate(sk['joints']):
            if j in tgt: I[k] = np.linalg.inv(tgt[j]) @ Tm
        sk['inverseBindMatrices'] = g.add_accessor(I.transpose(0, 2, 1).reshape(-1, 16).astype(np.float32), 'MAT4')
    # clip có key các xương này (giá trị theo transform xuất lệch) → báo
    keyed = sorted({src(N[c['target']['node']]) for a in J.get('animations', []) for c in a['channels'] if c['target']['node'] in tgt})
    print(arm, 'bones', len(tgt) - 1, 'fit err', f'{err:.1e}', 'tx', tx.round(4).tolist(), 'keyed in clips:', keyed)
g.save(OUT)
