"""Tiny GLB read/modify/write kit (numpy). Keeps every accessor readable as float/int arrays and
rebuilds one compact binary buffer on save (only the buffer views still referenced survive)."""
import json, struct, copy
import numpy as np

CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
NORM = {np.int8: 127.0, np.uint8: 255.0, np.int16: 32767.0, np.uint16: 65535.0}


class GLB:
    def __init__(self, path):
        b = open(path, 'rb').read()
        jl = struct.unpack('<I', b[12:16])[0]
        self.j = json.loads(b[20:20 + jl])
        o = 20 + jl
        bl = struct.unpack('<I', b[o:o + 4])[0]
        self.bin = b[o + 8:o + 8 + bl]
        self.blobs = {}          # new buffer-view index -> bytes (added after load)

    # ---------------------------------------------------------------- read
    def view_bytes(self, vi):
        if vi in self.blobs:
            return self.blobs[vi]
        v = self.j['bufferViews'][vi]
        s = v.get('byteOffset', 0)
        return self.bin[s:s + v['byteLength']]

    def read(self, ai, raw=False):
        a = self.j['accessors'][ai]
        dt = CT[a['componentType']]; nc = NC[a['type']]; n = a['count']
        if 'bufferView' not in a:
            out = np.zeros((n, nc), dt)
        else:
            v = self.j['bufferViews'][a['bufferView']]
            data = self.view_bytes(a['bufferView'])
            off = a.get('byteOffset', 0)
            esz = np.dtype(dt).itemsize * nc
            stride = v.get('byteStride', esz)
            if stride == esz:
                out = np.frombuffer(data, dt, n * nc, off).reshape(n, nc).copy()
            else:
                out = np.empty((n, nc), dt)
                for i in range(n):
                    out[i] = np.frombuffer(data, dt, nc, off + i * stride)
        if 'sparse' in a:
            sp = a['sparse']
            idx = np.frombuffer(self.view_bytes(sp['indices']['bufferView']), CT[sp['indices']['componentType']],
                                sp['count'], sp['indices'].get('byteOffset', 0))
            val = np.frombuffer(self.view_bytes(sp['values']['bufferView']), dt, sp['count'] * nc,
                                sp['values'].get('byteOffset', 0)).reshape(-1, nc)
            out[idx] = val
        if raw:
            return out
        if a.get('normalized') and dt in NORM:
            out = np.maximum(out.astype(np.float32) / NORM[dt], -1.0)
        return out

    # ---------------------------------------------------------------- write
    def add_view(self, data, target=None):
        vi = len(self.j['bufferViews'])
        v = {'buffer': 0, 'byteOffset': 0, 'byteLength': len(data)}
        if target:
            v['target'] = target
        self.j['bufferViews'].append(v)
        self.blobs[vi] = bytes(data)
        return vi

    def add_accessor(self, arr, typ=None, target=None, minmax=False, normalized=False):
        arr = np.ascontiguousarray(arr)
        if arr.ndim == 1:
            arr = arr.reshape(-1, 1)
        nc = arr.shape[1]
        typ = typ or {1: 'SCALAR', 2: 'VEC2', 3: 'VEC3', 4: 'VEC4', 16: 'MAT4'}[nc]
        ct = {np.dtype(v): k for k, v in CT.items()}[arr.dtype]
        vi = self.add_view(arr.tobytes(), target)
        a = {'bufferView': vi, 'componentType': ct, 'count': int(arr.shape[0]), 'type': typ}
        if normalized:
            a['normalized'] = True
        if minmax:
            a['min'] = [float(x) for x in arr.min(0)]
            a['max'] = [float(x) for x in arr.max(0)]
        self.j['accessors'].append(a)
        return len(self.j['accessors']) - 1

    def add_image(self, data, mime, name):
        vi = self.add_view(data)
        self.j.setdefault('images', []).append({'bufferView': vi, 'mimeType': mime, 'name': name})
        return len(self.j['images']) - 1

    # ---------------------------------------------------------------- helpers
    def node(self, name):
        for i, n in enumerate(self.j['nodes']):
            if n.get('name') == name:
                return i
        return None

    def subtree(self, ni):
        out, st = [], [ni]
        while st:
            k = st.pop(); out.append(k); st.extend(self.j['nodes'][k].get('children', []))
        return out

    def parents(self):
        p = {}
        for i, n in enumerate(self.j['nodes']):
            for c in n.get('children', []):
                p[c] = i
        return p

    def save(self, path, keep_views=None):
        """Compacts: drops unreferenced accessors / views, writes one buffer."""
        j = self.j
        used_acc = set()

        def ua(i):
            if i is not None:
                used_acc.add(i)
        for m in j.get('meshes', []):
            for p in m['primitives']:
                for v in p['attributes'].values(): ua(v)
                ua(p.get('indices'))
                for t in p.get('targets', []):
                    for v in t.values(): ua(v)
        for s in j.get('skins', []):
            ua(s.get('inverseBindMatrices'))
        for a in j.get('animations', []):
            for s in a['samplers']:
                ua(s['input']); ua(s['output'])
        amap = {}
        acc = []
        for i in sorted(used_acc):
            amap[i] = len(acc); acc.append(copy.deepcopy(j['accessors'][i]))
        used_views = set()
        for a in acc:
            if 'bufferView' in a: used_views.add(a['bufferView'])
            if 'sparse' in a:
                used_views.add(a['sparse']['indices']['bufferView']); used_views.add(a['sparse']['values']['bufferView'])
        for im in j.get('images', []):
            if 'bufferView' in im: used_views.add(im['bufferView'])
        vmap = {}
        blob = bytearray(); views = []
        for vi in sorted(used_views):
            data = self.view_bytes(vi)
            while len(blob) % 4: blob.append(0)
            v = {k: x for k, x in j['bufferViews'][vi].items() if k in ('target', 'byteStride')}
            v.update({'buffer': 0, 'byteOffset': len(blob), 'byteLength': len(data)})
            vmap[vi] = len(views); views.append(v); blob += data
        for a in acc:
            if 'bufferView' in a: a['bufferView'] = vmap[a['bufferView']]
            if 'sparse' in a:
                a['sparse']['indices']['bufferView'] = vmap[a['sparse']['indices']['bufferView']]
                a['sparse']['values']['bufferView'] = vmap[a['sparse']['values']['bufferView']]
        for im in j.get('images', []):
            if 'bufferView' in im: im['bufferView'] = vmap[im['bufferView']]

        def ra(i):
            return amap[i]
        for m in j.get('meshes', []):
            for p in m['primitives']:
                p['attributes'] = {k: ra(v) for k, v in p['attributes'].items()}
                if 'indices' in p: p['indices'] = ra(p['indices'])
                for t in p.get('targets', []):
                    for k in list(t): t[k] = ra(t[k])
        for s in j.get('skins', []):
            if 'inverseBindMatrices' in s: s['inverseBindMatrices'] = ra(s['inverseBindMatrices'])
        for a in j.get('animations', []):
            for s in a['samplers']:
                s['input'] = ra(s['input']); s['output'] = ra(s['output'])
        j['accessors'] = acc; j['bufferViews'] = views
        while len(blob) % 4: blob.append(0)
        j['buffers'] = [{'byteLength': len(blob)}]
        js = json.dumps(j, separators=(',', ':')).encode()
        js += b' ' * ((-len(js)) % 4)
        with open(path, 'wb') as f:
            f.write(b'glTF' + struct.pack('<II', 2, 12 + 8 + len(js) + 8 + len(blob)))
            f.write(struct.pack('<I', len(js)) + b'JSON' + js)
            f.write(struct.pack('<I', len(blob)) + b'BIN\0' + bytes(blob))


def prune_nodes(g, drop):
    """Remove nodes (and their subtrees) by index; remaps every node reference."""
    j = g.j
    kill = set()
    for d in drop:
        kill.update(g.subtree(d))
    keep = [i for i in range(len(j['nodes'])) if i not in kill]
    nm = {o: n for n, o in enumerate(keep)}
    nodes = []
    for o in keep:
        n = j['nodes'][o]
        if 'children' in n:
            n['children'] = [nm[c] for c in n['children'] if c in nm]
            if not n['children']: del n['children']
        nodes.append(n)
    j['nodes'] = nodes
    for s in j['scenes']:
        s['nodes'] = [nm[c] for c in s['nodes'] if c in nm]
    for s in j.get('skins', []):
        if 'skeleton' in s and s['skeleton'] in nm: s['skeleton'] = nm[s['skeleton']]
        elif 'skeleton' in s: del s['skeleton']
        s['joints'] = [nm[x] for x in s['joints'] if x in nm]   # (callers must not drop joints)
    for a in j.get('animations', []):
        ch = []
        for c in a['channels']:
            t = c['target']
            if t.get('node') in nm:
                t['node'] = nm[t['node']]; ch.append(c)
        used = sorted({c['sampler'] for c in ch})
        sm = {o: n for n, o in enumerate(used)}
        a['samplers'] = [a['samplers'][o] for o in used]
        for c in ch: c['sampler'] = sm[c['sampler']]
        a['channels'] = ch
    j['animations'] = [a for a in j.get('animations', []) if a['channels']]
    return nm


def drop_unused(g):
    """Bỏ mesh / skin / camera / material / texture / image không còn node nào dùng (remap chỉ số)."""
    j = g.j
    def remap(key, used, refs):
        arr = j.get(key, []); keep = [i for i in range(len(arr)) if i in used]; m = {o: n for n, o in enumerate(keep)}
        j[key] = [arr[i] for i in keep]
        for obj, k in refs:
            if k in obj:
                if obj[k] in m: obj[k] = m[obj[k]]
                else: del obj[k]
        return m
    N = j['nodes']
    remap('meshes', {n['mesh'] for n in N if 'mesh' in n}, [(n, 'mesh') for n in N])
    remap('skins', {n['skin'] for n in N if 'skin' in n}, [(n, 'skin') for n in N])
    remap('cameras', {n['camera'] for n in N if 'camera' in n}, [(n, 'camera') for n in N])
    prims = [p for m in j.get('meshes', []) for p in m['primitives']]
    remap('materials', {p['material'] for p in prims if 'material' in p}, [(p, 'material') for p in prims])
    texrefs = []
    def walk(o):
        if isinstance(o, dict):
            for k, v in o.items():
                if k.endswith('Texture') and isinstance(v, dict) and 'index' in v: texrefs.append((v, 'index'))
                else: walk(v)
        elif isinstance(o, list):
            for v in o: walk(v)
    walk(j.get('materials', []))
    remap('textures', {r[0]['index'] for r in texrefs}, texrefs)
    T = j.get('textures', [])
    remap('images', {t['source'] for t in T if 'source' in t}, [(t, 'source') for t in T])
