"""Đo khoảng hở tuyến bay với bản đồ mái 1 m/px (dựng từ mọi lưới trong hành lang) + vẽ hình chiếu bằng. python3 survey.py samples.json maps.npz out.png"""
import sys, json, numpy as np, matplotlib; matplotlib.use('Agg'); import matplotlib.pyplot as plt
j = json.load(open(sys.argv[1])); z = np.load(sys.argv[2]); top = z['top']; wat = z['water']; X0, Y0, W, H = z['meta']; S = j['samples']
HALF, BUF = 2.9, 3.0                                   # nửa cỡ lớn nhất của xe + tuần lộc, đệm 3 m (Bible tr. 8)
yy, xx = np.mgrid[-6:7, -6:7]; disc = (xx**2 + yy**2) <= (HALF + BUF)**2
worst = {}; rows = []
for s in S:
    ix, iy = int(s[1] - X0), int(s[2] - Y0)
    if iy < 6 or iy >= H - 7: cl = 99
    else:
        t = top[iy-6:iy+7, ix-6:ix+7]; d = np.hypot(xx, yy); dz = s[3] - 0.6 - t; dist = np.where(dz > 0, np.hypot(dz, 0), -1); cl = float(np.where(disc, s[3] - .6 - t, 99).min())
    rows.append(cl); k = s[8]
    if k not in worst or cl < worst[k][0]: worst[k] = (cl, s)
ok = min(rows) >= BUF; print('KHOẢNG HỞ nhỏ nhất', round(min(rows), 2), 'm →', 'PASS' if ok else 'FAIL')
for k, (c, s) in worst.items(): print(f"{k:5s} hở {c:6.1f}  t {s[0]:6.1f}  Y {s[2]:7.1f} X {s[1]:6.1f} Z {s[3]:5.1f}  v {s[4]:4.1f}  mũi {s[5]:6.1f}° nghiêng {s[7]:5.1f}°")
A = np.array([s[1:5] for s in S], float); fig, ax = plt.subplots(1, 4, figsize=(20, 11))
for i in range(4):
    a = ax[i]; y0 = -100 + i * 1025; a.imshow(np.ma.masked_less(top[int(y0-Y0):int(y0-Y0)+1025], .4), origin='lower', extent=(X0, X0+W, y0, y0+1025), cmap='magma', vmax=30); a.imshow(np.ma.masked_equal(wat[int(y0-Y0):int(y0-Y0)+1025], 0), origin='lower', extent=(X0, X0+W, y0, y0+1025), cmap='winter', alpha=.8)
    a.plot(A[:, 0], A[:, 1], 'w-', lw=1.6); sc = a.scatter(A[::5, 0], A[::5, 1], c=A[::5, 2], cmap='cool', s=8, zorder=3)
    for c in j['sheet']:
        s = S[min(len(S)-1, int(c['t0'] * 10))]
        if y0 < s[2] < y0+1025: a.plot(s[1], s[2], 'y.', ms=5); a.annotate(c['id'], (s[1], s[2]), xytext=(18 if len(c['id']) % 2 else -38, 0), textcoords='offset points', color='w', fontsize=7)
    for e in j['events'].values():
        p = [s for s in S if e['q0'] <= s[0] <= e['q1']]; q = [(s[1], s[2]) for s in p if y0 < s[2] < y0+1025]
        if q: q = np.array(q); a.plot(q[:, 0], q[:, 1], 'r-', lw=5, alpha=.6); a.text(q[0, 0]+20, q[0, 1], e['id'].upper(), color='#ffb0a0', fontsize=10)
    for n, (x, y) in j['land'].items():
        if y0 < y < y0+1025: a.plot(x, y, 'c*', ms=9); a.text(x+8, y, n, color='c', fontsize=8)
    a.set_facecolor('#0b1422'); a.set_xlim(-300, 300); a.set_ylim(y0, y0+1025); a.set_title(['C00–C01', 'C01–C02', 'C03–C04', 'C04–C05'][i])
plt.tight_layout(); plt.savefig(sys.argv[3], dpi=62)
