-- Run in the Supabase SQL editor. Add administrators separately as documented.
create table if not exists public.game_admins (
  user_id uuid primary key references auth.users(id) on delete cascade
);

create table if not exists public.question_banks (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(trim(name)) between 1 and 100)
);

create table if not exists public.questions (
  id uuid primary key default gen_random_uuid(),
  bank_id uuid not null references public.question_banks(id) on delete cascade,
  question text not null check (length(trim(question)) between 1 and 1000),
  answer text not null check (length(trim(answer)) between 1 and 1000),
  difficulty text not null check (difficulty in ('normal', 'hard')),
  created_at timestamptz not null default now()
);
create index if not exists questions_bank_id_idx on public.questions (bank_id);

alter table public.game_admins enable row level security;
alter table public.question_banks enable row level security;
alter table public.questions enable row level security;

revoke all on public.game_admins from public, anon, authenticated;
grant select on public.game_admins to authenticated;
revoke all on public.question_banks, public.questions from public, anon, authenticated;
grant select on public.question_banks, public.questions to anon, authenticated;
grant insert, update, delete on public.question_banks, public.questions to authenticated;

drop policy if exists "admins can see their membership" on public.game_admins;
create policy "admins can see their membership" on public.game_admins
  for select to authenticated using (user_id = (select auth.uid()));

drop policy if exists "banks are public" on public.question_banks;
create policy "banks are public" on public.question_banks for select to anon, authenticated using (true);
drop policy if exists "admins manage banks" on public.question_banks;
create policy "admins manage banks" on public.question_banks for all to authenticated
  using (exists (select 1 from public.game_admins where user_id = (select auth.uid())))
  with check (exists (select 1 from public.game_admins where user_id = (select auth.uid())));

drop policy if exists "questions are public" on public.questions;
create policy "questions are public" on public.questions for select to anon, authenticated using (true);
drop policy if exists "admins manage questions" on public.questions;
create policy "admins manage questions" on public.questions for all to authenticated
  using (exists (select 1 from public.game_admins where user_id = (select auth.uid())))
  with check (exists (select 1 from public.game_admins where user_id = (select auth.uid())));
