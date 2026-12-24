"""python3 cam_survey.py cams.json maps.npz [graph.png] — hở tối thiểu của máy quay với nhà, vận tốc / gia tốc trong từng cảnh"""
import sys, json, numpy as np
A = json.load(open(sys.argv[1])); z = np.load(sys.argv[2]); top = z['top']; X0, Y0, W, H = z['meta']; ids = []; D = {}
for r in A: D.setdefault(r[0], []).append(r[1:]); 
yy, xx = np.mgrid[-2:3, -2:3]; bad = 0
print('cảnh  hở(m)  v_máy  |a|  góc°/s')
for k, L in D.items():
    a = np.array(L); c = 1e9
    for r in a:
        ix, iy = int(r[1] - X0), int(r[2] - Y0)
        if 3 < iy < H - 4 and 3 < ix < W - 4: c = min(c, r[3] - top[iy-2:iy+3, ix-2:ix+3].max())
    p = a[:, 1:4]; v = np.diff(p, axis=0) * 30; ac = np.diff(v, axis=0) * 30; f = a[:, 4:7] - p; f /= np.linalg.norm(f, axis=1)[:, None]; w = np.degrees(np.arccos(np.clip((f[1:] * f[:-1]).sum(1), -1, 1))) * 30
    flag = '' if c > .8 else '  ← SÁT'; bad += c <= .8
    print(f"{k:5s} {min(c,99):6.1f} {np.linalg.norm(v,axis=1).max():6.1f} {np.percentile(np.linalg.norm(ac,axis=1),98):6.1f} {w.max():6.1f}{flag}")
print('PASS' if not bad else f'FAIL {bad}')
