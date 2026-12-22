// CHỖ CẮM CLIP CUỐI (Blender) — hiện TRỐNG: mọi cảnh đang là BLOCKING (camera + chuyển động xe có sẵn), nhân vật giữ nguyên tư thế ngồi.
// Khi có clip thật: thêm 1 dòng, ví dụ
//   S05: {A: 'Bin_Reins_Pull', B: 'Vy_Brace', dur: 1.3, camera: 'CAM_S05'}
// A/B = tên AnimationClip theo VAI (người mời / người được mời), dur = độ dài clip (giây), camera (tuỳ chọn) = tên node camera trong GLB.
// Clip lệch độ dài cue quá 0,05 s sẽ KHÔNG được ép chạy: giữ blocking và báo đúng thứ còn thiếu.
export const CLIPS = {};

export function checkClips(cues, have = () => false) {
  const ok = {}, issues = [];
  for (const id in CLIPS) {
    const c = CLIPS[id], cue = cues.list.find(q => q.id === id);
    if (!cue) { issues.push(id + ': không có cue này'); continue; }
    const len = cue.t1 - cue.t0;
    if (Math.abs((c.dur || 0) - len) > 0.05) { issues.push(`${id}: clip dài ${c.dur}s, cue cần ${len.toFixed(2)}s`); continue; }
    const miss = ['A', 'B'].filter(r => c[r] && !have(c[r])); if (miss.length) { issues.push(id + ': thiếu clip ' + miss.map(r => c[r]).join(', ')); continue; }
    ok[id] = c;
  }
  return {ok, issues};
}
