"""Noel_Expanse_World.blend → dump thô (npz + json) cho pack_world. Không sửa file nguồn.
python3 tools/noel/export_world.py <world.blend> <thư mục dump>
Giữ nguyên tên vật liệu, transform, asset_id. Trục trong dump = Blender (X phải, Y tới, Z lên), mét."""
import bpy, sys, os, json, numpy as np, collections
src, out = sys.argv[1], sys.argv[2]; os.makedirs(out, exist_ok=True)
bpy.ops.wm.open_mainfile(filepath=src, load_ui=False)
D = bpy.data; dg = bpy.context.evaluated_depsgraph_get()
assets, order, inst = {}, [], collections.defaultdict(list)
def grab(o, key):
    me = o.data; me.calc_loop_triangles(); n = len(me.loop_triangles)
    if not n: return False
    lt = np.empty(n * 3, np.int32); me.loop_triangles.foreach_get('loops', lt)
    lv = np.empty(len(me.loops), np.int32); me.loops.foreach_get('vertex_index', lv)
    co = np.empty(len(me.vertices) * 3, np.float32); me.vertices.foreach_get('co', co); co = co.reshape(-1, 3)
    cn = np.empty(len(me.loops) * 3, np.float32); me.corner_normals.foreach_get('vector', cn); cn = cn.reshape(-1, 3)
    mi = np.empty(n, np.int32); me.loop_triangles.foreach_get('material_index', mi)
    d = {'pos': co[lv[lt]], 'nor': cn[lt], 'mat': mi}
    if me.uv_layers.active:
        uv = np.empty(len(me.loops) * 2, np.float32); me.uv_layers.active.uv.foreach_get('vector', uv); d['uv'] = uv.reshape(-1, 2)[lt]
    i = len(order); np.savez(os.path.join(out, f'm{i}.npz'), **d)
    slots = [(o.material_slots[k].material.name if k < len(o.material_slots) and o.material_slots[k].material else '') for k in range(max(1, len(me.materials)))]
    assets[key] = i; order.append({'key': key, 'obj': o.name, 'mats': slots, 'tris': n, 'asset_id': str(o.original.get('asset_id', '')), 'coll': [c.name for c in o.original.users_collection][:2]})
    return True
for it in dg.object_instances:
    o = it.object
    if o.type not in ('MESH', 'CURVE', 'FONT') or not it.show_self: continue
    if o.type == 'CURVE' and o.name.startswith('PATH'): continue
    if o.type != 'MESH':
        try: me = o.to_mesh()
        except RuntimeError: continue
    if o.type != 'MESH': continue
    key = o.data.name + '|' + ','.join(s.material.name if s.material else '' for s in o.material_slots)
    if key not in assets and not grab(o, key): continue
    par = it.parent.original.name if it.is_instance and it.parent else o.name
    col = it.parent.original.users_collection[0].name if it.is_instance and it.parent and it.parent.original.users_collection else (o.original.users_collection[0].name if o.original.users_collection else '')
    inst[assets[key]].append((par, col, [v for r in it.matrix_world for v in r]))
M = {}
for m in D.materials:
    b = next((n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED'), None) if m.node_tree else None
    if not b: M[m.name] = None; continue
    i = b.inputs; M[m.name] = {'c': list(i['Base Color'].default_value[:3]), 'r': i['Roughness'].default_value, 'm': i['Metallic'].default_value, 'e': list(i['Emission Color'].default_value[:3]), 'es': i['Emission Strength'].default_value,
        'tint': any(n.type == 'OBJECT_INFO' for n in m.node_tree.nodes)}
pars, cols = {}, {}
rec = []
for a, L in inst.items():
    mats = np.array([x[2] for x in L], np.float64).reshape(-1, 4, 4); np.save(os.path.join(out, f'i{a}.npy'), mats)
    rec.append({'a': a, 'n': len(L), 'par': [pars.setdefault(x[0], len(pars)) for x in L], 'col': [cols.setdefault(x[1], len(cols)) for x in L]})
lights = [{'n': o.name, 't': o.data.type, 'p': list(o.matrix_world.translation), 'e': o.data.energy, 'c': list(o.data.color)} for o in D.objects if o.type == 'LIGHT']
cams = {}
for o in D.objects:
    if o.type == 'CAMERA': cams[o.name] = {'m': [v for r in o.matrix_world for v in r], 'lens': o.data.lens, 'sensor': o.data.sensor_width}
p = D.objects['PATH • Aerial North Star Run']; path = [[list(p.matrix_world @ q.co.to_3d()) for q in s.points] or [list(p.matrix_world @ q.co) for q in s.bezier_points] for s in p.data.splines]
for im in D.images:
    if im.size[0] and im.packed_file: im.filepath_raw = os.path.join(out, im.name); im.file_format = 'PNG'; im.save()
json.dump({'assets': order, 'inst': rec, 'par': list(pars), 'col': list(cols), 'materials': M, 'lights': lights, 'cams': cams, 'path': path, 'markers': [[m.name, m.frame] for m in bpy.context.scene.timeline_markers]}, open(os.path.join(out, 'world.json'), 'w'))
print('assets', len(order), 'inst', sum(r['n'] for r in rec)); print(cols)
