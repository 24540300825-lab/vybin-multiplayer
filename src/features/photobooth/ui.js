// PHOTOBOOTH — giao diện (kính mờ, viền mảnh ánh vàng, hiện đại, tối giản) + dữ liệu khung ảnh.
export const FRAMES = [
  // ô ảnh = lỗ trong suốt của PNG (đo tự động) nới 10 px để ảnh lót kín mép
  {id: 'grid_bow', name: 'Nơ đỏ · 4 ô', w: 1200, h: 1800, slots: [[162, 183, 408, 525], [630, 177, 408, 531], [162, 767, 408, 538], [630, 767, 408, 538]]},
  {id: 'hero_ginger', name: 'Bánh gừng · Hero + 2', w: 1200, h: 1800, slots: [[111, 176, 976, 616], [111, 835, 466, 461], [621, 835, 466, 461]]},
  {id: 'story_green', name: 'Story xanh', w: 1200, h: 1800, slots: [[161, 172, 517, 800], [723, 195, 317, 322], [723, 565, 317, 407], [161, 1015, 877, 422]]},
  {id: 'strip_blue', name: 'Dải xanh', w: 600, h: 1800, slots: [[79, 106, 441, 273], [79, 421, 441, 286], [79, 750, 441, 286], [79, 1078, 441, 286]]},
  {id: 'strip_red_bin', name: 'Dải đỏ · Bin', w: 600, h: 1800, who: 'bin', slots: [[65, 122, 470, 281], [65, 432, 470, 310], [65, 771, 470, 310], [65, 1110, 470, 310]]},
  {id: 'strip_red_vy', name: 'Dải đỏ · Vy', w: 600, h: 1800, who: 'vy', slots: [[65, 124, 470, 279], [65, 432, 470, 310], [65, 771, 470, 310], [65, 1110, 470, 310]]},
  {id: 'pano_bin', name: 'Toàn cảnh · Bin', w: 1800, h: 1344, who: 'bin', slots: [[171, 143, 1456, 456], [171, 639, 456, 316], [670, 639, 456, 316], [1172, 639, 456, 316]]},
  {id: 'pano_vy', name: 'Toàn cảnh · Vy', w: 1800, h: 1344, who: 'vy', slots: [[171, 143, 1456, 456], [171, 639, 456, 316], [670, 639, 456, 316], [1172, 639, 456, 316]]},
].map(f => ({...f, slots: f.slots.map(([x, y, w, h]) => [x - 10, y - 10, w + 20, h + 20])}));
export const CARD = {w: 1668, h: 1072, slot: [114 - 6, 131 - 6, 1440 + 12, 810 + 12]};
export const FILTERS = [
  {id: 'none', name: 'Gốc'}, {id: 'warm', name: 'Nắng'}, {id: 'film', name: 'Phim'}, {id: 'soft', name: 'Sương'}, {id: 'cool', name: 'Tuyết'}, {id: 'mono', name: 'Mực'},
];
// lọc màu bằng pixel (chạy được cả Safari không có ctx.filter)
export function applyFilter(g, w, h, id) {
  if (id === 'none') return;
  const d = g.getImageData(0, 0, w, h), p = d.data;
  for (let i = 0; i < p.length; i += 4) {
    let r = p[i] / 255, gg = p[i + 1] / 255, b = p[i + 2] / 255;
    const l = r * 0.299 + gg * 0.587 + b * 0.114;
    if (id === 'warm') { r = r * 1.06 + 0.02; gg = gg * 1.0 + 0.01; b = b * 0.88; }
    else if (id === 'cool') { r = r * 0.92 + 0.02; gg = gg * 0.98 + 0.02; b = b * 1.06 + 0.04; const s = 0.82; r = l + (r - l) * s; gg = l + (gg - l) * s; b = l + (b - l) * s; }
    else if (id === 'film') { const c = x => 0.06 + 0.88 * (x - 0.5) * 1.08 + 0.44; r = c(r) * 1.02; gg = c(gg); b = c(b) * 0.94 + 0.03; const s = 0.85; r = l + (r - l) * s; gg = l + (gg - l) * s; b = l + (b - l) * s; }
    else if (id === 'soft') { r = r * 0.9 + 0.1; gg = gg * 0.9 + 0.1; b = b * 0.9 + 0.11; }
    else if (id === 'mono') { const m = Math.min(1, Math.max(0, (l - 0.5) * 1.12 + 0.52)); r = m * 1.02; gg = m; b = m * 0.96; }
    p[i] = Math.max(0, Math.min(255, r * 255)); p[i + 1] = Math.max(0, Math.min(255, gg * 255)); p[i + 2] = Math.max(0, Math.min(255, b * 255));
  }
  g.putImageData(d, 0, 0);
}
// vẽ ảnh phủ kín ô (cover)
export function drawCover(g, img, x, y, w, h) {
  const iw = img.width, ih = img.height, s = Math.max(w / iw, h / ih), sw = w / s, sh = h / s;
  g.drawImage(img, (iw - sw) / 2, (ih - sh) / 2, sw, sh, x, y, w, h);
}
// đặt ảnh vào ô theo căn chỉnh của người dùng: t.s ≥ 1 (1 = vừa phủ kín), t.x / t.y ∈ [−1, 1] = dời trong phần dư → luôn phủ kín ô
export function drawPlaced(g, img, x, y, w, h, t = {s: 1, x: 0, y: 0}) {
  const iw = img.width, ih = img.height, s = Math.max(w / iw, h / ih) * Math.max(1, t.s || 1);
  const dw = iw * s, dh = ih * s, ox = (dw - w) / 2, oy = (dh - h) / 2;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  g.drawImage(img, x - ox + (t.x || 0) * ox, y - oy + (t.y || 0) * oy, dw, dh);
  g.restore();
}
// PDF 1 trang nhúng JPEG (không cần thư viện)
export function jpegToPdf(jpeg, w, h) {
  const pw = (w * 72 / 300).toFixed(2), ph = (h * 72 / 300).toFixed(2), enc = new TextEncoder();
  const parts = [], offs = []; let len = 0;
  const add = x => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); len += b.length; };
  add('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  const obj = (n, body) => { offs[n] = len; add(n + ' 0 obj\n'); body(); add('\nendobj\n'); };
  obj(1, () => add('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => add('<< /Type /Pages /Kids [3 0 R] /Count 1 >>'));
  obj(3, () => add(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`));
  obj(4, () => { add(`<< /Type /XObject /Subtype /Image /Width ${w} /Height ${h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`); add(jpeg); add('\nendstream'); });
  const cs = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  obj(5, () => add(`<< /Length ${cs.length} >>\nstream\n${cs}\nendstream`));
  const x = len; let t = 'xref\n0 6\n0000000000 65535 f \n';
  for (let i = 1; i <= 5; i++) t += String(offs[i]).padStart(10, '0') + ' 00000 n \n';
  add(t + `trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${x}\n%%EOF`);
  return new Blob(parts, {type: 'application/pdf'});
}

export const CSS = `
#pbUI{position:fixed;inset:0;z-index:9500;pointer-events:none;font-family:'Be Vietnam Pro','Nunito Sans',system-ui,sans-serif;color:#f4efe5;--g:#e8d19f;--g2:rgba(233,201,143,.55);--ink:rgba(18,14,22,.55);--bin:#7fb4ff;--vy:#ff8fc0}
#pbUI *{box-sizing:border-box}
#pbUI .serif{font-family:'Be Vietnam Pro',system-ui,sans-serif;font-weight:600;letter-spacing:-.005em}
#pbUI .glass{pointer-events:auto;color:#fff8ee;background:linear-gradient(168deg,rgba(30,42,66,.94),rgba(14,21,35,.92));
  border:1px solid rgba(232,209,159,.26);border-radius:24px;box-shadow:0 20px 60px rgba(0,0,0,.55),inset 0 1px 0 rgba(255,255,255,.14);text-shadow:0 1px 2px rgba(0,0,0,.5)}
#pbUI .glass::before{content:'';position:absolute;inset:7px;border-radius:16px;border:1px solid var(--g2);opacity:.35;pointer-events:none}
#pbUI .glass::after{content:'';position:absolute;left:50%;top:-1px;width:120px;height:2px;translate:-50% 0;background:linear-gradient(90deg,transparent,var(--g),transparent);opacity:.9;pointer-events:none}
#pbUI button{font:inherit;color:inherit;cursor:pointer;border:0;background:none}
#pbUI .btn{padding:10px 18px;border-radius:999px;border:1px solid rgba(255,236,200,.35);background:rgba(255,245,230,.08);transition:background .2s,color .2s,box-shadow .25s,transform .25s cubic-bezier(.34,1.45,.64,1);font-weight:700;letter-spacing:.02em}
#pbUI .btn:hover{background:rgba(255,245,230,.18);box-shadow:0 0 18px rgba(233,201,143,.35)}
#pbUI .btn.pri{background:linear-gradient(180deg,#f6e4bb 0%,#e3c58c 52%,#c9a467 100%);color:#231a0b;border-color:transparent;box-shadow:0 6px 24px rgba(217,169,94,.45)}
#pbUI .btn.pri:hover{filter:brightness(1.06);box-shadow:0 0 26px rgba(243,217,166,.7)}
#pbUI .btn[disabled]{opacity:.4;pointer-events:none}
#pbUI .seg{display:flex;gap:4px;padding:4px;border-radius:999px;background:rgba(4,8,15,.45);border:1px solid rgba(255,236,200,.18)}
#pbUI .seg button{flex:1;padding:8px 14px;border-radius:999px;font-weight:700;opacity:.9;transition:background .2s,color .2s,box-shadow .25s,transform .25s cubic-bezier(.34,1.45,.64,1);white-space:nowrap}
#pbUI .seg button.on{background:linear-gradient(180deg,#f6e4bb 0%,#e3c58c 52%,#c9a467 100%);color:#231a0b;opacity:1;box-shadow:0 0 16px rgba(233,201,143,.5);text-shadow:none}
#pbUI .lbl{font-size:11px;text-transform:uppercase;letter-spacing:.22em;color:#e8d19f;margin:16px 2px 8px;font-weight:600}
#pbUI .fade{animation:pbIn .32s cubic-bezier(.2,.8,.2,1) both}
@keyframes pbIn{from{opacity:0;transform:translateY(10px) scale(.985)}to{opacity:1;transform:none}}
@keyframes pbOut{to{opacity:0;transform:translateY(-8px) scale(.985)}}
#pbUI .out{animation:pbOut .35s ease-in both}
/* bảng chọn */
#pbUI .panel,#pbUI .inv{backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px)}
#pbUI .panel{position:absolute;left:50%;top:50%;translate:-50% -50%;width:min(860px,94vw);max-height:92vh;overflow:auto;padding:26px 28px 22px}
#pbUI .panel h1{margin:0;font-size:26px;font-weight:600;text-align:center}
#pbUI .panel .sub{text-align:center;font-size:12px;opacity:.6;letter-spacing:.3em;margin-top:4px}
#pbUI .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:12px}
#pbUI .card{position:relative;border-radius:14px;overflow:hidden;border:1px solid rgba(255,236,200,.2);background:rgba(0,0,0,.25);transition:all .3s;aspect-ratio:16/10;cursor:pointer}
#pbUI .card.tall{aspect-ratio:3/4}
#pbUI .card img,#pbUI .card video{width:100%;height:100%;object-fit:cover;display:block;transition:transform .5s}
#pbUI .card.fr img{object-fit:contain;padding:8px}
#pbUI .card:hover img{transform:scale(1.04)}
#pbUI .card span{position:absolute;left:0;right:0;bottom:0;padding:18px 10px 8px;font-size:12px;font-weight:700;background:linear-gradient(transparent,rgba(10,6,12,.75))}
#pbUI .card.on{border-color:var(--g);box-shadow:0 0 0 2px var(--g),0 0 24px rgba(233,201,143,.45)}
#pbUI .pbo{position:absolute;left:14px;top:70px;width:220px;max-height:calc(100vh - 240px);overflow:auto;padding:4px 14px 14px;pointer-events:auto;transition:opacity .3s}
#pbUI .pbo.busy{opacity:.35;pointer-events:none}
#pbUI .pbo .lbl{margin-top:12px}
#pbUI .pbo .frs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#pbUI .pbo .frs button{padding:0;height:78px;border-radius:8px;border:2px solid rgba(255,255,255,.18);background:rgba(255,255,255,.06);overflow:hidden;cursor:pointer}
#pbUI .pbo .frs button.on{border-color:var(--g);box-shadow:0 0 12px rgba(233,201,143,.55)}
#pbUI .pbo .frs img{width:100%;height:100%;object-fit:contain;display:block}
#pbUI .row{display:flex;gap:14px;align-items:center;flex-wrap:wrap}
#pbUI .peer{display:flex;align-items:center;gap:10px;padding:10px 14px;border-radius:14px;background:rgba(0,0,0,.2);border:1px solid rgba(255,236,200,.14);font-size:13px}
#pbUI .dot{width:9px;height:9px;border-radius:50%;background:#777;box-shadow:0 0 8px currentColor}
#pbUI .dot.on{background:#7be3a2;color:#7be3a2}#pbUI .dot.busy{background:#f3c66b;color:#f3c66b}
#pbUI .foot{display:flex;justify-content:space-between;align-items:center;margin-top:20px;gap:10px;flex-wrap:wrap}
#pbUI .x{position:absolute;right:14px;top:12px;width:34px;height:34px;border-radius:50%;font-size:18px;opacity:.7;z-index:2}
#pbUI .x:hover{opacity:1;background:rgba(255,255,255,.1)}
/* sân khấu chụp */
#pbUI .black{position:absolute;inset:0;background:#000;transition:opacity .8s;pointer-events:auto}
#pbUI .pp{position:absolute;outline:200vmax solid rgb(8,6,10);border-radius:4px;box-shadow:0 0 0 1px rgba(255,240,215,.7),0 0 30px rgba(233,201,143,.25);transition:all .7s cubic-bezier(.65,0,.25,1);pointer-events:none}
#pbUI .pp i{position:absolute;width:18px;height:18px;border:2px solid var(--g)}
#pbUI .pp i:nth-child(1){left:-6px;top:-6px;border-right:0;border-bottom:0}#pbUI .pp i:nth-child(2){right:-6px;top:-6px;border-left:0;border-bottom:0}
#pbUI .pp i:nth-child(3){left:-6px;bottom:-6px;border-right:0;border-top:0}#pbUI .pp i:nth-child(4){right:-6px;bottom:-6px;border-left:0;border-top:0}
#pbUI .top{position:absolute;left:50%;top:14px;translate:-50% 0;display:flex;gap:10px;align-items:center;padding:8px 14px}
#pbUI .shots{display:flex;gap:6px}
#pbUI .shots b{width:10px;height:10px;border-radius:50%;border:1px solid var(--g);transition:all .3s}
#pbUI .shots b.on{background:var(--g);box-shadow:0 0 10px var(--g)}
#pbUI .shots b.cur{transform:scale(1.35);box-shadow:0 0 0 3px rgba(233,201,143,.25)}
#pbUI .dock{position:absolute;left:50%;bottom:14px;translate:-50% 0;width:min(980px,96vw);padding:12px 14px;display:flex;gap:12px;align-items:center}
#pbUI .poses{flex:1;display:flex;gap:8px;overflow-x:auto;padding:4px 2px;scrollbar-width:none}
#pbUI .pose{position:relative;flex:0 0 66px;height:84px;border-radius:14px;background:rgba(0,0,0,.22);border:1px solid rgba(255,236,200,.18);transition:all .22s;display:flex;align-items:center;justify-content:center}
#pbUI .pose img{height:70px;opacity:.9;filter:drop-shadow(0 0 6px rgba(255,236,200,.25));transition:transform .25s}
#pbUI .pose:hover{background:rgba(255,245,230,.12)}#pbUI .pose:hover img{transform:translateY(-3px) scale(1.04)}
#pbUI .pose.cur{border-color:var(--g);box-shadow:0 0 0 1px var(--g),0 0 18px rgba(233,201,143,.5)}
#pbUI .pose.me{box-shadow:0 0 0 2px var(--mc),0 0 22px var(--mc);animation:pbPulse 1.1s ease-in-out infinite}
#pbUI .pose.them{box-shadow:0 0 0 2px var(--tc),0 0 22px var(--tc);animation:pbPulse 1.1s ease-in-out infinite}
#pbUI .pose.me.them{box-shadow:0 0 0 2px var(--mc),0 0 0 4px var(--tc)}
#pbUI .pose small{position:absolute;right:6px;top:4px;font-size:10px;opacity:.6}
@keyframes pbPulse{50%{filter:brightness(1.25)}}
#pbUI .cd{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;pointer-events:none}
#pbUI .cd div{font-size:min(22vw,170px);font-weight:300;color:#fff8ec;text-shadow:0 0 40px rgba(233,201,143,.8),0 6px 30px rgba(0,0,0,.4);animation:pbTick 1s ease-out both}
@keyframes pbTick{from{opacity:0;transform:scale(1.5);filter:blur(8px)}20%{opacity:1;transform:scale(1);filter:none}to{opacity:.0;transform:scale(.92)}}
#pbUI .ring{position:absolute;right:22px;top:18px;width:64px;height:64px}
#pbUI .flash{position:absolute;inset:0;background:#fff;opacity:0;pointer-events:none}
#pbUI .flash.go{animation:pbFlash .7s ease-out}
@keyframes pbFlash{0%{opacity:.95}100%{opacity:0}}
#pbUI .tray{position:absolute;left:14px;top:50%;translate:0 -50%;display:flex;flex-direction:column;gap:8px;padding:10px}
#pbUI .tray img{width:84px;border-radius:8px;border:1px solid rgba(255,236,200,.4);animation:pbIn .5s both}
#pbUI .side{position:absolute;right:14px;top:50%;translate:0 -50%;display:flex;flex-direction:column;gap:8px;padding:10px}
#pbUI .side .btn{padding:8px 12px;font-size:12px}
#pbUI .load{position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:16px;pointer-events:auto;background:radial-gradient(ellipse at center,rgba(40,26,30,.6),rgba(0,0,0,.92))}
#pbUI .load .bar{width:220px;height:2px;background:rgba(255,255,255,.12);border-radius:2px;overflow:hidden}
#pbUI .load .bar i{display:block;height:100%;background:linear-gradient(90deg,transparent,var(--g));transition:width .3s}
/* chọn ảnh */
#pbUI .pick{position:absolute;inset:0;display:grid;grid-template-columns:minmax(0,1fr) 340px;gap:22px;padding:28px 28px 28px 36px;pointer-events:auto;background:radial-gradient(ellipse at 40% 50%,rgba(30,20,26,.55),rgba(8,5,9,.9))}
#pbUI .pick .prev{position:relative;min-width:0;min-height:0;display:flex;flex-direction:column}
#pbUI .pick .stage{flex:1;min-height:0;display:flex;align-items:center;justify-content:center;overflow:hidden}
#pbUI .pick canvas{display:block;border-radius:6px;box-shadow:0 24px 60px rgba(0,0,0,.65);touch-action:none}
#pbUI .pick .hint{flex:0 0 auto;text-align:center;font-size:12px;color:rgba(255,240,220,.55);padding-top:10px;letter-spacing:.04em}
#pbUI .pick .col{position:relative;min-height:0;display:flex;flex-direction:column;gap:16px;padding:22px 20px 18px;overflow:hidden}
#pbUI .pick .col header h1{font-size:22px;margin:0}
#pbUI .pick .col header p{margin:4px 0 0;font-size:12.5px;color:rgba(255,240,220,.7)}
#pbUI .pick .col section .lbl{margin:0 0 8px}
#pbUI .pick .col section.grow{flex:0 1 auto;min-height:0;overflow:auto;padding-right:2px}
#pbUI .pick .slots{display:grid;grid-template-columns:repeat(auto-fit,minmax(60px,1fr));gap:6px}
#pbUI .pick .slots button{padding:6px 0;border-radius:10px;line-height:1.15;text-align:center}
#pbUI .pick .slots button small{display:block;font-size:10.5px;font-weight:600;opacity:.75}
#pbUI .pick .chips{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px}
#pbUI .pick .chips button{padding:7px 0;border-radius:10px;border:1px solid rgba(255,236,200,.22);background:rgba(255,255,255,.05);font-size:12.5px;font-weight:700;transition:all .2s}
#pbUI .pick .chips button:hover{border-color:rgba(255,236,200,.6)}
#pbUI .pick .chips button.on{background:var(--g);border-color:var(--g);color:#2a1a10;text-shadow:none}
#pbUI .pick footer{margin-top:auto;display:flex;flex-direction:column;gap:10px;padding-top:14px;border-top:1px solid rgba(255,236,200,.14)}
#pbUI .pick footer .dl,#pbUI .pick footer .go{display:grid;grid-template-columns:1fr 1fr;gap:8px}
#pbUI .pick footer .btn{padding:9px 0;font-size:13px;text-align:center}
#pbUI .zoom{position:absolute;left:50%;top:62px;translate:-50% 0;display:flex;gap:10px;align-items:center;padding:6px 14px;pointer-events:auto;font-size:15px;color:#f3e6d2}
#pbUI .zoom input,#pbUI .fit input{width:220px;accent-color:#e9c98f}
#pbUI .zoom.busy{opacity:.35;pointer-events:none}
#pbUI .fit{display:flex;gap:10px;align-items:center}#pbUI .fit input{flex:1;width:auto}#pbUI .fit .btn{width:34px;height:34px;padding:0;font-size:16px}
#pbUI .thumbs{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px}
#pbUI .thumbs button{position:relative;border-radius:10px;overflow:hidden;border:2px solid rgba(255,255,255,.15);transition:all .2s;min-width:0;padding:0;background:#000}
#pbUI .thumbs button img{width:100%;aspect-ratio:16/10;height:auto;display:block;object-fit:cover}
#pbUI .thumbs button:hover{border-color:#fff}
#pbUI .thumbs button.used{border-color:var(--g);box-shadow:0 0 12px rgba(233,201,143,.5)}
#pbUI .thumbs button em{position:absolute;left:5px;top:4px;font-style:normal;font-weight:800;font-size:12px;background:var(--g);color:#2a1a10;border-radius:999px;padding:0 7px;text-shadow:none}
#pbUI .slots{display:flex;gap:6px;flex-wrap:wrap}
#pbUI .slots button{padding:7px 12px;border-radius:999px;border:1px solid rgba(255,236,200,.45);font-size:12px;font-weight:700;background:rgba(255,255,255,.06)}
#pbUI .slots button.on{border-color:var(--g);background:var(--g);color:#2a1a10;text-shadow:none}
/* lời mời */
#pbUI .inv{position:absolute;left:50%;top:18px;translate:-50% 0;padding:16px 18px;display:flex;gap:14px;align-items:center;min-width:300px}
#pbUI .inv .t{height:2px;position:absolute;left:18px;right:18px;bottom:8px;background:rgba(255,255,255,.12);overflow:hidden;border-radius:2px}
#pbUI .inv .t i{display:block;height:100%;background:var(--g);transform-origin:left;animation:pbT linear both}
@keyframes pbT{to{transform:scaleX(0)}}
#pbUI .toast{position:absolute;left:50%;bottom:120px;translate:-50% 0;padding:10px 18px;font-size:13px;font-weight:700}
@media (max-width:900px){#pbUI .tray{display:none}}
#pbVeil{position:fixed;inset:0;z-index:9400;pointer-events:none;background:radial-gradient(ellipse at 50% 45%,rgba(30,18,24,.15),rgba(10,6,10,.7));opacity:0;transition:opacity .7s}
#pbStage{position:fixed;inset:0;z-index:9300;background:#000}
#pbStage canvas{display:block;width:100%!important;height:100%!important}

/* ===== studio (v2): mọi điều khiển nằm trong vùng chừa quanh khung ngắm — không đè ảnh, không backdrop-filter (canvas vẽ lại liên tục) ===== */
#pbUI.live .glass::before,#pbUI.live .glass::after{display:none}
#pbUI .chip{display:inline-flex;align-items:center;gap:8px;height:42px;padding:0 16px;border-radius:999px;font-weight:700;font-size:13px;transition:transform .15s,background .2s,opacity .2s}
#pbUI .chip:active{transform:scale(.96)}
#pbUI .chip svg{width:18px;height:18px;fill:none;stroke:currentColor;stroke-width:2.4;stroke-linecap:round;stroke-linejoin:round}
#pbUI .chip:hover{background:linear-gradient(160deg,rgba(52,36,44,.95),rgba(26,18,26,.92))}
#pbUI .chip[disabled]{opacity:.35;pointer-events:none}
#pbUI .tbar{position:absolute;left:20px;right:20px;top:20px;height:44px;display:flex;align-items:center;justify-content:space-between;pointer-events:none}
#pbUI .tbar>*{pointer-events:auto}
#pbUI .tbar .title{position:absolute;left:50%;translate:-50% 0;gap:14px;pointer-events:none}
#pbUI .tbar .title .serif{font-size:13px}
#pbUI .tbar .right{display:flex;gap:10px;align-items:center}
#pbUI .tbar .mode{height:42px;align-items:center}
#pbUI .tbar .mode button{padding:7px 14px;font-size:12px}
#pbUI.shooting .tbar .right,#pbUI.shooting .lcol,#pbUI.shooting .zoom{opacity:.25;pointer-events:none}
#pbUI .strip{position:absolute;right:20px;top:76px;display:flex;gap:10px;padding:10px}
#pbUI .strip button{position:relative;width:148px;aspect-ratio:16/10;border-radius:12px;overflow:hidden;border:2px solid transparent;padding:0;transition:transform .15s,border-color .2s}
#pbUI .strip button:hover{transform:translateY(-2px)}#pbUI .strip button.on{border-color:var(--g)}
#pbUI .strip video{width:100%;height:100%;object-fit:cover;display:block}
#pbUI .strip span{position:absolute;left:0;right:0;bottom:0;padding:14px 8px 6px;font-size:11px;font-weight:800;background:linear-gradient(transparent,rgba(10,6,12,.8))}
#pbUI .lcol{position:absolute;left:20px;top:50%;translate:0 -50%;display:flex;flex-direction:column;gap:12px;align-items:center;transition:opacity .25s}
#pbUI .frbtn{display:flex;flex-direction:column;align-items:center;gap:4px;padding:8px;border-radius:16px;width:62px;font-size:10px;font-weight:800;letter-spacing:.08em}
#pbUI .frbtn img{width:44px;height:54px;object-fit:contain}
#pbUI .frpop{position:absolute;left:96px;top:50%;translate:0 -50%;display:grid;grid-template-columns:repeat(3,74px);gap:8px;padding:12px;border-radius:18px;max-height:80vh;overflow:auto}
#pbUI .frpop button{height:90px;border-radius:10px;border:2px solid rgba(255,255,255,.14);background:rgba(255,255,255,.05);padding:4px}
#pbUI .frpop button.on{border-color:var(--g)}#pbUI .frpop img{width:100%;height:100%;object-fit:contain}
#pbUI .tray{left:20px;top:50%;translate:0 -50%;padding:0;display:none}
#pbUI.shooting .tray{display:flex}
#pbUI .tray img{width:120px;box-shadow:0 8px 24px rgba(0,0,0,.5)}
#pbUI .zoom{left:auto;right:28px;top:50%;translate:0 -50%;flex-direction:column;width:44px;padding:12px 0;border-radius:999px;gap:8px;font-size:16px;font-weight:700}
#pbUI .zoom input{writing-mode:vertical-lr;direction:rtl;width:24px;height:200px}
#pbUI .dock{bottom:20px;width:auto;max-width:calc(100vw - 40px);padding:10px 10px 10px 14px;gap:14px;border-radius:28px}
#pbUI .poses{flex:0 1 auto}
#pbUI .pose{flex:0 0 60px;height:76px;border-radius:16px;transition:transform .12s,box-shadow .2s,background .2s;touch-action:manipulation}
#pbUI .pose:active{transform:scale(.94)}
#pbUI .pose img{height:62px;filter:none;pointer-events:none}
#pbUI .shoot{position:relative;flex:0 0 76px;width:76px;height:76px;border-radius:50%;display:flex;align-items:center;justify-content:center;background:radial-gradient(circle at 50% 35%,#fbe7bf,#d9a95e);box-shadow:0 0 0 4px rgba(255,240,215,.22),0 8px 26px rgba(217,169,94,.55);transition:transform .12s,box-shadow .2s}
#pbUI .shoot:hover{box-shadow:0 0 0 6px rgba(255,240,215,.3),0 8px 30px rgba(243,217,166,.75)}
#pbUI .shoot:active{transform:scale(.93)}
#pbUI .shoot i{position:absolute;inset:7px;border-radius:50%;border:2px solid rgba(42,26,16,.45)}
#pbUI .shoot span{font-weight:900;font-size:22px;color:#2a1a10}
#pbUI .shoot[disabled]{pointer-events:none;filter:saturate(.6)}
#pbUI .title .with{display:flex;align-items:center;gap:6px;font-size:12px;opacity:.85;margin-left:4px}#pbUI .title .with .dot{width:7px;height:7px}#pbUI .title .with.lost .dot{background:#f3c66b;color:#f3c66b}
#pbUI .emo{position:absolute;left:50%;bottom:118px;translate:-50% 0;display:flex;gap:4px;padding:6px 8px;border-radius:999px;max-width:calc(100vw - 40px);overflow-x:auto;scrollbar-width:none;pointer-events:auto}
#pbUI .emo.duo{bottom:146px}
#pbUI .emo button{flex:0 0 38px;height:38px;border-radius:50%;font-size:21px;line-height:1;display:flex;align-items:center;justify-content:center;background:transparent;border:1px solid transparent;transition:transform .12s,background .2s,box-shadow .2s;touch-action:manipulation;cursor:pointer}
#pbUI .emo button span{filter:saturate(.9);transition:transform .15s}
#pbUI .emo button:hover{background:rgba(255,245,230,.12)}#pbUI .emo button:hover span{transform:scale(1.15)}
#pbUI .emo button:active{transform:scale(.9)}
#pbUI .emo button.on{background:rgba(233,201,143,.22);border-color:var(--g);box-shadow:0 0 14px rgba(233,201,143,.45)}
#pbUI .dock .duohint{position:absolute;left:50%;bottom:100%;translate:-50% -8px;white-space:nowrap;font-size:12px;padding:5px 12px;border-radius:99px;background:rgba(20,14,18,.62);color:rgba(255,240,220,.9);pointer-events:none}
#pbUI .ask{position:absolute;left:50%;top:84px;translate:-50% 0;display:flex;gap:10px;align-items:center;padding:12px 14px 16px 18px;z-index:3}
#pbUI .ask .q{font-size:14px;margin-right:6px}
#pbUI .ask .t{height:2px;position:absolute;left:18px;right:18px;bottom:7px;background:rgba(255,255,255,.12);overflow:hidden;border-radius:2px}
#pbUI .ask .t i{display:block;height:100%;background:var(--g);transform-origin:left;animation:pbT linear both}
#pbUI .toast{bottom:auto;top:84px}
@media (max-width:900px){#pbUI .tbar .title{display:none}#pbUI .chip span{display:none}}

/* ===== LUMINA (21.12): cùng token với toàn game — petrol / pearl / mint (Vy) / champagne (Bin), Inter + Bricolage Grotesque, bo 4–8, không glow, không blur ===== */
#pbUI{font-family:'Inter',system-ui,sans-serif;color:#F4F7F3;--g:#B9E7D8;--g2:rgba(244,247,243,.12);--bin:#E7C889;--vy:#B9E7D8;font-size:13px;line-height:18px}
#pbUI .serif,#pbUI h1{font-family:'Bricolage Grotesque','Inter',sans-serif;font-weight:600;letter-spacing:.005em}
#pbUI .glass{background:rgba(18,50,54,.92);border:1px solid rgba(244,247,243,.12);border-radius:8px;box-shadow:0 12px 32px rgba(4,16,18,.35);text-shadow:none;color:#F4F7F3}
#pbUI .glass::before,#pbUI .glass::after{display:none}
#pbUI .panel,#pbUI .inv{backdrop-filter:none;-webkit-backdrop-filter:none}
#pbUI .btn{height:34px;padding:0 16px;border-radius:4px;border:1px solid rgba(244,247,243,.12);background:none;font:500 13px/18px 'Inter',sans-serif;letter-spacing:0;box-shadow:none;display:inline-flex;align-items:center;justify-content:center;gap:6px;transition:background .12s,border-color .12s}
#pbUI .btn:hover{background:rgba(255,255,255,.07);box-shadow:none}
#pbUI .btn.pri{background:#F4F7F3;color:#123236;border-color:#F4F7F3;box-shadow:none}
#pbUI .btn.pri:hover{background:#fff;filter:none;box-shadow:none}
#pbUI .seg{gap:2px;padding:0;border:0;background:none;border-radius:0}
#pbUI .seg button{flex:1;height:32px;padding:0 12px;border-radius:4px;font:500 13px/18px 'Inter',sans-serif;opacity:1;color:rgba(244,247,243,.78);border:1px solid rgba(244,247,243,.12);transition:background .12s,color .12s}
#pbUI .seg button:hover{background:rgba(255,255,255,.07);color:#F4F7F3}
#pbUI .seg button.on{background:rgba(185,231,216,.18);border-color:rgba(185,231,216,.5);color:#F4F7F3;box-shadow:none}
#pbUI .lbl{font:500 11px/16px 'Inter',sans-serif;letter-spacing:.04em;text-transform:uppercase;color:rgba(244,247,243,.65);margin:16px 0 6px}
#pbUI .fade{animation:pbIn .2s cubic-bezier(.2,0,0,1) both}
@keyframes pbIn{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
#pbUI .panel{width:min(600px,94vw);padding:20px 24px;max-height:calc(100vh - 64px)}
#pbUI .panel h1{font-size:24px;line-height:29px;text-align:left}
#pbUI .pb-start-heading p,#pbUI .panel .sub{text-align:left;margin:2px 0 0;font:400 13px/20px 'Inter',sans-serif;letter-spacing:0;color:rgba(244,247,243,.78);opacity:1}
#pbUI .pb-start-grid{display:grid;grid-template-columns:1fr 1fr;gap:16px}
#pbUI .cards{grid-template-columns:repeat(4,minmax(0,1fr));gap:8px}
#pbUI .card{border-radius:6px;border:1px solid rgba(244,247,243,.12);background:rgba(0,0,0,.2);transition:border-color .12s}
#pbUI .card:hover img,#pbUI .card:hover video{transform:none}
#pbUI .card span{font:500 12px/16px 'Inter',sans-serif;padding:16px 8px 6px;background:linear-gradient(transparent,rgba(10,30,33,.8))}
#pbUI .card.on{border-color:#B9E7D8;box-shadow:inset 0 0 0 1px #B9E7D8}
#pbUI .peer{padding:0;margin-top:8px;border:0;background:none;border-radius:0;font:400 12px/18px 'Inter',sans-serif;color:rgba(244,247,243,.78);gap:6px}
#pbUI .dot{width:6px;height:6px;box-shadow:none;background:rgba(244,247,243,.4)}
#pbUI .dot.on{background:#B9E7D8}#pbUI .dot.busy{background:#E7C889}
#pbUI .foot{margin-top:16px;padding-top:12px;border-top:1px solid rgba(244,247,243,.10)}
#pbUI .pb-session-info,#pbUI .foot span{font:400 12px/16px 'Inter',sans-serif;color:rgba(244,247,243,.65)}
#pbUI .x{right:12px;top:12px;width:32px;height:32px;border-radius:4px;font-size:16px;opacity:.78}
#pbUI .x:hover{opacity:1;background:rgba(255,255,255,.07)}
#pbUI .pp{box-shadow:0 0 0 1px rgba(244,247,243,.6);border-radius:2px}
#pbUI .pp i{width:14px;height:14px;border-width:1.5px;border-color:#F4F7F3}
#pbUI .top{padding:6px 12px}
#pbUI .shots b{width:8px;height:8px;border-color:#F4F7F3}
#pbUI .shots b.on{background:#F4F7F3;box-shadow:none}
#pbUI .shots b.cur{transform:none;box-shadow:0 0 0 2px rgba(185,231,216,.5)}
#pbUI .dock{padding:8px 10px;gap:8px}
#pbUI .pose{flex:0 0 56px;height:72px;border-radius:6px;background:rgba(0,0,0,.18);border:1px solid rgba(244,247,243,.12);transition:background .12s,border-color .12s}
#pbUI .pose img{height:60px;filter:none}
#pbUI .pose:hover{background:rgba(255,255,255,.07)}#pbUI .pose:hover img{transform:none}
#pbUI .pose.cur{border-color:#B9E7D8;box-shadow:inset 0 0 0 1px #B9E7D8}
#pbUI .pose.me{box-shadow:inset 0 0 0 2px var(--mc);animation:none}
#pbUI .pose.them{box-shadow:inset 0 0 0 2px var(--tc);animation:none}
#pbUI .pose.me.them{box-shadow:inset 0 0 0 2px var(--mc),0 0 0 2px var(--tc)}
#pbUI .cd div{font:600 min(16vw,140px)/1 'Bricolage Grotesque','Inter',sans-serif;font-variant-numeric:tabular-nums;color:#F4F7F3;text-shadow:0 2px 16px rgba(0,0,0,.35);animation:pbTick 1s ease-out both}
@keyframes pbTick{from{opacity:0;transform:scale(1.08)}18%{opacity:1;transform:none}to{opacity:0;transform:scale(.96)}}
#pbUI .tray img{border-radius:4px;border:1px solid rgba(244,247,243,.4)}
#pbUI .side .btn{height:32px;padding:0 12px;font-size:12px}
#pbUI .load{background:radial-gradient(ellipse at center,rgba(18,50,54,.6),rgba(6,18,20,.94));font:500 13px/18px 'Inter',sans-serif}
#pbUI .load .bar i{background:#B9E7D8}
#pbUI .pick{gap:20px;padding:28px 32px;background:radial-gradient(ellipse at 40% 50%,rgba(18,50,54,.55),rgba(6,18,20,.9))}
#pbUI .pick canvas{border-radius:4px;box-shadow:0 16px 40px rgba(0,0,0,.5)}
#pbUI .pick .hint{font:400 12px/16px 'Inter',sans-serif;color:rgba(244,247,243,.65);letter-spacing:0}
#pbUI .pick .col{padding:20px;gap:14px}
#pbUI .pick .col header h1{font-size:24px;line-height:29px}
#pbUI .pick .col header p{font:400 13px/20px 'Inter',sans-serif;color:rgba(244,247,243,.78)}
#pbUI .pick .chips button,#pbUI .slots button,#pbUI .pick .slots button{height:30px;padding:0 8px;border-radius:4px;border:1px solid rgba(244,247,243,.12);background:none;font:500 12px/18px 'Inter',sans-serif;color:rgba(244,247,243,.78)}
#pbUI .pick .chips button:hover,#pbUI .slots button:hover{border-color:rgba(244,247,243,.3);color:#F4F7F3}
#pbUI .pick .chips button.on,#pbUI .slots button.on{background:rgba(185,231,216,.18);border-color:rgba(185,231,216,.5);color:#F4F7F3}
#pbUI .pick .slots button{height:auto;padding:4px 0}
#pbUI .pick footer{border-top:1px solid rgba(244,247,243,.10)}
#pbUI .pick footer .btn{height:34px;padding:0;font-size:13px}
#pbUI .zoom{font:500 12px/18px 'Inter',sans-serif;color:#F4F7F3;padding:4px 12px}
#pbUI .zoom input,#pbUI .fit input{accent-color:#B9E7D8}
#pbUI .fit .btn{width:32px;height:32px}
#pbUI .thumbs button{border-radius:4px;border:1px solid rgba(244,247,243,.15)}
#pbUI .thumbs button.used{border-color:#B9E7D8;box-shadow:inset 0 0 0 1px #B9E7D8}
#pbUI .thumbs button em{font:600 11px/16px 'Inter',sans-serif;background:#B9E7D8;color:#123236;border-radius:4px;padding:0 5px}
#pbUI .inv{padding:12px 16px;gap:12px;min-width:320px}
#pbUI .inv .t i{background:#B9E7D8}
#pbUI .toast{bottom:auto;top:76px;padding:7px 14px;font:500 13px/18px 'Inter',sans-serif;border-radius:6px}
#pbVeil{background:radial-gradient(ellipse at 50% 45%,rgba(18,50,54,.12),rgba(6,18,20,.6))}
#pbUI .chip{height:32px;padding:0 12px;border-radius:4px;font:500 12px/18px 'Inter',sans-serif;gap:6px}
#pbUI .chip svg{width:16px;height:16px;stroke-width:1.75}
#pbUI .chip:hover{background:rgba(23,63,65,.96)}
#pbUI .tbar{height:32px;top:24px;left:24px;right:24px}
#pbUI .tbar .title .serif{font-size:13px;font-family:'Inter',sans-serif;font-weight:600;letter-spacing:0}
#pbUI .tbar .mode{height:32px}
#pbUI .tbar .mode button{height:26px;padding:0 10px;font-size:12px}
#pbUI .strip{right:24px;top:72px;gap:8px;padding:8px}
#pbUI .strip button{width:132px;border-radius:4px;border:1px solid transparent}
#pbUI .strip button.on{border-color:#B9E7D8}
#pbUI .strip span{font:500 11px/16px 'Inter',sans-serif;background:linear-gradient(transparent,rgba(10,30,33,.85))}
#pbUI .lcol{left:24px}
#pbUI .frbtn{padding:6px;border-radius:6px;width:56px;font:500 10px/14px 'Inter',sans-serif;letter-spacing:.04em}
#pbUI .frpop{grid-template-columns:repeat(3,68px);gap:6px;padding:10px;border-radius:8px}
#pbUI .frpop button{height:84px;border-radius:4px;border:1px solid rgba(244,247,243,.14)}
#pbUI .frpop button.on{border-color:#B9E7D8;box-shadow:inset 0 0 0 1px #B9E7D8}
#pbUI .bdbtn img{width:44px;height:32px;object-fit:cover;border-radius:3px}
#pbUI .bdpop{display:flex;flex-direction:column;gap:10px;width:300px;top:112px;translate:none;max-height:calc(100vh - 300px);overflow:hidden}
#pbUI .bdpop .bdgrid{display:grid;grid-template-columns:repeat(2,1fr);grid-auto-rows:102px;gap:8px;overflow:auto;min-height:0;padding:0 4px 0 0;flex:0 1 auto;scrollbar-width:thin}
#pbUI .bdpop .bdgrid button{height:102px;padding:0;overflow:hidden;display:flex;flex-direction:column;text-align:left;background:rgba(10,30,33,.5)}
#pbUI .bdpop .bdgrid img{width:100%;height:76px;flex:none;object-fit:cover;display:block}
#pbUI .bdpop .bdgrid span{font:500 11px/16px 'Inter',sans-serif;padding:4px 7px 5px;color:#F4F7F3}
#pbUI .bdpop .bdgrid button:hover{border-color:rgba(244,247,243,.45)}#pbUI .bdpop .bdgrid button.on{border-color:#B9E7D8}
#pbUI .bdpop button:focus-visible{outline:2px solid #B9E7D8;outline-offset:1px}
#pbUI .bdt{display:flex;flex-wrap:wrap;align-items:center;gap:8px 14px;padding-top:10px;border-top:1px solid rgba(244,247,243,.14);font:500 11px/16px 'Inter',sans-serif;color:#F4F7F3;flex:none}
#pbUI .bdt label{display:flex;align-items:center;gap:6px;white-space:nowrap}
#pbUI .bdt input[type=color]{width:24px;height:24px;padding:0;border:1px solid rgba(244,247,243,.35);border-radius:4px;background:none;cursor:pointer}
#pbUI .bdt input[type=color]::-webkit-color-swatch-wrapper{padding:0}#pbUI .bdt input[type=color]::-webkit-color-swatch{border:0;border-radius:3px}
#pbUI .bdt .k{flex:1 1 150px;min-width:0}#pbUI .bdt input[type=range]{flex:1;min-width:0;width:40px;accent-color:#B9E7D8}
#pbUI .bdt .rst{height:24px;padding:0 8px;border:1px solid rgba(244,247,243,.25);border-radius:4px;font:500 11px/16px 'Inter',sans-serif;background:none}
#pbUI .bdt .rst:disabled{opacity:.4}

/* R02: lưu xong → dấu check vẽ nét 1 lần (280 ms); đếm ngược 1 nhịp mỗi giây; chớp chụp 130 ms */
#pbUI .toast.ok{display:flex;align-items:center;gap:8px}
/* hàng dưới ảnh xem trước: ngoài vùng ảnh nên khung không bao giờ che được */
#pbUI .pick .under{flex:0 0 auto;display:grid;grid-template-columns:1fr auto 1fr;align-items:center;gap:16px;padding-top:12px;min-height:44px}
#pbUI .pick .under .hint{grid-column:1/4;grid-row:1;padding:0}#pbUI .pick .under .livebt{grid-column:3;grid-row:1;justify-self:end}
#pbUI .livebt{display:flex;padding:2px;border-radius:6px;background:rgba(10,30,33,.92);border:1px solid rgba(244,247,243,.22)}
#pbUI .livebt button{height:28px;padding:0 12px;border-radius:4px;border:0;background:none;color:#F4F7F3;font:500 12px/16px 'Inter',sans-serif;cursor:pointer}
#pbUI .livebt button:hover{background:rgba(255,255,255,.08)}#pbUI .livebt button.on{background:#F4F7F3;color:#123236}#pbUI .livebt button:focus-visible{outline:2px solid #B9E7D8;outline-offset:1px}
#pbUI .toast{pointer-events:none}
#pbUI .toast .ck{width:16px;height:16px;flex:none;fill:none;stroke:#B9E7D8;stroke-width:2;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:22;stroke-dashoffset:22;animation:pbCk .28s cubic-bezier(.16,1,.3,1) .08s forwards}
@keyframes pbCk{to{stroke-dashoffset:0}}
#pbUI .flash.go{animation-duration:.13s!important}
#pbUI .lbl{font-family:'Bricolage Grotesque','Inter',sans-serif;font-weight:600;font-size:13px;letter-spacing:.05em}
@media (prefers-reduced-motion:reduce){#pbUI .toast .ck{animation:none;stroke-dashoffset:0}}
`;