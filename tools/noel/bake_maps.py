"""dump → bản đồ hành lang 1 m/px: cao độ mái (roof envelope), nguồn sáng ấm, mặt nước. python3 bake_maps.py <dump> <out.npz>"""
import sys, json, numpy as np, scipy.ndimage as nd
dump, out = sys.argv[1], sys.argv[2]
j = json.load(open(dump + '/world.json')); A = j['assets']; C = j['col']; M = j['materials']
X0, Y0, W, H = -480, -200, 960, 4400                     # Blender X/Y, 1 m/px
rng = np.random.default_rng(1)
top = np.zeros((H, W), np.float32); warm = np.zeros((H, W), np.float32); water = np.zeros((H, W), np.uint8); built = np.zeros((H, W), np.uint8)
SKIP = ('YARD', '91 ', '92 ', '93 ', 'C •', 'D •', 'PREFAB', 'MASTER')
def samples(tri, mat, slots, dens):
    e1, e2 = tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0]; ar = 0.5 * np.linalg.norm(np.cross(e1, e2), axis=1)
    n = np.maximum(1, np.minimum(4000, np.ceil(ar * dens))).astype(int); k = np.repeat(np.arange(len(tri)), n)
    u, v = rng.random(len(k)), rng.random(len(k)); f = u + v > 1; u[f] = 1 - u[f]; v[f] = 1 - v[f]
    return tri[k, 0] + e1[k] * u[:, None] + e2[k] * v[:, None], (ar / n)[k], mat[k]
for r in j['inst']:
    a = A[r['a']]; keep = [k for k, c in enumerate(r['col']) if not C[c].startswith(SKIP)]
    if not keep: continue
    z = np.load(f"{dump}/m{r['a']}.npz"); tri = z['pos'].reshape(-1, 3, 3).astype(np.float64); mat = z['mat']; slots = a['mats']
    Ms = np.load(f"{dump}/i{r['a']}.npy")[keep]
    big = len(keep) == 1 and np.ptp(tri[..., 1]) > 300
    p, ar, m = samples(tri, mat, slots, 3.0 if big else 6.0)
    es = np.array([(M[s]['es'] if s and M.get(s) else 0) if ('Glass' in s or 'Light' in s) else 0 for s in slots])[m]
    wt = np.array([1 if 'Water' in s or 'Ice' in s else 0 for s in slots])[m]
    ground = np.array([1 if any(t in s for t in ('Road', 'Paving', 'Terrain')) else 0 for s in slots])[m]
    for q in Ms:
        w = p @ q[:3, :3].T + q[:3, 3]; ix = np.floor(w[:, 0] - X0).astype(int); iy = np.floor(w[:, 1] - Y0).astype(int)
        ok = (ix >= 0) & (iy >= 0) & (ix < W) & (iy < H)
        if not ok.any(): continue
        ix, iy, zz = ix[ok], iy[ok], w[ok, 2]; np.maximum.at(top, (iy, ix), zz)
        e = es[ok] * ar[ok]; s = e > 0
        if s.any(): np.add.at(warm, (iy[s], ix[s]), e[s] * np.clip(1.2 - zz[s] / 30, .15, 1))
        ww = wt[ok] > 0
        if ww.any(): water[iy[ww], ix[ww]] = 1
np.savez_compressed(out, top=top, warm=warm, water=water, meta=np.array([X0, Y0, W, H]))
print('top max', top.max(), 'warm', warm.max(), warm.sum(), 'water px', water.sum())

# ---- ảnh ánh sáng 1 m/px cho game: R = vũng sáng ấm (căn bậc hai), G = độ cao còn nằm trong bóng trăng (0–50 m), B = độ cao mái trung bình quanh đó (che trời) 0–50 m
if len(sys.argv) > 3:
    from PIL import Image
    rx, ry, rz = 0.82, -0.58, -0.5                       # "Winter moon" (Euler XYZ)
    cx, sx, cy, sy, cz, sz = np.cos(rx), np.sin(rx), np.cos(ry), np.sin(ry), np.cos(rz), np.sin(rz)
    Rm = np.array([[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]) @ np.array([[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]) @ np.array([[1, 0, 0], [0, cx, -sx], [0, sx, cx]])
    L = Rm @ np.array([0, 0, 1.0]); print('hướng tới trăng', L.round(3))
    t2 = nd.maximum_filter(top, 3); sh = np.zeros_like(top); hl = np.hypot(L[0], L[1]); tan = L[2] / hl; ux, uy = L[0] / hl, L[1] / hl
    for k in range(1, 60):
        d = k * 1.0; s = nd.shift(t2, (-uy * d, -ux * d), order=1, mode='constant') - d * tan; np.maximum(sh, s, out=sh)
    sh = nd.gaussian_filter(np.clip(sh, 0, 50), 0.7); ao = nd.gaussian_filter(np.minimum(top, 40), 7)
    w = nd.gaussian_filter(warm, 2.2) * 1.0 + nd.gaussian_filter(warm, 7) * 2.2 + nd.gaussian_filter(warm, 22) * 2.0; print('warm pct', np.percentile(w, [50, 90, 99, 99.9]).round(2))
    w = np.sqrt(np.clip(w / 9.0, 0, 1))
    im = np.stack([w * 255, sh / 50 * 255, ao / 50 * 255], -1).round().astype(np.uint8)[::-1]
    Image.fromarray(im).save(sys.argv[3], quality=92, method=6); import os; print(im.shape, os.path.getsize(sys.argv[3]) // 1024, 'KB')
