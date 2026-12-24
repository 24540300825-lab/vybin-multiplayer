// ===== RECAP PHOTOBOOTH: ghi lại từng lần chụp (stop-motion) → "live photo" trong khung + video MP4 9:16 =====
// • Mỗi lần chụp: trong lúc đếm ngược, lấy khung hình đang hiển thị của studio 6 lần/giây (cắt đúng ô ngắm 16:9, 560 px),
//   giảm màu kiểu in (posterize nhẹ) + hạt → nén JPEG nhỏ (~25 KB/khung). Khung cuối = chính tấm ảnh vừa chụp (không posterize → "chốt" ảnh thật).
// • Chọn ảnh nào vào ô thì ô đó chạy đúng đoạn ghi của ảnh đó (tua nhanh 10 khung/giây), chớp trắng khi chạm tấm ảnh thật rồi dừng ở ảnh.
// • Video: 1080×1920 (dọc 9:16), ~9 s, không tiếng: nền là bản in làm mờ, khung ở giữa, các ô chạy lệch nhịp nhau rồi dừng ở bản in hoàn chỉnh.
// Chi phí: chỉ vẽ 1 ảnh nhỏ 6 lần/giây lúc đếm ngược; không đụng tới vòng vẽ 3D.
const FPS_REC = 6, FPS_PLAY = 10, CW = 560, CH = 315, LEVELS = 14;

function posterize(g, w, h, seed) {
  const im = g.getImageData(0, 0, w, h), d = im.data, q = 255 / (LEVELS - 1);
  let s = seed | 0;
  for (let i = 0; i < d.length; i += 4) {
    s = (s * 1103515245 + 12345) | 0; const n = ((s >>> 16) & 255) / 255 - 0.5;   // hạt film
    for (let c = 0; c < 3; c++) { const v = d[i + c] + n * 10; d[i + c] = Math.round(v / q) * q; }
  }
  g.putImageData(im, 0, 0);
}

export function createRecap(studio, aspect = 16 / 9) {
  const clips = [];               // clips[shotIndex] = {frames: [Blob], imgs: [Image] (giải mã khi cần), still: canvas nhỏ}
  let cur = null, lastT = 0, busy = false, seed = 1;
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH; const g = cv.getContext('2d', {willReadFrequently: true});
  // ô ngắm (khổ ảnh chụp) trên canvas studio đang hiển thị
  function cropRect(src) {
    const v = studio.view || {full: true}, W = src.width, H = src.height;
    if (v.full) { let h = H, w = h * aspect; if (w > W) { w = W; h = w / aspect; } return [(W - w) / 2, (H - h) / 2, w, h]; }
    const sh = Math.min(H, v.ppH * H * Math.max(1, v.ppA / aspect)), sw = sh * aspect;
    return [(W - sw) / 2, (H - sh) / 2, sw, sh];
  }
  function grab(src) {
    if (!cur || busy) return; const now = performance.now(); if (now - lastT < 1000 / FPS_REC - 8) return; lastT = now;
    try {
      const [x, y, w, h] = cropRect(src); g.drawImage(src, x, y, w, h, 0, 0, CW, CH); posterize(g, CW, CH, seed++);
      const clip = cur; busy = true; cv.toBlob(b => { busy = false; if (b && clip.frames.length < 80) clip.frames.push(b); }, 'image/jpeg', 0.82);
    } catch (e) { busy = false; }
  }
  grab.rec = () => !!cur;         // đang ghi clip (studio vẫn vẽ khi tab ẩn chỉ trong lúc này)
  studio.onFrame = grab;          // studio gọi ngay sau mỗi lần vẽ (canvas còn nguyên nội dung)
  return {
    clips,
    reset() { clips.length = 0; cur = null; },
    start(i) { cur = clips[i] = {frames: [], imgs: null, still: null}; lastT = 0; },
    // kết thúc đoạn i bằng tấm ảnh thật (độ phân giải cao) — thu nhỏ làm khung cuối
    stop(i, shot) {
      const c = clips[i]; cur = null; if (!c) return;
      if (shot) { const s = document.createElement('canvas'); s.width = CW; s.height = CH; s.getContext('2d').drawImage(shot, 0, 0, CW, CH); c.still = s; }
    },
    // giải mã khung của 1 đoạn (Image) — gọi trước khi phát
    async ready(i) {
      const c = clips[i]; if (!c) return null; if (c.imgs) return c;
      c.imgs = await Promise.all(c.frames.map(b => new Promise(res => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = URL.createObjectURL(b); }))).then(a => a.filter(Boolean));
      return c;
    },
    length(i) { const c = clips[i]; return c ? (c.imgs ? c.imgs.length : c.frames.length) : 0; },
    // khung ở thời điểm t (giây, tính từ đầu đoạn): null = đã hết đoạn → vẽ ảnh thật. flash: 0..1 chớp trắng lúc chạm ảnh
    at(i, t) {
      const c = clips[i]; if (!c || !c.imgs || !c.imgs.length || t < 0) return {img: c && c.imgs && c.imgs[0] || null, flash: 0, done: false};
      const k = Math.floor(t * FPS_PLAY);
      if (k < c.imgs.length) return {img: c.imgs[k], flash: 0, done: false};
      const after = t - c.imgs.length / FPS_PLAY; return {img: null, flash: Math.max(0, 1 - after / 0.25), done: true};
    },
    dur(i) { return this.length(i) / FPS_PLAY; },
    dispose() { clips.forEach(c => c && c.imgs && c.imgs.forEach(im => URL.revokeObjectURL(im.src))); clips.length = 0; if (studio.onFrame === grab) studio.onFrame = null; },
  };
}

// ghi video từ 1 canvas đang được vẽ theo thời gian thực (draw(t) mỗi khung) → Blob MP4 (Chrome/Edge mới) hoặc WebM
export async function recordCanvas(canvas, draw, dur, onProgress = () => {}) {
  const types = ['video/mp4;codecs=avc1.640028', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm'];
  const type = types.find(t => window.MediaRecorder && MediaRecorder.isTypeSupported(t));
  if (!type) throw new Error('Trình duyệt không hỗ trợ ghi video');
  const stream = canvas.captureStream(30), rec = new MediaRecorder(stream, {mimeType: type, videoBitsPerSecond: 8e6}), parts = [];
  rec.ondataavailable = e => { if (e.data && e.data.size) parts.push(e.data); };
  const done = new Promise(res => { rec.onstop = res; });
  draw(0); rec.start(250);
  const t0 = performance.now();
  await new Promise(res => { const f = () => { const t = (performance.now() - t0) / 1000; draw(Math.min(t, dur)); onProgress(Math.min(1, t / dur)); if (t < dur) requestAnimationFrame(f); else res(); }; requestAnimationFrame(f); });
  await new Promise(r => setTimeout(r, 120)); rec.stop(); await done; stream.getTracks().forEach(t => t.stop());
  return {blob: new Blob(parts, {type: type.split(';')[0]}), ext: type.startsWith('video/mp4') ? 'mp4' : 'webm'};
}
