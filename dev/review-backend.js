// UI REVIEW MODE — máy chủ GIẢ LẬP chạy ngay trong trình duyệt (sandbox), dùng khi mở game bằng ?review=1 trên bản preview.
//  • Không gọi Supabase thật: không đăng nhập Google, không đọc/ghi tiến trình, túi đồ, XP, nhiệm vụ… của Bin & Vy thật, không giữ slot phòng thật.
//  • Dữ liệu thử nằm ở localStorage "rv:vybin-review-db" (index.html tách mọi khoá của phiên xem thử sang tiền tố rv:). Xoá được bất cứ lúc nào (F8 → Đặt lại).
//  • Bề mặt API giống hệt supabase-js mà game dùng → giao diện thật (progress-ui, quests-ui, shop-ui, furniture…) chạy y nguyên, không có bản UI giả.
//  • Realtime / chat / slot phòng: dùng lại dev/mock-supabase.js (BroadcastChannel giữa các tab cùng trình duyệt).
// Công cụ cho bảng F8 (src/review/panel.js): client.__review — thêm XP, mở thành tựu, người chơi thứ hai giả lập, trạng thái rỗng / đang tải / lỗi / hoàn thành.
import {createClient as mockClient} from './mock-supabase.js';
import CFG from './review-seed.js';
import {apply as santaApply, view as santaView, blank as santaBlank} from '../src/features/santa/rules.js';

const KEY = 'vybin-review-db', NAME = {bin: 'Bin', vy: 'Vy'};
const ITEM = Object.fromEntries((CFG.items || []).map(i => [i.id, i]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const ok = data => ({data, error: null});
const err = m => ({data: null, error: {message: m}});
const iso = t => new Date(t).toISOString();
const ymd = d => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
const dayStart = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
const weekStart = () => { const d = dayStart(); d.setDate(d.getDate() - (d.getDay() + 6) % 7); return d; };
const period = k => k === 'daily' ? 'd:' + ymd(dayStart()) : k === 'tutorial' ? 'once' : 'w:' + ymd(weekStart());
const asParam = () => { const a = new URLSearchParams(location.search).get('as'); return a === 'bin' || a === 'vy' ? a : null; };
const rid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

// ---------- cấp độ (giống public._level_of / _xp_for_level) ----------
const LV = CFG.levels || {thresholds: [0, 100, 250, 450, 700, 1000], step: 350, grow: 50};
function xpFor(l) {
  const th = LV.thresholds; if (l <= th.length) return th[Math.max(0, l - 1)];
  let x = th[th.length - 1]; for (let k = 1; k <= l - th.length; k++) x += LV.step + LV.grow * (k - 1); return x;
}
const levelOf = xp => { let l = 1; while (xpFor(l + 1) <= xp) l++; return l; };

// ---------- dữ liệu mẫu ----------
function seedPlayer(slot) {
  const bin = slot === 'bin';
  return {
    slot, name: NAME[slot], email: (slot) + '@review.vibelab', title: bin ? 'focus1' : 'home', settings: {}, tasks: [], flags: {}, since: iso(Date.now() - 40 * 864e5),
    xp: xpFor(6) + 94, xu: bin ? 1280 : 960, skills: {creative: 140, garden: 0, fishing: 0, explore: 0, craft: 30},
    items: {wood: 14, stone: 9, fiber: 12, cloth: 4, metal: 3, lamp: 1, cactus: 2, books: 1, g_flower: 6, g_grass: 10},
    inbox: [
      {id: rid(), title: 'Quà lên cấp 6', body: 'Chúc mừng! Phần thưởng lên cấp', items: [{c: 'xu', n: 30}], at: iso(Date.now() - 36e5)},
      {id: rid(), title: 'Thành tựu: Về nhà', body: 'Phần thưởng thành tựu', items: [{c: 'xu', n: 20}, {c: 'item:wood', n: 3}], at: iso(Date.now() - 6e5)},
    ],
    ach: {home: {progress: 1, done_at: iso(Date.now() - 30 * 864e5)}, sleep: {progress: 1, done_at: iso(Date.now() - 20 * 864e5)}, focus1: {progress: 1, done_at: iso(Date.now() - 9 * 864e5)}, focus10: {progress: 6}, chat1: {progress: 1, done_at: iso(Date.now() - 25 * 864e5)}, together1h: {progress: 4}, lv5: {progress: 4, done_at: iso(Date.now() - 5 * 864e5)}},
    quests: {}, focus: null, hist: [
      {amount: 30, currency: 'xu', reason: 'Quà lên cấp 6', created_at: iso(Date.now() - 36e5)},
      {amount: -90, currency: 'xu', reason: 'Mua Gối hồng', created_at: iso(Date.now() - 2 * 36e5)},
      {amount: 20, currency: 'xp', reason: 'Phiên tập trung 25 phút', created_at: iso(Date.now() - 26 * 36e5)},
    ], bought: {},
  };
}
function seed() {
  return {v: 1, players: {bin: seedPlayer('bin'), vy: seedPlayer('vy')}, chosen: null,
    house: {kt: 340, items: {wood: 20, stone: 12, basket: 1}, hist: [{amount: 15, currency: 'kt', reason: 'Gọi cho nhau', by_slot: 'vy', created_at: iso(Date.now() - 5 * 36e5)}]},
    coop: {}, placed: {}, mode: 'normal'};
}
let DB = null;
const load = () => { if (DB) return DB; try { DB = JSON.parse(localStorage.getItem(KEY)); } catch (e) { DB = null; } if (!DB || DB.v !== 1) DB = seed(); return DB; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(DB)); } catch (e) {} };
const mySlot = () => asParam() || load().chosen;
const me = () => { const s = mySlot(); return s ? load().players[s] : null; };

// ---------- ví & đồ ----------
function give(p, list, reason) {
  const got = [];
  for (const it of list || []) {
    const c = String(it.c), n = +it.n || 0; if (!n || c.startsWith('soon:')) continue;
    if (c === 'xu') p.xu += n; else if (c === 'xp') p.xp += n; else if (c === 'kt') load().house.kt += n;
    else if (c.startsWith('item:')) p.items[c.slice(5)] = (p.items[c.slice(5)] || 0) + n;
    else if (c.startsWith('skill:')) p.skills[c.slice(6)] = (p.skills[c.slice(6)] || 0) + n;
    got.push({c, n});
    (c === 'kt' ? load().house.hist : p.hist).unshift({amount: n, currency: c, reason: reason || 'Phần thưởng', by_slot: p.slot, created_at: iso(Date.now())});
  }
  return got;
}
// lên cấp → quà vào Hộp quà (giống máy chủ thật)
function levelGifts(p, before) {
  const after = levelOf(p.xp), R = CFG.level_rewards || {};
  for (let l = before + 1; l <= after; l++) p.inbox.push({id: rid(), title: 'Quà lên cấp ' + l, body: 'Chúc mừng lên cấp ' + l + '!', items: (l % 5 === 0 ? R.every5 : R.default) || [{c: 'xu', n: 30}], at: iso(Date.now())});
  return after - before;
}
function bump(p, ev, n = 1) {
  const achs = [], done = [];
  for (const a of CFG.achievements || []) if (a.event === ev) {
    const g = p.ach[a.id] ||= {progress: 0}; if (g.done_at) continue;
    g.progress += n; if (g.progress >= (a.count || 1)) { g.done_at = iso(Date.now()); p.inbox.push({id: rid(), title: 'Thành tựu: ' + a.name, body: a.desc, items: a.reward || [], at: iso(Date.now())}); achs.push(a); }
  }
  for (const q of activeQuests()) if (q.def.event === ev) {
    if (q.kind === 'coop') { const c = load().coop[q.def.id + '|' + q.period] ||= {progress: 0, by_bin: 0, by_vy: 0}; if (c.done) continue; c.progress += n; c['by_' + p.slot] += n; if (c.progress >= (q.def.count || 1)) { c.done = 1; done.push({...q.def, kind: 'coop'}); } }
    else { const s = p.quests[q.def.id + '|' + q.period] ||= {progress: 0}; if (s.done) continue; s.progress += n; if (s.progress >= (q.def.count || 1)) { s.done = 1; done.push({...q.def, kind: q.kind}); } }
  }
  return {achs, done};
}
function activeQuests() {
  const Q = CFG.quests || {}, out = [];
  for (const k of ['daily', 'weekly', 'coop']) (Q[k] || []).slice(0, Q[k + '_count'] || 3).forEach(def => out.push({kind: k, period: period(k), def}));
  (Q.tutorial || []).forEach((def, i) => out.push({kind: 'tutorial', period: 'once', def, step: i + 1}));
  return out;
}
const skillsOf = p => (CFG.skills || []).map(s => { const v = p.skills[s.id] || 0, st = CFG.skill_step || 100; return {...s, points: v, level: 1 + Math.floor(v / st), into: v % st, step: st}; });
const bagList = o => Object.entries(o).filter(([, n]) => n > 0).sort(([a], [b]) => a < b ? -1 : 1).map(([id, n]) => ({id, n}));

const SK = 'vybin-santa', santaLoad = () => { try { const s = JSON.parse(localStorage.getItem(SK)); if (s && s.v === 1) return s; } catch (e) {} return santaBlank(); }, santaSave = s => { try { localStorage.setItem(SK, JSON.stringify(s)); } catch (e) { s.past.length = Math.min(s.past.length, 2); try { localStorage.setItem(SK, JSON.stringify(s)); } catch (x) {} } };
// ---------- các hàm game_* (cùng tên, cùng dạng dữ liệu với supabase/migrations) ----------
const R = {
  game_roster() { const s = mySlot(); return ok({me: s, owned: []}); },
  game_create_player({p_slot}) { if (p_slot !== 'bin' && p_slot !== 'vy') return err('bad_slot'); load().chosen = p_slot; save(); return ok({slot: p_slot, created: true}); },
  game_me() {
    const p = me(); if (!p) return ok(null);
    const o = load().players[p.slot === 'bin' ? 'vy' : 'bin'], L = levelOf(p.xp), now = Date.now();
    if (p.focus && now > new Date(p.focus.ends_at).getTime() + 6e5) p.focus = null;
    const qready = activeQuests().filter(q => { const s = q.kind === 'coop' ? load().coop[q.def.id + '|' + q.period] : p.quests[q.def.id + '|' + q.period]; const mine = p.quests[q.def.id + '|' + q.period] || {}; return s && s.done && !mine.claimed; }).length;
    return ok({
      player: {id: 'review-' + p.slot, slot: p.slot, name: p.name, email: p.email, title: p.title, settings: p.settings, tasks: p.tasks, flags: p.flags, since: p.since},
      level: {level: L, xp: p.xp, floor: xpFor(L), next: xpFor(L + 1)}, xu: p.xu, kt: load().house.kt, skills: skillsOf(p),
      inbox: p.inbox.slice(),
      achievements: (CFG.achievements || []).map(a => { const g = p.ach[a.id] || {}; return {...a, progress: Math.min(g.progress || 0, a.count || 1), done: !!g.done_at, done_at: g.done_at || null}; }),
      focus: p.focus ? {...p.focus, now: iso(now)} : null, focus_cfg: CFG.focus, quests_ready: qready, items: CFG.items,
      other: {slot: o.slot, name: o.name, title: o.title, level: levelOf(o.xp)}, now: iso(now),
    });
  },
  game_report({p_kind}) {
    const p = me(); if (!p) return err('no_player');
    const rule = (CFG.rewards || {})[p_kind], before = levelOf(p.xp), granted = [];
    if (rule) granted.push(...give(p, [{c: 'xp', n: rule.xp || 0}, {c: 'kt', n: rule.kt || 0}].filter(x => x.n), rule.label));
    const {achs, done} = bump(p, p_kind); if (levelGifts(p, before)) bump(p, 'level_up');
    save(); return ok({granted, label: rule && rule.label, achievements: achs, quests: done});
  },
  game_claim_inbox({p_id}) {
    const p = me(); const take = p.inbox.filter(g => !p_id || g.id === p_id); const got = [];
    take.forEach(g => got.push(...give(p, g.items, g.title))); p.inbox = p.inbox.filter(g => !take.includes(g));
    save(); return ok({claimed: take.length, items: got, kept: 0});
  },
  game_history({p_house}) { const p = me(); return ok((p_house ? load().house.hist : p.hist).slice(0, 60)); },
  game_focus_start({p_minutes}) {
    const p = me(); if (!(CFG.focus.lengths || [25, 50]).includes(p_minutes) && !(p_minutes > 0 && p_minutes < 1)) return err('bad_length');
    p.focus = {id: rid(), minutes: p_minutes, started_at: iso(Date.now()), ends_at: iso(Date.now() + p_minutes * 60e3)}; save(); return ok({...p.focus, now: iso(Date.now())});
  },
  game_focus_cancel() { const p = me(); p.focus = null; save(); return ok(null); },
  game_focus_finish({p_id}) {
    const p = me(); if (!p.focus || p.focus.id !== p_id) return ok({status: 'done', dup: true});
    if (Date.now() < new Date(p.focus.ends_at).getTime() - 20e3) return err('too_early');
    const mins = Math.max(25, p.focus.minutes), k = Math.max(1, Math.round(mins / 25)), before = levelOf(p.xp);
    const got = give(p, Object.entries(CFG.focus.per25 || {}).map(([c, n]) => ({c, n: n * k})), 'Phiên tập trung ' + p.focus.minutes + ' phút');
    p.focus = null; const {achs, done} = bump(p, 'focus_done'); levelGifts(p, before);
    save(); return ok({status: 'done', paid_minutes: mins, granted: got, achievements: achs, quests: done});
  },
  game_quests() {
    const p = me(), out = []; let next = null;
    for (const q of activeQuests()) {
      const k = q.def.id + '|' + q.period, s = p.quests[k] || {};
      if (q.kind === 'coop') { const c = load().coop[k] || {}; out.push({...q.def, kind: 'coop', period: q.period, progress: c.progress || 0, by_bin: c.by_bin || 0, by_vy: c.by_vy || 0, done: !!c.done, claimed: !!s.claimed}); continue; }
      if (q.kind === 'tutorial' && !s.done && next == null) next = q.step;
      out.push({...q.def, kind: q.kind, period: q.period, step: q.step, progress: s.progress || 0, done: !!s.done, claimed: !!s.claimed});
    }
    const ds = dayStart(); ds.setDate(ds.getDate() + 1); const ws = weekStart(); ws.setDate(ws.getDate() + 7);
    return ok({quests: out, tutorial_next: next, tutorial_skip: p.flags.tut_skip === '1', day_ends: iso(ds), week_ends: iso(ws), tz: 'Asia/Ho_Chi_Minh', now: iso(Date.now())});
  },
  game_quest_claim({p_quest, p_period}) {
    const p = me(), q = activeQuests().find(x => x.def.id === p_quest && x.period === p_period); if (!q) return err('quest_expired');
    const k = p_quest + '|' + p_period, s = p.quests[k] ||= {progress: 0}, src = q.kind === 'coop' ? load().coop[k] || {} : s;
    if (!src.done) return err('not_done'); if (s.claimed) return ok({dup: true, items: []});
    s.claimed = 1; const before = levelOf(p.xp); const got = give(p, q.def.reward, 'Nhiệm vụ: ' + q.def.name); if (q.kind === 'coop' && q.def.kt) got.push(...give(p, [{c: 'kt', n: q.def.kt}], 'Nhiệm vụ chung: ' + q.def.name)); levelGifts(p, before);
    save(); return ok({items: got, label: 'Hoàn thành: ' + q.def.name});
  },
  game_tutorial({p_skip}) { const p = me(); p.flags.tut_skip = p_skip ? '1' : ''; save(); return ok(null); },
  game_bag() { const p = me(); return ok({mine: bagList(p.items), house: bagList(load().house.items), slots: CFG.bag.slots, house_slots: CFG.bag.house_slots, items: CFG.items, groups: CFG.item_groups}); },
  game_transfer({p_item, p_n, p_to_house}) {
    const p = me(), H = load().house.items, from = p_to_house ? p.items : H, to = p_to_house ? H : p.items;
    if (!(from[p_item] >= p_n) || p_n < 1) return err('insufficient'); from[p_item] -= p_n; to[p_item] = (to[p_item] || 0) + p_n; save(); return ok({ok: true});
  },
  game_shop() {
    const p = me(), L = levelOf(p.xp), live = (CFG.shop_cats || []).filter(c => c.live).map(c => c.id);
    const listings = (CFG.shop || []).filter(s => ITEM[s.item] && live.includes(s.cat)).map(s => ({...s, bought_week: s.week_limit ? (p.bought[s.item + '|' + period('weekly')] || 0) : null, locked: (s.lv || 1) > L, mine: p.items[s.item] || 0, house: load().house.items[s.item] || 0}));
    const ws = weekStart(); ws.setDate(ws.getDate() + 7);
    return ok({listings, cats: CFG.shop_cats, level: L, xu: p.xu, items: CFG.items, week_ends: iso(ws)});
  },
  game_recipes() { const p = me(); return ok({recipes: CFG.recipes, level: levelOf(p.xp), reward: CFG.craft_reward, mine: Object.fromEntries(bagList(p.items).map(o => [o.id, o.n])), house: Object.fromEntries(bagList(load().house.items).map(o => [o.id, o.n])), items: CFG.items}); },
  game_buy({p_item, p_n, p_to_house}) {
    const p = me(), s = (CFG.shop || []).find(x => x.item === p_item); if (!s) return err('not_for_sale');
    if ((s.lv || 1) > levelOf(p.xp)) return err('level_locked');
    const wk = p_item + '|' + period('weekly'); if (s.week_limit && (p.bought[wk] || 0) + p_n > s.week_limit) return err('week_limit');
    const cost = s.price * p_n; if (p.xu < cost) return err('insufficient');
    p.xu -= cost; p.hist.unshift({amount: -cost, currency: 'xu', reason: 'Mua ' + (ITEM[p_item] || {}).name, created_at: iso(Date.now())});
    const dst = p_to_house ? load().house.items : p.items; dst[p_item] = (dst[p_item] || 0) + p_n; p.bought[wk] = (p.bought[wk] || 0) + p_n;
    save(); return ok({ok: true, spent: cost, xu: p.xu, item: p_item, n: p_n, name: (ITEM[p_item] || {}).name});
  },
  game_sell({p_item, p_n}) {
    const p = me(), it = ITEM[p_item]; if (!it || !it.sell || it.nosell) return err('not_sellable'); if (!(p.items[p_item] >= p_n)) return err('insufficient');
    p.items[p_item] -= p_n; const gain = it.sell * p_n; p.xu += gain; p.hist.unshift({amount: gain, currency: 'xu', reason: 'Bán ' + it.name, created_at: iso(Date.now())});
    save(); return ok({ok: true, gain, xu: p.xu, name: it.name, n: p_n});
  },
  game_craft({p_recipe, p_n = 1, p_to_house}) {
    const p = me(), r = (CFG.recipes || []).find(x => x.id === p_recipe); if (!r) return err('bad_recipe');
    if (r.in.some(i => (p.items[i.item] || 0) < i.n * p_n)) return err('missing');
    r.in.forEach(i => { p.items[i.item] -= i.n * p_n; }); const dst = p_to_house ? load().house.items : p.items; dst[r.out.item] = (dst[r.out.item] || 0) + r.out.n * p_n;
    const got = give(p, (CFG.craft_reward || []).map(x => ({...x, n: x.n * p_n})), 'Chế tạo ' + (ITEM[r.out.item] || {}).name);
    save(); return ok({ok: true, item: r.out.item, n: r.out.n * p_n, name: (ITEM[r.out.item] || {}).name, granted: got});
  },
  game_save({p_settings, p_tasks, p_title, p_flags}) {
    const p = me(); if (p_settings) p.settings = p_settings; if (p_tasks) p.tasks = p_tasks; if (p_title != null) p.title = p_title; if (p_flags) Object.assign(p.flags, p_flags); save(); return ok(null);
  },
  // ---- nội thất đặt trong nhà ----
  game_placed({p_map}) {
    const p = me(), m = (CFG.place.maps || {})[p_map];
    return ok({map: p_map, can: !!m && (m.who === 'both' || m.who === p.slot), max: (m && m.max) || CFG.place.max_per_map || 40, items: (load().placed[p_map] || []).slice(), defs: (CFG.items || []).filter(i => i.model || i.glb)});
  },
  game_place(a) { return R.game_place2({...a, p_state: {}}); },
  game_place2({p_item, p_map, p_x, p_y, p_z, p_rot, p_state}) {
    const p = me(), H = load().house.items; let from = 'bag';
    if ((p.items[p_item] || 0) > 0) p.items[p_item]--; else if ((H[p_item] || 0) > 0) { H[p_item]--; from = 'house'; } else return err('insufficient');
    const row = {id: rid(), item: p_item, x: p_x, y: p_y, z: p_z, rot: p_rot || 0, state: p_state || {}, by: p.slot};
    (load().placed[p_map] ||= []).push(row); bump(p, (ITEM[p_item] || {}).glb ? 'planted' : 'placed'); save(); return ok({ok: true, id: row.id, from});
  },
  game_place_many({p_item, p_map, p_pts}) {
    let n = 0; for (const t of p_pts || []) { const r = R.game_place2({p_item, p_map, p_x: t.x, p_y: t.y, p_z: t.z, p_rot: t.rot, p_state: {v: t.v, s: t.s}}); if (r.error) break; n++; }
    return n ? ok({ok: true, n}) : err('insufficient');
  },
  game_place_move({p_id, p_x, p_y, p_z, p_rot}) { for (const L of Object.values(load().placed)) { const r = L.find(x => x.id === p_id); if (r) { Object.assign(r, {x: p_x, y: p_y, z: p_z, rot: p_rot}); save(); return ok({ok: true}); } } return err('not_found'); },
  game_place_pickup({p_id}) { const r = R.game_place_pickup_many({p_ids: [p_id]}); return r.error ? r : ok({ok: true, to: 'bag'}); },
  game_place_pickup_many({p_ids}) {
    const p = me(); let n = 0;
    for (const [k, L] of Object.entries(load().placed)) load().placed[k] = L.filter(r => { if (!(p_ids || []).includes(r.id)) return true; p.items[r.item] = (p.items[r.item] || 0) + 1; n++; return false; });
    save(); return ok({n, kept: 0});
  },
  game_place_use({p_id, p_on}) { for (const L of Object.values(load().placed)) { const r = L.find(x => x.id === p_id); if (r) { r.state = {...r.state, on: !!p_on}; save(); return ok({ok: true}); } } return err('not_found'); },
  wr_is_owner() { return ok(true); },
  // Secret Santa: cùng luật với hàm santa_op thật (supabase/migrations/016). Đọc / ghi thẳng localStorage mỗi lần → hai tab cùng trình duyệt thấy chung một ván
  // khoá theo trình duyệt = advisory lock của máy chủ thật: hai tab cùng ghi không đè lên nhau
  santa_op(q) { return navigator.locks ? navigator.locks.request('vybin-santa', () => RPC_SANTA(q)) : RPC_SANTA(q); },
};
function RPC_SANTA({p_op, p}) { const s = mySlot(); if (!s) return err('no_player'); const S = santaLoad(); try { const extra = santaApply(S, s, p_op, p || {}); santaSave(S); return ok({...santaView(S, s), extra}); } catch (e) { if (!e.santa) console.error(e); santaSave(S); return err(e.santa || 'santa_error'); } }
// các hàm hiện danh sách: dùng để xem trạng thái rỗng / đang tải / lỗi của giao diện
const LISTS = new Set(['game_bag', 'game_shop', 'game_recipes', 'game_quests', 'game_history', 'game_placed']);
function empty(n, d) {
  if (!d) return d;
  if (n === 'game_bag') return {...d, mine: [], house: []};
  if (n === 'game_shop') return {...d, listings: []};
  if (n === 'game_recipes') return {...d, recipes: [], mine: {}, house: {}};
  if (n === 'game_quests') return {...d, quests: [], tutorial_next: null};
  if (n === 'game_history') return [];
  if (n === 'game_placed') return {...d, items: []};
  return d;
}

export function createClient(...args) {
  const base = mockClient(...args), chans = new Set();
  const ensureUid = async () => { if (!sessionStorage.getItem('mock-uid')) await base.auth.signInAnonymously(); return sessionStorage.getItem('mock-uid'); };
  const sessionObj = uid => ({user: {id: uid, email: (mySlot() || 'review') + '@review.vibelab', is_anonymous: false, app_metadata: {provider: 'review'}}, access_token: 'review'});
  const client = {
    ...base,
    auth: {
      async getSession() { return {data: {session: sessionObj(await ensureUid())}}; },
      async signInAnonymously() { return {data: {session: sessionObj(await ensureUid())}, error: null}; },
      async signInWithOAuth() { return {error: {message: 'Review Mode không dùng đăng nhập Google'}}; },
      async signOut() { return {error: null}; },
      onAuthStateChange() { return {data: {subscription: {unsubscribe() {}}}}; },
    },
    async rpc(n, a = {}) {
      if (n === 'game_claim_slot') {   // bản tài khoản giữ slot theo nhân vật đã gắn → dùng slot giả lập của mock (chỉ trong trình duyệt này)
        const s = mySlot(); if (!s) return err('no_player');
        const r = await base.rpc('claim_slot_as', {p_room: a.p_room, p_pref: s}); return r.error ? r : ok({slot: s, map: r.data.map, user_id: r.data.user_id});
      }
      if (!R[n]) return base.rpc(n, a);
      const mode = load().mode;
      if (LISTS.has(n) && mode === 'slow') await sleep(4000);
      if (LISTS.has(n) && mode === 'error') return err('review_simulated_error (lỗi giả lập từ bảng F8)');
      const r = R[n](a); return LISTS.has(n) && mode === 'empty' && r.data ? ok(empty(n, r.data)) : r;
    },
    channel(n, o) { const c = base.channel(n, o); chans.add(c); return c; },
  };
  // ======== công cụ cho bảng F8 ========
  let ghostT = null;
  client.__review = {
    db: () => load(), save, levelOf, xpFor, cfg: CFG,
    mode: m => { if (m) { load().mode = m; save(); } return load().mode; },
    santa: {load: santaLoad, save: santaSave, apply: santaApply, clear: () => localStorage.removeItem(SK)},
    reset() { try { localStorage.removeItem(KEY); localStorage.removeItem(SK); localStorage.removeItem('vybin-mock-db'); } catch (e) {} DB = null; },
    choose(slot) { load().chosen = slot; save(); },
    addXp(n) { const p = me(); const b = levelOf(p.xp); give(p, [{c: 'xp', n}], 'XP thử nghiệm (F8)'); levelGifts(p, b); save(); },
    levelUp() { const p = me(), L = levelOf(p.xp); const n = xpFor(L + 1) - p.xp; client.__review.addXp(n); return n; },
    achievement() {
      const p = me(), a = (CFG.achievements || []).find(x => !(p.ach[x.id] || {}).done_at); if (!a) return null;
      p.ach[a.id] = {progress: a.count || 1, done_at: iso(Date.now())}; p.inbox.push({id: rid(), title: 'Thành tựu: ' + a.name, body: a.desc, items: a.reward || [], at: iso(Date.now())});
      save(); return {achievements: [a], items: [], granted: []};
    },
    gift() { const p = me(); p.inbox.push({id: rid(), title: 'Quà thử nghiệm', body: 'Tạo từ bảng F8', items: [{c: 'xu', n: 50}, {c: 'item:wood', n: 2}], at: iso(Date.now())}); save(); },
    complete() {   // mọi nhiệm vụ đang mở = đã xong (chờ nhận), mọi thành tựu = đã đạt
      const p = me(); for (const q of activeQuests()) { const k = q.def.id + '|' + q.period; if (q.kind === 'coop') load().coop[k] = {progress: q.def.count, by_bin: Math.ceil(q.def.count / 2), by_vy: Math.floor(q.def.count / 2), done: 1}; const s = p.quests[k] ||= {progress: 0}; s.progress = q.def.count || 1; s.done = 1; s.claimed = 0; }
      for (const a of CFG.achievements || []) p.ach[a.id] = {progress: a.count || 1, done_at: (p.ach[a.id] || {}).done_at || iso(Date.now())};
      save();
    },
    focusSoon(sec = 12) { const p = me(); p.focus = {id: rid(), minutes: 25, started_at: iso(Date.now() - (1500 - sec) * 1000), ends_at: iso(Date.now() + sec * 1000)}; save(); },
    // ---- người chơi thứ hai GIẢ LẬP: có mặt trong phòng (presence) + tin nhắn chat. Chỉ tồn tại trong tab này.
    ghostOn(other, info) {
      for (const c of chans) if (c.on_) { c.pres.__ghost = {payload: {slot: other, uid: 'review-ghost', tab: 'review-ghost', at: 1, pv: info.pv, app: info.app}}; c._sync(); }
    },
    ghostOff() { for (const c of chans) if (c.pres && c.pres.__ghost) { delete c.pres.__ghost; c._sync(); } clearInterval(ghostT); ghostT = null; },
    ghostChat(room, slot, body) {
      const row = {id: crypto.randomUUID(), room_code: room, user_id: 'review-ghost', slot, body: String(body).slice(0, 500), created_at: iso(Date.now())};
      try { const k = 'vybin-mock-db', d = JSON.parse(localStorage.getItem(k) || 'null'); if (d) { d.messages.push(row); localStorage.setItem(k, JSON.stringify(d)); } } catch (e) {}
      for (const c of chans) if (c.on_) c.pg.forEach(s => { if (s.table === 'messages') setTimeout(() => s.cb({new: row}), 0); });
    },
  };
  return client;
}
