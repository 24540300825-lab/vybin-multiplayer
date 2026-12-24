# Xuất xe Santa + 1 con tuần lộc (gallop) từ Santa_Master_Steady_Tow.blend ra GLB cho game.
#   python3 -I tools/xmas/export_sleigh.py <Santa_Master_Steady_Tow.blend> <out_dir>
# Ra: santa-sleigh.glb (xe, tĩnh) · santa-deer.glb (1 tuần lộc có xương + clip GALLOP 15 khung @24fps) · santa-layout.json (vị trí tương đối).
# Vật liệu HANA → Principled đơn giản (màu Mid / ảnh vẽ tay có sẵn). File gốc không bị lưu đè.
import bpy, sys, os, json, mathutils
src, out = sys.argv[-2], sys.argv[-1]
os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=src, load_ui=False)
sc = bpy.context.scene; O = bpy.data.objects
sc.frame_set(1)
dg = bpy.context.evaluated_depsgraph_get()

# ---------------- vật liệu: HANA → Principled
def simplify(m):
    if not m or not m.node_tree: return
    nt = m.node_tree; img = None; col = None
    for n in nt.nodes:
        if n.type == 'TEX_IMAGE' and n.image and (n.image.has_data or n.image.packed_file): img = n.image
        if n.type == 'GROUP':
            for i in n.inputs:
                if i.name == 'Mid Color' and i.type == 'RGBA': col = tuple(i.default_value)
        if n.type == 'BSDF_PRINCIPLED' and col is None and not n.inputs['Base Color'].is_linked:
            col = tuple(n.inputs['Base Color'].default_value)
    if col is None: col = tuple(m.diffuse_color)
    if img is not None and col is not None and min(col[:3]) < 0.95: img = None   # ảnh chỉ là mặt nạ (lông) → giữ màu Mid; ảnh màu thật (mắt) đi với Mid trắng
    for n in list(nt.nodes):
        if not (n.type == 'TEX_IMAGE' and n.image is img): nt.nodes.remove(n)
    bs = nt.nodes.new('ShaderNodeBsdfPrincipled'); bs.inputs['Base Color'].default_value = col
    bs.inputs['Roughness'].default_value = 0.8
    if 'Metallic' in bs.inputs: bs.inputs['Metallic'].default_value = 0.0
    o = nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(bs.outputs[0], o.inputs[0])
    if img:
        t = [n for n in nt.nodes if n.type == 'TEX_IMAGE'][0]; nt.links.new(t.outputs['Color'], bs.inputs['Base Color'])
for m in bpy.data.materials: simplify(m)

# ---------------- khung xe: gốc = giữa xe, đáy càng trượt
car = [o for o in bpy.data.collections['car'].all_objects if o.type == 'MESH']
cs = [o.evaluated_get(dg).matrix_world @ mathutils.Vector(c) for o in car for c in o.evaluated_get(dg).bound_box]
mn = [min(c[i] for c in cs) for i in range(3)]; mx = [max(c[i] for c in cs) for i in range(3)]
ORG = mathutils.Vector(((mn[0] + mx[0]) / 2, (mn[1] + mx[1]) / 2, mn[2]))
T = mathutils.Matrix.Translation(-ORG)
coll = bpy.data.collections.new('EXPORT_SLEIGH'); sc.collection.children.link(coll)
parts = car + [O[n] for n in ('SANTA | Rod hardware L', 'SANTA | Rod hardware R')]
new = []
for o in parts:
    e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, preserve_all_data_layers=False, depsgraph=dg)
    me.transform(T @ e.matrix_world)
    ob = bpy.data.objects.new('S_' + o.name, me); coll.objects.link(ob); new.append(ob)
def desel():
    for o in bpy.context.view_layer.objects: o.select_set(False)
desel()
for ob in new: ob.select_set(True)
with bpy.context.temp_override(active_object=new[0], selected_editable_objects=new, selected_objects=new):
    bpy.ops.object.join()
sl = new[0]; sl.name = 'SLEIGH'
# điểm móc dây ở xe (hitch) → empty con của xe
hitch = {}
for s in 'LR':
    p = T @ O['SANTA | Sleigh hitch ' + s].matrix_world.to_translation(); hitch[s] = list(p)
    e = bpy.data.objects.new('HITCH_' + s, None); e.location = p; coll.objects.link(e); e.parent = sl
desel(); sl.select_set(True)
for c in sl.children: c.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'santa-sleigh.glb'), use_selection=True, export_apply=True, export_animations=False,
                          export_yup=True, export_extras=False, export_cameras=False, export_lights=False)
print('sleigh bbox', [round(v, 3) for v in mn], [round(v, 3) for v in mx], 'org', tuple(round(v, 3) for v in ORG))

# ---------------- tuần lộc L: gốc = 'Deer offset L' ở khung 1
rig = O['rig.001']; dL = O['SANTA | Deer offset L'].matrix_world.copy(); dR = O['SANTA | Deer offset R'].matrix_world.copy()
collar = {s: list(T @ O['SANTA | Collar swivel ' + s].matrix_world.to_translation()) for s in 'LR'}
collar_local = list(dL.inverted() @ O['SANTA | Collar swivel L'].matrix_world.to_translation())
gallop = bpy.data.actions['Reindeer_Run_Gallop_v2.001']
ad = rig.animation_data
for t in ad.nla_tracks: t.mute = True
ad.action = gallop
try: ad.action_slot = gallop.slots[0]
except Exception: pass
# đặt gốc tuần lộc về 0: cắt chuỗi cha (Formation → Deer solve …) bằng cách gỡ cha của char_grp, rồi dời về gốc
grp = O['char_grp.001']; mw = grp.matrix_world.copy(); grp.parent = None; grp.matrix_world = dL.inverted() @ mw
# mắt (dính xương c_head.x không deform) → skin cứng vào head.x
for n in ('Sphere', 'Sphere.001'):
    o = O[n]; m = o.matrix_world.copy()
    for c in list(o.constraints): o.constraints.remove(c)
    o.parent = rig; o.parent_type = 'OBJECT'; o.matrix_world = m
    vg = o.vertex_groups.new(name='head.x'); vg.add(list(range(len(o.data.vertices))), 1.0, 'REPLACE')
    if not any(md.type == 'ARMATURE' for md in o.modifiers):
        md = o.modifiers.new('rig', 'ARMATURE'); md.object = rig
        o.modifiers.move(len(o.modifiers) - 1, 0)
deer_meshes = [o for o in bpy.data.collections['Collection.001'].objects] + [O['FUR.118'], O['FUR.001.7']]
# dây cương tĩnh gắn trên thân (tương đối Deer offset)
harn = []
for n in ('SANTA | Leather girth L', 'SANTA | Keeper mount L', 'SANTA | Flank hardware L', 'SANTA | Collar hardware L'):
    o = O[n]; e = o.evaluated_get(dg); me = bpy.data.meshes.new_from_object(e, depsgraph=dg); me.transform(dL.inverted() @ e.matrix_world)
    ob = bpy.data.objects.new('H_' + n.split('| ')[1], me); sc.collection.objects.link(ob)
    # gắn cứng vào spine_02.x để lắc theo thân
    vg = ob.vertex_groups.new(name='spine_02.x'); vg.add(list(range(len(me.vertices))), 1.0, 'REPLACE')
    ob.parent = rig; md = ob.modifiers.new('rig', 'ARMATURE'); md.object = rig; harn.append(ob)
sc.frame_set(1)
cm = bpy.data.objects.new('COLLAR', None); sc.collection.objects.link(cm)
cm.parent = rig; cm.parent_type = 'BONE'; cm.parent_bone = 'neck.x'
cm.matrix_world = mathutils.Matrix.Translation(collar_local)
desel()
for o in [rig] + deer_meshes:
    if o.name not in bpy.context.view_layer.objects: sc.collection.objects.link(o)
    o.hide_set(False); o.hide_viewport = False
for o in [rig] + deer_meshes + harn + [cm]: o.select_set(True)
bpy.context.view_layer.objects.active = rig
sc.frame_start, sc.frame_end = 1, 16
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'santa-deer.glb'), use_selection=True, export_apply=True, export_def_bones=True,
                          export_animations=True, export_animation_mode='ACTIVE_ACTIONS', export_force_sampling=True, export_frame_range=True,
                          export_yup=True, export_cameras=False, export_lights=False, export_extras=False)
def tolay(p): p = T @ p; return [p.x, p.z, -p.y]   # Blender Z-up → glTF Y-up
lay = {'deerL': tolay(dL.to_translation()), 'deerR': tolay(dR.to_translation()),
       'hitchL': [hitch['L'][0], hitch['L'][2], -hitch['L'][1]], 'hitchR': [hitch['R'][0], hitch['R'][2], -hitch['R'][1]],
       'collarL': [collar['L'][0], collar['L'][2], -collar['L'][1]], 'collarR': [collar['R'][0], collar['R'][2], -collar['R'][1]],
       'forward': '+Z', 'gallop_frames': 15, 'fps': 24}
json.dump(lay, open(os.path.join(out, 'santa-layout.json'), 'w'), indent=1)
print('layout', json.dumps(lay))

# glTF chỉ giữ xương deform: c_head.x (cha là xương điều khiển không xuất) bị mồ côi khỏi cây node → gắn lại vào node armature
# (toạ độ của nó đã ở hệ armature: tịnh tiến y ≈ 0.63 m = độ cao đầu)
def fix_orphans(path):
    b = bytearray(open(path, 'rb').read()); jl = struct.unpack('<I', b[12:16])[0]; j = json.loads(b[20:20 + jl]); rest = b[20 + jl:]
    N = j['nodes']; seen = set()
    def walk(i): seen.add(i); [walk(c) for c in N[i].get('children', [])]
    for r in j['scenes'][0]['nodes']: walk(r)
    par = {c for n in N for c in n.get('children', [])}
    arm = next(i for i, n in enumerate(N) if n.get('name') == 'rig.001')
    fixed = []
    for sk in j.get('skins', []):
        for jt in sk['joints']:
            if jt not in seen and jt not in par: N[arm].setdefault('children', []).append(jt); fixed.append(N[jt]['name']); walk(jt)
    js = json.dumps(j, separators=(',', ':')).encode(); js += b' ' * ((4 - len(js) % 4) % 4)
    out = bytearray(b[:12]) + struct.pack('<I', len(js)) + b'JSON' + js + rest
    out[8:12] = struct.pack('<I', len(out)); open(path, 'wb').write(out); print('gắn lại xương mồ côi:', fixed)
import struct
fix_orphans(os.path.join(out, 'santa-deer.glb'))
