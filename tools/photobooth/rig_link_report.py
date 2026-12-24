# RIG LINK REPORT — đọc toàn bộ "liên kết" mà glTF không mang theo, để dựng lại trên web (three.js)
# Chạy trong Blender (5.x / 4.x): Scripting → Open → Run Script. File JSON được ghi cạnh file .blend:
#   <tên file>_RIG_LINK_REPORT.json   (không có file .blend đã lưu thì ghi vào thư mục tạm, đường dẫn in ra Console)
#
# Thu thập:
#   1. Driver (shape key, xương, object, vật liệu, node…): biểu thức, biến, đối tượng/xương/kênh đọc, không gian, đường cong + modifier của F-Curve
#   2. Shape key từng mesh: tên, giá trị, min/max, relative key, vertex group, có driver hay không
#   3. Constraint của object và pose bone (Damped Track, Track To, Child Of, Copy…, Armature, IK…) với mọi thuộc tính
#   4. Modifier (đặc biệt nhiều Armature modifier trên một mesh) + trọng số vertex group của các xương thuộc armature phụ
#   5. Custom property (LazyRig, AnimationFlow, …) trên scene / object / xương / mesh / action
#   6. PropertyGroup của add-on gắn vào Scene / Object / Action (AnimationFlow lưu link action ở đây)
#   7. Action: F-Curve (data path), slot, NLA track/strip, action đang gán cho từng object
import bpy, json, os, math, tempfile, traceback

MAX_DEPTH = 6
WEIGHT_LIMIT = 200000   # số mục trọng số tối đa xuất cho mỗi mesh

def rna(v, depth=0, seen=None):
    """Chuyển giá trị RNA/IDProperty sang JSON an toàn (không đụng _PropertyDeferred)."""
    if seen is None: seen = set()
    try:
        if v is None or isinstance(v, (bool, int, str)): return v
        if isinstance(v, float): return v if math.isfinite(v) else str(v)
        if isinstance(v, bpy.types.ID): return {'$id': v.name, '$type': type(v).__name__}
        if hasattr(v, 'to_dict'):
            try: return rna(v.to_dict(), depth, seen)
            except Exception: pass
        if hasattr(v, 'to_list'):
            try: return rna(v.to_list(), depth, seen)
            except Exception: pass
        if isinstance(v, dict): return {str(k): rna(x, depth + 1, seen) for k, x in v.items()}
        if hasattr(v, '__len__') and hasattr(v, '__getitem__') and not hasattr(v, 'bl_rna'):
            try: return [rna(x, depth + 1, seen) for x in v]
            except Exception: return str(v)
        if hasattr(v, 'bl_rna'):
            if depth >= MAX_DEPTH: return {'$struct': type(v).__name__}
            key = (type(v).__name__, v.as_pointer()) if hasattr(v, 'as_pointer') else None
            if key and key in seen: return {'$ref': type(v).__name__}
            if key: seen = seen | {key}
            out = {'$struct': type(v).__name__}
            for p in v.bl_rna.properties:
                k = p.identifier
                if k in ('rna_type',): continue
                try: x = getattr(v, k)
                except Exception: continue
                if type(x).__name__ == '_PropertyDeferred': continue
                if p.type == 'COLLECTION':
                    try: out[k] = [rna(i, depth + 1, seen) for i in x]
                    except Exception: pass
                elif p.type == 'POINTER':
                    if isinstance(x, bpy.types.ID): out[k] = {'$id': x.name, '$type': type(x).__name__}
                    elif x is not None: out[k] = rna(x, depth + 1, seen)
                else:
                    out[k] = rna(x, depth + 1, seen)
            return out
        return str(v)
    except Exception as e:
        return '<err %s>' % e

def idprops(owner):
    """Custom property (Properties → Custom Properties) của 1 ID/bone."""
    out = {}
    try:
        for k in owner.keys():
            if k.startswith('_RNA_UI'): continue
            try: out[k] = rna(owner[k])
            except Exception as e: out[k] = '<err %s>' % e
    except Exception: pass
    return out

def fcurve_info(fc):
    d = {'data_path': fc.data_path, 'index': fc.array_index, 'extrapolation': fc.extrapolation, 'mute': fc.mute,
         'keys': [[round(k.co[0], 4), round(k.co[1], 6), k.interpolation] for k in fc.keyframe_points][:400],
         'modifiers': []}
    for m in fc.modifiers:
        d['modifiers'].append(rna(m, 2))
    try: d['group'] = fc.group.name if fc.group else None
    except Exception: pass
    return d

def driver_info(fc, owner_id):
    drv = fc.driver
    d = fcurve_info(fc)
    d.update({'owner': owner_id.name, 'owner_type': type(owner_id).__name__, 'type': drv.type, 'expression': drv.expression,
              'use_self': drv.use_self, 'is_valid': drv.is_valid, 'variables': []})
    for var in drv.variables:
        vd = {'name': var.name, 'type': var.type, 'targets': []}
        for t in var.targets:
            td = {}
            for k in ('id_type', 'data_path', 'bone_target', 'transform_type', 'transform_space', 'rotation_mode', 'context_property'):
                try: td[k] = rna(getattr(t, k))
                except Exception: pass
            try: td['id'] = t.id.name if t.id else None
            except Exception: pass
            vd['targets'].append(td)
        d['variables'].append(vd)
    # giải nghĩa data_path cho shape key: key_blocks["Blink"].value
    if 'key_blocks[' in fc.data_path:
        try: d['shape_key'] = fc.data_path.split('key_blocks["')[1].split('"]')[0]
        except Exception: pass
    if 'pose.bones[' in fc.data_path:
        try: d['bone'] = fc.data_path.split('pose.bones["')[1].split('"]')[0]
        except Exception: pass
    return d

def anim_drivers(idb):
    ad = getattr(idb, 'animation_data', None)
    if not ad: return []
    out = []
    for fc in ad.drivers:
        try: out.append(driver_info(fc, idb))
        except Exception as e: out.append({'error': str(e), 'data_path': fc.data_path})
    return out

def anim_data(idb):
    ad = getattr(idb, 'animation_data', None)
    if not ad: return None
    d = {'action': ad.action.name if ad.action else None, 'nla': []}
    for k in ('action_slot', 'action_slot_handle', 'last_slot_identifier', 'action_blend_type', 'action_influence', 'use_nla', 'use_tweak_mode'):
        try:
            x = getattr(ad, k)
            d[k] = getattr(x, 'identifier', None) if k == 'action_slot' and x is not None else rna(x)
        except Exception: pass
    for tr in ad.nla_tracks:
        t = {'name': tr.name, 'mute': tr.mute, 'solo': tr.is_solo, 'strips': []}
        for s in tr.strips:
            sd = {'name': s.name, 'action': s.action.name if s.action else None, 'frame_start': s.frame_start, 'frame_end': s.frame_end,
                  'action_frame_start': s.action_frame_start, 'action_frame_end': s.action_frame_end, 'blend_type': s.blend_type,
                  'influence': s.influence, 'use_animated_influence': s.use_animated_influence, 'repeat': s.repeat, 'scale': s.scale, 'mute': s.mute}
            try: sd['action_slot'] = s.action_slot.identifier if s.action_slot else None
            except Exception: pass
            t['strips'].append(sd)
        d['nla'].append(t)
    return d

def constraints(cons):
    out = []
    for c in cons:
        d = rna(c, 1)
        try:
            d['target'] = c.target.name if getattr(c, 'target', None) else None
            d['subtarget'] = getattr(c, 'subtarget', None)
        except Exception: pass
        if c.type == 'ARMATURE':
            d['targets'] = [{'target': t.target.name if t.target else None, 'subtarget': t.subtarget, 'weight': t.weight} for t in c.targets]
        out.append(d)
    return out

def mesh_weights(ob, groups):
    """Trọng số của các vertex group được chọn: {group: [[vertex_index, weight], ...]}"""
    me = ob.data; idx = {vg.index: vg.name for vg in ob.vertex_groups if vg.name in groups}
    out = {g: [] for g in groups}; n = 0
    for v in me.vertices:
        for g in v.groups:
            nm = idx.get(g.group)
            if nm is not None and g.weight > 0.0:
                out[nm].append([v.index, round(g.weight, 5)]); n += 1
                if n > WEIGHT_LIMIT: return out
    return out

def main():
    R = {'blend': bpy.data.filepath, 'blender': bpy.app.version_string, 'scenes': [], 'objects': [], 'meshes_shape_keys': [],
         'shape_key_drivers': [], 'actions': [], 'materials_drivers': [], 'node_group_drivers': [], 'addon_props': {}, 'errors': []}
    # ---- scene + PropertyGroup add-on (AnimationFlow / LazyRig lưu link ở đây)
    for sc in bpy.data.scenes:
        sd = {'name': sc.name, 'frame_start': sc.frame_start, 'frame_end': sc.frame_end, 'fps': sc.render.fps, 'custom_props': idprops(sc),
              'drivers': anim_drivers(sc), 'addon_groups': {}}
        # PropertyGroup do add-on đăng ký: mọi thuộc tính không thuộc Scene gốc
        base = set(p.identifier for p in bpy.types.ID.bl_rna.properties) | {'camera', 'world', 'objects', 'render', 'tool_settings', 'sequence_editor',
                'collection', 'view_layers', 'timeline_markers', 'unit_settings', 'display', 'eevee', 'cycles', 'grease_pencil_settings', 'keying_sets',
                'keying_sets_all', 'rigidbody_world', 'display_settings', 'view_settings', 'sequencer_colorspace_settings', 'safe_areas', 'cursor',
                'transform_orientation_slots', 'statistics', 'hydra', 'compositing_node_group', 'node_tree'}
        for p in sc.bl_rna.properties:
            k = p.identifier
            if k in base or p.type not in ('POINTER', 'COLLECTION'): continue
            try:
                x = getattr(sc, k)
                if x is None or isinstance(x, bpy.types.ID): continue
                if p.type == 'POINTER' and getattr(x, 'bl_rna', None) and isinstance(x, bpy.types.PropertyGroup):
                    sd['addon_groups'][k] = rna(x)
                elif p.type == 'COLLECTION' and len(x) and isinstance(x[0], bpy.types.PropertyGroup):
                    sd['addon_groups'][k] = [rna(i) for i in x]
            except Exception as e:
                R['errors'].append('scene.%s: %s' % (k, e))
        sd['markers'] = [{'name': m.name, 'frame': m.frame, 'camera': m.camera.name if m.camera else None} for m in sc.timeline_markers]
        R['scenes'].append(sd)
    # ---- object
    for ob in bpy.data.objects:
        try:
            od = {'name': ob.name, 'type': ob.type, 'data': ob.data.name if ob.data else None, 'parent': ob.parent.name if ob.parent else None,
                  'parent_type': ob.parent_type, 'parent_bone': ob.parent_bone, 'matrix_world': [list(r) for r in ob.matrix_world],
                  'matrix_parent_inverse': [list(r) for r in ob.matrix_parent_inverse], 'hide_render': ob.hide_render,
                  'custom_props': idprops(ob), 'constraints': constraints(ob.constraints), 'drivers': anim_drivers(ob), 'anim': anim_data(ob),
                  'modifiers': [], 'addon_groups': {}}
            # PropertyGroup của add-on trên object
            for k in dir(ob):
                if k.startswith('_') or k in ('bl_rna', 'rna_type'): continue
                try:
                    x = getattr(ob, k)
                    if isinstance(x, bpy.types.PropertyGroup): od['addon_groups'][k] = rna(x)
                except Exception: pass
            arm_mods = []
            for m in ob.modifiers:
                md = {'name': m.name, 'type': m.type, 'show_viewport': m.show_viewport, 'show_render': m.show_render}
                if m.type == 'ARMATURE':
                    md.update({'object': m.object.name if m.object else None, 'use_vertex_groups': m.use_vertex_groups,
                               'use_bone_envelopes': m.use_bone_envelopes, 'use_deform_preserve_volume': m.use_deform_preserve_volume,
                               'vertex_group': m.vertex_group, 'invert_vertex_group': m.invert_vertex_group, 'use_multi_modifier': m.use_multi_modifier})
                    if m.object: arm_mods.append(m.object)
                else:
                    md['props'] = rna(m, 2)
                od['modifiers'].append(md)
            # nhiều Armature modifier → xuất trọng số của xương thuộc armature phụ (glTF chỉ giữ 1 skin)
            if ob.type == 'MESH' and len(arm_mods) > 1:
                extra = set()
                for a in arm_mods[1:]:
                    if a.type == 'ARMATURE': extra |= {b.name for b in a.data.bones}
                groups = [vg.name for vg in ob.vertex_groups if vg.name in extra]
                od['secondary_armatures'] = [a.name for a in arm_mods[1:]]
                od['secondary_weights'] = mesh_weights(ob, groups)
                od['vertex_count'] = len(ob.data.vertices)
            if ob.type == 'MESH':
                od['vertex_groups'] = [vg.name for vg in ob.vertex_groups]
            if ob.type == 'ARMATURE':
                od['bones'] = []
                for pb in ob.pose.bones:
                    bd = {'name': pb.name, 'parent': pb.parent.name if pb.parent else None, 'custom_props': idprops(pb),
                          'constraints': constraints(pb.constraints), 'rotation_mode': pb.rotation_mode,
                          'head': list(pb.bone.head_local), 'tail': list(pb.bone.tail_local), 'use_deform': pb.bone.use_deform}
                    if bd['custom_props'] or bd['constraints']: od['bones'].append(bd)
                    else: od['bones'].append({'name': pb.name, 'parent': bd['parent'], 'use_deform': bd['use_deform']})
                od['armature_drivers'] = anim_drivers(ob.data)
            R['objects'].append(od)
        except Exception as e:
            R['errors'].append('object %s: %s\n%s' % (ob.name, e, traceback.format_exc()))
    # ---- shape key + driver của shape key
    for key in bpy.data.shape_keys:
        try:
            users = [o.name for o in bpy.data.objects if o.type in ('MESH', 'CURVE', 'SURFACE', 'LATTICE') and getattr(o.data, 'shape_keys', None) == key]
            kd = {'key': key.name, 'users': users, 'use_relative': key.use_relative, 'blocks': [], 'anim': anim_data(key)}
            drv = anim_drivers(key)
            drv_paths = {d.get('shape_key') for d in drv}
            for kb in key.key_blocks:
                kd['blocks'].append({'name': kb.name, 'value': kb.value, 'min': kb.slider_min, 'max': kb.slider_max, 'mute': kb.mute,
                                     'relative_key': kb.relative_key.name, 'vertex_group': kb.vertex_group, 'interpolation': kb.interpolation,
                                     'driven': kb.name in drv_paths})
            R['meshes_shape_keys'].append(kd)
            for d in drv: d['users'] = users; R['shape_key_drivers'].append(d)
        except Exception as e:
            R['errors'].append('shape key %s: %s' % (key.name, e))
    # ---- driver ở mesh / vật liệu / node group / camera / light
    for coll, dest in ((bpy.data.materials, 'materials_drivers'), (bpy.data.node_groups, 'node_group_drivers')):
        for idb in coll:
            d = anim_drivers(idb)
            nt = getattr(idb, 'node_tree', None)
            if nt: d += anim_drivers(nt)
            if d: R[dest].append({'name': idb.name, 'drivers': d})
    R['mesh_drivers'] = [{'name': m.name, 'drivers': anim_drivers(m)} for m in bpy.data.meshes if anim_drivers(m)]
    # ---- action
    for act in bpy.data.actions:
        try:
            ad = {'name': act.name, 'users': act.users, 'fake_user': act.use_fake_user, 'frame_range': list(act.frame_range),
                  'custom_props': idprops(act), 'fcurves': [], 'slots': [], 'addon_groups': {}}
            try:
                for sl in act.slots: ad['slots'].append({'identifier': sl.identifier, 'name_display': getattr(sl, 'name_display', None), 'target_id_type': sl.target_id_type})
            except Exception: pass
            fcs = []
            try: fcs = list(act.fcurves)
            except Exception:
                # Blender 5: action có layer/strip/channelbag
                try:
                    for L in act.layers:
                        for st in L.strips:
                            for cb in st.channelbags:
                                for fc in cb.fcurves: fcs.append((cb.slot.identifier if cb.slot else None, fc))
                except Exception: pass
            for x in fcs:
                slot, fc = (x if isinstance(x, tuple) else (None, x))
                ad['fcurves'].append({'slot': slot, 'data_path': fc.data_path, 'index': fc.array_index, 'n': len(fc.keyframe_points),
                                      'range': [round(fc.range()[0], 3), round(fc.range()[1], 3)]})
            for k in dir(act):
                if k.startswith('_'): continue
                try:
                    x = getattr(act, k)
                    if isinstance(x, bpy.types.PropertyGroup): ad['addon_groups'][k] = rna(x)
                except Exception: pass
            R['actions'].append(ad)
        except Exception as e:
            R['errors'].append('action %s: %s' % (act.name, e))
    # ---- PropertyGroup của add-on ở cấp WindowManager / Preferences (nếu có)
    for nm in dir(bpy.context.window_manager):
        if nm.startswith('_'): continue
        try:
            x = getattr(bpy.context.window_manager, nm)
            if isinstance(x, bpy.types.PropertyGroup): R['addon_props']['window_manager.' + nm] = rna(x)
        except Exception: pass
    # ---- add-on đang bật (để biết LazyRig / AnimationFlow phiên bản nào)
    try: R['addons'] = sorted(bpy.context.preferences.addons.keys())
    except Exception: pass
    return R

R = main()
base = bpy.data.filepath
path = (os.path.splitext(base)[0] if base else os.path.join(tempfile.gettempdir(), 'untitled')) + '_RIG_LINK_REPORT.json'
with open(path, 'w', encoding='utf-8') as f: json.dump(R, f, ensure_ascii=False, indent=1)
print('RIG LINK REPORT →', path)
print('  drivers shape key:', len(R['shape_key_drivers']), '| object:', sum(len(o['drivers']) for o in R['objects']),
      '| constraints:', sum(len(o['constraints']) for o in R['objects']), '| actions:', len(R['actions']), '| errors:', len(R['errors']))
try:
    def _draw(self, ctx): self.layout.label(text=path)
    bpy.context.window_manager.popup_menu(_draw, title='RIG LINK REPORT đã ghi', icon='CHECKMARK')
except Exception: pass
