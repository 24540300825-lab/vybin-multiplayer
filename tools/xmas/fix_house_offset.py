#!/usr/bin/env python3
"""Sửa assets/season-christmas-house.glb (chạy 1 lần, chạy lại không đổi gì):
 1. 7 món sàn / lan can giữa bị cộng độ dời nhà hai lần khi đóng gói (bay cao 13 m) → trừ lại một lần, chỉ sửa số trong JSON.
 2. Nhóm trang trí XMD* nằm ngoài nút 'exterior@L2-2' nên game bỏ qua → đưa vào trong.
Không đụng lưới / texture."""
import json, struct, sys
P = sys.argv[1] if len(sys.argv) > 1 else 'assets/season-christmas-house.glb'
OFF = (-9.6, 13.06, 2.0)
BAD = ['XM_Deck_Center', 'XM_PadR', 'XM_Deck_Snow', 'XMD4_Rail_Accents', 'XMD4_Rail_Festoon', 'XMD4_Rail_Garlands', 'XMD4_Rail_Post_Lanterns']
b = open(P, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + n]); rest = b[20 + n:]; N = j['nodes']
asset = j.setdefault('asset', {}).setdefault('extras', {})
if asset.get('vyOffsetFixed'): print('đã sửa rồi'); sys.exit()
seen = set()
for x in N:
    if x.get('name') not in BAD: continue
    for pr in j['meshes'][x['mesh']]['primitives']:
        if id(pr) in seen: continue
        seen.add(id(pr)); q = pr['extras']['vyQ']['p']
        for i in range(3): q[i] -= OFF[i]
    print('trừ độ dời', x['name'])
root = next(i for i, x in enumerate(N) if x.get('name') == 'exterior@L2-2'); S = j['scenes'][0]['nodes']
mv = [i for i in S if i != root]; N[root]['children'] += mv; j['scenes'][0]['nodes'] = [root]; print('đưa vào nhóm:', [N[i]['name'] for i in mv])
asset['vyOffsetFixed'] = 1
J = json.dumps(j, separators=(',', ':'), ensure_ascii=False).encode(); J += b' ' * (-len(J) % 4)
open(P, 'wb').write(struct.pack('<4sII', b'glTF', 2, 20 + len(J) + len(rest)) + struct.pack('<I4s', len(J), b'JSON') + J + rest)
