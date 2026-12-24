// SECRET SANTA R3 — MỘT KIỂU TOON cho mọi đồ vật của trò chơi. Dùng đúng shader toon của căn nhà (api.toonMat: bóng thật, sương, đèn, sRGB) và chỉ đặt lại ngưỡng sáng / tối theo LOẠI CHẤT LIỆU.
// ds = phần mặt được chiếu sáng (0..1 của 90°) · dm = độ mềm ranh giới · hi = phần sáng nhất trong vùng sáng · sh = sắc của vùng tối (luôn có màu, không đen) · gs = vệt loáng · rim = viền
import * as THREE from 'three';
export const CLASS = {
  paper: {ds: .84, dm: .26, hi: .50, sh: [.80, .70, .78], gs: .02, rim: .10}, toy: {ds: .70, dm: .20, hi: .48, sh: [.76, .64, .74], gs: .16, rim: .22}, plush: {ds: .66, dm: .44, hi: .40, sh: [.78, .66, .74], gs: 0, rim: .34},
  fabric: {ds: .74, dm: .36, hi: .42, sh: [.74, .62, .74], gs: 0, rim: .20}, ribbon: {ds: .62, dm: .30, hi: .46, sh: [.72, .56, .62], gs: .20, rim: .16}, wax: {ds: .64, dm: .22, hi: .40, sh: [.72, .52, .58], gs: .34, rim: .18},
  brass: {ds: .60, dm: .22, hi: .44, sh: [.74, .54, .44], gs: .42, rim: .20}, wood: {ds: .76, dm: .24, hi: .40, sh: [.74, .62, .66], gs: .03, rim: .10}, ceramic: {ds: .68, dm: .18, hi: .46, sh: [.76, .66, .78], gs: .30, rim: .18}, leather: {ds: .74, dm: .28, hi: .36, sh: [.72, .60, .68], gs: .05, rim: .08},
  card: {ds: .92, dm: .30, hi: .62, sh: [.86, .78, .82], gs: 0, rim: .04}};
/** đoán loại theo thông số của vật liệu khi nơi dựng không nói rõ */
export const classOf = m => { const n = (m.name || '').toLowerCase(); if (m.metalness > .45 || /brass|gold|metal|dong|vang/.test(n)) return 'brass'; if (/wood|go_|wal/.test(n)) return 'wood'; if (/plush|fur|long|bong|wool|len|fabric|vai|cloth/.test(n) || (m.isMeshPhysicalMaterial && m.sheen > 0)) return m.roughness > .7 ? 'plush' : 'fabric'; if (/paper|giay|card/.test(n)) return 'paper'; return m.roughness < .4 ? 'ceramic' : 'toy'; };
const used = new Map();
export function makeToon(api) {
  const lift = new THREE.Vector3();
  const mk = (m, cls) => {
    if (!m || m.userData.ssToon) return m; const k = cls && CLASS[cls] ? cls : classOf(m), C = CLASS[k]; m.userData.ssToon = k; m.userData.noSty = true; m.envMapIntensity = 0; try { api.toonMat(m); } catch (e) { return m; } used.set(m.name || k, k);
    const base = m.onBeforeCompile; m.onBeforeCompile = (sh, r) => { base(sh, r); const U = sh.uniforms, n = v => ({value: v}); U.uDS = n(C.ds); U.uDM = n(C.dm); U.uHiS = n(C.hi); U.uSh = n(new THREE.Vector3(...C.sh)); U.uGStr = n(C.gs); U.uRim = n(C.rim); };
    m.needsUpdate = true; return m; };
  void lift; mk.used = used; return mk;
}
