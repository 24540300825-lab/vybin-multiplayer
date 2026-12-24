// Danh sách phông photobooth (ảnh dựng từ vải + phụ kiện 3D thật: tools/photobooth/backdrops/).
// sh / hi = màu bóng / màu sáng kiểu toon (chỉnh được trong game), k = độ toon, col = màu vải chính (ám nhẹ midtone), spark = lấp lánh, bulb = đèn, g = độ sáng
export const BACKDROPS = [
  {id: 'santa', g: 1.45, name: 'Nhung ông già Noel', col: '#b3121c', sh: '#7a2a78', hi: '#ffd9a8', k: 0.6, spark: 0.5},
  {id: 'pinegarland', g: 1.5, name: 'Vòng lá thông', col: '#e4d5bd', sh: '#e0a088', hi: '#fff0d2', k: 0.6, bulb: 1},
  {id: 'emerald', name: 'Rạp ngọc lục bảo', col: '#0f6048', sh: '#1f5a86', hi: '#ffe9a6', k: 0.6, bulb: 1},
  {id: 'bows', g: 1.42, name: 'Tường nơ đỏ', col: '#f1e2cd', sh: '#e6ac98', hi: '#fff3dc', k: 0.5, spark: 0.4},
  {id: 'baubles', g: 1.5, name: 'Quả châu nhung rêu', col: '#1d3b26', sh: '#2c4f7c', hi: '#ffe6a8', k: 0.6, spark: 0.7},
  {id: 'goldsequin', g: 1.2, name: 'Sequin vàng', col: '#e2b56a', sh: '#a05c50', hi: '#fff0b8', k: 0.5, spark: 1},
  {id: 'icesequin', name: 'Sequin băng', col: '#9fb9ea', sh: '#5b63c4', hi: '#f2f6ff', k: 0.5, spark: 1},
  {id: 'tinsel', name: 'Kim tuyến sợi vàng', col: '#d79c4a', sh: '#8c4458', hi: '#fff0c0', k: 0.5, spark: 1},
  {id: 'snowtulle', g: 1.2, name: 'Voan tuyết', col: '#9db6e4', sh: '#6f7fd6', hi: '#fff4e0', k: 0.6, bulb: 1},
  {id: 'coquette', g: 1.45, name: 'Satin nơ ngọc trai', col: '#f0bfc0', sh: '#b678ae', hi: '#fff0e4', k: 0.6, spark: 0.4},
  {id: 'candy', g: 1.35, name: 'Kẹo gậy', col: '#e6808a', sh: '#d8789a', hi: '#fff6e6', k: 0.6, spark: 0.4},
  {id: 'tartan', name: 'Len caro', col: '#a4101c', sh: '#6a3a86', hi: '#ffe2ae', k: 0.6, bulb: 1},
  {id: 'midnight', g: 1.4, name: 'Đêm trăng sao', col: '#16245c', sh: '#4b3aa0', hi: '#cfe0ff', k: 0.6, spark: 1},
  {id: 'winecrystal', g: 1.4, name: 'Rượu vang pha lê', col: '#5c0a22', sh: '#6a2a86', hi: '#ffd0d6', k: 0.6, spark: 0.4},
  {id: 'knit', g: 1.35, name: 'Len vặn thừng', col: '#eadfcd', sh: '#e8ab90', hi: '#fff2da', k: 0.6, spark: 0.2},
];
export const bdOf = id => BACKDROPS.find(b => b.id === id) || BACKDROPS[0];
