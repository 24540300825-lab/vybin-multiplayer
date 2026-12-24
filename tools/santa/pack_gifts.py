# gifts.blend (đã retouch) → gifts_game.glb: gộp màu vào màu đỉnh, mỗi món còn 1–5 vật liệu (mờ / bóng / kim loại / phát sáng / kính) để nhẹ lượt vẽ.
#   python3 tools/santa/pack_gifts.py <file.blend> <ra.glb>
import bpy, sys
src, out = sys.argv[-2:]; bpy.ops.wm.open_mainfile(filepath=src); K = {}
def cls(m):
    b = m.node_tree.nodes.get('Principled BSDF'); g = lambda n: b.inputs[n].default_value
    c = tuple(g('Base Color'))[:3]; 
    if g('Alpha') < .95: return 'glass', c
    if g('Emission Strength') > .01: return 'glow', c
    if g('Metallic') > .4: return 'metal', c
    return ('gloss' if g('Roughness') < .56 else 'matte'), c
def shared(k):
    if k in K: return K[k]
    m = bpy.data.materials.new('SSG_'+k); m.use_nodes = True; b = m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value = (1,1,1,1); b.inputs['Roughness'].default_value = {'matte':.78,'gloss':.42,'metal':.34,'glow':.6,'glass':.06}[k]; b.inputs['Metallic'].default_value = .72 if k == 'metal' else 0
    if k == 'glass': b.inputs['Alpha'].default_value = .2; m.surface_render_method = 'BLENDED'
    K[k] = m; return m
OB = [o for o in bpy.data.objects if o.type == 'MESH' and o.name.startswith(('GIFT_', 'DECO_'))]
for o in OB:
    me = o.data; info = [cls(m) for m in me.materials]; at = me.color_attributes.get('Color') or me.color_attributes.new('Color', 'BYTE_COLOR', 'CORNER'); names = []; 
    if at.domain != 'CORNER' or at.data_type != 'BYTE_COLOR': raise SystemExit(o.name+': màu đỉnh phải là BYTE_COLOR / CORNER')
    for k, _ in info:
        if k not in names: names.append(k)
    idx = [names.index(k) for k, _ in info]; P = []
    for p in me.polygons:
        c = info[p.material_index][1]
        for l in p.loop_indices: a = at.data[l].color; at.data[l].color = (a[0]*c[0], a[1]*c[1], a[2]*c[2], 1)
        P.append(idx[p.material_index])
    me.materials.clear(); [me.materials.append(shared(k)) for k in names]
    for p, i in zip(me.polygons, P): p.material_index = i
    me.color_attributes.active_color = at; o.location = (0,0,0); o.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', use_selection=True, export_extras=True, export_animations=False, export_yup=True, export_vertex_color='ACTIVE', export_materials='EXPORT')
