// Silhouette Bin / Vy: dựng bằng ĐÚNG code nhân vật của game (setupHanaChar: skin DQ + trọng số .bin), chạy ĐÚNG clip chạy có sẵn trong GLB.
// Không sửa clip: chỉ bỏ dịch chuyển ngang của gốc (nếu có) để chạy tại chỗ, lấy mẫu đều N khung trên đúng thời lượng clip.
import * as THREE from 'three';
import * as Assets from '../../src/assets.js';
import {setupHanaChar, OU} from '../../src/char-hana.js';
import {makeBelt} from '../../src/belt.js';
export async function loadChar(who, R) {
  const g = await Assets.load('char-' + who), root = g.scene, S = new THREE.Scene();
  OU.uOSunC.value.set(1.15, 1.15, 1.15); OU.uOSkyC.value.set(.5, .5, .5); OU.uOGndC.value.set(.35, .35, .35);   // sáng vừa để tách viền lông trắng khỏi vải
  const helper = o => { const u = o.userData || {}; return o.isLine || o.isPoints || u.sourceHiddenInRender || u.sourceControlWidget || u.sourceType === 'FONT' || /^LazyRig_(WGT_|EyeShapes|EyeFrame)/.test(u.sourceName || '') || u.sourceName === 'MOUTH TARGET'; };
  const hana = await setupHanaChar(root, R, {who: who.toUpperCase()});
  root.traverse(o => { if ((o.isMesh || o.isLine || o.isPoints) && (helper(o) || (o.parent && !o.userData.sourceName && helper(o.parent)))) o.visible = false; for (let p = o; p && p !== root; p = p.parent) if (/^cs_/.test(p.name)) o.visible = false; if (/^POPCORN|EMPTY_?POPCORN/i.test(o.name)) o.visible = false; if (o.isMesh) o.frustumCulled = false; });
  let belt = null; try { belt = makeBelt(root); } catch (e) { console.warn('belt', e); }
  S.add(root); const mixer = new THREE.AnimationMixer(root);
  const clip = g.animations.find(c => c.name.trim() === (who === 'bin' ? 'ACT_BIN_RUN' : 'ACT_RUN')); const act = mixer.clipAction(clip); act.play();
  const seek = t => { mixer.setTime(t); root.updateMatrixWorld(true); hana.update(0, 'run'); root.updateMatrixWorld(true); hana.skin(); };
  const names = []; root.traverse(o => { if (o.isMesh && o.visible) names.push(o.name + ':' + (o.material.name || o.material.type)); });
  return {root, S, clip, seek, belt, names, hana};
}
