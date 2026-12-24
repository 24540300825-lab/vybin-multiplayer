import {SFX} from './sfx.js';
// Danh sách map (metadata + asset phụ thuộc). Thêm map mới: xem README → "Thêm map mới".
export const MAP_LIST = {
  living:   {name: 'Phòng khách', icon: '🛋️', desc: 'Phòng khách 2 tầng, cửa sang phòng Vy & Bin', assets: ['map-living', 'map-exterior']},
  vy:       {name: 'Phòng Vy', icon: '🌸', desc: 'Studio của Vy (gác lửng)', assets: ['map-vy', 'map-exterior']},
  bin:      {name: 'Phòng Bin', icon: '🛠️', desc: 'Studio của Bin (gác lửng)', assets: ['map-bin', 'map-exterior']},
  exterior: {name: 'Vườn ngoài nhà', icon: '🌳', desc: 'Sân vườn quanh nhà, cổng & hàng rào', assets: ['map-exterior']},
  // tầng 2 + sân thượng
  game:       {name: 'Phòng Game', icon: '🕹️', desc: 'Tầng 2 trên phòng khách: arcade, bi lắc, cờ, sofa xem TV', assets: ['map-game', 'map-exterior']},
  workshop:   {name: 'Xưởng thủ công', icon: '🧵', desc: 'Tầng 2 trên phòng Bin: bàn chế tạo, tường dụng cụ, giá vẽ + hiên ăn ngoài trời', assets: ['map-workshop', 'map-exterior']},
  memory:     {name: 'Phòng kỷ niệm', icon: '💌', desc: 'Tầng 2 trên phòng Vy: tường ảnh, hộp thư, quỹ chung', assets: ['map-memory', 'map-exterior']},
  greenhouse: {name: 'Vườn kính', icon: '🌿', desc: 'Nhà kính trên sân thượng: trồng cây + góc nghe nhạc', assets: ['map-greenhouse', 'map-exterior']},
  // ===== mùa Giáng sinh, nhà L2: tầng Nhà Giáng sinh thay Vườn kính trên sân thượng (src/season/calendar.js → rooftop) =====
  xmasin:     {name: 'Nhà Giáng sinh', icon: '🎄', desc: 'Sân thượng · lò sưởi, cây thông, bàn gói quà', assets: ['map-xmasin', 'map-exterior'], season: 'christmas'},
  xmasdeck:   {name: 'Sân thượng Giáng sinh', icon: '❄️', desc: 'Ban công quanh Nhà Giáng sinh · góc photobooth, bãi tuần lộc', assets: ['map-xmasdeck', 'map-exterior'], season: 'christmas'},
};
export const DEFAULT_MAP = 'living';
export const isMap = id => Object.prototype.hasOwnProperty.call(MAP_LIST, id);
import {houseLevel} from './house.js';
import {activeSeason, rooftopSeason} from './season/calendar.js';
// map theo mùa (season) chỉ mở khi mùa đó bật; map bị tầng mùa lễ thay thế (vd. Vườn kính trong mùa Giáng sinh ở nhà L2) tạm đóng
export const mapReplacedBy = id => { const r = rooftopSeason(houseLevel()); return (r && r.replaces && r.replaces[id]) || null; };
export const mapOpen = id => {
  if (!isMap(id)) return false;
  const m = MAP_LIST[id];
  if (m.season && activeSeason() !== m.season) return false;
  return !mapReplacedBy(id);
};
// 'map-exterior' trong MAP_LIST = vỏ nhà + vườn
export const extAsset = () => 'map-exterior-l2';
export const mapAssets = id => MAP_LIST[id].assets.map(a => (a === 'map-exterior' ? extAsset() : a));

// Quản lý chuyển map: nạp trước (HTTP cache) + fade + tải lại có giữ phiên.
// (Mỗi map dựng collider/A*/shader riêng nên chuyển map = khởi tạo lại engine; xem README "Giới hạn".)
import {FILES} from './manifest.js';
const warmed = new Set();
export function prefetchMap(id) {
  if (!isMap(id) || warmed.has(id)) return;
  warmed.add(id);
  for (const a of mapAssets(id)) {
    const f = FILES[a]; if (!f) continue;
    fetch(`assets/${f.file}?v=${f.v}`, {priority: 'low'}).then(r => r.arrayBuffer()).catch(() => warmed.delete(id));
  }
}
export function goToMap(id, {fade = true} = {}) {
  try { SFX.play('whoosh'); } catch (e) {}
  try { localStorage.setItem('vyMap', id); sessionStorage.setItem('vyFrom', window.MAPID || ''); } catch (e) {}
  if (fade) { try { sessionStorage.setItem('vyFade', '1'); } catch (e) {} }   // trang mới bắt đầu từ đen rồi hiện dần ra ảnh loading
  const fd = document.getElementById('fade');
  if (fade && fd) fd.classList.add('on');
  // có trang vỏ: chỉ nạp lại khung game (cuộc gọi, nhạc, chat, phiên ở vỏ chạy tiếp không gián đoạn); không có vỏ: tải lại cả trang như cũ
  const sh = window.__vyShell;
  setTimeout(() => { if (sh && sh.go) sh.go(id); else { location.hash = 'map=' + id; location.reload(); } }, fade ? 620 : 0);
}
