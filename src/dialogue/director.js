// ĐẠO DIỄN THOẠI TỰ ĐỘNG — THUẦN LOGIC (đồng hồ + ngẫu nhiên bơm từ ngoài; node: tools/dialogue/test.mjs). Hợp đồng: VIBELAB_English_Ambient_Dialogue_Handoff §2–§5.
// Mỗi máy một đạo diễn, mỗi lúc một lời. Không đủ điều kiện → im lặng. Không biết chắc một dữ kiện → coi như sai (fail closed).
// 25.12: chủ dự án thấy đi dạo gần như không nghe thoại (3 phút được 1 câu) → nói dày hơn: khoảng 2–3 lượt mỗi phút, vẫn im khi có việc quan trọng hơn.
export const CFG = {grace: [6, 10], gapIdle: [15, 26], gapWalk: [12, 22], gapSit: [22, 38], quietSolo: 10, quietDuo: 16, idleMin: 3.5, walkMin: 1.2, recover: [5, 9], duoChance: .5, recent: 8, topicCd: 60, topicCdEvent: 300,
  eventDelay: [2, 5], eventTtl: 14, ackMs: 1300, lead: 380, solo: .35, minShow: 1.8, tail: .22, minGap: .25, afk: 90, near: 4, leave: 6};
const EVENT_TOPICS = new Set(['photo_done', 'ride_done', 'finale_good', 'finale_partial']);
export const isEvent = e => 'event' in e.requires;

/** một dữ kiện: thiếu / null / undefined → false */
export function match(entry, F) {
  for (const [k, v] of Object.entries(entry.requires)) {
    const f = F[k]; if (k === 'activityIn') { if (!v.includes(F.activity)) return false; continue; } if (k === 'rideResultCountIn') { if (!v.includes(F.rideResultCount)) return false; continue; }
    if (/MinSec$/.test(k)) { if (!(typeof f === 'number' && f >= v)) return false; continue; }
    if (f === undefined || f === null || f !== v) return false;
  }
  return true;
}
/** câu nào chỉ hợp khi đã đủ lâu ở trạng thái đó */
const settled = F => F.activity === 'idle' ? F.stateSec >= CFG.idleMin : F.activity === 'walk' ? F.stateSec >= CFG.walkMin : F.activity === 'sit' ? F.stateSec >= CFG.idleMin : false;

/** thời khoá biểu của một mục: [{lineId, at (s), dur (s), gap}] theo thời lượng audio thật (fallback: ước lượng phụ đề) */
export function schedule(entry, durOf) { let t = 0; return entry.turns.map((u, i) => { const d = Math.max(durOf(u) / 1000 + CFG.tail, CFG.minShow), o = {lineId: u.lineId, speaker: u.speaker, at: t, dur: d}; t += d + (i < entry.turns.length - 1 ? Math.max(CFG.minGap, (u.gapAfterMs || 0) / 1000 - CFG.tail) : 0); return o; }); }

export function createDirector({bank, slot, now, rnd = Math.random, facts, blocked, play, stop, durOf, pair = null, ready = () => true, log = () => {}, prep = () => {}}) {
  const E = bank.entries, byId = Object.fromEntries(E.map(e => [e.id, e])), R = ([a, b]) => a + (b - a) * rnd();
  const S = {state: 'grace', next: 0, active: null, recent: [], used: {}, topic: {}, seen: new Set(), quietUntil: 0, ev: null, gen: 0, wasBlocked: null, firstOk: null, prop: null, stats: {solo: 0, duo: 0, cancel: 0, denied: 0}};
  const enabled = {v: true};
  const head = e => e.turns[0].spokenText.toLowerCase().replace(/[^a-z' ]/g, '').split(' ')[0];
  const cool = (e, t) => t - (S.used[e.id] ?? -1e9) >= e.cooldownSec && !S.recent.includes(e.id) && t - (S.topic[e.topic] ?? -1e9) >= (EVENT_TOPICS.has(e.topic) ? CFG.topicCdEvent : e.topic === 'idle' || e.topic === 'walk' ? 0 : CFG.topicCd);
  function pick(kind, F, t, ev) {
    let L = E.filter(e => e.kind === kind && !!ev === isEvent(e) && match(e, F) && cool(e, t) && ready(e)); if (!L.length) return null;
    const last = byId[S.recent[S.recent.length - 1]]; if (last) { const M = L.filter(e => head(e) !== head(last) && (e.topic !== last.topic || e.topic === 'idle' || e.topic === 'walk')); if (M.length) L = M; else if (!ev) return null; }
    const fresh = L.filter(e => !S.seen.has(e.id)); if (fresh.length) L = fresh; const ctx = L.filter(e => !['idle', 'walk'].includes(e.topic)); if (ctx.length && rnd() < .5) L = ctx;   // quan sát theo ngữ cảnh được ưu tiên vừa phải
    const w = L.reduce((s, e) => s + e.weight, 0); let q = rnd() * w; for (const e of L) { q -= e.weight; if (q <= 0) return e; } return L[L.length - 1];
  }
  const gapOf = F => R(F.activity === 'walk' ? CFG.gapWalk : F.activity === 'sit' ? CFG.gapSit : CFG.gapIdle);
  function begin(e, t, at, conv) {
    const plan = schedule(e, durOf), g = ++S.gen; S.active = {id: e.id, e, kind: e.kind, t0: at, plan, end: at + plan[plan.length - 1].at + plan[plan.length - 1].dur, conv, i: -1, g}; S.recent.push(e.id); if (S.recent.length > CFG.recent) S.recent.shift(); S.used[e.id] = t; S.topic[e.topic] = t; S.seen.add(e.id); S.stats[e.kind]++; log('start', e.id); prep(e); return S.active;
  }
  function cancel(why, tell = true) { const a = S.active; if (!a) return; S.active = null; S.gen++; S.stats.cancel++; stop(why); log('cancel', a.id, why); if (tell && a.kind === 'duo' && pair) pair.send('end', {c: a.conv, w: why}); }
  /** gọi 2–4 lần mỗi giây */
  function step() {
    const t = now(), b = enabled.v ? blocked() : 'off';
    if (b) { if (S.active) cancel(b); if (S.prop) S.prop = null; if (S.ev && t > S.ev.until) S.ev = null; S.wasBlocked = t; S.firstOk = null; return b; }
    if (S.wasBlocked != null && S.state !== 'grace') { S.next = Math.max(S.next, t + R(CFG.recover), S.quietUntil); S.wasBlocked = null; }
    if (S.firstOk == null) { S.firstOk = t; if (S.state === 'grace') S.next = t + R(CFG.grace); } S.wasBlocked = null;
    const F = facts();
    if (S.active) { const a = S.active; if (!holds(a, F)) { cancel('context'); return; }
      while (a.i + 1 < a.plan.length && t >= a.t0 + a.plan[a.i + 1].at) { a.i++; const p = a.plan[a.i], u = a.e.turns[a.i]; if (t < a.t0 + p.at + p.dur) play(u, p, a, a.g); }
      if (t >= a.end) { S.active = null; S.state = 'run'; S.quietUntil = t + (a.kind === 'duo' ? CFG.quietDuo : CFG.quietSolo); S.next = Math.max(S.quietUntil, t + gapOf(F)); log('done', a.id); } return; }
    if (S.accept) { if (t > S.accept.until) S.accept = null; else return; }   // đã nhận lời: giữ chỗ, không tự nói câu khác
    if (S.prop) { if (t > S.prop.until) { S.prop = null; S.stats.denied++; S.next = t + R(CFG.recover); } return; }
    // sự kiện (lưu ảnh, đáp xe): chờ vài giây sau khi thoát an toàn, quá hạn thì bỏ
    if (S.ev) { if (t > S.ev.until) S.ev = null; else if (t >= S.ev.at && t >= S.quietUntil - 6) { const Fe = {...F, ...S.ev.facts}; if (S.ev.shared) { if (!pair || !pair.leader() || !F.pairPresent) { S.ev = null; return; } const e = pick('duo', Fe, t, true); S.ev = null; if (e) propose(e, t); return; } const e = pick('solo', Fe, t, true); S.ev = null; if (e) { S.state = 'run'; begin(e, t, t + CFG.solo); } return; } else return; }
    if (t < S.next || !settled(F)) return; S.state = 'run';
    if (pair && F.pairPresent && pair.leader() && rnd() < CFG.duoChance) { const e = pick('duo', F, t, false); if (e) return void propose(e, t); }
    const e = pick('solo', F, t, false); if (e) begin(e, t, t + CFG.solo); else S.next = t + 6 + rnd() * 6;
  }
  // đang nói: câu một mình được phép nói nốt khi chuyển đứng → đi; câu đôi cần cả hai còn trong tầm (trễ 4 m vào, 6 m ra)
  const holds = (a, F) => a.free ? true : a.kind === 'duo' ? !!F.pairHold : F.activity !== 'other' && (a.e.requires.zone === undefined || F.zone === a.e.requires.zone);
  function propose(e, t) { const c = Math.floor(rnd() * 1e9).toString(36) + Math.floor(t * 10).toString(36); S.prop = {c, e, until: t + CFG.ackMs / 1000}; pair.send('prop', {c, e: e.id, v: bank.version}); }
  const D = {
    S, step, cancel, enabled, byId,
    /** sự kiện thật từ game; facts: dữ kiện kèm theo; shared: cả hai cùng trải qua */
    event(facts, shared) { const t = now(); S.ev = {facts, shared, at: t + R(CFG.eventDelay), until: t + CFG.eventTtl + CFG.eventDelay[1]}; },
    // ---- phía B: nhận đề nghị / lịch. ok = máy này đang rảnh và cùng điều kiện
    onProp(d) { const e = d && byId[d.e], no = why => { log('từ chối', why); return {c: d && d.c, ok: false}; }; if (!e || e.kind !== 'duo' || d.v !== bank.version || typeof d.c !== 'string') return no('schema'); if (!enabled.v || blocked()) return no('bận'); if (S.active) return no('đang nói'); if (pair.leader()) return no('vai'); const F = facts(); if (!F.pairPresent || !ready(e)) return no('chưa sẵn sàng'); S.accept = {c: d.c, e: e.id, until: now() + 4}; return {c: d.c, ok: true}; },
    onAck(d) { const p = S.prop; if (!p || !d || d.c !== p.c) return null; S.prop = null; const t = now(); if (!d.ok || blocked() || !facts().pairPresent) { S.stats.denied++; S.next = t + R(CFG.recover); return null; } const at = t + CFG.lead / 1000, a = begin(p.e, t, at, p.c); return {c: p.c, e: p.e.id, at, turns: a.plan.map(x => [x.lineId, +x.at.toFixed(3), +x.dur.toFixed(3)])}; },
    /** at đã đổi sang đồng hồ máy này */
    onCommit(d, at) { const q = S.accept, e = d && byId[d.e]; if (!q || !e || d.c !== q.c || d.e !== q.e || now() > q.until || S.active) return false; if (!Array.isArray(d.turns) || d.turns.length !== e.turns.length || !d.turns.every((x, i) => x[0] === e.turns[i].lineId && Number.isFinite(x[1]) && x[2] > 0 && x[2] < 12)) return false; S.accept = null; const a = begin(e, now(), at, d.c); a.plan.forEach((p, i) => { p.at = d.turns[i][1]; p.dur = d.turns[i][2]; }); const l = a.plan[a.plan.length - 1]; a.end = at + l.at + l.dur; return true; },
    onEnd(d) { if (S.active && S.active.kind === 'duo' && d && d.c === S.active.conv) cancel('peer', false); if (S.accept && d && d.c === S.accept.c) S.accept = null; },
    /** thử một mục (Review / kiểm thử): bỏ qua bộ chọn, vẫn đi qua phát + ngắt thật */
    force(e, t) { S.state = 'run'; const a = begin(e, t, t + CFG.solo); a.free = true; return a; },
    reset(why) { cancel(why || 'reset'); S.prop = S.accept = S.ev = null; },
  };
  return D;
}
