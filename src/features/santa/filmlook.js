// SECRET SANTA — CHẤT PHIM CHO ẢNH CHỤP CHUNG: như chụp phim màu bằng máy cơ rồi quét lại. Làm một lần trên tấm ảnh vừa chụp, không đụng gì tới hình đang chạy.
//  Áp ĐỀU cả tấm (chủ dự án 25/12: "bỏ dìm nền bẩn bẩn") — không mặt nạ, không tối nền, không tách người khỏi phòng.
//  · màu phim ấm: đỏ và cam đậm, xanh dương dịu lại, vùng tối ngả nâu đỏ, vùng sáng ngả kem
//  · độ đục: đen không đen hẳn, trắng không trắng hẳn, một lớp sương ống kính mỏng, nét mềm nhẹ
//  · quầng đỏ cam quanh bóng đèn (halation), hạt phim thấy được, bốn góc tối rất nhẹ của ống kính máy cơ
const sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }, cx = c => c.getContext('2d', {willReadFrequently: true});
// khung nháp dùng lại giữa các lần tráng (một lần tráng cần 10 khung cỡ ảnh, tạo mới mỗi lần thì ngốn hàng trăm MB)
const POOL = new Map(); let PK = 0; const tmp = (w, h) => { const k = w + 'x' + h + '#' + PK++, c = POOL.get(k) || mk(w, h); POOL.set(k, c); const g = cx(c); g.globalAlpha = 1; g.filter = 'none'; g.clearRect(0, 0, w, h); return c; };
/** trả bộ nhớ khung nháp (đóng màn chụp) */
export function freeFilm() { for (const c of POOL.values()) c.width = c.height = 0; POOL.clear(); }
/** CÁC LOẠI PHIM. wb = cân bằng trắng · r, g, b = [đen, trắng, gamma] của từng lớp nhũ · con = độ gắt · st = độ đậm màu · hz = độ đục · hal = quầng đèn · gr = hạt · vg = tối góc · leak = vệt lọt sáng */
export const FILMS = {
  gold: {n: 'Nắng vàng', wb: [.93, .875, .87], r: [.085, .985, .96], g: [.052, .945, 1.05], b: [.060, .860, 1.08], con: .65, st: 1.12, hz: .16, hal: 1, gr: .27, vg: .13},
  noel: {n: 'Đêm Noel', wb: [.98, .84, .72], r: [.105, 1.0, .90], g: [.048, .915, 1.06], b: [.048, .770, 1.12], con: .60, st: 1.08, hz: .19, hal: 1.7, gr: .28, vg: .18},
  skin: {n: 'Da mịn', wb: [.95, .925, .90], r: [.075, .985, .88], g: [.066, .965, .91], b: [.078, .905, .93], con: .42, st: .93, hz: .13, hal: .6, gr: .17, vg: .06},
  mint: {n: 'Xanh mát', wb: [.88, .94, .95], r: [.040, .955, 1.03], g: [.062, .975, .94], b: [.090, .945, .95], con: .60, st: 1.02, hz: .12, hal: .5, gr: .21, vg: .10},
  night: {n: 'Phố đêm', wb: [.86, .90, 1.05], r: [.045, .985, 1.08], g: [.055, .950, 1.02], b: [.105, .935, .92], con: .66, st: 1.05, hz: .18, hal: 2.6, gr: .29, vg: .16},
  insta: {n: 'Lấy liền', wb: [.95, .93, .90], r: [.140, .935, .86], g: [.128, .930, .87], b: [.150, .840, .88], con: .28, st: .80, hz: .24, hal: .8, gr: .13, vg: .20},
  old: {n: 'Hết hạn', wb: [.96, .86, .90], r: [.160, .975, .90], g: [.075, .900, 1.05], b: [.140, .800, .90], con: .45, st: .94, hz: .22, hal: 1.2, gr: .38, vg: .16, leak: .42},
  mono: {n: 'Đen trắng', wb: [.96, .96, .96], r: [.058, .965, 1.0], g: [.054, .950, 1.0], b: [.048, .915, 1.0], con: .85, st: 0, hz: .14, hal: .7, gr: .35, vg: .16},
  // bốn phim theo tấm phim cuộn chủ dự án gửi (25/12): tối ngả xanh lục, sáng vàng kem, đen sâu. sh, hi = màu cộng vào vùng tối / vùng sáng
  roll: {n: 'Cuộn phim', wb: [.94, .95, .80], r: [.030, .985, 1.10], g: [.058, .965, 1.02], b: [.058, .800, 1.08], con: .92, st: .98, hz: .10, hal: .8, gr: .30, vg: .15, sh: [-.030, .022, .014], hi: [.02, .012, -.06]},
  flash: {n: 'Đèn flash', wb: [1.04, 1.03, .93], r: [.028, 1.0, 1.10], g: [.044, .985, 1.08], b: [.054, .870, 1.06], con: .95, st: 1.02, hz: .08, hal: .7, gr: .24, vg: .30, sh: [-.022, .012, .020], hi: [.015, .015, -.03]},
  bar: {n: 'Quán đêm', wb: [1.0, .84, .62], r: [.040, .990, 1.08], g: [.042, .900, 1.12], b: [.040, .640, 1.22], con: .85, st: 1.06, hz: .15, hal: 1.8, gr: .32, vg: .22, sh: [-.012, .016, .004], hi: [.02, .0, -.04]},
  thrift: {n: 'Tiệm đồ cũ', wb: [.94, .97, .78], r: [.062, .960, .94], g: [.082, .965, .90], b: [.070, .740, 1.0], con: .62, st: .80, hz: .17, hal: .6, gr: .28, vg: .12, sh: [-.022, .020, .006], hi: [.01, .015, -.05]},
  none: {n: 'Không phim'},
};
/** trả canvas mới, cùng cỡ */
export function filmLook(src, film = 'gold', seed = 7, rim = false) { const o = tone(src, film, seed); return rim ? strip(o, seed) : o; }
/** viền cuộn phim: hai dải lỗ răng, chữ và vạch in ở mép, thấy một chút của khung bên cạnh */
function strip(im, seed) {
  const W = im.width, H = im.height, c = mk(W, H), g = cx(c), k = H / 900, ph = 690 * k, pw = ph * W / H, x0 = (W - pw) / 2, y0 = (H - ph) / 2, gap = 26 * k; g.fillStyle = '#0b0c0a'; g.fillRect(0, 0, W, H); g.imageSmoothingQuality = 'high';
  for (const j of [-1, 0, 1]) { g.save(); g.beginPath(); g.roundRect(x0 + j * (pw + gap), y0, pw, ph, 7 * k); g.clip(); if (j) g.globalAlpha = .82; g.drawImage(im, x0 + j * (pw + gap), y0, pw, ph); g.restore(); }
  const step = 74 * k, off = (seed % 60) * k; for (const y of [30 * k, H - 74 * k]) for (let x = -off; x < W; x += step) { g.fillStyle = '#efe9d6'; g.beginPath(); g.roundRect(x, y, 34 * k, 44 * k, 8 * k); g.fill(); g.strokeStyle = 'rgba(214,120,40,.35)'; g.lineWidth = 2 * k; g.stroke(); }
  g.fillStyle = '#e3a552'; g.font = `600 ${17 * k}px "Courier New",monospace`; g.textBaseline = 'middle'; const d = new Date(), dm = `${String(d.getDate()).padStart(2, '0')} ${String(d.getMonth() + 1).padStart(2, '0')}`; g.fillText(`VY & BIN  ${dm}  ${String(seed).padStart(4, '0')}`, x0 + 40 * k, 15 * k); g.fillText(`${1 + seed % 36}A`, x0 + pw * .62, 15 * k); g.fillText(`VIBE LAB 400  ${dm}`, x0 + pw * .55, H - 14 * k); g.fillText(`${1 + seed % 36}`, x0 + 40 * k, H - 14 * k);
  let z = seed * 9301 + 7; for (let x = x0 + pw * .20, i = 0; i < 34; i++) { z = (z * 1103515245 + 12345) & 0x7fffffff; const w = (2 + (z >> 8) % 4) * k; if (i & 1) g.fillRect(x, H - 23 * k, w, 17 * k); x += w; } return c;
}
function tone(src, film, seed) {
  const F = FILMS[film] || FILMS.gold; PK = 0; if (!F.wb) { const c = mk(src.width, src.height); cx(c).drawImage(src, 0, 0); return c; }
  const W = src.width, H = src.height, out = mk(W, H), g = cx(out), sw = Math.round(W / 4), sh = Math.round(H / 4);
  g.filter = `blur(${(H * .00055).toFixed(2)}px)`; g.drawImage(src, 0, 0); g.filter = 'none';   // nét mềm của ống kính cũ
  const wide = (c0, px) => { const c = tmp(sw, sh), k = cx(c); k.filter = `blur(${px}px)`; k.drawImage(c0, 0, 0, sw, sh); const f = tmp(W, H), q = cx(f); q.imageSmoothingQuality = 'high'; q.drawImage(c, 0, 0, W, H); return q.getImageData(0, 0, W, H).data; };
  // nguồn sáng thật (bóng đèn, nến, lửa): sáng VÀ ngả vàng, nhỏ — áo lông trắng và giấy trên bàn không được loang
  const s = tmp(sw, sh), sg = cx(s); sg.drawImage(src, 0, 0, sw, sh); const S = sg.getImageData(0, 0, sw, sh), sd = S.data, t = tmp(sw, sh), tg = cx(t); tg.filter = `blur(${sh * .022}px)`; tg.drawImage(src, 0, 0, sw, sh); const T = tg.getImageData(0, 0, sw, sh).data;
  for (let i = 0; i < sd.length; i += 4) { const r = sd[i], b = sd[i + 2], l = r * .55 + sd[i + 1] * .45, k = Math.max(sm(200, 248, l) * sm(28, 80, r - b), sm(190, 235, l) * sm(70, 110, l - T[i] * .55 - T[i + 1] * .45) * (i / 4 < sw * sh * .42 ? 1 : 0)); sd[i] = 255 * k; sd[i + 1] = 120 * k; sd[i + 2] = 48 * k; } sg.putImageData(S, 0, 0);
  const G1 = wide(s, sh * .010), G2 = wide(s, sh * .045), Z = wide(src, sh * .030);
  // đường cong từng lớp nhũ: chân mềm, vai mềm; ba kênh lệch nhau nên tối ngả đỏ nâu, sáng ngả kem
  const N = 2048, lut = ([lo, hi, gm]) => { const t = new Float32Array(N + 1); for (let i = 0; i <= N; i++) { const x = Math.pow(i / N * 1.6, gm), y = x < .55 ? x : .55 + .45 * (1 - Math.exp(-(x - .55) / .45)); t[i] = lo + (hi - lo) * (y * (1 - F.con) + y * y * (3 - 2 * y) * F.con); } return x => t[x <= 0 ? 0 : x >= 1.6 ? N : (x / 1.6 * N) | 0]; };
  const cr = lut(F.r), cg = lut(F.g), cb = lut(F.b), [w0, w1, w2] = F.wb, hl = F.hal, L0 = F.leak || 0, SH = F.sh || [0, 0, 0], HI = F.hi || [0, 0, 0];
  let z = (seed * 7919) >>> 0 || 1; const rnd = () => { z ^= z << 13; z >>>= 0; z ^= z >>> 17; z ^= z << 5; z >>>= 0; return z / 4294967296 - .5; };
  // hạt: nhiễu cùng cỡ ảnh, làm mềm một chút để hạt tròn; phần lớn là hạt sáng tối, chỉ lệch màu rất ít
  const n0 = tmp(W, H), ng = cx(n0), ni = ng.createImageData(W, H); for (let i = 0; i < ni.data.length; i += 4) { const v = (rnd() + rnd()) * 125, c = 60; ni.data[i] = 128 + v + c * rnd(); ni.data[i + 1] = 128 + v + c * rnd(); ni.data[i + 2] = 128 + v + c * rnd(); ni.data[i + 3] = 255; } ng.putImageData(ni, 0, 0);
  const n1 = tmp(W, H), nq = cx(n1); nq.filter = `blur(${(H * .00072).toFixed(2)}px)`; nq.drawImage(n0, 0, 0); const Nn = nq.getImageData(0, 0, W, H).data;
  const I = g.getImageData(0, 0, W, H), d = I.data;
  for (let y = 0, i = 0; y < H; y++) for (let x = 0; x < W; x++, i += 4) {
    const k = F.hz; let r = d[i] / 255 * (1 - k) + Z[i] / 255 * k * 1.25, gn = d[i + 1] / 255 * (1 - k) + Z[i + 1] / 255 * k * 1.1, b = d[i + 2] / 255 * (1 - k) + Z[i + 2] / 255 * k;
    // cân bằng ánh đèn vàng + các lớp màu lấn nhau như phim thật
    r *= w0; gn *= w1; b *= w2; const R = r * .94 + gn * .08 - b * .02, Gg = r * .05 + gn * .93 + b * .02, B = r * .03 + gn * .10 + b * .87;
    r = R + (G1[i] * .35 + G2[i] * 1.3) / 255 * hl; gn = Gg + (G1[i + 1] * .25 + G2[i + 1] * .75) / 255 * hl; b = B + G2[i + 2] / 255 * .2 * hl; if (L0) { const e = L0 * sm(.62, 1.02, x / W + .10 * Math.sin(y / H * 5 + seed)) * (.6 + .4 * Math.sin(y / H * 3 + 1)); r += e; gn += e * .34; b += e * .12; }
    const m = r * .3 + gn * .59 + b * .11, st = F.st; r = m + (r - m) * st; gn = m + (gn - m) * st; b = m + (b - m) * st;
    const vg = 1 - F.vg * sm(.45, .95, Math.hypot(x / W - .5, y / H - .5) * 1.25);
    r = cr(r * vg); gn = cg(gn * vg); b = cb(b * vg);
    const l = r * .3 + gn * .59 + b * .11; if (F.sh) { const q = 1 - sm(.10, .62, l), h = sm(.45, .95, l); r += SH[0] * q + HI[0] * h; gn += SH[1] * q + HI[1] * h; b += SH[2] * q + HI[2] * h; } const a = F.gr * (.45 + .55 * sm(.02, .3, l)) * (1 - .55 * sm(.55, .95, l));
    d[i] = (r + (Nn[i] / 255 - .5) * a) * 255; d[i + 1] = (gn + (Nn[i + 1] / 255 - .5) * a) * 255; d[i + 2] = (b + (Nn[i + 2] / 255 - .5) * a) * 255;
  }
  g.putImageData(I, 0, 0); return out;
}
