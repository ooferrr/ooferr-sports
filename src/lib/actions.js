"use server";
import { revalidatePath } from "next/cache";
import { signIn, signOut } from "@/auth";
import { sql } from "@/lib/db";
import { requireRole, requireUser } from "@/lib/session";
import { getSettings } from "@/lib/data";
import { parseSheet } from "@/lib/import";
import { youtubeId, zonedToUtc, abbr } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const S = (fd, k) => String(fd.get(k) ?? "").trim();
const N = (fd, k) => { const n = parseInt(S(fd, k), 10); return Number.isFinite(n) ? n : null; };
const ID = (fd, k) => { const v = S(fd, k); return UUID.test(v) ? v : null; };
const done = () => revalidatePath("/", "layout");
const log = (u, action, target) => sql`insert into audit_log (actor_id, action, target) values (${u.id}::bigint, ${action}, ${target ?? null})`;
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "league";

// ----- sign in / out -----
export async function doSignIn() { await signIn("roblox", { redirectTo: "/" }); }
export async function doSignOut() { await signOut({ redirectTo: "/" }); }

// ----- leagues, clubs, standings (admin) -----
export async function createLeague(fd) {
  const u = await requireRole("admin");
  const name = S(fd, "name"); if (!name) return;
  const short = (S(fd, "short") || name.slice(0, 3)).toUpperCase().slice(0, 6).padEnd(2, "X");
  const color = /^#[0-9a-f]{6}$/i.test(S(fd, "color")) ? S(fd, "color") : "#2020cf";
  let slug = slugify(name);
  if ((await sql`select 1 from leagues where slug = ${slug}`).length) slug += "-" + Math.random().toString(36).slice(2, 5);
  await sql`insert into leagues (slug, name, short_code, country, color) values (${slug}, ${name}, ${short}, ${S(fd, "country") || null}, ${color})`;
  await log(u, "league.create", name); done();
}
export async function deleteLeague(fd) {
  const u = await requireRole("admin"); const id = ID(fd, "id"); if (!id) return;
  await sql`delete from leagues where id = ${id}::uuid`; await log(u, "league.delete", id); done();
}
export async function addTeam(fd) {
  await requireRole("admin"); const lid = ID(fd, "league_id"), name = S(fd, "name"); if (!lid || !name) return;
  await sql`insert into teams (league_id, name, short_name) values (${lid}::uuid, ${name}, ${S(fd, "short") || abbr(name)}) on conflict do nothing`; done();
}
export async function deleteTeam(fd) {
  await requireRole("admin"); const id = ID(fd, "team_id"); if (!id) return;
  await sql`delete from teams where id = ${id}::uuid`; done();
}
export async function updateStanding(fd) {
  await requireRole("admin"); const id = ID(fd, "team_id"); if (!id) return;
  await sql`update standings set played = ${N(fd, "played") ?? 0}, won = ${N(fd, "won")}, drawn = ${N(fd, "drawn")}, lost = ${N(fd, "lost")},
    goals_for = ${N(fd, "goals_for")}, goals_against = ${N(fd, "goals_against")}, goal_diff = ${N(fd, "goal_diff") ?? 0},
    points = ${N(fd, "points") ?? 0}, source = 'manual' where team_id = ${id}::uuid`; done();
}
export async function uploadCrest(fd) {
  await requireRole("admin");
  const id = ID(fd, "team_id"), f = fd.get("crest"), key = process.env.SUPABASE_SERVICE_ROLE_KEY, base = process.env.SUPABASE_URL;
  const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" }[f?.type];
  if (!id || !f?.size || f.size > 400000 || !ext || !key || !base) return;
  const path = `${id}-${Date.now()}.${ext}`;
  const r = await fetch(`${base}/storage/v1/object/crests/${path}`, {
    method: "POST", headers: { Authorization: `Bearer ${key}`, apikey: key, "Content-Type": f.type }, body: Buffer.from(await f.arrayBuffer()),
  });
  if (r.ok) { await sql`update teams set crest_path = ${path} where id = ${id}::uuid`; done(); }
}
export async function importLeague(fd) {
  const u = await requireRole("admin");
  const f = fd.get("file"); if (!f?.size || f.size > 1500000) return;
  const rows = parseSheet(Buffer.from(await f.arrayBuffer())); if (!rows.length) return;
  let lid = ID(fd, "target");
  if (!lid) {
    const name = S(fd, "name") || f.name.replace(/\.\w+$/, "");
    let slug = slugify(name);
    if ((await sql`select 1 from leagues where slug = ${slug}`).length) slug += "-" + Math.random().toString(36).slice(2, 5);
    const [l] = await sql`insert into leagues (slug, name, short_code, country) values (${slug}, ${name}, ${name.slice(0, 3).toUpperCase().padEnd(2, "X")}, 'Imported') returning id`;
    lid = l.id;
  }
  await sql.begin(async (tx) => {
    for (const t of rows) {
      const [tm] = await tx`insert into teams (league_id, name, short_name) values (${lid}::uuid, ${t.name}, ${abbr(t.name)})
        on conflict (league_id, name) do update set name = excluded.name returning id`;
      await tx`update standings set played = ${t.played}, won = ${t.won}, drawn = ${t.drawn}, lost = ${t.lost},
        goals_for = ${t.gf}, goals_against = ${t.ga}, goal_diff = ${t.gd}, points = ${t.points}, source = 'import' where team_id = ${tm.id}`;
    }
  });
  await log(u, "league.import", `${rows.length} clubs`); done();
}

// ----- fixtures (admin) -----
export async function addFixture(fd) {
  await requireRole("admin");
  const lid = ID(fd, "league_id"), h = ID(fd, "home"), a = ID(fd, "away"); if (!lid || !h || !a || h === a) return;
  const k = S(fd, "kickoff");
  await sql`insert into fixtures (league_id, home_team_id, away_team_id, kickoff_at, venue)
    values (${lid}::uuid, ${h}::uuid, ${a}::uuid, ${k ? zonedToUtc(k) : null}, ${S(fd, "venue") || null})`; done();
}
export async function setResult(fd) {
  await requireRole("admin"); const id = ID(fd, "id"); if (!id) return;
  const st = ["scheduled", "live", "finished", "postponed"].includes(S(fd, "status")) ? S(fd, "status") : "scheduled";
  await sql`update fixtures set home_score = ${N(fd, "home_score")}, away_score = ${N(fd, "away_score")}, status = ${st}::fixture_status where id = ${id}::uuid`; done();
}
export async function deleteFixture(fd) {
  await requireRole("admin"); const id = ID(fd, "id"); if (!id) return;
  await sql`delete from fixtures where id = ${id}::uuid`; done();
}

// ----- broadcasts (admin) -----
export async function addBroadcast(fd) {
  const u = await requireRole("admin"); const title = S(fd, "title"); if (!title) return;
  const cat = ["live", "highlights", "replay", "documentary", "show"].includes(S(fd, "category")) ? S(fd, "category") : "show";
  const when = S(fd, "starts_at");
  await sql`insert into broadcasts (league_id, title, category, starts_at, youtube_id, is_live, plus_only, created_by)
    values (${ID(fd, "league_id")}, ${title}, ${cat}::broadcast_category, ${when ? zonedToUtc(when) : null}, ${youtubeId(S(fd, "youtube"))},
            ${fd.get("is_live") === "on"}, ${fd.get("plus_only") === "on"}, ${u.id}::bigint)`; done();
}
export async function deleteBroadcast(fd) {
  await requireRole("admin"); const id = ID(fd, "id"); if (!id) return;
  await sql`delete from broadcasts where id = ${id}::uuid`; done();
}

// ----- news and articles -----
export async function addNews(fd) {
  const u = await requireRole("admin"); const t = S(fd, "title"), b = S(fd, "body"); if (!t || !b) return;
  await sql`insert into posts (type, title, body, league_id, author_id, status) values ('news', ${t}, ${b}, ${ID(fd, "league_id")}, ${u.id}::bigint, 'published')`; done();
}
export async function submitArticle(fd) {
  const u = await requireUser(); const s = await getSettings();
  const t = S(fd, "title"), b = S(fd, "body"); if (!s?.members_can_write || !t || !b) return;
  const status = s.review_articles && u.role === "member" ? "pending" : "published";
  await sql`insert into posts (type, title, body, league_id, author_id, status) values ('article', ${t}, ${b}, ${ID(fd, "league_id")}, ${u.id}::bigint, ${status}::post_status)`; done();
}
export async function setPostStatus(fd) {
  const u = await requireRole("admin"); const id = ID(fd, "id"), st = S(fd, "status");
  if (!id || !["published", "rejected", "pending"].includes(st)) return;
  await sql`update posts set status = ${st}::post_status, reviewed_by = ${u.id}::bigint where id = ${id}::uuid`;
  await log(u, "post." + st, id); done();
}
export async function deletePost(fd) {
  const u = await requireUser(); const id = ID(fd, "id"); if (!id) return;
  await sql`delete from posts where id = ${id}::uuid and (author_id = ${u.id}::bigint or ${u.role !== "member"}::boolean)`; done();
}

// ----- owner hub -----
export async function grantAdmin(fd) {
  const u = await requireRole("owner"); const id = S(fd, "roblox_id"), name = S(fd, "username");
  if (!/^\d{1,18}$/.test(id) || !name) return;
  await sql`insert into users (roblox_id, username, role) values (${id}::bigint, ${name}, 'admin')
    on conflict (roblox_id) do update set role = 'admin' where users.role <> 'owner'`;
  await log(u, "role.grant", id); done();
}
export async function removeStaff(fd) {
  const u = await requireRole("owner"); const id = S(fd, "roblox_id"); if (!/^\d{1,18}$/.test(id)) return;
  await sql`update users set role = 'member' where roblox_id = ${id}::bigint and role = 'admin'`;
  await log(u, "role.remove", id); done();
}
export async function saveSettings(fd) {
  const u = await requireRole("owner");
  await sql`update site_settings set members_can_write = ${fd.get("members_can_write") === "on"}, review_articles = ${fd.get("review_articles") === "on"}`;
  await log(u, "settings.save", null); done();
}
