// ĐỒ HOẠ DỮ LIỆU (Director's Bible §03, §14): mỗi loại dữ liệu một hình riêng, đọc được không cần màu. Không dùng một kiểu thanh cho mọi thứ.
import {ic} from './icons.js';
const nf = n => Number(n || 0).toLocaleString('vi-VN');
const THUMB = new Set('armchair basket bookcase books cactus chair_cushion coat_rack coffee_table frame g_autumn g_bigtree g_bush g_cactus g_conifer g_fern g_flower g_grass g_log g_mushroom g_palm g_reed g_rock g_sapling g_stump g_tree lamp lamp_floor pillow_pink plant_mini pot_wood rug_rect shelf side_table sofa_blue speaker stool table_round tv_retro'.split(' '));
const MAT = {wood: 'logs', stone: 'mountain', fiber: 'leaf', cloth: 'scroll', metal: 'nut'};   // nguyên liệu chưa có model → icon Lucide, không vẽ hình giả
export const itemArt = id => THUMB.has(id) ? `<img src="assets/ui/items/${id}.v1.webp" alt="" loading="lazy" draggable="false">` : ic(MAT[id] || 'bag');

/** tiến độ: 1 bước → ô dấu rỗng / đóng dấu · 2–12 bước → từng vạch thật · hơn 12 → một đường + số */
export function steps(done, total, {parts = null} = {}) {
  total = Math.max(1, total | 0); done = Math.max(0, Math.min(total, Math.floor(done || 0)));
  if (total === 1) return `<span class="dm-stamp${done ? ' on' : ''}">${done ? ic('check') : ''}</span>`;
  if (total <= 12) { let h = ''; for (let i = 0; i < total; i++) { const who = parts ? (i < parts.bin ? 'b' : i < parts.bin + parts.vy ? 'v' : '') : i < done ? 'on' : ''; h += `<i class="${who}"></i>`; } return `<span class="dm-ticks" role="img" aria-label="${done} trên ${total}">${h}</span>`; }
  const p = parts ? `<i class="b" style="width:${parts.bin / total * 100}%"></i><i class="v" style="width:${parts.vy / total * 100}%"></i>` : `<i class="on" style="width:${done / total * 100}%"></i>`;
  return `<span class="dm-line" role="img" aria-label="${nf(done)} trên ${nf(total)}">${p}</span>`;
}
export const SKILL = {creative: 'brush', garden: 'sprout', fishing: 'fish', explore: 'compass', craft: 'hammer'};
export const ACHV = {'Lần đầu': 'house', 'Khám phá': 'compass', 'Nhà cửa': 'sofa', 'Sáng tạo': 'brush', 'Cùng nhau': 'users', 'Xã hội': 'chat', 'Tiến trình': 'flag'};
/** huy hiệu thành tựu: khoá = viền đứt + ổ khoá nhỏ · đang làm = viền liền · đạt = nền đặc */
export const emblem = (icon, state) => `<span class="dm-emb ${state}">${ic(icon)}</span>`;
