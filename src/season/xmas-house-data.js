// Trang trí Giáng sinh trên NHÀ L1/L2 (gói VibeLab L1/L2, 22 món VLX_*). Lưới: assets/xmas-garden/house.glb (KIT=house); chậu hiên dùng chung lưới WG_06 của kit vườn.
// [loại, x, y, z, tỉ lệ, xoay, node ngoại thất mà nó bám vào (ẩn node → ẩn món)] — toạ độ vườn, y nguyên bản bàn giao
const F = [.78, .68, .58];
export const HOUSE = [
  ['VLX_WindowFir', -7.51, .36576, -.89, F, 0, 'L2_Upgrade_Bin_Front'], ['VLX_WindowFir', -2.51, .36576, -.89, F, 0, 'L2_Upgrade_Bin_Front'],
  ['VLX_WindowFir', 1.99, .36576, 1.11, F, 0, 'L2_Upgrade_Living_Front'], ['VLX_WindowFir', 7.99, .36576, 1.11, F, 0, 'L2_Upgrade_Living_Front'],
  ['VLX_WindowFir', 12.49, .36576, -.89, F, 0, 'L2_Upgrade_Vy_Front'], ['VLX_WindowFir', 17.49, .36576, -.89, F, 0, 'L2_Upgrade_Vy_Front'],
  ['WG_06_Winter_Urn', 3.25, -.024, 2.05, .79, 0, 'L2_Upgrade_Entrance'], ['WG_06_Winter_Urn', 6.75, -.024, 2.05, .79, 0, 'L2_Upgrade_Entrance'],
  ['VLX_Rail_Bin', 0, 0, 0, 1, 0, 'L2_Bin_Rail'], ['VLX_Rail_Vy', 0, 0, 0, 1, 0, 'L2_Vy_Rail'],
  ['VLX_Lights_Top', 0, 0, 0, 1, 0, 'L2_Game_Shell'], ['VLX_Lights_Fascia', 0, 0, 0, 1, 0, 'L2_Living_Deck'],
  ['VLX_Lights_BinDeck', 0, 0, 0, 1, 0, 'L2_Bin_Deck'], ['VLX_Lights_VyDeck', 0, 0, 0, 1, 0, 'L2_Vy_Deck'],
  ['VLX_Lights_Workshop', 0, 0, 0, 1, 0, 'L2_Workshop_Roof'], ['VLX_Lights_Memory', 0, 0, 0, 1, 0, 'L2_Memory_Roof'],
  ['VLX_Wreath', 0, 0, 0, 1, 0, 'Facade_Living_Front'],
];
// 10 vệt sáng ấm hắt tường của gói (PointLight 0xffb65e, tầm 3,2 m / 2,4 m) → mượn vũng sáng uLP của shader (toon không dùng PointLight)
export const WASH = [[-8, 6.15, -.5, 3.2, .8], [-4, 6.15, -.5, 3.2, .8], [1, 6.15, 1.45, 3.2, .8], [4, 6.15, 1.45, 3.2, .8], [7, 6.15, 1.45, 3.2, .8], [11.5, 6.15, -.5, 3.2, .8], [15, 6.15, -.5, 3.2, .8], [18.5, 6.15, -.5, 3.2, .8], [3.65, 2.3, 1.65, 2.4, 1.2], [6.35, 2.3, 1.65, 2.4, 1.2]];
