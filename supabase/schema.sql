-- 나무검 모험기: Supabase 설정 (SQL Editor에 통째로 붙여 넣고 Run 한 번)
-- 계정(profiles) · 저장(saves) · 사람끼리 거래 게시판(offers)

-- ---------- 계정 이름 ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users on delete cascade,
  username text unique not null,
  is_owner boolean not null default false,   -- 게임 주인: 거래소(강방으로 사고팔기)를 쓸 수 있음
  created_at timestamptz not null default now()
);
alter table public.profiles enable row level security;
drop policy if exists "profiles readable" on public.profiles;
create policy "profiles readable" on public.profiles for select using (true);
-- 손님은 profiles를 직접 바꿀 수 없음 (가입할 때 아래 트리거가 만듦)

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, username) values (new.id, new.raw_user_meta_data->>'username');
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------- 저장 ----------
create table if not exists public.saves (
  user_id uuid primary key references auth.users on delete cascade,
  data jsonb not null,
  updated_at timestamptz not null default now()
);
alter table public.saves enable row level security;
drop policy if exists "own save select" on public.saves;
drop policy if exists "own save insert" on public.saves;
drop policy if exists "own save update" on public.saves;
create policy "own save select" on public.saves for select using (auth.uid() = user_id);
create policy "own save insert" on public.saves for insert with check (auth.uid() = user_id);
create policy "own save update" on public.saves for update using (auth.uid() = user_id);

-- ---------- 사람끼리 거래 게시판 ----------
-- give/want: [{"k":"m","name":"옥","n":10}, {"k":"g","n":5000}, {"k":"i","id":"protect","n":3}, {"k":"b","item":{...}}]
-- open(올림) → taken(누가 받음, 올린 사람이 대가를 아직 안 가져감) → done / cancelled(취소)
create table if not exists public.offers (
  id bigint generated always as identity primary key,
  seller uuid not null references auth.users on delete cascade,
  seller_name text not null,
  give jsonb not null,
  want jsonb not null,
  status text not null default 'open',
  buyer uuid references auth.users on delete set null,
  buyer_name text,
  created_at timestamptz not null default now(),
  taken_at timestamptz
);
alter table public.offers enable row level security;
drop policy if exists "offers readable" on public.offers;
create policy "offers readable" on public.offers for select using (true);
-- 쓰기는 아래 함수로만 (동시에 두 사람이 받는 일 없음)

create or replace function public.post_offer(p_give jsonb, p_want jsonb) returns bigint
language plpgsql security definer set search_path = public as $$
declare v_name text; v_id bigint;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  if jsonb_typeof(p_give) <> 'array' or jsonb_array_length(p_give) = 0 or jsonb_array_length(p_give) > 10 then raise exception 'give'; end if;
  if jsonb_typeof(p_want) <> 'array' or jsonb_array_length(p_want) = 0 or jsonb_array_length(p_want) > 10 then raise exception 'want'; end if;
  if (select count(*) from offers where seller = auth.uid() and status = 'open') >= 20 then raise exception 'too many'; end if;
  select username into v_name from profiles where id = auth.uid();
  insert into offers (seller, seller_name, give, want) values (auth.uid(), v_name, p_give, p_want) returning id into v_id;
  return v_id;
end $$;

create or replace function public.accept_offer(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  if auth.uid() is null then raise exception 'login'; end if;
  update offers set status = 'taken', buyer = auth.uid(), taken_at = now(),
         buyer_name = (select username from profiles where id = auth.uid())
   where id = p_id and status = 'open' and seller <> auth.uid()
   returning jsonb_build_object('give', give, 'want', want) into v;
  if v is null then raise exception 'gone'; end if;
  return v;
end $$;

create or replace function public.cancel_offer(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  update offers set status = 'cancelled' where id = p_id and seller = auth.uid() and status = 'open' returning give into v;
  if v is null then raise exception 'gone'; end if;
  return v;
end $$;

create or replace function public.claim_offer(p_id bigint) returns jsonb
language plpgsql security definer set search_path = public as $$
declare v jsonb;
begin
  update offers set status = 'done' where id = p_id and seller = auth.uid() and status = 'taken'
   returning jsonb_build_object('want', want, 'buyer', buyer_name) into v;
  if v is null then raise exception 'gone'; end if;
  return v;
end $$;

revoke all on function public.post_offer(jsonb, jsonb), public.accept_offer(bigint), public.cancel_offer(bigint), public.claim_offer(bigint) from public, anon;
grant execute on function public.post_offer(jsonb, jsonb), public.accept_offer(bigint), public.cancel_offer(bigint), public.claim_offer(bigint) to authenticated;

-- ---------- 게임이 표를 쓸 수 있게 허락 (새 프로젝트는 기본으로 막혀 있음) ----------
grant usage on schema public to anon, authenticated;
grant select on public.profiles, public.offers to anon, authenticated;
grant select, insert, update, delete on public.saves to authenticated;
drop policy if exists "own save delete" on public.saves;
create policy "own save delete" on public.saves for delete using (auth.uid() = user_id);

-- ---------- 계정 삭제 (내 계정만, 저장·거래·이름이 같이 지워짐) ----------
create or replace function public.delete_me() returns void
language plpgsql security definer set search_path = public, auth as $$
begin
  if auth.uid() is null then raise exception 'login'; end if;
  delete from auth.users where id = auth.uid();
end $$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

-- 게임 주인 정하기: 회원가입을 한 뒤, 아래 줄의 '내아이디'를 내 아이디로 바꿔서 한 번 더 Run
-- update public.profiles set is_owner = true where username = '내아이디';
