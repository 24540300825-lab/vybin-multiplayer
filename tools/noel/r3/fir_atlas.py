#!/usr/bin/env python3
"""/tmp/fir/*.raw (bake_fir.js) → assets/xmas/fir.webp + fir.json (id t0..t3, cùng cách đọc với skyline.json)"""
import json, numpy as np, cv2
CW, CH, H = 512, 768, [6.5, 5.2, 5.6, 4.5]; O = (256, 384); A = np.zeros((O[1], O[0] * 4, 4), np.uint8); S = []
for i in range(4):
    a = np.fromfile(f'/tmp/fir/{i}.raw', np.uint8).reshape(CH, CW, 4)[::-1].copy(); al = a[..., 3]; m = al > 0
    rgb = a[..., :3].astype(np.float32); rgb[m] = np.minimum(255, rgb[m] / (al[m][:, None] / 255.))
    k = m.astype(np.float32); c = rgb * k[..., None]                                  # lan màu ra ngoài mép → không viền đen
    for s in (3, 9, 31, 101): kk = cv2.blur(k, (s, s)); cc = cv2.blur(c, (s, s)); z = (k == 0) & (kk > 0); c[z] = cc[z] / kk[z][:, None]; k[z] = 1
    ys, xs = np.where(al > 127); x0, x1, y0, y1 = xs.min(), xs.max() + 1, ys.min(), ys.max() + 1
    im = np.dstack([c.clip(0, 255).astype(np.uint8), al]); im = cv2.resize(im, O, interpolation=cv2.INTER_AREA); A[:, i * O[0]:(i + 1) * O[0]] = im
    f = O[0] / CW; W = O[0] * 4; u = [(i * O[0] + x0 * f) / W, 1 - y1 * f / O[1], (x1 - x0) * f / W, (y1 - y0) * f / O[1]]
    S.append(dict(id=f't{i}', y=0, u=[round(float(v), 5) for v in u], m=[round(float(H[i] * (x1 - x0) / (y1 - y0)), 2), H[i]], ox=0.))
from PIL import Image
Image.fromarray(A, 'RGBA').save('assets/xmas/fir.webp', quality=88, exact=True, method=6); json.dump(dict(w=O[0] * 4, h=O[1], s=S), open('assets/xmas/fir.json', 'w'), separators=(',', ':')); print(S)
b = Image.new('RGBA', (O[0] * 4, O[1]), (150, 170, 200, 255)); b.alpha_composite(Image.fromarray(A, 'RGBA')); b.convert('RGB').save('/tmp/s/fir.png')
