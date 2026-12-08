# Tách graph HANA (bản nướng hằng) thành phần TĨNH (chỉ phụ thuộc vị trí rest / UV / hằng → nướng ra texture) và phần ĐỘNG (ánh sáng, góc nhìn)
import re, json, math
import numpy as np
TOK = re.compile(r'\s*(?:(\d+\.\d*(?:[eE][-+]?\d+)?|\d*\.\d+(?:[eE][-+]?\d+)?|\d+(?:[eE][-+]?\d+)?)|([A-Za-z_]\w*)|(>=|<=|==|!=|&&|\|\||[-+*/(),.?:<>\[\]!]))')
def tokenize(s):
    out = []; i = 0
    while i < len(s):
        m = TOK.match(s, i)
        if not m:
            if s[i:].strip() == '': break
            raise ValueError('tok ' + s[i:i+30])
        i = m.end()
        if m.group(1) is not None: out.append(('n', float(m.group(1))))
        elif m.group(2): out.append(('id', m.group(2)))
        else: out.append(('op', m.group(3)))
    return out
PREC = {'?': 1, '||': 2, '&&': 3, '==': 4, '!=': 4, '<': 5, '>': 5, '<=': 5, '>=': 5, '+': 6, '-': 6, '*': 7, '/': 7}
class P:
    def __init__(s, t): s.t = t; s.i = 0
    def pk(s): return s.t[s.i] if s.i < len(s.t) else ('eof', None)
    def nx(s): v = s.pk(); s.i += 1; return v
    def ex(s, v): t = s.nx(); assert t[1] == v, (t, v)
    def expr(s, mp=0):
        l = s.unary()
        while True:
            k, v = s.pk()
            if k != 'op' or v not in PREC or PREC[v] < mp: break
            s.nx()
            if v == '?':
                a = s.expr(0); s.ex(':'); b = s.expr(1); l = ('?', l, a, b); continue
            r = s.expr(PREC[v] + 1); l = ('bin', v, l, r)
        return l
    def unary(s):
        k, v = s.pk()
        if k == 'op' and v == '-': s.nx(); return ('neg', s.unary())
        if k == 'op' and v == '!': s.nx(); return ('not', s.unary())
        if k == 'op' and v == '+': s.nx(); return s.unary()
        return s.post(s.prim())
    def prim(s):
        k, v = s.nx()
        if k == 'n': return ('num', v)
        if k == 'op' and v == '(':
            e = s.expr(); s.ex(')'); return e
        if k == 'id':
            if s.pk() == ('op', '('):
                s.nx(); args = []
                if s.pk() != ('op', ')'):
                    while True:
                        args.append(s.expr())
                        if s.pk() == ('op', ','): s.nx(); continue
                        break
                s.ex(')'); return ('call', v, args)
            if v in ('true', 'false'): return ('num', 1.0 if v == 'true' else 0.0)
            return ('var', v)
        raise ValueError((k, v))
    def post(s, e):
        while True:
            k, v = s.pk()
            if (k, v) == ('op', '.'):
                s.nx(); e = ('sw', e, s.nx()[1]); continue
            if (k, v) == ('op', '['):
                s.nx(); ix = s.expr(); s.ex(']'); e = ('idx', e, ix); continue
            return e
def parse(s):
    p = P(tokenize(s)); e = p.expr(); assert p.i == len(p.t), (s, p.t[p.i:])
    return e
# ---- giá trị trừu tượng: kind 'c' (hằng, có val numpy), 's' (tĩnh), 'd' (động)
RANK = {'c': 0, 's': 1, 'u': 2, 'd': 3}
HEAVY = ('bNoise', 'bVoronoi', 'bFbm', 'bSnoise', 'bPerlin', 'bHash')
class V:
    __slots__ = ('k', 'v', 'p')
    def __init__(s, k, v=None, p=False): s.k = k; s.v = v; s.p = p
def J(*vs):
    k = max((x.k for x in vs), key=RANK.get, default='c'); return V('s' if k == 'c' else k, None, any(x.p for x in vs))
POS_VARS = {'bO', 'bObjRand', 'bO2W', 'bW2O'}
DYN_VARS = {'bN', 'bP', 'bI', 'bCam', 'bT', 'bBack', 'bW2C', 'bC2W', 'bObjLoc', 'vWP', 'vWN', 'cameraPosition'}
STA_VARS = {}
UNI_VARS = {'bO', 'bUV', 'bObjRand', 'bO2W', 'bW2O'}
DYN_FN = {'bCapture', 'bAO', 'bLayerFacing', 'bLayerFresnel', 'bBump', 'bWorldToCamP', 'bObjToWorldP', 'bWorldToObjP', 'dFdx', 'dFdy', 'hCapture', 'hCaptureB', 'hCaptureCol'}
SW = {'x': 0, 'y': 1, 'z': 2, 'w': 3, 'r': 0, 'g': 1, 'b': 2, 'a': 3}
def cl(x, a, b): return np.minimum(np.maximum(x, a), b)
def fold(name, a):
    f = lambda x: np.asarray(x, dtype=np.float64)
    if name in ('vec2', 'vec3', 'vec4'):
        n = int(name[3]); parts = np.concatenate([np.atleast_1d(f(x)).ravel() for x in a])
        return np.full(n, parts[0]) if len(parts) == 1 else parts[:n]
    if name == 'float': return f(a[0]).ravel()[0]
    if name == 'mix': return f(a[0]) * (1 - f(a[2])) + f(a[1]) * f(a[2])
    if name == 'clamp': return cl(f(a[0]), f(a[1]), f(a[2]))
    if name == 'max': return np.maximum(f(a[0]), f(a[1]))
    if name == 'min': return np.minimum(f(a[0]), f(a[1]))
    if name == 'abs': return np.abs(f(a[0]))
    if name == 'sin': return np.sin(f(a[0]))
    if name == 'cos': return np.cos(f(a[0]))
    if name == 'floor': return np.floor(f(a[0]))
    if name == 'bFract': x = f(a[0]); return x - np.floor(x)
    if name == 'bDiv': x, y = f(a[0]), f(a[1]); return np.where(y != 0, x / np.where(y != 0, y, 1), 0.0)
    if name == 'length': return float(np.linalg.norm(f(a[0])))
    if name == 'dot': return float(np.dot(f(a[0]), f(a[1])))
    if name == 'bNorm': x = f(a[0]); l = np.linalg.norm(x); return x / l if l > 0 else x * 0
    if name == 'bSqrt': x = f(a[0]); return np.sqrt(np.maximum(x, 0))
    if name == 'bMapSmooth':
        v, A, B, C, D = [float(f(x)) for x in a[:5]]
        if B == A: t = 0.0
        else: t = min(max((v - A) / (B - A), 0), 1); t = t * t * (3 - 2 * t)
        return C + t * (D - C)
    if name == 'bMapLin':
        v, A, B, C, D = [float(f(x)) for x in a[:5]]; t = (v - A) / (B - A) if B != A else 0.0; r = C + t * (D - C)
        return min(max(r, min(C, D)), max(C, D)) if float(f(a[5])) else r
    if name == 'bMixMix': t = float(f(a[0])); A, B = f(a[1]), f(a[2]); return np.concatenate([A[:3] * (1 - t) + B[:3] * t, A[3:]])
    if name == 'bMixMul': t = float(f(a[0])); A, B = f(a[1]), f(a[2]); return np.concatenate([A[:3] * (1 - t) + A[:3] * B[:3] * t, A[3:]])
    if name == 'bMixAdd': t = float(f(a[0])); A, B = f(a[1]), f(a[2]); return np.concatenate([A[:3] * (1 - t) + (A[:3] + B[:3]) * t, A[3:]])
    if name == 'bBW': return float(np.dot(f(a[0])[:3], [0.2126729, 0.7151522, 0.0721750]))
    if name == 'bAvg': return float(np.mean(f(a[0])[:3]))
    raise KeyError(name)
MIXF = {'bMixMix', 'bMixMul', 'bMixAdd', 'bMixSub', 'bMixScreen', 'bMixDarken', 'bMixLighten', 'bMixSoft', 'bMixOverlay'}
def ev(e, env):
    t = e[0]
    if t == 'num': return V('c', np.float64(e[1]))
    if t == 'var':
        n = e[1]
        if n in env: return env[n]
        if n in DYN_VARS: return V('d')
        if n in UNI_VARS: return V('u', None, n in POS_VARS)
        if n.startswith('u_'): return V('u')
        raise KeyError('var ' + n)
    if t == 'idx':
        b = e[1]; ix = ev(e[2], env)
        if b[0] == 'var' and b[1] == 'bGI': return env['GI%d' % int(ix.v)]
        base = ev(b, env)
        if base.k == 'c' and ix.k == 'c': return V('c', np.asarray(base.v)[int(ix.v)])
        return J(base, ix)
    if t == 'sw':
        b = ev(e[1], env)
        if b.k != 'c': return V(b.k, None, b.p)
        x = np.atleast_1d(b.v); r = np.array([x[SW[c]] for c in e[2]]); return V('c', r[0] if len(r) == 1 else r)
    if t == 'neg':
        b = ev(e[1], env); return V('c', -b.v) if b.k == 'c' else V(b.k, None, b.p)
    if t == 'not':
        b = ev(e[1], env); return V('c', np.float64(not b.v)) if b.k == 'c' else V(b.k, None, b.p)
    if t == '?':
        c = ev(e[1], env)
        if c.k == 'c': return ev(e[2] if c.v else e[3], env)
        a, b = ev(e[2], env), ev(e[3], env); return J(c, a, b)
    if t == 'bin':
        op = e[1]; a = ev(e[2], env); b = ev(e[3], env)
        if a.k == 'c' and b.k == 'c':
            A, B = np.asarray(a.v), np.asarray(b.v)
            if op in '+-*/' and A.ndim == 2 and B.ndim == 1 and op == '*': return V('c', A @ B)
            r = {'+': lambda: A + B, '-': lambda: A - B, '*': lambda: A * B, '/': lambda: A / B, '>': lambda: np.float64(A > B), '<': lambda: np.float64(A < B),
                 '>=': lambda: np.float64(A >= B), '<=': lambda: np.float64(A <= B), '==': lambda: np.float64(A == B), '!=': lambda: np.float64(A != B),
                 '&&': lambda: np.float64(bool(A) and bool(B)), '||': lambda: np.float64(bool(A) or bool(B))}[op]()
            return V('c', r)
        if op == '*':
            for x, y in ((a, b), (b, a)):
                if x.k == 'c' and np.ndim(x.v) == 0 and x.v == 0: return V('c', np.float64(0.0))   # 0·x (x hữu hạn)
        if op == '&&':
            for x in (a, b):
                if x.k == 'c' and not x.v: return V('c', np.float64(0.0))
        if op == '||':
            for x in (a, b):
                if x.k == 'c' and x.v: return V('c', np.float64(1.0))
        return J(a, b)
    if t == 'call':
        n, args = e[1], e[2]
        if n in DYN_FN: return V('d')
        if n == 'mix':
            f = ev(args[2], env)
            if f.k == 'c' and np.ndim(f.v) == 0:
                if f.v <= 0: return ev(args[0], env)
                if f.v >= 1: return ev(args[1], env)
        if n in MIXF:
            f = ev(args[0], env)
            if f.k == 'c' and f.v <= 0: return ev(args[1], env)
            if f.k == 'c' and f.v >= 1 and n == 'bMixMix':
                a = ev(args[1], env); b = ev(args[2], env)
                if a.k == 'c' and b.k == 'c': return V('c', np.concatenate([np.asarray(b.v)[:3], np.asarray(a.v)[3:]]))
                return J(a, b)
        vs = [ev(x, env) for x in args]
        if n.startswith(HEAVY) and not all(v.k == 'c' for v in vs):
            j = J(*vs); return V('d' if j.k == 'd' else 's', None, j.p)
        if all(v.k == 'c' for v in vs):
            try: return V('c', fold(n, [v.v for v in vs]))
            except Exception: return V('u')
        return J(*vs)
    raise ValueError(t)
DECL = re.compile(r'^\s*(float|vec2|vec3|vec4|int|bool|mat3) (p?t\d+) = (.*);\s*$')
GIA = re.compile(r'^\s*bGI\[(\d+)\] = (.*);\s*$')
VOR = re.compile(r'^\s*float (vor\d+)_d(?: = (bVoronoiEdge\(.*?\)))?;\s*vec3 \1_c(?: = vec3\(0\.0\))?, \1_p(?: = vec3\(0\.0\))?;(?:\s*(bVoronoi\w+)\((.*)\);)?\s*$')
def stmts(code):
    out = []
    for L in code.split('\n'):
        if not L.strip() or L.strip() in ('}',) or L.strip().startswith(('vec4 BLG_', 'vec4 BLFN', 'return')): 
            if L.strip().startswith('return'): out.append(('ret', L.strip()[7:-1].strip(), L))
            continue
        m = DECL.match(L)
        if m: out.append(('decl', m.group(1), m.group(2), m.group(3), L)); continue
        m = GIA.match(L)
        if m: out.append(('gi', int(m.group(1)), m.group(2), L)); continue
        m = VOR.match(L)
        if m:
            nm = m.group(1)
            if m.group(2): call = m.group(2)[len('bVoronoiEdge('):-1]; out.append(('vor', nm, 'edge', call, L))
            else:
                args = m.group(4); fn = m.group(3)
                # bỏ 3 tham số out cuối
                out.append(('vor', nm, fn, args, L))
            continue
        raise ValueError('stmt? ' + L)
    return out
def split_args(s):
    d = 0; cur = ''; out = []
    for ch in s:
        if ch == '(' : d += 1
        if ch == ')': d -= 1
        if ch == ',' and d == 0: out.append(cur); cur = ''; continue
        cur += ch
    out.append(cur); return [x.strip() for x in out]
TYPEN = {'float': 1, 'vec2': 2, 'vec3': 3, 'vec4': 4, 'int': 1, 'bool': 1, 'mat3': 9}
def refs(e, acc):
    if e[0] == 'var': acc.add(e[1])
    elif e[0] == 'idx' and e[1][0] == 'var' and e[1][1] == 'bGI': acc.add('GI%d' % int(e[2][1]))
    else:
        for x in e[1:]:
            if isinstance(x, tuple): refs(x, acc)
            elif isinstance(x, list):
                for y in x: refs(y, acc)
    return acc
def analyze(values, prelude, src):
    """values: list vec4 của graph; trả về danh sách câu lệnh có kind + frontier"""
    env = {}; types = {}
    for i, v in enumerate(values): env['GI%d' % i] = V('c', np.asarray(v, dtype=np.float64)); types['GI%d' % i] = 'vec4'
    S = stmts(prelude) + stmts(src)
    info = []
    for st in S:
        if st[0] == 'decl':
            e = parse(st[3]); v = ev(e, env)
            if v.k == 'c' and st[1].startswith('vec'):
                x = np.atleast_1d(np.asarray(v.v, dtype=np.float64)).ravel(); n = TYPEN[st[1]]
                v = V('c', np.full(n, x[0]) if len(x) == 1 else x[:n])
            env[st[2]] = v; types[st[2]] = st[1]; info.append((st, v.k, e, None))
        elif st[0] == 'gi':
            e = parse(st[2]); v = ev(e, env)
            if v.k == 'c':
                x = np.atleast_1d(np.asarray(v.v, dtype=np.float64)).ravel(); x = np.concatenate([x, np.zeros(4)])[:4] if len(x) > 1 else np.full(4, x[0]); v = V('c', x)
            env['GI%d' % st[1]] = v; info.append((st, v.k, e, None))
        elif st[0] == 'vor':
            nm = st[1]; args = split_args(st[3]); ins = args if st[2] == 'edge' else args[:-3]
            vs = [ev(parse(a), env) for a in ins]; jj = J(*vs); k = 'd' if jj.k == 'd' else 's'
            for suf, ty in (('_d', 'float'), ('_c', 'vec3'), ('_p', 'vec3')): env[nm + suf] = V(k, None, jj.p); types[nm + suf] = ty
            info.append((st, k, [parse(a) for a in ins], None))
        elif st[0] == 'ret':
            e = parse(st[1]); v = ev(e, env); info.append((st, v.k, e, None))
    # biến dùng bởi câu lệnh động (sống) → frontier = biến tĩnh được động dùng
    live = set(); front = []
    need = set()
    for st, k, e, _ in reversed(info):
        name = st[2] if st[0] == 'decl' else ('GI%d' % st[1] if st[0] == 'gi' else (st[1] if st[0] == 'vor' else '__ret'))
        names = [st[1] + s for s in ('_d', '_c', '_p')] if st[0] == 'vor' else [name]
        if st[0] == 'ret' or any(n in need for n in names):
            if k in ('d', 'u'):
                rs = set()
                if isinstance(e, list):
                    for x in e: refs(x, rs)
                else: refs(e, rs)
                for r in rs: need.add(r)
                live.update(names)
    # frontier: các biến (không hằng) mà câu lệnh động sống tham chiếu, và chúng không động
    kinds = {}
    for st, k, e, _ in info:
        if st[0] == 'decl': kinds[st[2]] = k
        elif st[0] == 'gi': kinds['GI%d' % st[1]] = k
        elif st[0] == 'vor':
            for s in ('_d', '_c', '_p'): kinds[st[1] + s] = k
    retk = info[-1][1]
    fr = sorted([n for n in need if kinds.get(n) == 's'], key=lambda n: (n[:2], int(re.sub(r'\D', '', n) or 0)))
    return dict(info=info, env=env, types=types, live=live, need=need, frontier=fr, kinds=kinds, retk=retk)
