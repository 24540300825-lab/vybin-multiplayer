-- VIBE LAB — SECRET SANTA (Nhà Giáng sinh, nhà L2). CHỈ THÊM: 2 bảng + 1 hàm. Không sửa bảng / hàm nào có sẵn.
-- Bảng bật RLS và KHÔNG có policy: trình duyệt không đọc / ghi trực tiếp được, chỉ qua santa_op(). Hàm luôn trả đúng những gì người gọi được biết ở thời điểm đó
-- (nháp, nhiệm vụ, món quà bên trong, thiệp của người kia không bao giờ có trong kết quả trước lúc mở). Cùng luật với src/features/santa/rules.js; kiểm thử chung: tools/santa/rules_test.mjs
-- R3 (24.12.2026): bỏ giấu / tìm; thêm đặt quà lên bàn tập kết (place) + hai người đồng ý mở (agree). File này chạy được cả trên máy chủ trắng lẫn máy chủ thử đã cài bản R2 (tự thêm cột, đưa ván đang giấu / tìm về bước mang quà ra bàn, không mất quà). CHƯA từng chạy trên máy chủ thật.
create table if not exists public.santa_rounds (
  id uuid primary key default gen_random_uuid(), ver int not null default 1,
  phase text not null default 'invite' check (phase in ('invite','brief','prep','table','open','done','void')),
  by_slot text not null check (by_slot in ('bin','vy')), at jsonb not null default '{}'::jsonb, deadline bigint not null default 0,
  why text, who_abort text, created_at timestamptz not null default now()
);
create table if not exists public.santa_seats (
  round_id uuid not null references public.santa_rounds(id) on delete cascade, slot text not null check (slot in ('bin','vy')),
  mission text, ready boolean not null default false, gift jsonb, gv int not null default 0, gd boolean not null default false, card jsonb, cv int not null default 0, cd boolean not null default false,
  sealed bigint not null default 0, placed bigint not null default 0, agree boolean not null default false,
  step int not null default 0, react text, fin boolean not null default false, primary key (round_id, slot)
);
alter table public.santa_rounds enable row level security;
alter table public.santa_seats  enable row level security;

-- ---- nâng cấp từ bản thử R2 (không có gì để làm trên máy chủ trắng) ----
alter table public.santa_seats add column if not exists placed bigint not null default 0;
alter table public.santa_seats add column if not exists agree boolean not null default false;
alter table public.santa_rounds drop constraint if exists santa_rounds_phase_check;
update public.santa_rounds set phase = 'prep', at = at - 'hide' - 'hunt' - 'tree', ver = ver + 1 where phase in ('hide','hunt','tree');
alter table public.santa_rounds add constraint santa_rounds_phase_check check (phase in ('invite','brief','prep','table','open','done','void'));
drop index if exists public.santa_one_live;
create unique index santa_one_live on public.santa_rounds ((true)) where phase in ('invite','brief','prep','table','open');
alter table public.santa_seats drop column if exists anchor, drop column if exists hint, drop column if exists found, drop column if exists hint_lv, drop column if exists tree;
drop function if exists public._santa_anchor(text);

create or replace function public._santa_seat(s public.santa_seats) returns jsonb language sql immutable as $$
  select jsonb_build_object('mission', s.mission, 'ready', s.ready, 'gift', s.gift, 'gv', s.gv, 'gd', s.gd, 'card', s.card, 'cv', s.cv, 'cd', s.cd, 'sealed', s.sealed, 'placed', s.placed, 'agree', s.agree, 'step', s.step, 'react', s.react, 'fin', s.fin) $$;

create or replace function public.santa_op(p_op text, p jsonb default '{}'::jsonb) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  pl public.game_players; me text; pe text; r public.santa_rounds; m public.santa_seats; o public.santa_seats; ex jsonb := null; nowms bigint := (extract(epoch from clock_timestamp())*1000)::bigint;
  s int; ms text[] := array['laugh','blush','remember','surprise']; i int; j int; st text; recv jsonb; live text[] := array['invite','brief','prep','table','open'];
begin
  pl := public._me(); if pl.id is null then raise exception 'no_player'; end if; me := pl.slot; pe := case me when 'bin' then 'vy' else 'bin' end;
  perform pg_advisory_xact_lock(hashtext('santa'));
  select * into r from public.santa_rounds order by created_at desc, id limit 1;
  if r.id is not null and r.phase = 'invite' and nowms > (r.at->>'invite')::bigint + 30000 then update public.santa_rounds set phase = 'void', why = 'timeout' where id = r.id returning * into r; end if;
  if p_op = 'mem' then
    return jsonb_build_object('now', nowms, 'extra', jsonb_build_object('mem', coalesce((select jsonb_agg(x.j order by x.c desc) from (
      select q.created_at c, jsonb_build_object('id', q.id, 'at', (q.at->>'open')::bigint, 'got', case when mm.step >= 3 then jsonb_build_object('gift', oo.gift, 'card', case when mm.step >= 4 then oo.card end, 'react', mm.react) end,
        'sent', jsonb_build_object('gift', mm.gift, 'card', mm.card, 'react', case when oo.step >= 3 then oo.react end)) j
      from public.santa_rounds q join public.santa_seats mm on mm.round_id = q.id and mm.slot = me join public.santa_seats oo on oo.round_id = q.id and oo.slot = pe
      where q.phase = 'done' and (mm.step >= 3 or oo.step >= 3) order by q.created_at desc limit 20) x), '[]'::jsonb)));
  end if;
  if p_op = 'invite' then
    if r.id is not null and r.phase = any(live) then raise exception 'busy'; end if;
    insert into public.santa_rounds(by_slot, at, created_at) values (me, jsonb_build_object('invite', nowms), clock_timestamp()) returning * into r;
    insert into public.santa_seats(round_id, slot) values (r.id, 'bin'), (r.id, 'vy');
  elsif p_op <> 'state' then
    if r.id is null or (p->>'rid') is distinct from r.id::text then raise exception 'no_round'; end if;
    select * into m from public.santa_seats where round_id = r.id and slot = me; select * into o from public.santa_seats where round_id = r.id and slot = pe;
    if p_op = 'answer' then
      if r.phase <> 'invite' then raise exception 'phase'; end if; if me = r.by_slot then raise exception 'own_invite'; end if;
      if (p->>'ok')::boolean then i := floor(random()*4)::int; j := (i + 1 + floor(random()*3)::int) % 4; update public.santa_seats set mission = ms[(case slot when 'bin' then i else j end) + 1] where round_id = r.id; r.phase := 'brief'; r.at := r.at || jsonb_build_object('brief', nowms);
      else r.phase := 'void'; r.why := 'declined'; end if;
    elsif p_op = 'any' then if r.phase not in ('brief','prep') then raise exception 'phase'; end if; update public.santa_seats set mission = 'any' where round_id = r.id and slot = me;
    elsif p_op = 'ready' then
      if r.phase <> 'brief' then raise exception 'phase'; end if;
      if not m.ready then update public.santa_seats set ready = true where round_id = r.id and slot = me; if o.ready then r.phase := 'prep'; r.at := r.at || jsonb_build_object('prep', nowms + 3600); r.deadline := nowms + 3600 + 360000; end if; end if;
    elsif p_op = 'draft' then
      if r.phase <> 'prep' then raise exception 'phase'; end if; if m.sealed > 0 then raise exception 'sealed'; end if; if coalesce(p->>'kind','') not in ('gift','card') then raise exception 'bad_kind'; end if;
      if coalesce((p->>'base')::int, 0) <> (case p->>'kind' when 'gift' then m.gv else m.cv end) then raise exception 'stale'; end if;
      if jsonb_typeof(p->'body') is distinct from 'object' then raise exception 'bad_body'; end if; if length((p->'body')::text) > (case p->>'kind' when 'gift' then 48000 else 700000 end) then raise exception 'too_big'; end if;
      if p->>'kind' = 'gift' then update public.santa_seats set gift = p->'body', gv = gv + 1, gd = coalesce((p->>'done')::boolean, false) where round_id = r.id and slot = me; ex := jsonb_build_object('gv', m.gv + 1);
      else update public.santa_seats set card = p->'body', cv = cv + 1, cd = coalesce((p->>'done')::boolean, false) where round_id = r.id and slot = me; ex := jsonb_build_object('cv', m.cv + 1); end if;
    elsif p_op = 'seal' then
      if r.phase <> 'prep' then raise exception 'phase'; end if;
      if m.sealed = 0 then
        if not m.gd or m.gift is null then raise exception 'no_gift'; end if; if not m.cd or m.card is null then raise exception 'no_card'; end if;
        if coalesce((p->>'gv')::int, -1) <> m.gv or coalesce((p->>'cv')::int, -1) <> m.cv then raise exception 'stale'; end if;
        update public.santa_seats set sealed = nowms where round_id = r.id and slot = me;
      end if;
    elsif p_op = 'place' then
      if r.phase not in ('prep','table','open') then raise exception 'phase'; end if;
      if m.placed = 0 then
        if r.phase <> 'prep' then raise exception 'phase'; end if; if m.sealed = 0 then raise exception 'not_sealed'; end if;
        update public.santa_seats set placed = nowms where round_id = r.id and slot = me; if o.placed > 0 then r.phase := 'table'; r.at := r.at || jsonb_build_object('table', nowms); end if;
      end if;
    elsif p_op = 'agree' then
      if r.phase not in ('table','open') then raise exception 'phase'; end if;
      if r.phase = 'open' then if not coalesce((p->>'ok')::boolean, true) then raise exception 'locked'; end if;
      else update public.santa_seats set agree = coalesce((p->>'ok')::boolean, true) where round_id = r.id and slot = me;
        if coalesce((p->>'ok')::boolean, true) and o.agree then r.phase := 'open'; r.at := r.at || jsonb_build_object('open', nowms + 5200); end if;
      end if;
    elsif p_op = 'open' then
      if r.phase <> 'open' or nowms < (r.at->>'open')::bigint - 400 then raise exception 'phase'; end if; s := coalesce((p->>'step')::int, 0); if s > m.step + 1 or s > 4 then raise exception 'order'; end if;
      update public.santa_seats set step = greatest(step, s) where round_id = r.id and slot = me;
    elsif p_op = 'react' then if r.phase <> 'open' then raise exception 'phase'; end if; if m.step < 3 then raise exception 'order'; end if; update public.santa_seats set react = left(p->>'id', 12) where round_id = r.id and slot = me;
    elsif p_op = 'finish' then
      if r.phase <> 'open' then raise exception 'phase'; end if; if m.step < 4 then raise exception 'order'; end if; update public.santa_seats set fin = true where round_id = r.id and slot = me; if o.fin then r.phase := 'done'; r.at := r.at || jsonb_build_object('done', nowms); end if;
    elsif p_op = 'abort' then
      if r.phase = any(live) then r.phase := case when m.step >= 3 or o.step >= 3 then 'done' else 'void' end; r.at := r.at || jsonb_build_object(r.phase, nowms); r.why := 'abort'; r.who_abort := me; end if;
    else raise exception 'bad_op'; end if;
    update public.santa_rounds set phase = r.phase, at = r.at, deadline = r.deadline, why = r.why, who_abort = r.who_abort, ver = ver + 1 where id = r.id returning * into r;
  end if;
  -- ===== kết quả: chỉ những gì người gọi được biết =====
  if r.id is null then return jsonb_build_object('now', nowms, 'round', null, 'extra', ex); end if;
  select * into m from public.santa_seats where round_id = r.id and slot = me; select * into o from public.santa_seats where round_id = r.id and slot = pe;
  st := case r.phase when 'invite' then case when pe = r.by_slot then 'host' else 'asked' end when 'brief' then case when o.ready then 'ready' else 'choosing' end when 'prep' then case when o.placed > 0 then 'placed' when o.sealed > 0 then 'carrying' else 'making' end
    when 'table' then case when o.agree then 'ready' else 'thinking' end
    when 'open' then case when o.fin then 'done' when o.step >= 3 then 'reading' else 'opening' end else r.phase end;
  recv := jsonb_build_object('shell', case when o.sealed > 0 then o.gift - 'item' - 'voucher' - 'prank' end,
    'sealWax', case when o.sealed > 0 and o.card is not null then jsonb_build_object('env', o.card->'env', 'wax', o.card->'wax') end,
    'gift', case when m.step >= 3 then o.gift end, 'prank', case when m.step >= 2 then o.gift->'prank' end, 'card', case when m.step >= 4 then o.card end);
  return jsonb_build_object('now', nowms, 'extra', ex, 'round', jsonb_build_object('id', r.id, 'ver', r.ver, 'phase', r.phase, 'by', r.by_slot, 'at', r.at, 'deadline', r.deadline, 'why', r.why, 'whoAbort', r.who_abort),
    'me', public._santa_seat(m), 'peer', jsonb_build_object('status', st, 'placed', o.placed, 'react', o.react), 'recv', recv);
end $$;
revoke all on function public.santa_op(text, jsonb), public._santa_seat(public.santa_seats) from public, anon;
revoke all on function public._santa_seat(public.santa_seats) from authenticated;
grant execute on function public.santa_op(text, jsonb) to authenticated;
