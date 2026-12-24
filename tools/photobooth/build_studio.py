"""Build the photobooth studio assets from the user's exports.

in : ROLL_PAPER_2_EXPORT_V2 (Animation / HANA / Unroll), VibeLab_Christmas BIN/VY GLBs (PTB poses),
     HANA_NPR_REPORT (NPR params), VY_BIN_TEXTURE (face skin), uvxfer.json (transfer.html)
out: <out>/studio_chars.glb, <out>/studio_set.glb, <out>/hana/*.webp|png, <out>/studio_meta.json
"""
import sys, os, json, re, io, shutil
import numpy as np
from PIL import Image
sys.path.insert(0, os.path.dirname(__file__))
from glbkit import GLB, prune_nodes

PB = '/home/claude/pb'
OUT = sys.argv[1] if len(sys.argv) > 1 else '/tmp/studio'
os.makedirs(OUT + '/hana', exist_ok=True)

g = GLB(PB + '/v2/glb/ROLL_PAPER_2_Animation.glb')
H = GLB(PB + '/v2/glb/ROLL_PAPER_2_HANA.glb')
J = g.j
meta = {'materials': {}, 'clips': {}}
clean = lambda s: re.sub(r'[^A-Za-z0-9_.-]+', '_', s)

# ------------------------------------------------------------------ HANA objects: pigment + data + params
hobj = {}       # (object, srcMat) -> info
for n in H.j['nodes']:
    if 'mesh' not in n:
        continue
    obj = n['name'][:-5] if n['name'].endswith('_HANA') else n['name']
    for p in H.j['meshes'][n['mesh']]['primitives']:
        m = H.j['materials'][p['material']]
        ex = m.get('extras', {})
        src = ex.get('hana_source_material', m.get('name'))
        t = m.get('pbrMetallicRoughness', {}).get('baseColorTexture')
        img = H.j['images'][H.j['textures'][t['index']]['extensions']['EXT_texture_webp']['source']] if t else None
        pig = data = None
        if img:
            pig = clean(obj) + '_pig.webp'
            open(OUT + '/hana/' + pig, 'wb').write(H.view_bytes(img['bufferView']))
        dm = ex.get('hana_data_map')
        if dm:
            srcp = os.path.join(PB + '/v2/textures/hana', os.path.basename(dm))
            if os.path.isfile(srcp):
                data = clean(obj) + '_data.png'
                shutil.copyfile(srcp, OUT + '/hana/' + data)
        keep = {k: v for k, v in ex.items() if k.startswith('hana_') and k != 'hana_data_map'}
        hobj[(obj, src)] = {'pig': pig, 'data': data, 'extras': keep}

# ------------------------------------------------------------------ UV transfer -> unweld + _HANA_UV
uvx = json.load(open('/home/claude/pbtool/uvxfer.json'))['prims']
mat_index = {m.get('name'): i for i, m in enumerate(J['materials'])}
done = 0
for rec in uvx.values():
    ni = None
    for i, n in enumerate(J['nodes']):
        if n.get('name') == rec['node'] and 'mesh' in n:
            ni = i; break
    if ni is None:
        print('!! node', rec['node']); continue
    key = (rec['node'], rec['mat'])
    info = hobj.get(key)
    if not info:
        print('!! no HANA for', key); continue
    mesh = J['meshes'][J['nodes'][ni]['mesh']]
    prim = None
    for p in mesh['primitives']:
        if J['materials'][p['material']].get('name') == rec['mat'] and J['accessors'][p['indices']]['count'] == rec['count']:
            prim = p; break
    if prim is None:
        print('!! prim', key); continue
    idx = g.read(prim['indices'], raw=True).ravel().astype(np.int64)
    uv = np.array(rec['uv'], np.float32).reshape(-1, 2)
    bad = uv[:, 0] < 0
    if bad.any() and (~bad).any():      # coner khong khop (mesh lech pose luc xuat HANA): lay UV cua goc gan nhat da khop
        pos = g.read(prim['attributes']['POSITION']).astype(np.float64)[idx]
        good = np.where(~bad)[0]
        from scipy.spatial import cKDTree
        tr = cKDTree(pos[good]); _, nn = tr.query(pos[bad])
        uv[bad] = uv[good[nn]]
    uv[uv[:, 0] < 0] = 0.0
    keyv = np.stack([idx.astype(np.float64), np.round(uv[:, 0], 5), np.round(uv[:, 1], 5)], 1)
    uniq, inv = np.unique(keyv, axis=0, return_inverse=True)
    src = uniq[:, 0].astype(np.int64)
    newuv = uniq[:, 1:].astype(np.float32)
    na = {}
    for k, ai in prim['attributes'].items():
        a = J['accessors'][ai]
        arr = g.read(ai, raw=True)[src]
        na[k] = g.add_accessor(arr, a['type'], 34962, minmax=(k == 'POSITION'), normalized=a.get('normalized', False))
    na['_HANA_UV'] = g.add_accessor(newuv, 'VEC2', 34962)
    prim['attributes'] = na
    if 'targets' in prim:
        nt = []
        for t in prim['targets']:
            d = {}
            for k, ai in t.items():
                a = J['accessors'][ai]
                d[k] = g.add_accessor(g.read(ai, raw=True)[src], a['type'], 34962, minmax=(k == 'POSITION'),
                                      normalized=a.get('normalized', False))
            nt.append(d)
        prim['targets'] = nt
    ii = inv.astype(np.uint32 if len(src) > 65535 else np.uint16).ravel()
    prim['indices'] = g.add_accessor(ii, 'SCALAR', 34963)
    # own material clone per object (pigment atlas is per object)
    base = J['materials'][prim['material']]
    nm = dict(base); nm = json.loads(json.dumps(base))
    nm['name'] = rec['mat'] + '@' + rec['node']
    nm.setdefault('extras', {}).update(info['extras'])
    nm['extras']['hana_pig'] = info['pig']; nm['extras']['hana_data'] = info['data']
    nm['extras']['hana_unmatched'] = int(bad.sum())
    if rec.get('maxd', 0) > 0.02 and info['pig']:
        # mesh lệch pose so với lúc xuất HANA → pigment không khớp chỗ: dùng màu trung vị của vùng pigment làm màu phẳng (vẫn đổ bóng HANA)
        im = np.asarray(Image.open(OUT + '/hana/' + info['pig']).convert('RGB')).astype(np.float32) / 255.0
        hh, ww = im.shape[:2]
        px = np.clip((newuv[:, 0] * ww).astype(int), 0, ww - 1); py = np.clip((newuv[:, 1] * hh).astype(int), 0, hh - 1)
        smp = im[py, px]; lum = smp @ np.array([0.2126, 0.7152, 0.0722]); col = smp[lum >= np.percentile(lum, 70)].mean(0)
        lin_ = np.where(col <= 0.04045, col / 12.92, ((col + 0.055) / 1.055) ** 2.4)
        nm['extras']['hana_flat'] = [float(x) for x in lin_]
        nm['extras']['hana_pig'] = None; nm['extras']['hana_data'] = None
    J['materials'].append(nm)
    prim['material'] = len(J['materials']) - 1
    meta['materials'][nm['name']] = {'pig': info['pig'], 'data': info['data'], 'verts': int(len(src)), 'unmatched': int(bad.sum())}
    done += 1
print('uv-transferred prims:', done)

# ------------------------------------------------------------------ NPR materials (skin / hair / brows)
rep = json.load(open(PB + '/npr/HANA_NPR_REPORT/report.json'))
skin_dir = PB + '/skin/VY BIN TEXTURE'
npr_tex = {'SKIN.002': ('SKIN_Layer_1_002.png', 'Bin.png'), 'Material.013': ('MAKE_UP_001.png', 'Vypng.png')}
for mname, m in rep['materials'].items():
    h = m.get('hana_npr')
    if not isinstance(h, dict) or not h.get('enabled'):
        continue
    if mname not in mat_index:
        print('!! npr mat not in glb', mname); continue
    keep = {k: v for k, v in h.items() if not isinstance(v, dict) and not str(v).startswith('<')}
    ex = J['materials'][mat_index[mname]].setdefault('extras', {})
    ex['hana_npr'] = keep
    for x in m['tree']['nodes']:
        if x['type'] == 'ShaderNodeGroup' and x.get('group', '').startswith('HANA_NPR_Surface'):
            tc = x['inputs'].get('Socket_0')
            if isinstance(tc, list): ex['hana_npr_texcol'] = tc[:3]      # scene-linear socket value
    if mname in npr_tex:
        a, b = npr_tex[mname]
        # texture color = source texture x face skin texture (the add-on's multiply)
        A = Image.open(PB + '/npr/HANA_NPR_REPORT/images/' + a).convert('RGBA')
        B = Image.open(os.path.join(skin_dir, b)).convert('RGB').resize(A.size, Image.LANCZOS)
        fa = np.asarray(A).astype(np.float32) / 255.0
        fb = np.asarray(B).astype(np.float32) / 255.0
        fa[..., :3] *= fb
        out = clean(mname) + '_tex.png'
        Image.fromarray((fa * 255 + 0.5).clip(0, 255).astype(np.uint8)).save(OUT + '/hana/' + out)
        ex['hana_npr_tex'] = out
    meta['materials'][mname] = {'npr': keep.get('role'), 'tex': ex.get('hana_npr_tex')}

# ------------------------------------------------------------------ solo poses (PTB_*) from the Christmas character files
def scoped_nodes(gg, roots):
    out = {}
    for r in roots:
        ri = gg.node(r)
        if ri is None:
            continue
        for k in gg.subtree(ri):
            nm = gg.j['nodes'][k].get('name')
            if nm and nm not in out:
                out[nm] = k
    return out

dst_scope = {'BIN': scoped_nodes(g, ['char_grp.001', 'GLASSES', 'black_mesh_black_0', 'POPCORN_idle']),
             'VY': scoped_nodes(g, ['char_grp', 'Cube_Material_0_Rig', 'Cube_Material_0'])}
have = {a['name'] for a in J['animations']}
for who in ('BIN', 'VY'):
    Z = GLB(f'{PB}/zip2/{who}/glb/{who}_Christmas_Animation.glb')
    zn = Z.j['nodes']
    for a in Z.j['animations']:
        nm = a['name']
        if not (nm.startswith('PTB_') or nm in ('Glass_PTB_11', 'Heart_PTB_Vy_3', 'BLACKGLASS_PTB_11', 'CAPE_11')):
            continue
        if nm in have:
            continue
        chans, samps, miss = [], [], 0
        for c in a['channels']:
            tn = zn[c['target']['node']].get('name')
            di = dst_scope[who].get(tn)
            if di is None:
                di = g.node(tn)
            if di is None:
                miss += 1; continue
            s = a['samplers'][c['sampler']]
            if c['target']['path'] == 'weights':
                dmesh = J['nodes'][di].get('mesh')
                if dmesh is None:
                    miss += 1; continue
                nt_dst = len(J['meshes'][dmesh]['primitives'][0].get('targets', []))
                out = Z.read(s['output'])
                tin = Z.read(s['input'])
                if nt_dst == 0 or out.size != len(tin) * nt_dst:
                    miss += 1; continue
            tin = Z.read(s['input']).astype(np.float32)
            tout = Z.read(s['output']).astype(np.float32)
            ia = g.add_accessor(tin.reshape(-1, 1), 'SCALAR', minmax=True)
            oa = g.add_accessor(tout, Z.j['accessors'][s['output']]['type'])
            samps.append({'input': ia, 'output': oa, 'interpolation': s.get('interpolation', 'LINEAR')})
            chans.append({'sampler': len(samps) - 1, 'target': {'node': di, 'path': c['target']['path']}})
        if chans:
            J['animations'].append({'name': nm, 'channels': chans, 'samplers': samps})
            have.add(nm)
            meta['clips'][nm] = {'from': who, 'channels': len(chans), 'missing': miss}

# ------------------------------------------------------------------ prune: references, helpers, set pieces (curtains / paper live in studio_set.glb)
drop_names = re.compile(r'^(Retopo_Screenshot.*|Cube\.002.*|COBAN|CREAMY|CREAMY PINK - TINT|PINK|PURPLE|RED|TEAL|YELLOW|UNROLL_RIG|heart1\.fbx|Object_2|Object_5|Camera\.002)$')
drop = [i for i, n in enumerate(J['nodes']) if drop_names.match(n.get('name', ''))]
for i, n in enumerate(J['nodes']):
    if n.get('name') == 'Cube' and 'mesh' in n:
        del n['mesh']                 # spot light target stays as an empty
par = g.parents()
drop = [d for d in drop if par.get(d) not in drop]
prune_nodes(g, drop)
J['animations'] = [a for a in J['animations'] if a['name'] not in ('Cube.002_RigAction', 'CTRL_UnrollAction', 'Cube|CubeAction.001')]
def drop_unused_meshes(G):
    used = sorted({n['mesh'] for n in G.j['nodes'] if 'mesh' in n})
    mm = {o: k for k, o in enumerate(used)}
    G.j['meshes'] = [G.j['meshes'][o] for o in used]
    for n in G.j['nodes']:
        if 'mesh' in n: n['mesh'] = mm[n['mesh']]
    usedm = sorted({p['material'] for m in G.j['meshes'] for p in m['primitives'] if 'material' in p})
    mt = {o: k for k, o in enumerate(usedm)}
    G.j['materials'] = [G.j['materials'][o] for o in usedm]
    for m in G.j['meshes']:
        for p in m['primitives']:
            if 'material' in p: p['material'] = mt[p['material']]
    usedt = sorted({t for m in G.j['materials'] for t in _texrefs(m)})
    tm = {o: k for k, o in enumerate(usedt)}
    for m in G.j['materials']: _texrefs(m, tm)
    G.j['textures'] = [G.j['textures'][o] for o in usedt] if usedt else []
    srcs = sorted({(t.get('source') if 'source' in t else t['extensions']['EXT_texture_webp']['source']) for t in G.j['textures']})
    sm = {o: k for k, o in enumerate(srcs)}
    for t in G.j['textures']:
        if 'source' in t: t['source'] = sm[t['source']]
        if 'extensions' in t and 'EXT_texture_webp' in t['extensions']:
            t['extensions']['EXT_texture_webp']['source'] = sm[t['extensions']['EXT_texture_webp']['source']]
    G.j['images'] = [G.j['images'][o] for o in srcs]
    if not G.j['textures']:
        for k in ('textures', 'images', 'samplers'): G.j.pop(k, None)

def _texrefs(m, remap=None):
    out = []
    def walk(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if isinstance(v, dict) and 'index' in v and k.endswith('Texture'):
                    out.append(v['index'])
                    if remap is not None: v['index'] = remap[v['index']]
                walk(v)
        elif isinstance(o, list):
            for v in o: walk(v)
    walk({k: v for k, v in m.items() if k != 'extras'})
    return out

drop_unused_meshes(g)
KEEP_M = ('hana_flat', 'hana_npr', 'hana_npr_tex', 'hana_npr_texcol', 'hana_params_json', 'hana_pig', 'hana_data', 'hana_rim_color', 'hana_rim_intensity', 'hana_rim_width', 'hana_rim_softness', 'hana_rim_light_aware', 'hana_source_material')
def strip(G):
    for m in G.j.get('materials', []):
        if 'extras' in m:
            m['extras'] = {k: v for k, v in m['extras'].items() if k in KEEP_M}
            if not m['extras']: del m['extras']
    for n in G.j['nodes']:
        if 'extras' in n:
            n['extras'] = {k: v for k, v in n['extras'].items() if k.startswith('lazyrig') or k.startswith('LazyRig')}
            if not n['extras']: del n['extras']
    for m in G.j.get('meshes', []):
        if 'extras' in m:
            m['extras'] = {k: v for k, v in m['extras'].items() if k.startswith('lazyrig') or k == 'targetNames'}
            if not m['extras']: del m['extras']
    G.j.pop('extras', None)
    for s in G.j.get('scenes', []): s.pop('extras', None)
strip(g)
g.j.setdefault('extras', {})['vibelab'] = 'photobooth studio characters'
g.save(OUT + '/studio_chars.glb')

# ------------------------------------------------------------------ set: one curtain (HANA) + paper (unroll morph)
S = GLB(PB + '/v2/glb/ROLL_PAPER_2_HANA.glb')
keepset = {'COBAN_HANA'}
drop = [i for i, n in enumerate(S.j['nodes']) if n.get('name') not in keepset]
prune_nodes(S, drop)
for n in S.j['nodes']:
    if n.get('name') == 'COBAN_HANA':
        n['name'] = 'Curtain'
        m = S.j['meshes'][n['mesh']]
        for p in m['primitives']:
            mt = S.j['materials'][p['material']]
            mt.setdefault('extras', {})['hana_pig'] = 'COBAN_pig.webp'
            mt['extras']['hana_data'] = 'COBAN_data.png'
drop_unused_meshes(S)
strip(S)
S.save(OUT + '/studio_set.glb')
shutil.copyfile(PB + '/v2/glb/ROLL_PAPER_2_Unroll.glb', OUT + '/studio_paper.glb')
json.dump(meta, open(OUT + '/studio_meta.json', 'w'), indent=1)
for f in sorted(os.listdir(OUT)):
    p = os.path.join(OUT, f)
    if os.path.isfile(p):
        print(f, os.path.getsize(p) // 1024, 'KB')
print(len(os.listdir(OUT + '/hana')), 'hana textures')
