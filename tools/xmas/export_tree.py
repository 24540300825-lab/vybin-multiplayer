# Xuất cây "Royal festival tree • central beacon" (Noel_Expanse_World.blend) cho game:
#   python3 -I tools/xmas/export_tree.py <Noel_Expanse_World.blend> <out_dir>
# Ra: royal-tree.glb (CORE = thân + tán + dây đèn xoắn · STAR = ngôi sao đỉnh tách riêng · BOUGH = cành mẫu)
#     royal-tree.bin (Float32: ma trận cành 216×16 · quả châu 384×16 + màu · đèn tiên 6020×3) · royal-tree.json (đếm, đỉnh, bbox)
# Toạ độ: gốc cây = (0,0,0), Y lên (glTF), đơn vị m theo map North Star (cao ~48 m) — game tự thu nhỏ.
import bpy, sys, os, json, struct, mathutils, bmesh
src, out = sys.argv[-2], sys.argv[-1]; os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=src, load_ui=False)
tree = bpy.data.objects['Royal festival tree • central beacon']
dg = bpy.context.evaluated_depsgraph_get()
base = tree.matrix_world.to_translation()
TOG = mathutils.Matrix(((1, 0, 0, 0), (0, 0, 1, 0), (0, -1, 0, 0), (0, 0, 0, 1)))   # Blender Z-up → glTF Y-up
ORG = TOG @ mathutils.Matrix.Translation(-base)
groups = {'bough': [], 'ruby': [], 'gold': [], 'blue': [], 'fairy': []}
proto = {}; core = None
for inst in dg.object_instances:
    p = inst.parent
    if not (inst.is_instance and p and p.original == tree): continue
    o = inst.object; n = o.original.name if o.original else o.name
    if o.type != 'MESH': continue
    m = ORG @ inst.matrix_world
    if n.startswith('Fir bough'): k = 'bough'
    elif 'RUBY' in n: k = 'ruby'
    elif 'GOLD' in n: k = 'gold'
    elif 'BLUE' in n: k = 'blue'
    elif 'fairy' in n: k = 'fairy'
    elif 'canopy core' in n:
        cme = bpy.data.meshes.new_from_object(o, depsgraph=dg); cme.transform(mathutils.Matrix.Translation(-base) @ inst.matrix_world); core = cme; continue
    else: print('skip', n); continue
    groups[k].append(m.copy())
    if k not in proto: proto[k] = o.data.copy()
print({k: len(v) for k, v in groups.items()}, 'core', core is not None)
sc = bpy.context.scene
col = bpy.data.collections.new('EXPORT_TREE'); sc.collection.children.link(col)
def add(name, me, mat=None):
    if mat is not None: me.transform(mat)
    ob = bpy.data.objects.new(name, me); col.objects.link(ob); return ob
# lõi cây (Z-up gốc): tách ngôi sao = mặt có tâm trong 3.2 m trên cùng, vật liệu kim loại/đèn
cm = core
top = max(v.co.z for v in cm.vertices)
bm = bmesh.new(); bm.from_mesh(cm)
mats = [m.name if m else '' for m in cm.materials]
star_f = [f for f in bm.faces if f.calc_center_median().z > top - 3.2 and not mats[f.material_index].startswith('Foliage') and not mats[f.material_index].startswith('Wood')]
sm = bm.copy(); keep = {f.index for f in star_f}
bmesh.ops.delete(sm, geom=[f for f in sm.faces if f.index not in keep], context='FACES')
bmesh.ops.delete(bm, geom=star_f, context='FACES')
star_me = bpy.data.meshes.new('STAR'); sm.to_mesh(star_me); sm.free()
for m in cm.materials: star_me.materials.append(m)
cm2 = bpy.data.meshes.new('CORE'); bm.to_mesh(cm2); bm.free()
for m in cm.materials: cm2.materials.append(m)
sc_star = [v.co for v in star_me.vertices]
star_c = mathutils.Vector((sum(v.x for v in sc_star) / len(sc_star), sum(v.y for v in sc_star) / len(sc_star), min(v.z for v in sc_star))) if sc_star else mathutils.Vector((0, 0, top))
# sao: gốc ở đáy sao (điểm cắm trên ngọn)
star_me.transform(mathutils.Matrix.Translation(-star_c))
add('CORE', cm2, TOG); add('STAR', star_me, TOG)
add('BOUGH', proto['bough'])   # quả châu + đèn tiên: game tự vẽ (cầu nhỏ instanced + điểm sáng), chỉ cần vị trí trong .bin
for o in bpy.context.view_layer.objects: o.select_set(False)
for o in col.objects: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=os.path.join(out, 'royal-tree.glb'), use_selection=True, export_apply=True, export_animations=False,
                          export_yup=False, export_cameras=False, export_lights=False, export_extras=False)
# instance → .bin (ma trận đã ở hệ Y-up; mesh mẫu xuất với export_yup=False nên ma trận dùng thẳng cho mesh mẫu ở hệ Blender:
# đổi: M_game = TOG·M_blender_world_rel  (mesh mẫu toạ độ Blender) — đã gộp TOG trong ORG ở trên)
buf = bytearray(); meta = {}
def put(k, arr):
    meta[k] = {'off': len(buf), 'n': len(arr)}
    for m in arr:
        for c in range(4):
            for r in range(4): buf.extend(struct.pack('<f', m[r][c]))   # cột trước (three.js Matrix4.fromArray)
put('bough', groups['bough']); put('ruby', groups['ruby']); put('gold', groups['gold']); put('blue', groups['blue'])
meta['fairy'] = {'off': len(buf), 'n': len(groups['fairy'])}
for m in groups['fairy']:
    t = m.to_translation(); buf.extend(struct.pack('<3f', t.x, t.y, t.z))
open(os.path.join(out, 'royal-tree.bin'), 'wb').write(buf)
meta['top'] = top; meta['starBase'] = [star_c.x, star_c.z, -star_c.y]
cs = [v.co for v in cm2.vertices]
meta['radius'] = max((v.x ** 2 + v.y ** 2) ** 0.5 for v in cs)
json.dump(meta, open(os.path.join(out, 'royal-tree.json'), 'w'), indent=1)
print(json.dumps(meta)[:600], 'star faces', len(star_f), 'bin', len(buf))
