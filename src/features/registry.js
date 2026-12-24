// DANH SÁCH TÍNH NĂNG ĐANG BẬT. Thêm 1 dòng để bật, xoá/ghi chú 1 dòng để tắt — không cần đụng file nào khác.
// Mỗi mục là hàm import động (chỉ tải khi bật). Xem docs/EXTENDING.md và src/features/_template.js.
export const FEATURES = [
  // () => import('./vi-du-vay-tay.js'),
  () => import('./khoai-nong.js'),   // minigame Khoai nóng (🥔) — rượt nhau ngoài vườn
  () => import('./tat-den-di-tron.js'),   // minigame Tắt đèn đi trốn (🔦) — trong nhà
  () => import('./workroom.js'),   // PHÒNG VY — Workroom: ghim START WORKING ở bàn phòng Vy (chỉ chủ phòng)
  () => import('./seasons.js'),    // MÙA LỄ: lời chào, tuyết Giáng sinh
  () => import('./photo.js'),      // 📸 chế độ chụp ảnh (khung 9:16, 1:1, viền mùa lễ)
  () => import('./photobooth.js'), // 🎞 VIBE LAB PHOTOBOOTH: ghim booth trên sân thượng → studio riêng (Concept BG / Photobooth, solo / cặp đôi)
  () => import('./wardrobe.js'),   // 👗 tủ đồ: trang phục mùa lễ, đồng bộ cho người kia
  () => import('./xmas-ride.js'),   // 🦌 cưỡi tuần lộc (Giáng sinh, sân thượng nhà L2 — bãi phải)
  () => import('./secret-santa.js'),   // 🎁 Secret Santa (Nhà Giáng sinh, hai người) — tắt: xoá dòng này
  () => import('./play-together.js'),   // 🤝 rủ người kia cưỡi tuần lộc / Secret Santa từ bất cứ phòng nào
  () => import('./ambient-dialogue.js'),   // 💬 thoại tự động của nhân vật (giọng Anh thu sẵn + phụ đề) — tắt: xoá dòng này
  () => import('./fireworks.js'),  // 🎆 pháo hoa Năm mới + giao thừa (cả hai online, đếm ngược 10 giây)
];
