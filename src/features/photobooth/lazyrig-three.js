import { DoubleSide, Euler, MathUtils, Matrix4, MeshBasicMaterial, Quaternion, Vector3 } from 'three';

const rigs = {
  BIN: {
    target: 'LazyRig_EyeTarget', gainBase: 'LazyRig_EyeGainBase',
    eyes: [['Sphere.002', 'LazyRig_EyeAim_Sphere.002'], ['Sphere.003', 'LazyRig_EyeAim_Sphere.003']],
    mouth: 'LazyRig_MouthDecal_rig.002', mouthTarget: 'LazyRig_MouthTarget_rig.002',
    mouthCtrl: 'LazyRig_MouthCtrl_rig.002', brow: 'LazyRig_BrowRig_rig_003',
    board: 'FaceBoard_CHAR_GEO_Retopo_Object_2',
  },
  VY: {
    target: 'LazyRig_EyeTarget_rig', gainBase: 'LazyRig_EyeGainBase_rig',
    eyes: [['Sphere', 'LazyRig_EyeAim_Sphere_rig'], ['Sphere.001', 'LazyRig_EyeAim_Sphere.001_rig']],
    mouth: 'LazyRig_MouthDecal_rig.001', mouthTarget: 'LazyRig_MouthTarget_rig.001',
    mouthCtrl: 'LazyRig_MouthCtrl_rig.001', brow: 'LazyRig_BrowRig_rig_003.001',
    board: 'FaceBoard_GEO_Retopo_Object_2.002',
  },
};

function namedNodes(root) {
  const map = new Map();
  root.traverse(node => {
    if (node.userData.sourceName && !map.has(node.userData.sourceName)) {
      map.set(node.userData.sourceName, node);
    }
  });
  return map;
}

function childBySourceName(root, name) {
  let found;
  root.traverse(child => {
    if (!found && child.userData.sourceName === name) found = child;
  });
  return found;
}

function meshParts(root) {
  if (root.isMesh) return [root];
  return root.children.filter(node => node.isMesh && !node.userData.sourceName);
}

function scalarAt(keys, frame) {
  if (frame <= keys[0].frame) return keys[0].value;
  if (frame >= keys.at(-1).frame) return keys.at(-1).value;
  const edge = keys.findIndex(key => key.frame > frame);
  const a = keys[edge - 1];
  const b = keys[edge];
  if (a.interpolation === 'CONSTANT') return a.value;
  if (a.interpolation !== 'BEZIER') {
    return MathUtils.lerp(a.value, b.value, (frame - a.frame) / (b.frame - a.frame));
  }
  const cubic = (p, q, r, s, t) =>
    (1-t)**3*p + 3*(1-t)**2*t*q + 3*(1-t)*t*t*r + t**3*s;
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 22; i++) {
    const t = (lo + hi) / 2;
    if (cubic(a.frame, a.right[0], b.left[0], b.frame, t) < frame) lo = t;
    else hi = t;
  }
  return cubic(a.value, a.right[1], b.left[1], b.value, (lo + hi) / 2);
}

const _v = new Vector3(), _q = new Quaternion(), _e = new Euler(), _m = new Matrix4();

export class LazyRigThree {
  constructor(root, data, controls, shapeDrivers) {
    this.root = root;
    this.fps = data.fps;
    this.nodes = namedNodes(root);
    root.updateMatrixWorld(true);
    this.parts = {};
    for (const [character, names] of Object.entries(rigs)) {
      // file chỉ có 1 nhân vật (Vy ngoài map) → bỏ qua nhân vật không có trong cảnh
      if (!this.nodes.has(names.mouth) || !this.nodes.has(names.board)) continue;
      const get = name => {
        const node = this.nodes.get(name);
        if (!node) throw new Error('Missing LazyRig node ' + name);
        return node;
      };
      const target = get(names.target);
      const gainBase = get(names.gainBase);
      const board = get(names.board);
      const brow = get(names.brow);
      const mouthTarget = get(names.mouthTarget);
      const mouthCtrl = get(names.mouthCtrl);
      const mouth = get(names.mouth);
      const eyes = names.eyes.map(([eye, aim]) => ({
        eye: get(eye), aim: get(aim), rest: get(eye).quaternion.clone(),
      }));
      const mouthData = data.objects[names.mouthTarget];
      const decalData = data.objects[names.mouth];
      const props = { ...mouthData.properties };
      const atlas = JSON.parse(props.lazyrig_json);
      const materials = [];
      for (const mesh of meshParts(mouth)) {
        const original = mesh.material;
        const texture = original.emissiveMap || original.map;
        if (!texture) throw new Error('Missing embedded atlas for ' + names.mouth);
        const map = texture.clone();
        map.needsUpdate = true;
        const material = new MeshBasicMaterial({
          map, transparent: true, depthWrite: false, side: DoubleSide,
          polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1,
          toneMapped: false,
        });
        mesh.material = material;
        // decal là quad trong suốt: không đổ bóng / không vào pass AO-bóng (bóng của cả quad in thành vệt xám quanh miệng)
        mesh.castShadow = false; mesh.receiveShadow = false; mesh.userData.noAux = true;
        materials.push({ mesh, original, map, material });
      }
      const browBones = new Map();
      for (const { name } of controls[names.brow].bones) {
        const bone = childBySourceName(brow, name);
        if (bone) browBones.set(name, bone);
      }
      // COPY_TRANSFORMS (world → world) của Blender: LZB_* trùng CTRL_* — rest đã sửa đúng theo .blend (tools/photobooth/brow_rig_fix.py) nên không cần offset
      const browLinks = controls[names.brow].bones.flatMap(entry => {
        const copy = entry.constraints.find(c => c.type === 'COPY_TRANSFORMS');
        const deform = browBones.get(entry.name);
        const control = copy && browBones.get(copy.subtarget);
        if (!control || !deform) return [];
        return [{ control, deform }];
      });
      // rest (TRS mặc định của node) của mọi xương BrowRig: mỗi khung đặt lại rest rồi cộng pose biểu cảm → clip glTF có key xương mày (giá trị xuất lệch) không còn tác dụng
      const browRest = [...browBones.values()].map(bone => ({ bone, p: bone.position.clone(), q: bone.quaternion.clone(), s: bone.scale.clone() }));
      const browActions = data.objects[names.brow]?.actions || {};
      const slider = childBySourceName(board, 'Blink');
      if (!slider) throw new Error('Missing Blink bone for ' + character);
      const boardControls = new Map();
      const bindings = shapeDrivers.flatMap(d => {
          const target = d.variables.flatMap(v => v.targets).find(t => t.id === names.board && t.bone);
          if (!target) return [];
          const sliderBone = childBySourceName(board, target.bone);
          if (!sliderBone) return [];
          if (!boardControls.has(target.bone)) {
            boardControls.set(target.bone, { bone: sliderBone, rest: sliderBone.position.x });
          }
          const control = boardControls.get(target.bone);
          const meshRoot = this.nodes.get(d.object);
          if (!meshRoot) return [];
          const key = /^key_blocks\["(.+)"\]\.value$/.exec(d.path)?.[1];
          return meshParts(meshRoot).flatMap(mesh => {
            const index = mesh.morphTargetDictionary?.[key];
            return index === undefined ? [] : [{ mesh, index, p0: 0, written: undefined, control, name: target.bone }];
          });
        });
      const eyeLimit = data.objects[names.target].constraints.find(c => c.type === 'LIMIT_LOCATION');
      const mouthHooks = controls[names.mouth].hooks;
      const hookLinks = mouthHooks.map(hook => {
        const node = get(hook.target);
        return { hook, node, rest: node.position.clone() };
      });
      const vertices = decalData.neutral_evaluated_vertices || decalData.source_vertices;
      const positions = materials.map(({ mesh }) => {
        mesh.geometry = mesh.geometry.clone();
        const attr = mesh.geometry.attributes.position;
        const base = Float32Array.from(attr.array);
        const influence = Array.from({ length: attr.count }, (_, i) => {
          const vertex = new Vector3().fromBufferAttribute(attr, i);
          let original = 0;
          let best = Infinity;
          for (let j = 0; j < vertices.length; j++) {
            const [x, y, z] = vertices[j];
            const distance = (vertex.x-x)**2 + (vertex.y-y)**2 + (vertex.z-z)**2;
            if (distance < best) { best = distance; original = j; }
          }
          const source = new Vector3().fromArray(decalData.source_vertices[original]);
          return hookLinks.map(({ hook }) => {
            const group = controls[names.mouth].groups[hook.vertex_group];
            const mask = group ? group[original] : Number(hook.indices.includes(original));
            const t = MathUtils.clamp(1 - source.distanceTo(new Vector3().fromArray(hook.center)) / hook.radius, 0, 1);
            return mask * hook.strength * t*t*(3-2*t);
          });
        });
        let minX = Infinity;
        let maxX = -Infinity;
        for (let i = 0; i < base.length; i += 3) {
          minX = Math.min(minX, base[i]);
          maxX = Math.max(maxX, base[i]);
        }
        return { geometry: mesh.geometry, attr, base, influence, minX, span: Math.max(1e-6,maxX-minX) };
      });
      // Shrinkwrap của MouthCtrl (Blender: PROJECT theo −Z local, có chiều ngược, distance 0): decal luôn bị ép lên mặt bề mặt đích.
      // Bin: đích = "MOUTH TARGET" — mesh UV sphere đơn vị (đã kiểm từ .blend: tâm 0, bán kính 1, sai số 1e-6) gắn xương đầu,
      // GLB chỉ giữ node (transform + action TARGET_CP_3) → chiếu giải tích lên ellipsoid = sphere đơn vị · matrixWorld của node.
      // Vy: đích là mesh mặt skin → giữ như cũ (vị trí đã nướng lúc xuất).
      const wrapC = (data.objects[names.mouthCtrl]?.constraints || []).find(c => c.type === 'SHRINKWRAP' && c.shrinkwrap_type === 'PROJECT' && !c.mute);
      const wrapNode = wrapC && this.nodes.get(wrapC.target);
      const wrap = wrapNode && !wrapNode.isMesh && !wrapNode.children.some(c => c.isMesh) ? { node: wrapNode, opposite: !!wrapC.use_project_opposite, axis: wrapC.project_axis } : null;
      this.parts[character] = {
        target, targetRest: target.position.clone(), gainBase, eyes, eyeLimit,
        mouthTarget, mouthCtrl, mouthData, props, defaultProps: { ...props },
        mouthTargetRest: mouthTarget.matrix.clone(), mouthCtrlRest: mouthCtrl.matrix.clone(),
        mouth, atlas, materials, hookLinks, wrap, positions, browBones, browLinks, browRest, browActions, browPose: {}, brow, slider,
        blinkRest: slider.position.x, blink: bindings.filter(binding => binding.name === 'Blink'), bindings, boardControls,
      };
      this.setExpression(character, props.expression);
    }
  }

  // lông mày luôn nằm SAU tóc (như Blender): vẽ mày sau mặt (test depth với da) nhưng không ghi depth, rồi mới vẽ tóc
  // → tóc mái luôn đè lên mày kể cả chỗ hình học mày nhô trước ngọn tóc. Gọi sau khi đã gán vật liệu cuối.
  layerBrows(hair = /^(HAIR_Hair|GEO_nv_toufa)/, push = 0.004) {
    const browSet = new Set(Object.values(this.parts).flatMap(p => [...p.browBones.values()]));
    const nm = o => o.userData.sourceName || o.parent?.userData.sourceName || '';
    this.root.traverse(o => {
      if (!o.isMesh) return;
      if (o.isSkinnedMesh && o.skeleton.bones.some(b => browSet.has(b) && /^LZB_[LR]/.test(b.userData.sourceName || ''))) {
        // + kéo độ sâu về phía camera 4 mm (x, y màn hình giữ nguyên, HANA_DPUSH âm): mày lún nhẹ vào da khi nhướn / chau vẫn không bao giờ bị da che mất
        o.renderOrder = 1; for (const m of [].concat(o.material)) { m.depthWrite = false; if (m.isShaderMaterial) { m.defines = {...m.defines, HANA_DPUSH: (-push).toFixed(4)}; m.needsUpdate = true; } }
      } else if (hair.test(nm(o))) o.renderOrder = 2;
    });
  }

  setEyeTarget(character, x, y) {
    const { target, targetRest, eyeLimit } = this.parts[character];
    const clampAxis = (value, axis) => {
      const lo = eyeLimit?.['use_min_' + axis] ? eyeLimit['min_' + axis] : -Infinity;
      const hi = eyeLimit?.['use_max_' + axis] ? eyeLimit['max_' + axis] : Infinity;
      return MathUtils.clamp(value, lo, hi);
    };
    target.position.x = clampAxis(targetRest.x + x, 'x');
    target.position.y = clampAxis(targetRest.y + y, 'z');
  }

  setBlink(character, amount) {
    this.setFaceBoard(character, 'Blink', amount);
  }

  setFaceBoard(character, name, amount) {
    const control = this.parts[character].boardControls.get(name);
    if (!control) throw new Error('Unknown FaceBoard control ' + name);
    control.bone.position.x = control.rest + MathUtils.clamp(amount, 0, 1);
  }

  getBrowBone(character, sourceName) {
    return this.parts[character].browBones.get(sourceName);
  }

  // pose lông mày kiểu Blender: { CTRL_x: { l:[x,y,z] (location, trục local của xương), r:[x,y,z] (rotation_euler XYZ) } }
  setBrowPose(character, pose) { this.parts[character].browPose = pose || {}; }
  // giá trị của 1 action BrowRig (LazyRig_Data) tại frame (mặc định: key cuối = dáng giữ)
  browAction(character, name, frame = Infinity) {
    const curves = this.parts[character].browActions[name];
    if (!curves) throw new RangeError('Unknown brow action ' + name);
    const pose = {};
    for (const c of curves) {
      const m = /^pose\.bones\["(.+?)"\]\.(location|rotation_euler)$/.exec(c.path);
      if (!m || !c.keys.length) continue;
      const e = (pose[m[1]] ||= { l: [0, 0, 0], r: [0, 0, 0] });
      e[m[2] === 'location' ? 'l' : 'r'][c.index] = scalarAt(c.keys, Math.min(frame, c.keys.at(-1).frame));
    }
    return pose;
  }

  setBrowPosition(character, sourceName, x, y, z) {
    const bone = this.getBrowBone(character, sourceName);
    if (!bone || !sourceName.startsWith('CTRL_')) throw new Error('Unknown brow control ' + sourceName);
    bone.position.set(x, y, z);
    this.parts[character].liveBrows = true;
  }

  setExpression(character, nameOrIndex) {
    const part = this.parts[character];
    const cell = part.atlas.expressions.find(entry => entry.name === nameOrIndex || entry.index === nameOrIndex);
    if (!cell) throw new RangeError('Unknown mouth expression ' + nameOrIndex);
    for (const { map } of part.materials) {
      map.offset.fromArray(cell.uv.offset);
      map.repeat.fromArray(cell.uv.repeat);
    }
    part.props.expression = cell.index;
  }

  setMouthProperty(character, name, value) {
    const part = this.parts[character];
    if (name === 'expression') {
      this.setExpression(character, Math.round(value));
      return;
    }
    if (!['size','width','height','roll','offset_x','offset_y','opacity','curve','taper','slant'].includes(name)) {
      throw new RangeError('Unknown mouth property ' + name);
    }
    part.props[name] = value;
  }

  applyMouthAction(character, actionName, timeSeconds) {
    const part = this.parts[character];
    const action = part.mouthData.actions[actionName];
    if (!action) throw new RangeError('Unknown mouth action ' + actionName);
    const keyed = action.filter(curve => curve.keys.length && /^\[".+?"\]$/.test(curve.path));
    if (!keyed.length) return 0;
    const start = Math.min(...keyed.map(curve => curve.keys[0].frame));
    for (const curve of keyed) {
      this.setMouthProperty(character, curve.path.slice(2,-2), scalarAt(curve.keys, start + timeSeconds*this.fps));
    }
    return keyed.length;
  }

  update() {
    this.root.updateMatrixWorld(true);
    for (const part of Object.values(this.parts)) {
      const shift = part.target.position.clone().sub(part.targetRest);
      shift.z = 0;
      shift.applyMatrix4(part.gainBase.matrixWorld)
        .sub(new Vector3().setFromMatrixPosition(part.gainBase.matrixWorld));
      for (const { eye, aim, rest } of part.eyes) {
        const target = aim.getWorldPosition(new Vector3()).add(shift);
        const localDirection = eye.parent.worldToLocal(target).sub(eye.position);
        if (localDirection.lengthSq() < 1e-12) continue;
        const axis = new Vector3(0, 0, 1).applyQuaternion(rest).normalize();
        const rotation = new Quaternion().setFromUnitVectors(axis, localDirection.normalize());
        eye.quaternion.copy(rotation.multiply(rest));
      }
      for (const bind of part.bindings) {
        const faceValue = MathUtils.clamp(bind.control.bone.position.x - bind.control.rest, 0, 1);
        const weights = bind.mesh.morphTargetInfluences;
        // driver Blender "(p0 + min(max(x0, 0), 1))" luôn đè key của shape key: giá trị trong clip glTF chỉ là kết quả driver bị nướng lúc xuất
        // (dính trạng thái FaceBoard khi lưu file) → không cộng lại. p0 = custom prop trên Key (không action nào key) → 0.
        bind.written = MathUtils.clamp(bind.p0 + faceValue, 0, 1);
        weights[bind.index] = bind.written;
      }
      this.updateBrows(part);
      this.updateMouth(part);
    }
  }

  updateBrows(part) {
    for (const { bone, p, q, s } of part.browRest) { bone.position.copy(p); bone.quaternion.copy(q); bone.scale.copy(s); }
    for (const [name, { l, r }] of Object.entries(part.browPose)) {
      const bone = part.browBones.get(name); if (!bone) continue;
      if (l) bone.position.add(_v.fromArray(l).applyQuaternion(bone.quaternion));
      if (r && (r[0] || r[1] || r[2])) bone.quaternion.multiply(_q.setFromEuler(_e.set(r[0], r[1], r[2], 'ZYX')));   // Euler XYZ của Blender = Rz·Ry·Rx
    }
    part.brow.updateMatrixWorld(true);
    for (const { control, deform } of part.browLinks) {
      _m.copy(deform.parent.matrixWorld).invert().multiply(control.matrixWorld).decompose(deform.position, deform.quaternion, deform.scale);
      deform.updateMatrixWorld(true);
    }
  }

  updateMouth(part) {
    const { props, defaultProps: d } = part;
    part.mouthTarget.updateMatrix();
    const movement = new Matrix4().copy(part.mouthTarget.matrix).multiply(part.mouthTargetRest.clone().invert());
    movement.multiply(part.mouthCtrlRest).decompose(part.mouthCtrl.position, part.mouthCtrl.quaternion, part.mouthCtrl.scale);
    part.mouthCtrl.position.x += props.offset_x - d.offset_x;
    part.mouthCtrl.position.y += props.offset_y - d.offset_y;
    part.mouthCtrl.rotateZ(props.roll - d.roll);
    part.mouthCtrl.scale.x *= props.size * props.width / Math.max(d.size * d.width, 0.001);
    part.mouthCtrl.scale.y *= props.size * props.height / Math.max(d.size * d.height, 0.001);
    if (part.wrap) this.shrinkwrap(part);
    for (const { material } of part.materials) material.opacity = MathUtils.clamp(props.opacity, 0, 1);
    const offsets = part.hookLinks.map(({ node, rest }) => node.position.clone().sub(rest));
    const curve = props.curve - d.curve;
    const taper = props.taper - d.taper;
    const slant = props.slant - d.slant;
    const shape = [curve, taper, slant, ...offsets.flatMap(v => [v.x, v.y, v.z])];
    if (part.lastMouthShape?.every((v, i) => v === shape[i])) return;
    part.lastMouthShape = shape;
    const vertex = new Vector3();
    for (const { geometry, attr, base, influence, minX, span } of part.positions) {
      for (let i = 0; i < attr.count; i++) {
        const j = i * 3;
        const x = base[j];
        const y = base[j + 1];
        const u = ((x - minX) / span - 0.5) * 2;
        vertex.set(x + slant*y, y*(1+taper*u)+curve*u*u*span, base[j + 2]);
        for (let h = 0; h < offsets.length; h++) vertex.addScaledVector(offsets[h], influence[i][h]);
        attr.setXYZ(i, vertex.x, vertex.y, vertex.z);
      }
      attr.needsUpdate = true;
      geometry.computeBoundingSphere();
    }
  }

  // chiếu gốc MouthCtrl theo trục −Z local (và +Z nếu use_project_opposite) lên ellipsoid đích; lấy điểm chạm gần nhất (như Blender)
  shrinkwrap(part) {
    const { node, opposite, axis } = part.wrap, ctrl = part.mouthCtrl;
    node.updateWorldMatrix(true, false); ctrl.parent.updateWorldMatrix(true, false); ctrl.updateMatrix();
    const W = new Matrix4().multiplyMatrices(ctrl.parent.matrixWorld, ctrl.matrix);
    const o = new Vector3().setFromMatrixPosition(W);
    const ax = { NEG_Z: [0, 0, -1], POS_Z: [0, 0, 1], NEG_X: [-1, 0, 0], POS_X: [1, 0, 0], NEG_Y: [0, -1, 0], POS_Y: [0, 1, 0] }[axis] || [0, 0, -1];
    const d = new Vector3().fromArray(ax).transformDirection(W);
    const inv = new Matrix4().copy(node.matrixWorld).invert();
    const lo = o.clone().applyMatrix4(inv), ld = d.clone().transformDirection(inv).multiplyScalar(1);
    // hướng trong không gian sphere: không chuẩn hoá theo world → dùng vector đầu–cuối để t giữ đúng tỉ lệ
    const lEnd = o.clone().add(d).applyMatrix4(inv); ld.copy(lEnd).sub(lo);
    const A = ld.dot(ld), B = 2 * lo.dot(ld), C = lo.dot(lo) - 1, disc = B * B - 4 * A * C;
    if (disc < 0 || A < 1e-12) return;
    const sq = Math.sqrt(disc); let best = null;
    for (const t of [(-B - sq) / (2 * A), (-B + sq) / (2 * A)]) if ((t >= 0 || opposite) && (best === null || Math.abs(t) < Math.abs(best))) best = t;
    if (best === null) return;
    const hit = o.addScaledVector(d, best);
    ctrl.position.copy(ctrl.parent.worldToLocal(hit));
  }
}
