# Cài atlas miệng mới (mouth_atlas.py) vào GLB (thay ảnh LazyRig_MouthAtlas*) + LazyRig_Data.json (lazyrig_json: cells / expressions;
# ô cũ giữ nguyên chỉ số 0–23, UV v co ½ vì ảnh cao gấp đôi; ô mới 24+ tên Emote_NN_*).
#  python3 -I mouth_atlas_install.py atlas.png cells.json --glb a.glb [b.glb ...] --data LazyRig_Data.json [...]
import sys, json, copy
sys.path.insert(0, '/home/claude/pbtool')
from glbkit import GLB
A, CJ = sys.argv[1], sys.argv[2]; rest = sys.argv[3:]
glbs = rest[rest.index('--glb') + 1:rest.index('--data')]; datas = rest[rest.index('--data') + 1:]
png = open(A, 'rb').read(); C = json.load(open(CJ)); W, H = C['size']; cw, ch = C['cell']
for f in glbs:
    g = GLB(f); n = 0
    for im in g.j.get('images', []):
        if 'MouthAtlas' in (im.get('name') or ''): im['bufferView'] = g.add_view(png); im['mimeType'] = 'image/png'; n += 1
    g.save(f); print(f, 'atlas thay', n)
def patch(a):
    if any(c['name'].startswith('Emote_') for c in a['cells']): return 0
    for lst in (a['cells'], a['expressions']):
        for c in lst:
            c['uv']['offset'][1] *= 0.5; c['uv']['repeat'][1] *= 0.5
            c['blender_uv']['location'][1] = 0.5 + c['blender_uv']['location'][1] * 0.5; c['blender_uv']['scale'][1] *= 0.5
    base = len(a['cells'])
    for k, c in enumerate(C['cells']):
        u, v, ru, rv = c['px'][0] / W, c['px'][1] / H, cw / W, ch / H
        e = {'index': base + k, 'name': c['name'], 'uv': {'repeat': [ru, rv], 'offset': [u, v]}, 'blender_uv': {'scale': [ru, rv], 'location': [u, 1 - v - rv]}}
        a['cells'].append(e); a['expressions'].append(copy.deepcopy(e))
    a['atlas'] = {'cols': 5, 'rows': 10}
    return len(C['cells'])
for f in datas:
    d = json.load(open(f)); n = 0
    for k, o in d['objects'].items():
        p = o.get('properties') or {}
        if 'lazyrig_json' in p and p.get('lazyrig_role') == 'mouth_master':
            a = json.loads(p['lazyrig_json']); n += patch(a); p['lazyrig_json'] = json.dumps(a)
    json.dump(d, open(f, 'w'), separators=(',', ':')); print(f, 'thêm ô', n)
