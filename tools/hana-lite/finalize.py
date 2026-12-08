# Ghép kết quả nướng → module JS (GLSL runtime từng vật liệu + bảng dựng lại PCA) + ảnh webp
# python3 finalize.py spec.json outdir/ dest_assets_dir/ dest_module.js prefix [--q=lossless|90]
import json, sys, os, re
import numpy as np, cv2
sys.path.insert(0, '/home/claude/bake')
from codegen import f6
from glslsplit import TYPEN
spec_p, bdir, adir, mod_p, prefix = sys.argv[1:6]
opt = {a.split('=')[0][2:]: a.split('=')[1] for a in sys.argv[6:] if a.startswith('--')}
Q = opt.get('q', 'lossless')
spec = json.load(open(spec_p)); res = {}; BD = bdir.split(',')
for b_ in BD:
    for k, v in json.load(open(os.path.join(b_, 'bake_result.json'))).items():
        if v: res[k] = v
def find_png(name):
    for b_ in BD:
        f = os.path.join(b_, name)
        if os.path.exists(f): return f
    raise FileNotFoundError(name)
os.makedirs(os.path.join(adir, os.path.dirname(prefix)), exist_ok=True)
out = {}; total = 0; HASHES = {}; JOINTF = {}
def recon(set_, r, F, tex_names):
    """GLSL: đọc K thành phần từ texture, dựng lại từng kênh frontier"""
    off = r.get('off', 0); nm = r.get('nm', r['n'])
    n = r['n']; lo = np.array([0.0 if x is None else x for x in r['lo']], float); hi = np.array([0.0 if x is None else x for x in r['hi']], float); live = r['live']; K = r['K']
    lines = []; uv = 'vBk' if set_ == 'pos' else 'vUv0'
    for t, tn in enumerate(tex_names): lines.append(f'  vec3 {set_}T{t} = texture( {tn}, {uv} ).rgb;')
    T = [f'{set_}T{k // 3}.{"xyz"[k % 3]}' for k in range(K)]
    vals = []
    for c in range(off, off + nm):
        if c not in live or K == 0:
            vals.append(f6(lo[c] if np.isfinite(lo[c]) else 0.0)); continue
        a = live.index(c); rng = max(hi[c] - lo[c], 1e-6)
        A = lo[c] + rng * (r['mean'][a] + sum(r['basis'][k][a] * r['ylo'][k] for k in range(K)))
        terms = [f6(A)]
        for k in range(K):
            B = rng * r['basis'][k][a] * (r['yhi'][k] - r['ylo'][k])
            if abs(B) > 1e-7 * max(rng, 1e-6): terms.append(f'{f6(B)}*{T[k]}')
        vals.append('+'.join(terms).replace('+-', '-'))
    o = 0
    for name, ty in F:
        c = TYPEN[ty]; ex = vals[o:o + c]; o += c
        if name.startswith('GI'): lines.append(f'  bGI[{name[2:]}] = vec4({",".join(ex)});')
        elif c == 1: lines.append(f'  {ty} {name} = {ex[0]};')
        else: lines.append(f'  {ty} {name} = {ty}({",".join(ex)});')
    assert o == nm, (o, nm)
    return lines
for h, d in spec.items():
    r = res.get(h)
    if not r or (not r.get('pos') and not r.get('uv')): continue
    files = {'pos': [], 'uv': []}; samplers = []; pre = []; VER = []
    for set_ in ('pos', 'uv'):
        rr = r.get(set_)
        if not rr: continue
        names = []
        base = rr.get('joint') or h
        for t in range((rr['K'] + 2) // 3):
            src = find_png(f'{base}__{set_}{t}.png'); im = cv2.imread(src, cv2.IMREAD_COLOR)
            fn = f'{prefix}{base}__{set_}{t}.webp'
            prm = [cv2.IMWRITE_WEBP_QUALITY, 101 if Q == 'lossless' else int(Q)]
            if fn not in JOINTF:
                cv2.imwrite(os.path.join(adir, fn), im, prm)
                # ảnh trùng nội dung (vd vân sợi tóc theo UV của nhiều vật liệu tóc Vy) → dùng chung 1 file
                import hashlib; hsh = hashlib.md5(open(os.path.join(adir, fn), 'rb').read()).hexdigest()
                if hsh in HASHES: os.remove(os.path.join(adir, fn)); JOINTF[fn] = HASHES[hsh]; fn = HASHES[hsh]
                else:
                    fh = fn[:-5] + '.' + hsh[:8] + '.webp'; os.rename(os.path.join(adir, fn), os.path.join(adir, fh))   # tên có hash → cache-bust
                    HASHES[hsh] = fh; JOINTF[fn] = fh; fn = fh; total += os.path.getsize(os.path.join(adir, fn))
            else: fn = JOINTF[fn]
            files[set_].append(fn); nm = f'uBk{set_[0].upper()}{t}'; names.append(nm); samplers.append(nm)
        F = d['run']['posF'] if set_ == 'pos' else d['run']['uvF']
        if opt.get('verify') and h in opt['verify'].split(','):
            n_ = rr['n'] if not rr.get('joint') else rr['nm']; fnb = d['bake_' + set_].replace('BAKE_FN', 'BAKE_' + set_.upper()).replace('BAKE_N', str(n_))
            VER.append(fnb); pre.append(f'  float F{set_}[{n_}]; for (int i = 0; i < {n_}; i++) F{set_}[i] = 0.0; BAKE_{set_.upper()}( F{set_} );')
            o = 0
            for name, ty in F:
                c = TYPEN[ty]; ex = [f'F{set_}[{o + j}]' for j in range(c)]; o += c
                if name.startswith('GI'): pre.append(f'  bGI[{name[2:]}] = vec4({",".join(ex)});')
                elif c == 1: pre.append(f'  {ty} {name} = {ex[0]};')
                else: pre.append(f'  {ty} {name} = {ty}({",".join(ex)});')
        else: pre += recon(set_, rr, F, names)
    # bGI: bỏ mảng cục bộ (khởi tạo 100+ vec4 mỗi pixel, chỉ số động → bộ nhớ scratch) → biến riêng / hằng cho đúng ô được dùng
    body = '\n'.join(pre) + '\n' + d['run']['body'] + '\n  return ' + d['run']['ret'] + ';'
    gi_vals = re.findall(r'vec4\([^()]*\)', d['run']['gi'][d['run']['gi'].index('](') + 2:]) if d['run']['gi'] else []
    assigned = set(int(k) for k in re.findall(r'bGI\[(\d+)\]\s*=(?!=)', body))
    used = sorted(set(int(k) for k in re.findall(r'bGI\[(\d+)\]', body)))
    decl = []
    for k in used:
        if k in assigned: decl.append(f'  vec4 bGI_{k} = {gi_vals[k]};')
        else: decl.append(f'  const vec4 bGI_{k} = {gi_vals[k]};')
    body = re.sub(r'bGI\[(\d+)\]', r'bGI_\1', body)
    fn = '\n'.join(VER) + '\nvec4 BLG_LITE() {\n' + '\n'.join(decl) + '\n' + body + '\n}'
    out[h] = {'fn': fn, 'samplers': samplers, 'files': files, 'images': d['images']}
js = '// SINH TỰ ĐỘNG bởi tools/hana-bake (finalize.py) — HANA graph đã nướng: phần tĩnh ở texture, phần động (ánh sáng/góc nhìn) giữ nguyên\nexport const LITE = ' + json.dumps(out, separators=(',', ':')) + ';\n'
open(mod_p, 'w').write(js)
print('materials', len(out), 'module', len(js), 'textures', total)
