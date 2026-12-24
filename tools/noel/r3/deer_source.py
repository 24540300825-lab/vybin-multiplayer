# R3-04: dựng lại santa-deer.glb từ file gốc của chủ dự án (Deer_BakeFur.blend). KHÔNG sửa file gốc, không đụng lưới / xương / trọng số của GLB đang dùng.
#   python3 -I tools/noel/r3/deer_source.py <Deer_BakeFur.blend> <santa-deer.glb cũ> <thư mục ra>
# 1) mắt: đặt đúng vị trí ở tư thế gốc (biến đổi cứng khớp theo UV, lần xuất trước lấy nhầm vị trí của khung 1) · 2) mặt nạ lông "Plane Layer" → deer-fur.webp · 3) thêm clip "Reindeer_Rest_To_Run"
import bpy, json, struct, sys, os, numpy as np
src, old, out = sys.argv[-3:]; os.makedirs(out, exist_ok=True)
CT = {'VEC3': 3, 'VEC2': 2, 'SCALAR': 1, 'VEC4': 4, 'MAT4': 16}; DT = {5126: np.float32, 5123: np.uint16, 5121: np.uint8, 5125: np.uint32}
def load(p):
    b = open(p, 'rb').read(); n = struct.unpack('<I', b[12:16])[0]; return json.loads(b[20:20 + n]), bytearray(b[28 + n:])
def acc(j, B, i):
    a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); c = CT[a['type']]; assert 'byteStride' not in v or v['byteStride'] == c * DT[a['componentType']]().itemsize
    return o, np.frombuffer(bytes(B), DT[a['componentType']], a['count'] * c, o).reshape(-1, c).copy()
j, B = load(old); meshes = {m['name']: m['primitives'][0] for m in j['meshes']}
bpy.ops.wm.open_mainfile(filepath=src, load_ui=False); sc = bpy.context.scene; rig = bpy.data.objects['rig.001']
# ---- mắt
rig.data.pose_position = 'REST'; sc.frame_set(1); bpy.context.view_layer.update(); dg = bpy.context.evaluated_depsgraph_get()
for s, g in (('Sphere', 'Sphere'), ('Sphere.001', 'Sphere.002')):
    e = bpy.data.objects[s].evaluated_get(dg); me = e.to_mesh(); M = e.matrix_world; P = np.array([M @ v.co for v in me.vertices]); P = np.c_[P[:, 0], P[:, 2], -P[:, 1]]; uv = me.uv_layers.active.data; d = {}
    for l in me.loops: d.setdefault((round(uv[l.index].uv.x, 4), round(1 - uv[l.index].uv.y, 4)), set()).add(l.vertex_index)
    at = meshes[g]['attributes']; oP, Q = acc(j, B, at['POSITION']); oN, N = acc(j, B, at['NORMAL']); _, U = acc(j, B, at['TEXCOORD_0']); A = []; C = []
    for q, u in zip(Q, U):
        k = d.get((round(float(u[0]), 4), round(float(u[1]), 4)))
        if k and len(k) == 1: A.append(q); C.append(P[next(iter(k))])
    A = np.array(A, float); C = np.array(C, float); ca, cc = A.mean(0), C.mean(0); W, S, V = np.linalg.svd((A - ca).T @ (C - cc)); D = np.diag([1, 1, np.sign(np.linalg.det(V.T @ W.T))]); R = V.T @ D @ W.T; t = cc - R @ ca
    err = np.abs((R @ A.T).T + t - C).max(); assert err < 1e-4 and len(A) > 80, (err, len(A)); Q2 = ((R @ Q.T).T + t).astype(np.float32); N2 = (R @ N.T).T.astype(np.float32); B[oP:oP + Q2.nbytes] = Q2.tobytes(); B[oN:oN + N2.nbytes] = N2.tobytes(); a = j['accessors'][at['POSITION']]; a['min'] = Q2.min(0).tolist(); a['max'] = Q2.max(0).tolist(); print('mắt', g, 'dời', np.round(cc - ca, 4), 'sai số', err); e.to_mesh_clear()
rig.data.pose_position = 'POSE'
# ---- mặt nạ lông
im = bpy.data.images['Plane Layer']; w, h = im.size; px = np.empty(w * h * 4, np.float32); im.pixels.foreach_get(px); px = (px.reshape(h, w, 4)[::-1, :, 0].clip(0, 1) * 255 + .5).astype(np.uint8); px.tofile(os.path.join(out, 'fur.gray')); print('lông', w, h)
# bản trong bộ nhớ: bỏ mọi thứ không cần cho xương (Scatter5, thẻ lông…) để bước lấy mẫu từng khung chạy nhanh; KHÔNG lưu lại file gốc
keep = {'rig.001', 'char_grp.001', 'Retopo_mesh_node.001'}
for o in list(bpy.data.objects):
    if o.name not in keep: bpy.data.objects.remove(o, do_unlink=True)
for md in list(bpy.data.objects['Retopo_mesh_node.001'].modifiers):
    if md.type != 'ARMATURE': bpy.data.objects['Retopo_mesh_node.001'].modifiers.remove(md)
for c in bpy.data.objects['Retopo_mesh_node.001'].data.materials[:]: pass
bpy.data.objects['Retopo_mesh_node.001'].data.materials.clear()
# ---- clip khởi động: xuất tạm cả hai clip bằng đúng cách cũ rồi chép đường cong vào GLB đang dùng (khớp theo tên xương)
def exp(name, path):
    act = bpy.data.actions[name]; ad = rig.animation_data
    ad.use_tweak_mode = False
    for t in ad.nla_tracks: t.mute = True; t.is_solo = False
    ad.action = act
    try: ad.action_slot = act.slots[0]
    except Exception: pass
    sc.frame_start, sc.frame_end = int(act.frame_range[0]), int(act.frame_range[1])
    bpy.context.view_layer.update()
    for o in bpy.data.objects:
        if o.name in bpy.context.view_layer.objects: o.select_set(False)
    for o in (rig, bpy.data.objects['Retopo_mesh_node.001']): o.hide_set(False); o.hide_viewport = False; o.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, export_apply=True, export_def_bones=True, export_animations=True, export_animation_mode='ACTIVE_ACTIONS', export_force_sampling=True, export_frame_range=True, export_yup=True)
names = {n.get('name'): i for i, n in enumerate(j['nodes'])}
def chans(jj, BB, an):
    r = {}
    for c in an['channels']: s = an['samplers'][c['sampler']]; r[(jj['nodes'][c['target']['node']]['name'], c['target']['path'])] = (acc(jj, BB, s['input'])[1], acc(jj, BB, s['output'])[1], s.get('interpolation', 'LINEAR'))
    return r
exp('Reindeer_Run_Gallop_v2.001', '/tmp/_gal.glb'); g1 = chans(*load('/tmp/_gal.glb'), load('/tmp/_gal.glb')[0]['animations'][0]); g0 = chans(j, B, j['animations'][0]); dif = max(np.abs(np.abs(g1[k][1]) - np.abs(g0[k][1])).max() if g1[k][1].shape == g0[k][1].shape else 9 for k in g0 if k in g1); print('đối chiếu clip phi cũ / file gốc: lệch lớn nhất', dif, '· kênh', len(g0), len(g1), 'thiếu', [k for k in g0 if k not in g1][:5])
exp('Reindeer_Rest_To_Run', '/tmp/_run.glb'); jr, BR = load('/tmp/_run.glb'); cr = chans(jr, BR, jr['animations'][0])
# GLB đang dùng có head.x là CON của c_head.x (c_head.x mang chuyển động, head.x đứng yên); bản xuất mới gộp cả vào head.x → chép kênh đầu sang c_head.x
g = lambda pa: max(np.abs(np.abs(g1[('head.x', pa)][1]) - np.abs(g0[('c_head.x', pa)][1])).max(), 0)
print('đầu: clip phi, head.x (mới) so với c_head.x (cũ) lệch', g('translation'), g('rotation')); assert g('translation') < 2e-3 and g('rotation') < 2e-2
for pa in ('translation', 'rotation', 'scale'):
    if ('head.x', pa) in cr: cr[('c_head.x', pa)] = cr[('head.x', pa)]; T, V, ip = cr[('head.x', pa)]; cr[('head.x', pa)] = (T[:1], np.array([[0, 0, 0, 1] if pa == 'rotation' else [1, 1, 1] if pa == 'scale' else [0, 0, 0]], np.float32), ip)
an = {'name': 'Rest_To_Run', 'channels': [], 'samplers': []}; tcache = {}
def add(arr, typ, mm=False):
    while len(B) % 4: B.append(0)
    o = len(B); B.extend(arr.astype(np.float32).tobytes()); j['bufferViews'].append({'buffer': 0, 'byteOffset': o, 'byteLength': arr.size * 4}); a = {'bufferView': len(j['bufferViews']) - 1, 'componentType': 5126, 'count': len(arr), 'type': typ}
    if mm: a['min'] = [float(arr.min())]; a['max'] = [float(arr.max())]
    j['accessors'].append(a); return len(j['accessors']) - 1
miss = []
for (nm, pa), (T, V, ip) in cr.items():
    if nm not in names: miss.append(nm); continue
    if pa == 'scale' and np.abs(V - 1).max() < 1e-4: continue
    if np.abs(V - V[0]).max() < 1e-6: T, V = T[:1], V[:1]
    k = T.tobytes()
    if k not in tcache: tcache[k] = add(T, 'SCALAR', True)
    an['samplers'].append({'input': tcache[k], 'output': add(V, 'VEC4' if pa == 'rotation' else 'VEC3'), 'interpolation': ip}); an['channels'].append({'sampler': len(an['samplers']) - 1, 'target': {'node': names[nm], 'path': pa}})
j['animations'] = j['animations'][:1] + [an]; print('clip khởi động', len(an['channels']), 'kênh, dài', max(T.max() for T, _, _ in cr.values()), 's; xương không có trong GLB:', sorted(set(miss))[:6])
while len(B) % 4: B.append(0)
j['buffers'][0]['byteLength'] = len(B); js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * (-len(js) % 4); bb = b'glTF' + struct.pack('<III', 2, 28 + len(js) + len(B), len(js)) + b'JSON' + js + struct.pack('<I', len(B)) + b'BIN\0' + bytes(B); open(os.path.join(out, 'santa-deer.glb'), 'wb').write(bb); print('GLB', len(bb))
