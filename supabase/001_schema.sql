-- Primal Human Fitness PT: tables, access rules and sign-up handling.
-- Run once in Supabase → SQL Editor on a new project. Then put the project URL and publishable key
-- in js/config.js. A coach then opens app.html → Programmes → "Load starter content".

-- ---------- People ----------
create table if not exists phf_coach_emails (email text primary key);
-- First coaches: anyone signing up with one of these emails is a coach straight away.
insert into phf_coach_emails (email) values ('gerard.queen583@gmail.com') on conflict do nothing;
-- insert into phf_coach_emails (email) values ('your-friend@example.com') on conflict do nothing;

create table if not exists phf_profiles (
  id uuid primary key references auth.users on delete cascade,
  email text,
  name text,
  role text not null default 'athlete' check (role in ('athlete', 'coach')),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create or replace function phf_is_coach() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from phf_profiles where id = auth.uid() and role = 'coach' and active);
$$;

create or replace function phf_new_user() returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into phf_profiles (id, email, name, role)
  values (new.id, new.email, coalesce(new.raw_user_meta_data->>'name', split_part(new.email, '@', 1)),
          case when exists (select 1 from phf_coach_emails where lower(email) = lower(new.email)) then 'coach' else 'athlete' end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists phf_on_signup on auth.users;
create trigger phf_on_signup after insert on auth.users for each row execute function phf_new_user();

-- ---------- Programming ----------
create table if not exists phf_movements (
  id text primary key,
  name text not null,
  base text,                 -- which max its percentages come from: sn, cj, cl, jk, bs, fs, dl
  kind text not null default 'lift',
  video text default '',     -- YouTube link or id
  sort int default 0
);
create table if not exists phf_programmes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  weeks int not null default 12,
  published boolean not null default false,
  sort int default 0,
  who text, days text,
  points jsonb default '[]', tags jsonb default '[]'
);
create table if not exists phf_sessions (
  id uuid primary key default gen_random_uuid(),
  programme_id uuid not null references phf_programmes on delete cascade,
  week int not null, day int not null check (day between 1 and 7),
  title text,
  blocks jsonb not null default '[]'
);
create index if not exists phf_sessions_prog on phf_sessions (programme_id, week, day);
create table if not exists phf_enrolments (
  user_id uuid primary key references phf_profiles on delete cascade,
  programme_id uuid not null references phf_programmes on delete cascade,
  start_date date not null
);

-- ---------- Athletes' numbers ----------
create table if not exists phf_maxes (
  user_id uuid not null references phf_profiles on delete cascade,
  lift text not null,
  kg numeric not null,
  updated_at timestamptz default now(),
  primary key (user_id, lift)
);
create table if not exists phf_logs (
  user_id uuid not null references phf_profiles on delete cascade,
  session_id uuid not null references phf_sessions on delete cascade,
  block_id text not null,
  data jsonb not null default '{}',
  updated_at timestamptz default now(),
  primary key (user_id, session_id, block_id)
);
create table if not exists phf_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text, email text, programme text, numbers text, message text,
  created_at timestamptz default now()
);

-- ---------- Access rules ----------
alter table phf_coach_emails enable row level security;
alter table phf_profiles enable row level security;
alter table phf_movements enable row level security;
alter table phf_programmes enable row level security;
alter table phf_sessions enable row level security;
alter table phf_enrolments enable row level security;
alter table phf_maxes enable row level security;
alter table phf_logs enable row level security;
alter table phf_enquiries enable row level security;

create policy "coach emails: coaches" on phf_coach_emails for all using (phf_is_coach()) with check (phf_is_coach());

create policy "profiles: self or coach read" on phf_profiles for select using (id = auth.uid() or phf_is_coach());
create policy "profiles: self edits name" on phf_profiles for update using (id = auth.uid()) with check (id = auth.uid() and role = (select role from phf_profiles where id = auth.uid()) and active = (select active from phf_profiles where id = auth.uid()));
create policy "profiles: coach edits" on phf_profiles for update using (phf_is_coach()) with check (phf_is_coach());

create policy "movements: signed in read" on phf_movements for select using (auth.uid() is not null);
create policy "movements: coach write" on phf_movements for all using (phf_is_coach()) with check (phf_is_coach());

create policy "programmes: public read published" on phf_programmes for select using (published or phf_is_coach()
  or exists (select 1 from phf_enrolments e where e.user_id = auth.uid() and e.programme_id = id));
create policy "programmes: coach write" on phf_programmes for all using (phf_is_coach()) with check (phf_is_coach());

create policy "sessions: own programme or coach" on phf_sessions for select using (phf_is_coach()
  or exists (select 1 from phf_enrolments e where e.user_id = auth.uid() and e.programme_id = phf_sessions.programme_id));
create policy "sessions: coach write" on phf_sessions for all using (phf_is_coach()) with check (phf_is_coach());

create policy "enrolments: self or coach read" on phf_enrolments for select using (user_id = auth.uid() or phf_is_coach());
create policy "enrolments: coach write" on phf_enrolments for all using (phf_is_coach()) with check (phf_is_coach());

create policy "maxes: self" on phf_maxes for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "maxes: coach read" on phf_maxes for select using (phf_is_coach());

create policy "logs: self" on phf_logs for all using (user_id = auth.uid()) with check (user_id = auth.uid());
create policy "logs: coach read" on phf_logs for select using (phf_is_coach());

create policy "enquiries: anyone sends" on phf_enquiries for insert with check (true);
create policy "enquiries: coach reads" on phf_enquiries for select using (phf_is_coach());
create policy "enquiries: coach deletes" on phf_enquiries for delete using (phf_is_coach());
