export const dynamic = "force-dynamic";

const HINTS = {
  ENOTFOUND: "The database address in DATABASE_URL can't be found. Re-copy the Transaction pooler string from Supabase.",
  ECONNREFUSED: "The database refused the connection. Check the port, or restore the Supabase project if it is paused.",
  CONNECT_TIMEOUT: "The connection timed out. Restore the Supabase project if it is paused, or use the Transaction pooler string.",
  "28P01": "Wrong database password in DATABASE_URL.",
  "28000": "The database rejected the login. Re-copy the connection string from Supabase.",
  XX000: "Supabase says the user or project was not found. Re-copy the Transaction pooler string.",
  ERR_INVALID_URL: "DATABASE_URL isn't a valid address. Remove the [brackets] around the password and avoid symbols like @ # / in it.",
  "42P01": "A table is missing. Run database/schema.sql in the Supabase SQL Editor.",
};

export async function GET() {
  const names = ["DATABASE_URL", "AUTH_SECRET", "AUTH_ROBLOX_ID", "AUTH_ROBLOX_SECRET", "OWNER_ROBLOX_ID"];
  const out = { settingsPresent: Object.fromEntries(names.map((k) => [k, Boolean(process.env[k])])), database: "not tested", hint: "" };
  if (!process.env.DATABASE_URL) {
    out.database = "no DATABASE_URL";
    out.hint = "Add DATABASE_URL in Vercel under Settings > Environment Variables, then redeploy.";
    return Response.json(out);
  }
  try {
    const { sql } = await import("@/lib/db");
    await sql`select 1`;
    out.database = "connected";
    const t = await sql`select count(*)::int as n from information_schema.tables
      where table_schema = 'public' and table_name in ('users','leagues','teams','standings','fixtures','broadcasts','posts','site_settings','audit_log')`;
    const v = await sql`select count(*)::int as n from information_schema.views where table_schema = 'public' and table_name = 'league_table'`;
    const r = await sql`select count(*)::int as n from pg_enum e join pg_type t on t.oid = e.enumtypid where t.typname = 'user_role' and e.enumlabel in ('news','broadcaster','head')`;
    const m = await sql`select count(*)::int as n from information_schema.columns where table_schema = 'public' and (
      (table_name = 'leagues' and column_name = 'logo_path') or (table_name = 'teams' and column_name = 'color') or (table_name = 'fixtures' and column_name = 'matchweek')
      or (table_name = 'posts' and column_name = 'image_path') or (table_name = 'broadcasts' and column_name = 'fixture_id'))`;
    out.migration003 = m[0].n === 5 ? "installed" : "MISSING: run database/003_features.sql in the Supabase SQL Editor";
    out.tablesFound = `${t[0].n} of 9`;
    out.leagueTableView = v[0].n ? "found" : "missing";
    out.newRolesInstalled = r[0].n === 3 ? "yes" : "no (run database/002_roles.sql step 1)";
    out.hint = t[0].n < 9 || !v[0].n
      ? "Some tables are missing. Run database/schema.sql in the Supabase SQL Editor on an empty project."
      : "Database looks fine. If the site still errors, check Vercel's runtime logs.";
  } catch (e) {
    out.database = "failed";
    out.errorCode = e?.code || e?.name || "unknown";
    out.hint = HINTS[e?.code] || "Check DATABASE_URL and the Vercel runtime logs.";
  }

  // Run the same queries the home page uses and report which one fails
  const checks = {};
  const tz = process.env.SITE_TIMEZONE || "UTC";
  try { new Intl.DateTimeFormat("en-GB", { timeZone: tz }); checks.timezone = `${tz} (valid)`; }
  catch { checks.timezone = `"${tz}" is NOT a valid time zone. Use a name like America/Los_Angeles, Asia/Tokyo or UTC.`; }
  try {
    const d = await import("@/lib/data");
    const run = async (name, fn) => {
      try { const rows = await fn(); checks[name] = `ok (${rows.length} rows)`; return rows; }
      catch (e) { checks[name] = "FAILED: " + (e?.message || e); return []; }
    };
    await run("leagues", () => d.getLeagues());
    await run("fixtures", () => d.getFixtures(null, { upcoming: true }));
    await run("news", () => d.getNews(3));
    await run("broadcasts", () => d.getBroadcasts());
  } catch (e) { checks.imports = "FAILED: " + (e?.message || e); }
  out.homePageChecks = checks;

  // Crest storage check
  const base = process.env.SUPABASE_URL?.trim().replace(/\/+$/, ""), key = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  out.crestStorage = { SUPABASE_URL: Boolean(base), SUPABASE_SERVICE_ROLE_KEY: Boolean(key) };
  if (base && !/^https:\/\/[a-z0-9]+\.supabase\.co$/.test(base)) out.crestStorage.urlNote = "SUPABASE_URL should look like https://yourproject.supabase.co (Project Settings > API > Project URL).";
  if (base && key) {
    try {
      const hd = { apikey: key };
      if (!key.startsWith("sb_")) hd.Authorization = `Bearer ${key}`;
      const r = await fetch(`${base}/storage/v1/bucket/crests`, { headers: hd });
      const j = await r.json().catch(() => ({}));
      out.crestStorage.bucket = r.ok ? (j.public ? "found and public" : "found but NOT public: edit the bucket and turn on Public") : `not usable (HTTP ${r.status}: ${j.message || j.error || "unknown"})`;
    } catch {
      out.crestStorage.bucket = "could not reach SUPABASE_URL";
    }
  } else {
    out.crestStorage.hint = "Add both SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel, then redeploy, to enable crest uploads.";
  }
  return Response.json(out);
}
