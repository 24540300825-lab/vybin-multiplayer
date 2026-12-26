// ÁNH SÁNG PHÒNG: phòng bị cắt mặt trước + nóc để người chơi nhìn vào, nên trước đây nắng đổ thẳng vào cả phòng (không có bóng, không ra cửa sổ).
// Ở đây dựng TẤM CHE CHỈ ĐỂ ĐỔ BÓNG: mặt trước có ô cửa sổ + nan, nóc kín. Không vẽ ra màu, không ghi độ sâu → người chơi không bao giờ thấy.
// Nắng / trăng chỉ còn vào qua ô cửa → vệt nắng hình cửa sổ trên sàn, tường, đồ đạc; mỗi cột kính trả thêm khung để dựng tia sáng.
import * as THREE from 'three';
const BAR = .055, T = .10;
export function roomShade({front: F, top: P}, tall = F.y1 > 4) {
  const pos = [], idx = [], box = (x0, x1, y0, y1, z0, z1) => { if (x1 - x0 < 1e-3 || y1 - y0 < 1e-3) return; const b = pos.length / 3; for (const z of [z0, z1]) for (const y of [y0, y1]) for (const x of [x0, x1]) pos.push(x, y, z);
    for (const q of [0, 2, 1, 1, 2, 3, 4, 5, 6, 5, 7, 6, 0, 1, 4, 1, 5, 4, 2, 6, 3, 3, 6, 7, 0, 4, 2, 2, 4, 6, 1, 3, 5, 3, 7, 5]) idx.push(b + q); };
  const z0 = F.z + .06, z1 = z0 + T, X0 = F.x0 - .5, X1 = F.x1 + .5, Y1 = P.y + .12, W = F.x1 - F.x0, n = 3, pier = tall ? .95 : .75, w = (W - pier * (n + 1)) / n, sill = tall ? .35 : .55, head = tall ? Math.min(5.15, F.y1 - .5) : F.y1 - .4;
  box(X0, X1, Y1, Y1 + .12, P.z0 - .3, z1);                                                      // nóc
  box(X0, X1, -.3, sill, z0, z1); box(X0, X1, head, Y1, z0, z1);                                 // bệ + dạ cửa
  const wins = []; let x = F.x0 + pier, last = X0;
  for (let i = 0; i < n; i++) { box(last, x, sill, head, z0, z1); last = x + w; const nc = Math.max(2, Math.round(w / .62)), nr = Math.round((head - sill) / .78), cols = [];
    for (let c = 1; c < nc; c++) { const u = x + w * c / nc; box(u - BAR / 2, u + BAR / 2, sill, head, z0, z1); } for (let r = 1; r < nr; r++) { const v = sill + (head - sill) * r / nr, b = tall && r === Math.round(nr * .55) ? BAR * 2.4 : BAR; box(x, x + w, v - b / 2, v + b / 2, z0, z1); }
    for (let c = 0; c < nc; c++) cols.push([x + w * c / nc + BAR / 2, x + w * (c + 1) / nc - BAR / 2]); wins.push({x0: x, x1: x + w, y0: sill, y1: head, z: z0, cols}); x += w + pier; }
  box(last, X1, sill, head, z0, z1);
  for (const [a, b] of [[X0, F.x0 - .02], [F.x1 + .02, X1]]) box(a, b, -.3, Y1, F.z - 1.4, z1);   // mép tường hai bên: bịt khe giữa tấm che và tường thật
  for (const [a, b] of [[X0, F.x0 + .02], [F.x1 - .02, X1]]) box(a, b, -.3, Y1, P.z0 - .6, P.z0 + .06);      // góc sau: bịt khe hở giữa hai mảng tường (không thì lọt một vạch nắng)
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({colorWrite: false, depthWrite: false, depthTest: false, side: THREE.DoubleSide})); m.name = 'ROOM_SHADE'; m.castShadow = true; m.receiveShadow = false; m.frustumCulled = false; m.raycast = () => {}; m.renderOrder = -50;
  /** phần nắng chiếu tới điểm p (0..1): dò ngược tia tới tấm che, mép ô cửa mềm 25 cm */
  const lit = (p, d) => { if (p.z > z0 || p.x < X0 || p.x > X1 || p.z < P.z0 - .3) return 1; if (d.z < .03) return 0; const k = (z0 - p.z) / d.z, x = p.x + d.x * k, y = p.y + d.y * k, s = (v, a, b) => Math.min(1, Math.max(0, Math.min(v - a, b - v) / .25 + .5)); let r = 0; for (const q of wins) r = Math.max(r, s(x, q.x0, q.x1) * s(y, q.y0, q.y1)); return r; };
  return {mesh: m, wins, lit};
}
