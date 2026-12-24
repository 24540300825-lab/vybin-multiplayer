#!/usr/bin/env python3
"""Bố cục vườn Giáng sinh (nhà L2) — XẾP TAY THEO CỤM, không rải đều: chỗ dày (lối vào, cây thông lớn bên trái, góc xe quà bên phải),
chỗ thưa (hai hông nhà), một góc nghỉ yên tĩnh sau nhà. Cây cối sẵn có của vườn giữ nguyên.
Dùng: python3 tools/xmas/garden_layout.py <stones.json> <colliders.json> → src/season/xmas-garden-data.js  (kiểm: lối đá, cây, nhà, chồng nhau)
"""
import sys, json, math, os
import numpy as np
H = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(H, '..'))
from optimize_anim import load, read_acc
FIR, SPR, BEN, TWN, LAN, URN, TRO, GIF, SNO, DEE, CAN, GAR, STA, GAT, SLE, PIN = 'WG_01_Grand_Christmas_Fir WG_16_Snowy_Evergreen_Bundle WG_03_Cozy_Bench WG_04_Twin_Lantern_Post WG_05_Snow_Path_Lantern WG_06_Winter_Urn WG_07_Cedar_Flower_Trough WG_08_Christmas_Gifts WG_09_Snowman WG_10_Illuminated_Reindeer WG_11_Candy_Cane_Stake WG_12_Fence_Garland_2m WG_14_Starlight_Stake WG_02_Winter_Gateway WG_17_Festive_Sleigh WL_13_Snowy_Scots_Pine'.split()
R = {FIR: 1.45, SPR: .42, BEN: .98, TWN: .62, LAN: .24, URN: .45, TRO: .9, GIF: .68, SNO: .75, DEE: 1.0, CAN: .3, STA: .2, GAT: .3, SLE: 1.25, PIN: 2.6}      # bán kính chân (scale 1)
CR = {FIR: .75, SPR: .3, BEN: .8, TWN: .3, LAN: .2, URN: .38, TRO: .7, GIF: .55, SNO: .5, DEE: .75, CAN: .1, STA: .08, SLE: 1.0, PIN: .5}                    # va chạm: thân/chân, không phải tán
P = []
def a(k, x, z, s=1., yaw=0., grp=''): P.append([k, x, z, s, yaw, grp])
# ---- 1) LỐI VÀO: trục cổng → cửa, đối xứng, trang trọng
g = 'lối vào'
a(GAT, 5, 12.35, 1, 0, g)   # WG_02 vòm gỗ: lòng rộng, đi qua không vướng
for sx in (-1, 1):
    a(URN, 5 + sx * 2.35, 3.75, 1, sx * .4, g); a(TRO, 5 + sx * 4.6, 2.0, .95, 0, g); a(LAN, 5 + sx * 1.35, 5.4, 1.05, 0, g); a(LAN, 5 + sx * 1.5, 10.6, 1.05, 0, g)
    a(CAN, 5 + sx * 2.75, 12.1, 1.05, 0 if sx > 0 else math.pi, g); a(SPR, 5 + sx * 3.3, 12.7, .95, sx, g)
# ---- 2) CÂY THÔNG LỚN (sân trước bên trái) — điểm nhấn chính
g = 'cây thông lớn'
a(FIR, -6.1, 4.3, 1.3, .3, g); a(GIF, -4.35, 5.55, 1, .4, g); a(GIF, -7.55, 5.75, .85, -.7, g); a(GIF, -5.75, 6.3, .62, 1.9, g)
a(DEE, -10.2, 4.6, .82, .1, g); a(DEE, -11.9, 6.0, .66, .32, g)
a(SPR, -8.7, 2.2, 1.2, .5, g); a(SPR, -9.55, 2.75, .8, 2.1, g); a(SPR, -3.45, 2.1, 1.0, 4, g); a(SPR, -2.8, 2.75, .7, 1, g)
a(BEN, -2.2, 5.35, 1, -math.pi / 2, g); a(TWN, -1.35, 6.75, .95, 0, g)
for x, z, s in ((-8.6, 6.55, 1), (-8.2, 6.95, .8), (-3.3, 6.85, 1), (-10.6, 6.6, .85), (-11.0, 3.4, 1), (-3.75, 7.1, .75)): a(STA, x, z, s, x, g)
a(CAN, -7.1, 7.05, .9, .6, g); a(CAN, -6.75, 7.3, .75, 2.4, g)
# ---- 3) GÓC XE QUÀ + NGƯỜI TUYẾT (sân trước bên phải) — nhỏ hơn, vui hơn, lệch nhịp với bên trái
g = 'xe quà'
a(SLE, 16.4, 5.1, 1.1, -.3, g); a(GIF, 14.55, 4.1, .8, .9, g); a(GIF, 18.35, 5.75, .7, -.4, g); a(GIF, 15.2, 6.35, .5, 2.2, g)
a(SNO, 12.45, 5.2, .82, .25, g); a(CAN, 11.35, 4.7, 1, .2, g); a(CAN, 13.1, 6.35, .8, 2.7, g); a(CAN, 11.75, 6.1, .7, 4, g)
a(FIR, 18.9, 2.9, .82, 1.4, g); a(SPR, 20.75, 3.3, 1.1, 2, g); a(SPR, 21.3, 3.95, .75, .3, g); a(SPR, 16.75, 2.0, .85, 3, g)
a(TWN, 20.6, 6.2, .95, 0, g)
for x, z, s in ((14.0, 6.55, .9), (17.4, 6.7, 1), (17.8, 6.95, .75)): a(STA, x, z, s, z, g)
# ---- 4) HÔNG TRÁI: một cụm thông, còn lại để trống cho tuyết + cây có sẵn
g = 'hông trái'
a(SPR, -14.2, -5.0, 2.5, 1.1, g); a(SPR, -13.0, -3.9, 1.0, 0, g); a(SPR, -15.35, -3.95, .75, 2, g); a(LAN, -16.9, -3.0, 1, 0, g); a(STA, -14.1, -3.4, .9, 0, g)
# ---- 5) HÔNG PHẢI: cụm lệch, có một ghế nhìn ra vườn
g = 'hông phải'
a(SPR, 25.7, -7.3, 2.3, 2.4, g); a(SPR, 24.3, -6.2, .85, 1, g); a(BEN, 25.4, -2.7, 1, math.pi / 2, g); a(LAN, 25.6, -1.2, 1.1, 0, g); a(URN, 25.4, -4.25, .9, 0, g)
# ---- 6) GÓC NGHỈ SAU NHÀ: ấm, kín, nhỏ
g = 'góc sau'
a(FIR, 0.4, -14.3, .78, 2, g); a(GIF, 1.75, -13.45, .6, .3, g); a(BEN, 4.0, -13.6, 1, 0, g); a(TWN, 6.1, -13.5, .92, 0, g); a(SPR, -1.7, -13.3, .95, 1, g); a(SPR, -2.35, -14.2, .7, 3, g); a(STA, 2.3, -15.3, .9, 0, g); a(STA, -0.9, -15.7, .75, 1, g)
# ---- 7) ĐÈN DẪN LỐI: chỉ ở khúc quanh (mắt tự nối các điểm sáng), thưa dần ra sau
g = 'dẫn lối'
for x, z in ((-13.6, 7.0), (-17.3, 4.6), (-17.6, -9.6), (-13.8, -15.0), (-6.4, -16.0), (10.9, 6.6), (22.7, 6.4), (28.6, 3.4), (28.2, -8.6), (24.6, -16.0)): a(LAN, x, z, 1.05, 0, g)

def ground():
    j, b = load(os.path.join(H, '../../assets/map-exterior-l2.glb')); out = []
    import importlib.util
    def go(i, M):
        n = j['nodes'][i]; T = np.eye(4)
        if 'matrix' in n: T = np.array(n['matrix']).reshape(4, 4).T
        else:
            x, y, z, w = n.get('rotation', [0, 0, 0, 1]); s = n.get('scale', [1, 1, 1]); T[:3, :3] = np.array([[1-2*(y*y+z*z), 2*(x*y-z*w), 2*(x*z+y*w)], [2*(x*y+z*w), 1-2*(x*x+z*z), 2*(y*z-x*w)], [2*(x*z-y*w), 2*(y*z+x*w), 1-2*(x*x+y*y)]]) * np.array(s); T[:3, 3] = n.get('translation', [0, 0, 0])
        M = M @ T
        if 'mesh' in n and n.get('name', '').startswith('Plane'):
            for p in j['meshes'][n['mesh']]['primitives']:
                V = read_acc(j, b, p['attributes']['POSITION']).astype(float); q = p.get('extras', {}).get('vyQ', {}).get('p')
                if q: V = V / (32767 if abs(V).max() > 2 else 1) * q[3] + np.array(q[:3])
                out.append((V @ M[:3, :3].T + M[:3, 3], read_acc(j, b, p['indices']).reshape(-1, 3).astype(int)))
        for c in n.get('children', []): go(c, M)
    for r in j['scenes'][0]['nodes']: go(r, np.eye(4))
    return out
G = ground()
def gy(x, z):
    best = None
    for V, I in G:
        A, B, C = V[I[:, 0]], V[I[:, 1]], V[I[:, 2]]; d = (B[:, 0]-A[:, 0])*(C[:, 2]-A[:, 2])-(C[:, 0]-A[:, 0])*(B[:, 2]-A[:, 2]); ok = abs(d) > 1e-12; d = np.where(ok, d, 1)
        u = ((x-A[:, 0])*(C[:, 2]-A[:, 2])-(C[:, 0]-A[:, 0])*(z-A[:, 2]))/d; v = ((B[:, 0]-A[:, 0])*(z-A[:, 2])-(x-A[:, 0])*(B[:, 2]-A[:, 2]))/d; m = ok & (u >= -1e-6) & (v >= -1e-6) & (u+v <= 1+1e-6)
        for y in (A[:, 1]+u*(B[:, 1]-A[:, 1])+v*(C[:, 1]-A[:, 1]))[m]: best = y if best is None or y > best and y < .3 else best
    return best

def main(stones, col):
    ST = [s for s in json.load(open(stones)) if s[0] is not None]; CO = json.load(open(col)); bad = 0; out = []
    HOUSE = [(-10.4, 0, -10.5, -.95), (-.35, 10.35, -8.5, 1.05), (9.9, 20.4, -10.5, -.95)]
    for i, (k, x, z, s, yaw, grp) in enumerate(P):
        r = R[k] * s; msg = []
        if k != GAT:
            d = min(math.hypot(x-q[0], z-q[1]) for q in ST); need = min(r, CR[k]*s) + .42
            if d < need: msg.append(f'đè lối đá {d:.2f}<{need:.2f}')
            for cx, cz, cr, ch in CO['c']:
                if ch and ch > 2 and math.hypot(x-cx, z-cz) < r*.8 + cr: msg.append(f'chạm cây ({cx},{cz})')
            for x0, x1, z0, z1 in HOUSE:
                if x0 - r < x < x1 + r and z0 - r < z < z1 + r and math.hypot(max(x0-x, 0, x-x1), max(z0-z, 0, z-z1)) < r*.78: msg.append('chạm nhà')
            for q in P[:i]:
                if q[0] == GAT: continue
                dd = math.hypot(x-q[1], z-q[2]); nn = (r + R[q[0]]*q[3])*.72
                if dd < nn: msg.append(f'chồng {q[0]}@{q[1]},{q[2]} {dd:.2f}<{nn:.2f}')
        ys = [gy(x + dx*r*.7, z + dz*r*.7) for dx, dz in ((0, 0), (1, 0), (-1, 0), (0, 1), (0, -1))]; ys = [y for y in ys if y is not None]
        if not ys: msg.append('không có đất')
        if msg: bad += 1; print('!!', k, x, z, grp, '·', '; '.join(msg))
        out.append([k, round(x, 3), round(min(ys or [-.235]) - .004, 4), round(z, 3), s, round(yaw, 3)])
    print(len(P), 'món,', bad, 'lỗi'); return out, bad

if __name__ == '__main__':
    out, bad = main(sys.argv[1], sys.argv[2]); F = sys.argv[3]
    L = json.load(open(F + '/F08_Garden_Layout/04_Garden/Garden_Layout.json'))
    for p in L['placements']:      # vòng thông hàng rào: chỉ mặt trước, tập trung hai bên cổng (toạ độ gắn tường của bản bàn giao)
        if p['asset'] == GAR and p['position'][2] > 13 and -8 < p['position'][0] < 18: s = p['scale']; out.append([GAR, *[round(v, 4) for v in p['position']], s if isinstance(s, (int, float)) else [round(v, 3) for v in s], round(p['yaw'], 4)])
    out.append([GAR, 5, 2.62, 1.08, [.72, .65, .7], 0])      # vòng thông trên lanh tô cửa chính (đà cửa cố định, không gắn lên cánh cửa mở được)
    T = [[p['asset'], *[round(v, 4) for v in p['world_gltf']], [round(p['scale'][0], 4), round(p['scale'][2], 4), round(p['scale'][1], 4)], round(p['blender_rotation_z'], 4)] for p in json.load(open(F + '/F07_Ride_Terrace_90deg/05_Ride/kit_placements.json'))]
    CL = [(x, z, R[k]*s*(1.0 if k != FIR else .95) + .3) for k, x, z, s, yaw, g in P if k not in (LAN, STA, CAN, GAT)] + [(x, z, .45) for k, x, z, s, yaw, g in P if k in (LAN, STA, CAN)]
    CL += [(-6.2, 5.2, 3.0), (-9.2, 5.4, 1.7), (-3.4, 5.6, 1.6), (16.4, 5.2, 2.3), (13.2, 5.4, 1.5), (18.6, 4.4, 1.5), (2.6, -13.7, 2.2), (0.6, -14.0, 1.7), (25.3, -2.8, 1.3)] + [(5, 3.2 + .8*i, .95) for i in range(13)]
    js = '// TỰ SINH: tools/xmas/garden_layout.py — bố cục vườn Giáng sinh (sửa ở đó, không sửa file này)\n// [món, x, y, z, tỉ lệ, yaw] · GARDEN: toạ độ thế giới map vườn · TERRACE: toạ độ map xmasdeck (đúng kit_placements.json của sân tuần lộc 90°, không đổi)\n'
    js += 'export const GARDEN = ' + json.dumps(out, separators=(',', ':')) + ';\nexport const TERRACE = ' + json.dumps(T, separators=(',', ':')) + ';\n// bán kính va chạm (chân món đồ, tỉ lệ 1)\nexport const COL_R = ' + json.dumps(CR) + ';\n// khoảng tuyết đã dọn [x, z, bán kính]\nexport const CLEAR = ' + json.dumps([[round(v, 2) for v in c] for c in CL], separators=(',', ':')) + ';\n'
    open(os.path.join(H, '../../src/season/xmas-garden-data.js'), 'w').write(js); print('vườn', len(out), 'sân', len(T))
