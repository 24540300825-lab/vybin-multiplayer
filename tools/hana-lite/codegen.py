# Sinh GLSL cho nướng HANA:
#   bake: phần TĨNH của graph (chỉ phụ thuộc toạ độ Object rest / UV / hằng) → ghi các giá trị "frontier" ra texture
#   runtime: phần ĐỘNG (ánh sáng, góc nhìn, AO, bóng đổ…) giữ nguyên văn, frontier đọc lại từ texture → cùng kết quả graph, nhẹ hơn nhiều
import json, re, sys
import numpy as np
sys.path.insert(0, '/home/claude/bake')
from glslsplit import analyze, refs, TYPEN, parse

def f6(x):
    x = float(x)
    if not np.isfinite(x): x = 0.0
    s = repr(x) if abs(x) >= 1e-4 or x == 0 else '%.9e' % x
    if 'e' not in s and '.' not in s: s += '.0'
    return s
def lit(ty, v):
    v = np.atleast_1d(np.asarray(v, dtype=np.float64)).ravel()
    if ty == 'float': return f6(v[0])
    if ty == 'int': return str(int(round(v[0])))
    if ty == 'bool': return 'true' if v[0] else 'false'
    n = TYPEN[ty]
    if len(v) == 1: v = np.full(n, v[0])
    return ty + '(' + ','.join(f6(x) for x in v[:n]) + ')'

def stmt_names(st):
    if st[0] == 'decl': return [st[2]]
    if st[0] == 'gi': return ['GI%d' % st[1]]
    if st[0] == 'vor': return [st[1] + s for s in ('_d', '_c', '_p')]
    return ['__ret']
def stmt_refs(st, e):
    rs = set()
    if isinstance(e, list):
        for x in e: refs(x, rs)
    else: refs(e, rs)
    return rs

def gen(values, prelude, src, zero=()):
    vals = [([0, 0, 0, 0] if i in zero else v) for i, v in enumerate(values)]
    prelude = re.sub(r'\bt(\d+)\b', r'pt\1', prelude or '')
    r = analyze(vals, prelude, src)
    env, info, kinds, types = r['env'], r['info'], r['kinds'], r['types']
    N = len(values)
    byname = {}
    for idx, (st, k, e, _) in enumerate(info):
        for n in stmt_names(st): byname[n] = idx
    fr = r['frontier']
    uvF = [n for n in fr if not env[n].p]; posF = [n for n in fr if env[n].p]
    def ty(n): return 'vec4' if n.startswith('GI') else types[n]
    # hằng GI cuối cùng
    cgi = []
    for i in range(N):
        v = env.get('GI%d' % i)
        cgi.append(np.concatenate([np.atleast_1d(v.v).ravel(), np.zeros(4)])[:4] if v is not None and v.k == 'c' else np.asarray(vals[i], dtype=np.float64))
    gi_decl = ('vec4 bGI[%d] = vec4[%d](%s);' % (N, N, ','.join(lit('vec4', x) for x in cgi))) if N else ''

    def emit(needed_idx, front_set=()):
        out = []
        for idx in sorted(needed_idx):
            st, k, e, _ = info[idx]
            if st[0] == 'decl':
                if st[2] in front_set: continue
                if k == 'c': out.append('  %s %s = %s;' % (st[1], st[2], lit(st[1], env[st[2]].v)))
                else: out.append(st[-1].rstrip())
            elif st[0] == 'gi':
                if k == 'c' or 'GI%d' % st[1] in front_set: continue
                out.append(st[-1].rstrip())
            elif st[0] == 'vor': out.append(st[-1].rstrip())
        return out
    def closure(targets, stop=()):
        need = set(); stack = list(targets)
        while stack:
            n = stack.pop()
            if n not in byname or n in stop: continue
            idx = byname[n]
            if idx in need: continue
            need.add(idx)
            st, k, e, _ = info[idx]
            if k == 'c' and st[0] != 'vor': continue
            for x in stmt_refs(st, e): stack.append(x)
        return need
    # ---- bake (2 tập: uv / pos)
    def bake_src(F):
        need = closure(F)
        body = emit(need)
        outs = []
        o = 0
        for n in F:
            t = ty(n); c = TYPEN[t]
            ex = n if not n.startswith('GI') else 'bGI[%s]' % n[2:]
            if c == 1: outs.append('  F[%d] = float(%s);' % (o, ex))
            else:
                for j in range(c): outs.append('  F[%d] = %s[%d];' % (o + j, ex, j))
            o += c
        return o, 'void BAKE_FN( inout float F[ BAKE_N ] ) {\n  ' + gi_decl + '\n' + '\n'.join(body) + '\n' + '\n'.join(outs) + '\n}'
    nu, bake_uv = bake_src(uvF) if uvF else (0, '')
    np_, bake_pos = bake_src(posF) if posF else (0, '')
    # ---- runtime: các câu lệnh động / u sống + hằng được tham chiếu; frontier = biến đọc từ texture
    live_idx = set()
    for idx, (st, k, e, _) in enumerate(info):
        if st[0] == 'ret': continue
        if any(n in r['live'] for n in stmt_names(st)) and k in ('d', 'u'): live_idx.add(idx)
    ret_st = [x for x in info if x[0][0] == 'ret'][0]
    # thêm hằng / u được tham chiếu (đệ quy, dừng tại frontier)
    fset = set(fr); need = set(live_idx)
    stack = []
    for idx in list(live_idx) + [len(info) - 1]:
        st, k, e, _ = info[idx]; stack += list(stmt_refs(st, e))
    while stack:
        n = stack.pop()
        if n in fset or n not in byname: continue
        idx = byname[n]
        if idx in need: continue
        need.add(idx); st, k, e, _ = info[idx]
        if k != 'c' or st[0] == 'vor': stack += list(stmt_refs(st, e))
    body = emit(need, fset)
    ret = ret_st[0][1]
    run = dict(body='\n'.join(body), ret=ret, gi=gi_decl,
               uvF=[(n, ty(n)) for n in uvF], posF=[(n, ty(n)) for n in posF])
    return dict(nuv=nu, npos=np_, bake_uv=bake_uv, bake_pos=bake_pos, run=run, frontier=fr)

if __name__ == '__main__':
    s = open('/home/claude/24540300825-lab/vybin-multiplayer/src/features/photobooth/npr-graphs.js').read()
    i = s.index('export const BL_MATS')
    M = json.loads(s[i + len('export const BL_MATS = '):].rstrip().rstrip(';'))
    G = json.loads(s[s.index('{', s.index('BL_GROUPS')):i].rstrip().rstrip(';'))
    ZERO = {'G0': [70, 83], 'G2': [70, 83]}
    over = json.loads(sys.argv[2]) if len(sys.argv) > 2 else {}
    out = {}
    # giấy cuộn intro (Paper_Mat, graph inline): chỉ nhánh giấy mặt sau như studio.js (bỏ trộn video / trong suốt)
    if 'Paper_Mat' in M:
        d = M['Paper_Mat']; s_ = d['inline']
        m1 = re.search(r'vec4 (t\d+) = mix\(t\d+,(t\d+),clamp\(bBack,0\.0,1\.0\)\);', s_); r_ = m1.group(2)
        m2 = re.search('vec4 ' + r_ + r' = mix\(vec4\(0\.0\),(t\d+),', s_)
        if m2: r_ = m2.group(1)
        s_ = re.sub(r'return t\d+;\s*}\s*$', 'return vec4(' + r_ + '.rgb, 1.0);\n}', s_)
        M['Paper_Mat'] = {'inline_src': s_, 'images': d['images'], 'values': [], 'group': '__inline'}
        G['__inline'] = {'src': s_}
    for k, d in M.items():
        if not d.get('group'): continue
        vals = [list(v) for v in d['values']]
        for idx, v in (over.get(k) or {}).items(): vals[int(idx)] = v
        gg = gen(vals, d.get('prelude', ''), G[d['group']]['src'], ZERO.get(d['group'], ()))
        gg['images'] = d['images']; gg['group'] = d['group']
        out[k] = gg
        print(f"{k:18s} uv={gg['nuv']:2d} pos={gg['npos']:2d} runtime lines={gg['run']['body'].count(chr(10))+1}")
    json.dump(out, open(sys.argv[1], 'w'))
