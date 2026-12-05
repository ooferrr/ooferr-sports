-- =====================================================================
-- Ooferr Sports: database schema
-- PostgreSQL 15+ (works on Supabase and Neon free tiers)
--
-- How it fits together
--   * People sign in with Roblox (Auth.js "Roblox" provider). The Roblox user ID
--     (the "sub" claim) is the primary key for people. Roblox gives no email.
--   * Only your server code talks to this database, using a private connection
--     string. Every table has Row Level Security switched on with NO policies, so
--     the public API keys that Supabase exposes cannot read or write anything.
--   * Permission checks (member / admin / owner) happen in your server code.
--   * Club crest images live in file storage (a "crests" bucket); the database
--     only stores the file path.
-- =====================================================================

-- ---------- Types ----------------------------------------------------
create type user_role         as enum ('member', 'news', 'broadcaster', 'head', 'owner');
create type post_type         as enum ('news', 'article');
create type post_status       as enum ('pending', 'published', 'rejected');
create type fixture_status    as enum ('scheduled', 'live', 'finished', 'postponed');
create type broadcast_category as enum ('live', 'highlights', 'replay', 'documentary', 'show');

-- ---------- Helper triggers -----------------------------------------
create function touch_updated_at() returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create function set_published_at() returns trigger language plpgsql as $$
begin
  if new.status = 'published' and new.published_at is null then
    new.published_at = now();
  end if;
  return new;
end $$;

-- ---------- People ---------------------------------------------------
-- On every Roblox sign-in, upsert like this so a person's role is never overwritten:
--   insert into users (roblox_id, username, display_name)
--   values ($1, $2, $3)
--   on conflict (roblox_id) do update
--     set username = excluded.username,
--         display_name = excluded.display_name,
--         last_seen_at = now();
-- The Owner hub can pre-grant a role by inserting a row for a Roblox ID before
-- that person has ever signed in.
create table users (
  roblox_id    bigint primary key,
  username     text not null,
  display_name text,
  role         user_role not null default 'member',
  created_at   timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

-- ---------- Leagues, clubs, standings -------------------------------
create table leagues (
  id          uuid primary key default gen_random_uuid(),
  slug        text not null unique check (slug ~ '^[a-z0-9-]+$'),
  name        text not null,
  short_code  text not null check (char_length(short_code) between 2 and 6),
  country     text,
  season      text,
  color       text not null default '#2020cf' check (color ~ '^#[0-9a-fA-F]{6}$'),
  sort_order  int  not null default 0,
  logo_path   text,
  created_at  timestamptz not null default now()
);

create table teams (
  id          uuid primary key default gen_random_uuid(),
  league_id   uuid not null references leagues(id) on delete cascade,
  name        text not null,
  short_name  text check (char_length(short_name) <= 4),
  crest_path  text,                      -- e.g. 'crests/fc-tokyo.png' in file storage
  color       text check (color ~ '^#[0-9a-fA-F]{6}$'),
  created_at  timestamptz not null default now(),
  unique (league_id, name)
);
create index teams_league_idx on teams (league_id);

-- One standings row per club. W/D/L and goals are optional so a spreadsheet that
-- only has Team, Pl, GD and Pts still imports cleanly.
create table standings (
  team_id        uuid primary key references teams(id) on delete cascade,
  played         int  not null default 0 check (played >= 0),
  won            int  check (won >= 0),
  drawn          int  check (drawn >= 0),
  lost           int  check (lost >= 0),
  goals_for      int  check (goals_for >= 0),
  goals_against  int  check (goals_against >= 0),
  goal_diff      int  not null default 0,
  points         int  not null default 0,
  source         text not null default 'manual' check (source in ('manual', 'import')),
  updated_at     timestamptz not null default now()
);
create trigger standings_touch before update on standings
  for each row execute function touch_updated_at();

-- Every new club automatically gets an empty standings row.
create function add_standings_row() returns trigger language plpgsql as $$
begin
  insert into standings (team_id) values (new.id) on conflict do nothing;
  return new;
end $$;
create trigger teams_add_standings after insert on teams
  for each row execute function add_standings_row();

-- Ready-made, ranked table for the site (points, then goal difference, then goals scored).
create view league_table with (security_invoker = true) as
select
  t.league_id, t.id as team_id, t.name, t.short_name, t.crest_path,
  s.played, s.won, s.drawn, s.lost, s.goals_for, s.goals_against, s.goal_diff, s.points,
  rank() over (
    partition by t.league_id
    order by s.points desc, s.goal_diff desc, coalesce(s.goals_for, 0) desc
  ) as position,
  t.color
from teams t
join standings s on s.team_id = t.id;

-- ---------- Fixtures -------------------------------------------------
create table fixtures (
  id            uuid primary key default gen_random_uuid(),
  league_id     uuid not null references leagues(id) on delete cascade,
  home_team_id  uuid not null references teams(id) on delete cascade,
  away_team_id  uuid not null references teams(id) on delete cascade,
  kickoff_at    timestamptz,             -- null means "to be confirmed"
  venue         text,
  home_score    smallint check (home_score >= 0),
  away_score    smallint check (away_score >= 0),
  status        fixture_status not null default 'scheduled',
  matchweek     int check (matchweek > 0),
  created_at    timestamptz not null default now(),
  check (home_team_id <> away_team_id)
);
create index fixtures_league_kickoff_idx on fixtures (league_id, kickoff_at);

-- ---------- Plus broadcasts (YouTube-hosted) ------------------------
-- Your server must only return youtube_id to signed-in members when plus_only is true.
create table broadcasts (
  id          uuid primary key default gen_random_uuid(),
  league_id   uuid references leagues(id) on delete set null,
  title       text not null,
  category    broadcast_category not null default 'show',
  starts_at   timestamptz,
  youtube_id  text check (youtube_id ~ '^[A-Za-z0-9_-]{11}$'),
  is_live     boolean not null default false,
  plus_only   boolean not null default true,
  published   boolean not null default true,
  fixture_id  uuid references fixtures(id) on delete set null,
  created_by  bigint references users(roblox_id) on delete set null,
  created_at  timestamptz not null default now()
);
create index broadcasts_published_idx on broadcasts (published, starts_at desc);

-- ---------- News and member articles --------------------------------
create table posts (
  id           uuid primary key default gen_random_uuid(),
  type         post_type   not null,
  title        text not null,
  body         text not null,
  league_id    uuid references leagues(id) on delete set null,
  author_id    bigint references users(roblox_id) on delete set null,
  status       post_status not null default 'pending',
  reviewed_by  bigint references users(roblox_id) on delete set null,
  image_path   text,
  published_at timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
create index posts_feed_idx on posts (type, status, published_at desc);
create index posts_author_idx on posts (author_id);
create trigger posts_touch before update on posts
  for each row execute function touch_updated_at();
create trigger posts_published_at before insert or update on posts
  for each row execute function set_published_at();

-- ---------- Owner hub: site settings and audit trail ----------------
create table site_settings (
  id                 boolean primary key default true check (id),   -- single row
  members_can_write  boolean not null default true,
  review_articles    boolean not null default true,
  updated_at         timestamptz not null default now()
);
insert into site_settings default values;
create trigger site_settings_touch before update on site_settings
  for each row execute function touch_updated_at();

create table audit_log (
  id         bigint generated always as identity primary key,
  actor_id   bigint references users(roblox_id) on delete set null,
  action     text not null,                 -- e.g. 'role.grant', 'post.approve', 'league.import'
  target     text,
  detail     jsonb,
  created_at timestamptz not null default now()
);
create index audit_log_created_idx on audit_log (created_at desc);

-- ---------- Lock the tables from the public API ---------------------
alter table users          enable row level security;
alter table leagues        enable row level security;
alter table teams          enable row level security;
alter table standings      enable row level security;
alter table fixtures       enable row level security;
alter table broadcasts     enable row level security;
alter table posts          enable row level security;
alter table site_settings  enable row level security;
alter table audit_log      enable row level security;

-- ---------- Sample data (matches the prototype) ---------------------
insert into leagues (slug, name, short_code, country, season, color, sort_order)
values ('j1', 'Meiji Yasuda J1 League', 'J1', 'Japan', '2026', '#e60033', 1);

insert into teams (league_id, name, short_name)
select l.id, v.n, v.s
from leagues l,
     (values ('FC Tokyo','FCT'), ('Sanfrecce Hiroshima','SFC'), ('Kashiwa Reysol','REY'),
             ('FC Machida Zelvia','MCD'), ('Kawasaki Frontale','KAW')) as v(n, s)
where l.slug = 'j1';

update standings s
set played = v.pl, goal_diff = v.gd, points = v.pts
from teams t,
     (values ('FC Tokyo',16,28,37), ('Sanfrecce Hiroshima',16,22,32), ('Kashiwa Reysol',15,10,31),
             ('FC Machida Zelvia',15,20,30), ('Kawasaki Frontale',16,6,28)) as v(n, pl, gd, pts)
where t.name = v.n and s.team_id = t.id;

-- ---------- Make yourself the owner ---------------------------------
-- Replace 123456789 with your Roblox user ID and run ONE of these:
--   Before you have signed in:
--     insert into users (roblox_id, username, role) values (123456789, 'YourUsername', 'owner');
--   After you have signed in once:
--     update users set role = 'owner' where roblox_id = 123456789;
