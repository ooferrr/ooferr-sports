"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { signIn, signOut } from "@/auth";
import { sql } from "@/lib/db";
import { requirePerm } from "@/lib/session";
import { readFileTeams, teamsFromCsvText, googleCsvUrl, loadGoogleSheets, buildClubs, FIELDS } from "@/lib/import";
import { youtubeId, zonedToUtc, abbr } from "@/lib/format";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const S = (fd, k) => String(fd.get(k) ?? "").trim();
const N = (fd, k) => { const n = parseInt(S(fd, k), 10); return Number.isFinite(n) ? n : null; };
const ID = (fd, k) => { const v = S(fd, k); return UUID.test(v) ? v : null; };
const done = () => revalidatePath("/", "layout");
const log = (u, action, target) => sql`insert into audit_log (actor_id, action, target) values (${u.id}::bigint, ${action}, ${target ?? null})`;
// Go back to the leagues tab with a message (codes are explained in the admin page).
async function back(leagueId, code) {
  const [l] = leagueId ? await sql`select slug from leagues where id = ${leagueId}::uuid` : [];
  done();
  redirect(`/admin?tab=leagues&league=${l?.slug ?? ""}&msg=${code}`);
}
const slugify = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "league";

// ----- sign in / out -----
export async function doSignIn() { await signIn("roblox", { redirectTo: "/" }); }
export async function doSignOut() { await signOut({ redirectTo: "/" }); }

// ----- leagues, clubs, standings (Head) -----
export async function createLeague(fd) {
  const u = await requirePerm("data");
  const name = S(fd, "name"); if (!name) return;
  const short = (S(fd, "short") || name.slice(0, 3)).toUpperCase().slice(0, 6).padEnd(2, "X");
  const color = /^#[0-9a-f]{6}$/i.test(S(fd, "color")) ? S(fd, "color") : "#2020cf";
  let slug = slugify(name);
  if ((await sql`select 1 from leagues where slug = ${slug}`).length) slug += "-" + Math.random().toString(36).slice(2, 5);
  await sql`insert into leagues (slug, name, short_code, country, color) values (${slug}, ${name}, ${short}, ${S(fd, "country") || null}, ${color})`;
  await log(u, "league.create", name); done();
}
export async function deleteLeague(fd) {
  const u = await requirePerm("data"); const id = ID(fd, "id"); if (!id) return;
  await sql`delete from leagues where id = ${id}::uuid`; await log(u, "league.delete", id); done();
}
export async function addTeam(fd) {
  await requirePerm("data"); const lid = ID(fd, "league_id"), name = S(fd, "name"); if (!lid || !name) return;
  await sql`insert into teams (league_id, name, short_name) values (${lid}::uuid, ${name}, ${S(fd, "short") || abbr(name)}) on conflict do nothing`; done();
}
export async function deleteTeam(fd) {
  await requirePerm("data"); const id = ID(fd, "team_id"); if (!id) return;
  await sql`delete from teams where id = ${id}::uuid`; done();
}
export async function updateStanding(fd) {
  await requirePerm("data"); const id = ID(fd, "team_id"); if (!id) return;
  await sql`update standings set played = ${N(fd, "played") ?? 0}, won = ${N(fd, "won")}, drawn = ${N(fd, "drawn")}, lost = ${N(fd, "lost")},
    goals_for = ${N(fd, "goals_for")}, goals_against = ${N(fd, "goals_against")}, goal_diff = ${N(fd, "goal_diff") ?? 0},
    points = ${N(fd, "points") ?? 0}, source = 'manual' where team_id = ${id}::uuid`; done();
}
export async function uploadCrest(fd) {
  await requirePerm("data");
  const id = ID(fd, "team_id"), f = fd.get("crest");
  if (!id) return;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim(), base = process.env.SUPABASE_URL?.trim().replace(/\/+$/, "");
  const ext = { "image/png": "png", "image/jpeg": "jpg", "image/webp": "webp", "image/svg+xml": "svg" }[f?.type];
  let code = "ok";
  if (!key || !base) code = "noconfig";
  else if (!f?.size) code = "nofile";
  else if (f.size > 400000) code = "toobig";
  else if (!ext) code = "badtype";
  else {
    const path = `${id}-${Date.now()}.${ext}`;
    const headers = { apikey: key, "Content-Type": f.type };
    if (!key.startsWith("sb_")) headers.Authorization = `Bearer ${key}`; // new-style sb_ keys go in apikey only
    try {
      const r = await fetch(`${base}/storage/v1/object/crests/${path}`, { method: "POST", headers, body: Buffer.from(await f.arrayBuffer()) });
      if (r.ok) await sql`update teams set crest_path = ${path} where id = ${id}::uuid`;
      else { console.error("Crest upload failed", r.status, await r.text()); code = "http" + r.status; }
    } catch (e) { console.error("Crest upload error", e); code = "network"; }
  }
  const [t] = await sql`select l.slug from teams t join leagues l on l.id = t.league_id where t.id = ${id}::uuid`;
  done();
  redirect(`/admin?tab=leagues&league=${t?.slug ?? ""}&crest=${code}`);
}
// Saves clubs and their standings into a league (a new one if target is empty). Returns { lid, code }.
async function saveClubs(u, target, name, rows) {
  let lid = target, code = null;
  try {
    if (!lid) {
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
  } catch (e) {
    console.error("Import save failed", e);
    await log(u, "error.import.save", String(e?.message ?? e).slice(0, 200)).catch(() => {});
    code = "imp_error";
  }
  return { lid, code };
}

// Import from an uploaded .csv / .xlsx (columns are found by their names).
export async function importLeague(fd) {
  const u = await requirePerm("data");
  const target = ID(fd, "target"), f = fd.get("file"), link = S(fd, "gsheet");
  const hasFile = Boolean(f && f.size > 0);
  if (!hasFile && !link) return back(target, "imp_nofile");
  if (hasFile && f.size > 1500000) return back(target, "imp_big");
  let rows = [], code = null;
  try {
    if (hasFile) rows = await readFileTeams(Buffer.from(await f.arrayBuffer()), f.name);
    else {
      const url = googleCsvUrl(link);
      if (!url) code = "imp_glink";
      else {
        const r = await fetch(url, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" } });
        const text = await r.text();
        if (!r.ok || /^\s*<(!doctype|html)/i.test(text)) code = "imp_gprivate";
        else rows = teamsFromCsvText(text);
      }
    }
  } catch (e) {
    console.error("Import read failed", e);
    await log(u, "error.import.read", String(e?.message ?? e).slice(0, 200)).catch(() => {});
    code = "imp_read";
  }
  if (code) return back(target, code);
  if (!rows.length) return back(target, "imp_noclubs");
  const { lid, code: c2 } = await saveClubs(u, target, S(fd, "name") || (hasFile ? f.name.replace(/\.\w+$/, "") : "Imported league"), rows);
  if (c2) return back(lid, c2);
  await log(u, "league.import", `${rows.length} clubs`);
  return back(lid, `imp_ok_${rows.length}`);
}

// Import from a Google Sheet after the admin chose the tab and columns. Everything is checked again here.
export async function importMapped(fd) {
  const u = await requirePerm("data");
  const target = ID(fd, "target"), link = S(fd, "sheet");
  let rows = [], code = null, sheetName = "";
  try {
    const data = await loadGoogleSheets(link, true);
    if (data.error) code = data.error === "private" ? "imp_gprivate" : data.error === "link" ? "imp_glink" : "imp_read";
    else {
      const sheet = data.sheets[parseInt(S(fd, "st"), 10)] ?? data.sheets[0];
      sheetName = sheet.name;
      const hr = Math.max(0, (parseInt(S(fd, "hr"), 10) || 1) - 1);
      const map = Object.fromEntries(FIELDS.map(([k]) => [k, S(fd, "m_" + k)]));
      const res = buildClubs(sheet.rows, hr, map);
      if (res.errors.length) code = "imp_invalid"; else rows = res.clubs;
    }
  } catch (e) {
    console.error("Mapped import read failed", e);
    await log(u, "error.import.read", String(e?.message ?? e).slice(0, 200)).catch(() => {});
    code = "imp_read";
  }
  if (code) return back(target, code);
  if (!rows.length) return back(target, "imp_noclubs");
  const { lid, code: c2 } = await saveClubs(u, target, S(fd, "name") || sheetName || "Imported league", rows);
  if (c2) return back(lid, c2);
  await log(u, "league.import", `${rows.length} clubs from Google Sheet`);
  return back(lid, `imp_ok_${rows.length}`);
}

// ----- fixtures (Head) -----
export async function addFixture(fd) {
  const u = await requirePerm("data");
  const lid = ID(fd, "league_id"), h = ID(fd, "home"), a = ID(fd, "away");
  if (!lid) return;
  if (!h || !a) return back(lid, "fx_needteams");
  if (h === a) return back(lid, "fx_same");
  const k = S(fd, "kickoff");
  let when = null;
  if (k) {
    when = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(k) ? zonedToUtc(k) : null;
    if (!when || Number.isNaN(when.getTime())) return back(lid, "fx_date");
  }
  let code = "fx_ok";
  try {
    await sql`insert into fixtures (league_id, home_team_id, away_team_id, kickoff_at, venue)
      values (${lid}::uuid, ${h}::uuid, ${a}::uuid, ${when}, ${S(fd, "venue") || null})`;
  } catch (e) {
    console.error("Add fixture failed", e);
    await log(u, "error.fixture", String(e?.message ?? e).slice(0, 200)).catch(() => {});
    code = "fx_error";
  }
  return back(lid, code);
}
export async function setResult(fd) {
  await requirePerm("data"); const id = ID(fd, "id"); if (!id) return;
  const st = ["scheduled", "live", "finished", "postponed"].includes(S(fd, "status")) ? S(fd, "status") : "scheduled";
  await sql`update fixtures set home_score = ${N(fd, "home_score")}, away_score = ${N(fd, "away_score")}, status = ${st}::fixture_status where id = ${id}::uuid`; done();
}
export async function deleteFixture(fd) {
  await requirePerm("data"); const id = ID(fd, "id"); if (!id) return;
  await sql`delete from fixtures where id = ${id}::uuid`; done();
}

// ----- broadcasts (Broadcaster or Head) -----
export async function addBroadcast(fd) {
  const u = await requirePerm("broadcasts"); const title = S(fd, "title"); if (!title) return;
  const cat = ["live", "highlights", "replay", "documentary", "show"].includes(S(fd, "category")) ? S(fd, "category") : "show";
  const when = S(fd, "starts_at");
  await sql`insert into broadcasts (league_id, title, category, starts_at, youtube_id, is_live, plus_only, created_by)
    values (${ID(fd, "league_id")}, ${title}, ${cat}::broadcast_category, ${when ? zonedToUtc(when) : null}, ${youtubeId(S(fd, "youtube"))},
            ${fd.get("is_live") === "on"}, ${fd.get("plus_only") === "on"}, ${u.id}::bigint)`; done();
}
export async function deleteBroadcast(fd) {
  await requirePerm("broadcasts"); const id = ID(fd, "id"); if (!id) return;
  await sql`delete from broadcasts where id = ${id}::uuid`; done();
}

// ----- news (News or Head) -----
export async function addNews(fd) {
  const u = await requirePerm("news"); const t = S(fd, "title"), b = S(fd, "body"); if (!t || !b) return;
  await sql`insert into posts (type, title, body, league_id, author_id, status) values ('news', ${t}, ${b}, ${ID(fd, "league_id")}, ${u.id}::bigint, 'published')`;
  await log(u, "news.post", t.slice(0, 60)); done();
}
export async function deleteNews(fd) {
  const u = await requirePerm("news"); const id = ID(fd, "id"); if (!id) return;
  await sql`delete from posts where id = ${id}::uuid`; await log(u, "news.delete", id); done();
}

// ----- owner hub -----
const STAFF_ROLES = ["news", "broadcaster", "head"];
export async function setStaffRole(fd) {
  const u = await requirePerm("owner"); const id = S(fd, "roblox_id"), name = S(fd, "username"), role = S(fd, "role");
  if (!/^\d{1,18}$/.test(id) || !name || !STAFF_ROLES.includes(role)) return;
  await sql`insert into users (roblox_id, username, role) values (${id}::bigint, ${name}, ${role}::user_role)
    on conflict (roblox_id) do update set role = ${role}::user_role where users.role <> 'owner'`;
  await log(u, "role.set", `${id} to ${role}`); done();
}
export async function removeStaff(fd) {
  const u = await requirePerm("owner"); const id = S(fd, "roblox_id"); if (!/^\d{1,18}$/.test(id)) return;
  await sql`update users set role = 'member' where roblox_id = ${id}::bigint and role <> 'owner'`;
  await log(u, "role.remove", id); done();
}
