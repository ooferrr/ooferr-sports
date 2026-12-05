-- Ooferr Sports: game hub, team colours, league logos, news images, matchweeks and broadcast-to-game links.
-- Safe to run more than once. Run it in the Supabase SQL Editor BEFORE you deploy the matching website update.

alter table leagues    add column if not exists logo_path text;
alter table teams      add column if not exists color text check (color ~ '^#[0-9a-fA-F]{6}$');
alter table fixtures   add column if not exists matchweek int check (matchweek > 0);
alter table posts      add column if not exists image_path text;
alter table broadcasts add column if not exists fixture_id uuid references fixtures(id) on delete set null;
create index if not exists broadcasts_fixture_idx on broadcasts (fixture_id);

-- The ranked league table now also carries each club's colour (new columns must go at the end).
create or replace view league_table with (security_invoker = true) as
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
