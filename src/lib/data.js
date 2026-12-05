import { sql } from "@/lib/db";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export const getLeagues = () => sql`select id, slug, name, short_code, country, color, logo_path from leagues order by sort_order, name`;
export const getLeague = async (slug) => (await sql`select * from leagues where slug = ${slug}`)[0];
export const getTable = (leagueId) => sql`select * from league_table where league_id = ${leagueId}::uuid order by position, name`;
export const getSettings = async () => (await sql`select * from site_settings`)[0];

const FX = sql`f.id, f.kickoff_at, f.status, f.home_score, f.away_score, f.venue, f.matchweek, f.home_team_id, f.away_team_id,
  l.id as league_id, l.slug, l.name as league_name, l.short_code, l.color, l.logo_path as league_logo,
  h.name as home, h.short_name as home_short, h.crest_path as home_crest, h.color as home_color,
  a.name as away, a.short_name as away_short, a.crest_path as away_crest, a.color as away_color`;
const FX_FROM = sql`from fixtures f join leagues l on l.id = f.league_id join teams h on h.id = f.home_team_id join teams a on a.id = f.away_team_id`;

export const getFixtures = (leagueId = null, { upcoming = false } = {}) => sql`
  select ${FX} ${FX_FROM}
  where (${leagueId}::uuid is null or f.league_id = ${leagueId}::uuid)
    and (${upcoming}::boolean = false or f.status in ('scheduled', 'live'))
  order by f.kickoff_at nulls last`;
export const getFixture = async (id) =>
  UUID.test(id) ? (await sql`select ${FX} ${FX_FROM} where f.id = ${id}::uuid`)[0] : null;

// A club's last finished games (newest first), as seen from that club.
export const getForm = (teamId, excludeId, limit = 5) => sql`
  select ${FX} ${FX_FROM}
  where f.status = 'finished' and (f.home_team_id = ${teamId}::uuid or f.away_team_id = ${teamId}::uuid) and f.id <> ${excludeId}::uuid
  order by f.kickoff_at desc nulls last limit ${limit}`;
export const getHeadToHead = (a, b, excludeId, limit = 5) => sql`
  select ${FX} ${FX_FROM}
  where f.status = 'finished' and f.id <> ${excludeId}::uuid
    and ((f.home_team_id = ${a}::uuid and f.away_team_id = ${b}::uuid) or (f.home_team_id = ${b}::uuid and f.away_team_id = ${a}::uuid))
  order by f.kickoff_at desc nulls last limit ${limit}`;

export const getBroadcasts = () => sql`
  select b.*, l.short_code from broadcasts b left join leagues l on l.id = b.league_id
  where b.published order by coalesce(b.starts_at, b.created_at) desc`;
export const getBroadcast = async (id) =>
  UUID.test(id) ? (await sql`select b.*, l.short_code from broadcasts b left join leagues l on l.id = b.league_id where b.id = ${id}::uuid`)[0] : null;
export const getBroadcastsForFixture = (fixtureId) => sql`
  select b.*, l.short_code from broadcasts b left join leagues l on l.id = b.league_id
  where b.published and b.fixture_id = ${fixtureId}::uuid order by b.is_live desc, coalesce(b.starts_at, b.created_at)`;

const POST = sql`p.id, p.type, p.title, p.body, p.status, p.image_path, p.author_id::text as author_id, p.published_at, p.created_at, l.short_code,
  coalesce(u.display_name, u.username) as author`;
export const getNews = (limit = 50) => sql`
  select ${POST} from posts p left join leagues l on l.id = p.league_id left join users u on u.roblox_id = p.author_id
  where p.type = 'news' and p.status = 'published' order by p.published_at desc limit ${limit}`;
export const getAllPosts = (type) => sql`
  select ${POST} from posts p left join leagues l on l.id = p.league_id left join users u on u.roblox_id = p.author_id
  where p.type = ${type}::post_type order by p.created_at desc`;
export const getPost = async (id) =>
  UUID.test(id) ? (await sql`select ${POST} from posts p left join leagues l on l.id = p.league_id left join users u on u.roblox_id = p.author_id where p.id = ${id}::uuid`)[0] : null;
