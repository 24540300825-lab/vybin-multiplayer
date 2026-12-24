# Đọc <file>_RIG_LINK_REPORT.json (tools/photobooth/rig_link_report.py chạy trong Blender) → src/features/photobooth/face-rig.js
# dịch: driver Blink của shape key, Damped Track mắt (LazyRig EyeAim/EyeGain), trọng số chân mày (Armature modifier thứ hai, LazyRig BrowRig)
import json, sys, re, numpy as np
R = json.load(open(sys.argv[1])); out = sys.argv[2]
O = {o['name']: o for o in R['objects']}
san = lambda n: re.sub(r'[\[\]\.:\/]', '', re.sub(r'\s', '_', n))   # = THREE.PropertyBinding.sanitizeNodeName
# 1) driver shape key: value = p0 + clamp(<ctrl>.LOC_X local, 0, 1)
drivers = []
for d in R['shape_key_drivers']:
    vx = [v for v in d['variables'] if v['type'] == 'TRANSFORMS']
    if not vx: continue
    t = vx[0]['targets'][0]
    drivers.append({'meshes': [san(u) for u in d['users']], 'key': d['shape_key'], 'board': san(t['id']), 'ctrl': t['bone_target'],
                    'axis': {'LOC_X': 0, 'LOC_Y': 1, 'LOC_Z': 2}.get(t['transform_type'], 0), 'expr': d['expression']})
# 2) mắt: Damped Track (-Y Blender = +Z glTF) tới EyeAim_<eye>; EyeAim nằm trên tia mắt→EyeTarget, cách 'dist'; khoảng cách 2 điểm aim = gain × khoảng cách 2 mắt
P = lambda n: np.array(O[n]['matrix_world'])[:3, 3]
eyes = []
for o in R['objects']:
    for c in o['constraints']:
        if c.get('type') == 'DAMPED_TRACK' and c.get('target', '') and 'EyeAim' in c['target']:
            eyes.append((o['name'], c['target'], c.get('track_axis')))
groups = {}
for e, aim, ax in eyes:
    a = O[aim]; rig = a['custom_props'].get('lazyrig_rig')
    groups.setdefault(rig, []).append((e, aim, ax))
EYES = []
for rig, lst in groups.items():
    tgt = next(o['name'] for o in R['objects'] if o['custom_props'].get('lazyrig_role') == 'eye_target' and o['custom_props'].get('lazyrig_rig') == rig)
    em = np.mean([P(e) for e, _, _ in lst], 0); am = np.mean([P(a) for _, a, _ in lst], 0)
    es = np.linalg.norm(P(lst[0][0]) - P(lst[1][0])) if len(lst) > 1 else 1; as_ = np.linalg.norm(P(lst[0][1]) - P(lst[1][1])) if len(lst) > 1 else 1
    EYES.append({'eyes': [san(e) for e, _, _ in lst], 'target': san(tgt), 'dist': float(np.linalg.norm(am - em)), 'gain': float(as_ / es), 'axis': lst[0][2]})
# 3) chân mày: trọng số các xương LZB của armature phụ (thứ tự đỉnh Blender)
BROWS = {}
for o in R['objects']:
    sw = o.get('secondary_weights')
    if not sw or not o['name'].startswith('Retopo_DATA'): continue
    n = o['vertex_count']; per = [[] for _ in range(n)]
    for g, lst in sw.items():
        for i, w in lst: per[i].append([g, w])
    BROWS[san(o['name'])] = {'rig': san(o['secondary_armatures'][0]), 'n': n, 'w': per}
js = ('// Tự sinh từ RIG_LINK_REPORT (tools/photobooth/face_rig_from_report.py) — driver, constraint, trọng số chân mày của Blender. Không sửa tay.\n'
      'export const BLINK_DRIVERS = ' + json.dumps(drivers) + ';\nexport const EYE_AIMS = ' + json.dumps(EYES) + ';\nexport const BROW_WEIGHTS = ' + json.dumps(BROWS) + ';\n')
open(out, 'w').write(js); print(len(drivers), 'drivers', EYES, list(BROWS))
