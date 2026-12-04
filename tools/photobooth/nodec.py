"""Blender shader node graph (HANA_GRAPH_REPORT.json) -> GLSL ES 3.0.
Compiles the material's Surface output to `vec4 bl_<mat>(void)` (rgb = emission colour, a = alpha) using the exact
node math (Math / Vector Math / Mix / Map Range / Noise (Blender perlin + fBm) / Voronoi F1 / …), groups inlined.
Context the shader must provide (Blender conventions, Z up):
  bN (world normal, faces viewer), bI (Incoming, world, toward viewer), bP (world position), bO (object coords),
  bUV (vec3 UV, Blender V), bCam (camera coords), bT (UV tangent, world), bObjLoc, mat3 bO2W / bW2O,
  float bCapture(vec3 N) (Shader to RGB of white diffuse = EEVEE lights), sampler per image (uImg_<n>)."""
import json, re, sys

def sid(s): return re.sub(r'[^A-Za-z0-9]', '_', s)

def fmt(x):
    x = float(x)
    if x != x: x = 0.0
    if abs(x) > 1e30: x = 1e30 if x > 0 else -1e30
    s = repr(x)
    if 'e' in s or 'E' in s:
        s = '%.9e' % x
        m, e = s.split('e'); s = m + 'e' + str(int(e))
    elif '.' not in s:
        s += '.0'
    return s

def lit(v, t):
    if t == 'f':
        if isinstance(v, (list, tuple)): v = sum(v[:3]) / 3.0
        if isinstance(v, bool): v = 1.0 if v else 0.0
        return fmt(v or 0.0)
    if t == 'v':
        if not isinstance(v, (list, tuple)): v = [v or 0.0] * 3
        return 'vec3(%s,%s,%s)' % tuple(fmt(a) for a in v[:3])
    if t == 'c':
        if not isinstance(v, (list, tuple)): v = [v or 0.0] * 3 + [1.0]
        v = list(v) + [1.0] * (4 - len(v))
        return 'vec4(%s,%s,%s,%s)' % tuple(fmt(a) for a in v[:4])
    raise ValueError(t)

STYPE = {'VALUE': 'f', 'INT': 'f', 'BOOLEAN': 'f', 'VECTOR': 'v', 'RGBA': 'c', 'SHADER': 's', 'ROTATION': 'v'}

def conv(e, a, b):
    if a == b or b is None: return e
    if a == 's' or b == 's': return e
    if a == 'f': return {'v': 'vec3(%s)' % e, 'c': 'vec4(vec3(%s),1.0)' % e}[b]
    if a == 'v': return {'f': '((%s).x+(%s).y+(%s).z)/3.0' % (e, e, e) if False else 'bAvg(%s)' % e, 'c': 'vec4(%s,1.0)' % e}[b]
    if a == 'c': return {'f': 'bBW((%s).rgb)' % e, 'v': '(%s).rgb' % e}[b]

class Comp:
    def __init__(self, rep, images):
        self.r = rep; self.lines = []; self.n = 0; self.images = images; self.used_imgs = set()

    def tmp(self, t, expr):
        self.n += 1; name = 't%d' % self.n
        decl = {'f': 'float', 'v': 'vec3', 'c': 'vec4', 's': 'vec4'}[t]
        self.lines.append('  %s %s = %s;' % (decl, name, expr))
        return name

    # ---- graph walking ---------------------------------------------------------------
    def graph(self, tree, gin, prefix):
        nodes = {n['name']: n for n in tree['nodes']}
        links = {}
        for l in tree['links']:
            if l.get('muted'): continue
            links[(l['to'], l['to_socket'])] = (l['from'], l['from_socket'])
        return {'nodes': nodes, 'links': links, 'gin': gin, 'memo': {}, 'prefix': prefix}

    def inp(self, G, node, ident, want):
        n = G['nodes'][node]
        key = (node, ident)
        if key in G['links']:
            fn, fs = G['links'][key]
            e, t = self.out(G, fn, fs)
            return conv(e, t, want)
        s = next((s for s in n['inputs'] if s['id'] == ident), None)
        d = s.get('default') if s else 0.0
        st = STYPE.get(s['type'], 'f') if s else 'f'
        if st == 's': return 'vec4(0.0)'
        return conv(lit(d, st), st, want)

    def sock(self, n, ident, coll='inputs'):
        return next((s for s in n[coll] if s['id'] == ident), None)

    def out(self, G, node, ident):
        k = (node, ident)
        if k in G['memo']: return G['memo'][k]
        n = G['nodes'][node]
        res = self.node(G, n, ident)
        G['memo'][k] = res
        return res

    # ---- nodes -----------------------------------------------------------------------
    def node(self, G, n, oid):
        T = n['type']; p = n['props']
        I = lambda ident, t: self.inp(G, n['name'], ident, t)
        if T == 'NodeReroute':
            s = n['inputs'][0]; st = STYPE.get(s['type'], 'f')
            return I(s['id'], st), st
        if T == 'NodeGroupInput':
            return G['gin'][oid]
        if T == 'ShaderNodeGroup':
            sub = self.r['groups'][n['group']]
            gin = {}
            for it in sub['interface']:
                if it['in_out'] != 'INPUT': continue
                st = {'NodeSocketFloat': 'f', 'NodeSocketVector': 'v', 'NodeSocketColor': 'c', 'NodeSocketShader': 's'}.get(it['socket_type'], 'f')
                gin[it['id']] = (self.tmp(st, I(it['id'], st)) if st != 's' else 'vec4(0.0)', st)
            SG = self.graph(sub, gin, G['prefix'] + sid(n['name']) + '_')
            out = next(x for x in sub['nodes'] if x['type'] == 'NodeGroupOutput' and x['props'].get('is_active_output', True) is not False)
            it = next(x for x in sub['interface'] if x['id'] == oid)
            st = {'NodeSocketFloat': 'f', 'NodeSocketVector': 'v', 'NodeSocketColor': 'c', 'NodeSocketShader': 's'}.get(it['socket_type'], 'f')
            outs = [x for x in sub['nodes'] if x['type'] == 'NodeGroupOutput']
            o = outs[0]
            return self.inp(SG, o['name'], oid, st), st
        if T == 'ShaderNodeMath':
            op = p['operation']; a = I('Value', 'f'); b = I('Value_001', 'f')
            c = I('Value_002', 'f') if op in ('MULTIPLY_ADD', 'COMPARE', 'WRAP', 'SMOOTH_MIN', 'SMOOTH_MAX') else None
            E = {
                'ADD': '%s+%s' % (a, b), 'SUBTRACT': '%s-%s' % (a, b), 'MULTIPLY': '%s*%s' % (a, b),
                'DIVIDE': 'bDiv(%s,%s)' % (a, b), 'MULTIPLY_ADD': '%s*%s+%s' % (a, b, c),
                'ABSOLUTE': 'abs(%s)' % a, 'FRACT': 'bFract(%s)' % a, 'FLOOR': 'floor(%s)' % a, 'CEIL': 'ceil(%s)' % a,
                'MAXIMUM': 'max(%s,%s)' % (a, b), 'MINIMUM': 'min(%s,%s)' % (a, b),
                'SINE': 'sin(%s)' % a, 'COSINE': 'cos(%s)' % a, 'TANGENT': 'tan(%s)' % a,
                'ARCTAN2': 'atan(%s,%s)' % (a, b), 'ARCTANGENT': 'atan(%s)' % a,
                'SQRT': 'bSqrt(%s)' % a, 'POWER': 'bPow(%s,%s)' % (a, b), 'LOGARITHM': 'bLog(%s,%s)' % (a, b),
                'LESS_THAN': '(%s<%s?1.0:0.0)' % (a, b), 'GREATER_THAN': '(%s>%s?1.0:0.0)' % (a, b),
                'COMPARE': '(abs(%s-%s)<=max(%s,1e-5)?1.0:0.0)' % (a, b, c), 'SIGN': 'sign(%s)' % a,
                'ROUND': 'floor(%s+0.5)' % a, 'MODULO': 'bMod(%s,%s)' % (a, b), 'FLOORED_MODULO': 'bFMod(%s,%s)' % (a, b),
                'SNAP': 'floor(bDiv(%s,%s))*%s' % (a, b, b), 'INVERSE_SQRT': 'inversesqrt(%s)' % a, 'EXPONENT': 'exp(%s)' % a,
                'RADIANS': 'radians(%s)' % a, 'DEGREES': 'degrees(%s)' % a, 'TRUNC': 'trunc(%s)' % a,
            }.get(op)
            if E is None: raise NotImplementedError('math ' + op)
            if op == 'COMPARE': E = '(abs(%s-%s)<=max(%s,1e-5)?1.0:0.0)' % (a, b, c)
            if p.get('use_clamp'): E = 'clamp(%s,0.0,1.0)' % E
            return self.tmp('f', E), 'f'
        if T == 'ShaderNodeVectorMath':
            op = p['operation']; a = I('Vector', 'v'); b = I('Vector_001', 'v')
            if op == 'SCALE':
                return self.tmp('v', '%s*%s' % (a, I('Scale', 'f'))), 'v'
            fl = {'DOT_PRODUCT': 'dot(%s,%s)', 'LENGTH': 'length(%s)', 'DISTANCE': 'distance(%s,%s)'}
            if op in fl:
                e = fl[op] % ((a, b) if fl[op].count('%s') == 2 else (a,))
                if oid == 'Value': return self.tmp('f', e), 'f'
                return 'vec3(0.0)', 'v'
            E = {'ADD': '%s+%s' % (a, b), 'SUBTRACT': '%s-%s' % (a, b), 'MULTIPLY': '%s*%s' % (a, b),
                 'DIVIDE': 'bDiv3(%s,%s)' % (a, b), 'CROSS_PRODUCT': 'cross(%s,%s)' % (a, b),
                 'NORMALIZE': 'bNorm(%s)' % a, 'ABSOLUTE': 'abs(%s)' % a, 'MINIMUM': 'min(%s,%s)' % (a, b),
                 'MAXIMUM': 'max(%s,%s)' % (a, b), 'FLOOR': 'floor(%s)' % a, 'FRACTION': 'fract(%s)' % a}.get(op)
            if E is None: raise NotImplementedError('vmath ' + op)
            if oid == 'Value': return '0.0', 'f'
            return self.tmp('v', E), 'v'
        if T == 'ShaderNodeMix':
            dt = p['data_type']; bt = p.get('blend_type', 'MIX')
            if dt == 'FLOAT':
                f = I('Factor_Float', 'f'); f = 'clamp(%s,0.0,1.0)' % f if p.get('clamp_factor', True) else f
                return self.tmp('f', 'mix(%s,%s,%s)' % (I('A_Float', 'f'), I('B_Float', 'f'), f)), 'f'
            if dt == 'VECTOR':
                f = I('Factor_Float', 'f'); f = 'clamp(%s,0.0,1.0)' % f if p.get('clamp_factor', True) else f
                return self.tmp('v', 'mix(%s,%s,%s)' % (I('A_Vector', 'v'), I('B_Vector', 'v'), f)), 'v'
            f = I('Factor_Float', 'f'); f = 'clamp(%s,0.0,1.0)' % f if p.get('clamp_factor', True) else f
            A = I('A_Color', 'c'); B = I('B_Color', 'c')
            fn = {'MIX': 'bMixMix', 'MULTIPLY': 'bMixMul', 'SOFT_LIGHT': 'bMixSoft', 'ADD': 'bMixAdd', 'SCREEN': 'bMixScreen',
                  'SUBTRACT': 'bMixSub', 'OVERLAY': 'bMixOverlay', 'DARKEN': 'bMixDarken', 'LIGHTEN': 'bMixLighten'}.get(bt)
            if fn is None: raise NotImplementedError('mix ' + bt)
            e = '%s(%s,%s,%s)' % (fn, f, A, B)
            if p.get('clamp_result'): e = 'clamp(%s,0.0,1.0)' % e
            return self.tmp('c', e), 'c'
        if T == 'ShaderNodeMapRange':
            if p.get('data_type', 'FLOAT') != 'FLOAT': raise NotImplementedError('maprange vec')
            v = I('Value', 'f'); a = I('From Min', 'f'); b = I('From Max', 'f'); c = I('To Min', 'f'); d = I('To Max', 'f')
            it = p['interpolation_type']
            fn = {'LINEAR': 'bMapLin', 'SMOOTHSTEP': 'bMapSmooth', 'SMOOTHERSTEP': 'bMapSmoother', 'STEPPED': None}[it]
            e = '%s(%s,%s,%s,%s,%s,%s)' % (fn, v, a, b, c, d, 'true' if p.get('clamp') else 'false')
            return self.tmp('f', e), 'f'
        if T == 'ShaderNodeSeparateXYZ':
            v = self.tmp('v', I('Vector', 'v')) if (n['name'], '_sep') not in G['memo'] else G['memo'][(n['name'], '_sep')]
            G['memo'][(n['name'], '_sep')] = v
            return '%s.%s' % (v, oid.lower()), 'f'
        if T == 'ShaderNodeCombineXYZ':
            return self.tmp('v', 'vec3(%s,%s,%s)' % (I('X', 'f'), I('Y', 'f'), I('Z', 'f'))), 'v'
        if T == 'ShaderNodeSeparateColor':
            c = self.tmp('c', I('Color', 'c'))
            return '%s.%s' % (c, {'Red': 'r', 'Green': 'g', 'Blue': 'b'}[oid]), 'f'
        if T == 'ShaderNodeRGBToBW':
            return self.tmp('f', 'bBW((%s).rgb)' % I('Color', 'c')), 'f'
        if T == 'ShaderNodeTexNoise':
            if p.get('noise_type', 'FBM') != 'FBM' or p.get('noise_dimensions', '3D') != '3D': raise NotImplementedError('noise')
            e = 'bNoiseFac(%s*%s,%s,%s,%s,%s,%s)' % (I('Vector', 'v') if (n['name'], 'Vector') in G['links'] else 'bO', I('Scale', 'f'), I('Detail', 'f'), I('Roughness', 'f'), I('Lacunarity', 'f'), I('Distortion', 'f'), 'true' if p.get('normalize', True) else 'false')
            if oid == 'Fac': return self.tmp('f', e), 'f'
            raise NotImplementedError('noise color')
        if T == 'ShaderNodeTexVoronoi':
            if p.get('feature') != 'F1' or p.get('distance') != 'EUCLIDEAN': raise NotImplementedError('voronoi')
            key = (n['name'], '_vor')
            if key not in G['memo']:
                vin = I('Vector', 'v') if (n['name'], 'Vector') in G['links'] else 'bO'
                self.n += 1; nm = 'vor%d' % self.n
                self.lines.append('  float %s_d; vec3 %s_c, %s_p; bVoronoiF1(%s*%s,%s,%s_d,%s_c,%s_p);' % (nm, nm, nm, vin, I('Scale', 'f'), I('Randomness', 'f'), nm, nm, nm))
                G['memo'][key] = nm
            nm = G['memo'][key]
            if oid == 'Distance': return nm + '_d', 'f'
            if oid == 'Color': return 'vec4(%s_c,1.0)' % nm, 'c'
            if oid == 'Position': return nm + '_p', 'v'
            raise NotImplementedError('vor ' + oid)
        if T == 'ShaderNodeTexCoord':
            return {'Object': ('bO', 'v'), 'UV': ('bUV', 'v'), 'Camera': ('bCam', 'v'), 'Generated': ('bO', 'v'),
                    'Normal': ('bW2O*bN', 'v'), 'Window': ('vec3(0.0)', 'v'), 'Reflection': ('reflect(-bI,bN)', 'v')}[oid]
        if T == 'ShaderNodeUVMap':
            return 'bUV', 'v'
        if T == 'ShaderNodeNewGeometry':
            return {'Normal': ('bN', 'v'), 'Incoming': ('bI', 'v'), 'Position': ('bP', 'v'), 'Tangent': ('bT', 'v'),
                    'True Normal': ('bN', 'v'), 'Backfacing': ('0.0', 'f'), 'Pointiness': ('0.5', 'f'),
                    'Parametric': ('vec3(0.0)', 'v'), 'Random Per Island': ('0.0', 'f')}[oid]
        if T == 'ShaderNodeTangent':
            return 'bT', 'v'
        if T == 'ShaderNodeHairInfo':
            return ('0.0', 'f') if oid not in ('Tangent Normal', 'Color') else ('vec3(0.0)', 'v')
        if T == 'ShaderNodeObjectInfo':
            return {'Location': ('bObjLoc', 'v'), 'Random': ('bObjRand', 'f'), 'Alpha': ('1.0', 'f'), 'Color': ('vec4(1.0)', 'c'),
                    'Object Index': ('0.0', 'f'), 'Material Index': ('0.0', 'f')}[oid]
        if T == 'ShaderNodeAttribute':
            an = p.get('attribute_name', '')
            # attributes not present on the exported meshes -> Blender returns 0
            return {'Vector': ('vec3(0.0)', 'v'), 'Color': ('vec4(0.0,0.0,0.0,1.0)', 'c'), 'Fac': ('0.0', 'f'), 'Alpha': ('1.0', 'f')}[oid]
        if T == 'ShaderNodeVectorTransform':
            v = I('Vector', 'v'); fr, to, vt = p['convert_from'], p['convert_to'], p['vector_type']
            M = {('OBJECT', 'WORLD'): 'bO2W', ('WORLD', 'OBJECT'): 'bW2O', ('WORLD', 'CAMERA'): 'bW2C', ('CAMERA', 'WORLD'): 'bC2W',
                 ('OBJECT', 'CAMERA'): 'bW2C*bO2W', ('CAMERA', 'OBJECT'): 'bW2O*bC2W'}.get((fr, to))
            if fr == to: return v, 'v'
            if vt == 'POINT':
                P = {('OBJECT', 'WORLD'): 'bObjToWorldP(%s)', ('WORLD', 'OBJECT'): 'bWorldToObjP(%s)', ('WORLD', 'CAMERA'): 'bWorldToCamP(%s)',
                     ('OBJECT', 'CAMERA'): 'bWorldToCamP(bObjToWorldP(%s))'}[(fr, to)]
                return self.tmp('v', P % v), 'v'
            if vt == 'NORMAL':
                Mn = {('WORLD', 'OBJECT'): 'transpose(bO2W)', ('OBJECT', 'WORLD'): 'transpose(bW2O)'}.get((fr, to), M)
                return self.tmp('v', 'bNorm(%s*%s)' % (Mn, v)), 'v'
            return self.tmp('v', '%s*%s' % (M, v)), 'v'
        if T == 'ShaderNodeBsdfDiffuse':
            return 'vec4(%s)' % 'bCapture(bN)', 's'   # only ever feeds Shader to RGB
        if T == 'ShaderNodeShaderToRGB':
            s = I('Shader', 's')
            if oid == 'Color': return self.tmp('c', 'vec4(vec3((%s).x),1.0)' % s), 'c'
            return '1.0', 'f'
        if T == 'ShaderNodeAmbientOcclusion':
            return ('1.0', 'f') if oid == 'AO' else (I('Color', 'c'), 'c')
        if T == 'ShaderNodeEmission':
            c = I('Color', 'c'); s = I('Strength', 'f')
            return self.tmp('s', 'vec4((%s).rgb*%s,1.0)' % (c, s)), 's'
        if T == 'ShaderNodeBsdfTransparent':
            return 'vec4(0.0)', 's'
        if T == 'ShaderNodeMixShader':
            f = I('Fac', 'f'); a = I('Shader', 's'); b = I('Shader_001', 's')
            return self.tmp('s', 'mix(%s,%s,clamp(%s,0.0,1.0))' % (a, b, f)), 's'
        if T == 'ShaderNodeTexImage':
            img = n.get('image')
            u = 'u_' + sid(self.images.get(img, img))
            self.used_imgs.add((u, self.images.get(img, img)))
            uv = I('Vector', 'v') if (n['name'], 'Vector') in G['links'] else 'bUV'
            t = self.tmp('c', 'texture(%s, vec2((%s).x, 1.0-(%s).y))' % (u, uv, uv))
            return (t, 'c') if oid == 'Color' else ('%s.a' % t, 'f')
        if T == 'ShaderNodeValue':
            return lit(n['outputs'][0].get('default', 0.0), 'f'), 'f'
        if T == 'ShaderNodeRGB':
            return lit(n['outputs'][0].get('default', [1, 1, 1, 1]), 'c'), 'c'
        raise NotImplementedError(T)

    def material(self, mname):
        t = self.r['materials'][mname]['tree']
        G = self.graph(t, {}, 'm_')
        outn = next(n for n in t['nodes'] if n['type'] == 'ShaderNodeOutputMaterial')
        e = self.inp(G, outn['name'], 'Surface', 's')
        return e

    def compile(self, mname):
        self.lines = []; self.n = 0
        e = self.material(mname)
        body = '\n'.join(self.lines)
        return 'vec4 bl_%s() {\n%s\n  return %s;\n}\n' % (sid(mname), body, e)


if __name__ == '__main__':
    rep = json.load(open(sys.argv[1]))
    imgs = {'SKIN Layer 1.002': 'SKIN.002_tex', 'MAKE UP.001': 'Material.013_tex'}
    out = {}
    for m in sys.argv[3:]:
        c = Comp(rep, imgs)
        src = c.compile(m)
        out[m] = {'glsl': src, 'images': sorted(c.used_imgs)}
        print(m, len(src), 'chars', src.count('\n'), 'lines', sorted(c.used_imgs))
    json.dump(out, open(sys.argv[2], 'w'))
