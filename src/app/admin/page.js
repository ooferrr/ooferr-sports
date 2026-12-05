import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { can } from "@/lib/roles";
import { getLeagues, getTable, getFixtures, getBroadcasts, getAllPosts } from "@/lib/data";
import * as A from "@/lib/actions";
import { Crest, LeagueMark } from "@/components/ui";
import SheetWizard from "@/components/SheetWizard";
import { fmtDay, fmtClock, safeColor } from "@/lib/format";

const TABS = [["news", "News", "news"], ["broadcasts", "Broadcasts", "broadcasts"], ["leagues", "Leagues & data", "data"]];
const COLS = [["played", "Pl"], ["won", "W"], ["drawn", "D"], ["lost", "L"], ["goals_for", "GF"], ["goals_against", "GA"], ["goal_diff", "GD"], ["points", "Pts"]];
const IMG = "image/png,image/jpeg,image/webp,image/svg+xml";

const LeagueSelect = ({ leagues, blank }) => (
  <select name="league_id">{blank && <option value="">{blank}</option>}{leagues.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
);
const Del = ({ action, id, name = "id" }) => (<form action={action}><input type="hidden" name={name} value={id} /><button className="btn sm del">Delete</button></form>);
const FixtureSelect = ({ fixtures, value }) => (
  <select name="fixture_id" defaultValue={value ?? ""}><option value="">No game</option>
    {fixtures.map((f) => <option key={f.id} value={f.id}>{f.short_code}: {f.home} v {f.away} ({fmtDay(f.kickoff_at)})</option>)}</select>
);

// ---- messages shown after an action ----
const MSG = {
  ok: ["Saved.", false], color_ok: ["Colour saved.", false], news_ok: ["News published.", false],
  noconfig: ["Image uploads aren't set up yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel, then redeploy. Open /api/health to check.", true],
  nofile: ["Choose an image first.", true],
  toobig: ["That image is too big. Crests and logos: under 400 KB. News images: under 1.5 MB.", true],
  badtype: ["Use a PNG, JPG, WebP or SVG image.", true],
  network: ["Couldn't reach Supabase. Check that SUPABASE_URL looks like https://yourproject.supabase.co. Open /api/health to check.", true],
  fx_ok: ["Fixture added.", false],
  fx_same: ["Home and away must be different clubs.", true],
  fx_needteams: ["Add at least two clubs to this league first.", true],
  fx_date: ["That date and time doesn't look right. Pick it again.", true],
  fx_error: ["Couldn't save the fixture. The reason is in the Owner hub under Recent activity.", true],
  imp_nofile: ["Choose a file, or paste a Google Sheets link.", true],
  imp_big: ["That file is over 1.5 MB. Use a smaller one.", true],
  imp_read: ["Couldn't read that file. Use a .csv or .xlsx with a header row. The reason is in the Owner hub under Recent activity.", true],
  imp_noclubs: ["No clubs found. The first row must be headers, including a Team column.", true],
  imp_glink: ["That doesn't look like a Google Sheets link.", true],
  imp_gprivate: ["Couldn't open that Google Sheet. In Google Sheets choose Share, then set General access to Anyone with the link (Viewer).", true],
  imp_invalid: ["The sheet didn't pass the standings check, so nothing was imported. Check the preview for what to fix.", true],
  imp_error: ["The import was read but couldn't be saved. The reason is in the Owner hub under Recent activity.", true],
  imp_fx_invalid: ["The fixtures didn't pass the check, so nothing was imported. With a Google Sheet the preview lists what to fix; for a file the reason is in the Owner hub under Recent activity.", true],
  imp_fx_error: ["The fixtures were read but couldn't be saved. The reason is in the Owner hub under Recent activity.", true],
};
const HTTP_HINT = { 400: "Usually the storage bucket named crests doesn't exist.", 401: "The secret key isn't accepted.", 403: "The secret key isn't accepted.", 404: "The storage bucket named crests doesn't exist." };
function notice(c) {
  if (!c) return null;
  let m;
  if ((m = c.match(/^imp_ok_(\d+)$/))) return [`Imported ${m[1]} clubs.`, false];
  if ((m = c.match(/^imp_fx_ok_(\d+)_(\d+)$/))) return [`Fixtures imported: ${m[1]} added, ${m[2]} updated.`, false];
  if (c.startsWith("newsimg_")) return ["News published, but the image wasn't saved. Images must be PNG, JPG or WebP under 1.5 MB, and image storage must be set up (open /api/health to check).", true];
  if (MSG[c]) return MSG[c];
  if (c.startsWith("http")) return [`Supabase rejected the upload (error ${c.slice(4)}). ${HTTP_HINT[c.slice(4)] ?? ""} Open /api/health for details.`, true];
  return ["Something went wrong.", true];
}
const Banner = ({ code }) => { const n = notice(code); return n ? <p className="card" style={{ borderColor: n[1] ? "var(--rd)" : "var(--bl)", marginBottom: 12 }}>{n[0]}</p> : null; };

export default async function Admin({ searchParams }) {
  const user = await requireUser();
  const allowed = TABS.filter(([, , perm]) => can(user.role, perm));
  if (!allowed.length) redirect("/");
  const sp = await searchParams;
  const tab = (allowed.find(([k]) => k === sp.tab) || allowed[0])[0];
  const leagues = await getLeagues();
  return (
    <div className="page"><h1>Staff hub</h1>
      <div className="tabs">{allowed.map(([k, v]) => <Link key={k} href={`/admin?tab=${k}`} className={"btn alt" + (tab === k ? " on" : "")}>{v}</Link>)}</div>
      <Banner code={sp.crest || sp.msg} />
      {tab === "news" && <NewsTab leagues={leagues} />}
      {tab === "broadcasts" && <BroadcastsTab leagues={leagues} />}
      {tab === "leagues" && <LeaguesTab leagues={leagues} slug={sp.league} sp={sp} />}
    </div>
  );
}

async function BroadcastsTab({ leagues }) {
  const [bc, fixtures] = await Promise.all([getBroadcasts(), getFixtures()]);
  return (<>
    <form action={A.addBroadcast} className="card"><h3>Add broadcast</h3>
      <div className="row"><input name="title" placeholder="Title" size={28} required /><input name="youtube" placeholder="YouTube link or ID" size={24} /><input name="starts_at" type="datetime-local" /></div>
      <div className="row"><LeagueSelect leagues={leagues} blank="No league" />
        <select name="category"><option>live</option><option>highlights</option><option>replay</option><option>documentary</option><option>show</option></select>
        <label><input type="checkbox" name="plus_only" defaultChecked /> Sports+ only</label><label><input type="checkbox" name="is_live" /> Live now</label></div>
      <div className="row"><label className="mu">Show on this game: <FixtureSelect fixtures={fixtures} /></label><button className="btn">Publish</button></div>
      <p className="mu">Times are in your site time zone. A broadcast linked to a game appears on that game's page and gets a Watch button on its fixture.</p>
    </form>
    <h2>Published</h2>
    {bc.map((b) => (
      <div className="fx" key={b.id}>
        <span><b>{b.title}</b> <span className="mu">{b.category} · {b.plus_only ? "Sports+" : "Public"} · {b.youtube_id ? "video linked" : "no video"}</span></span>
        <span className="row" style={{ margin: 0 }}>
          <form action={A.assignBroadcast} className="row" style={{ margin: 0 }}><input type="hidden" name="id" value={b.id} /><FixtureSelect fixtures={fixtures} value={b.fixture_id} /><button className="btn sm alt">Assign</button></form>
          <Del action={A.deleteBroadcast} id={b.id} />
        </span>
      </div>
    ))}
  </>);
}

async function NewsTab({ leagues }) {
  const posts = await getAllPosts("news");
  return (<>
    <form action={A.addNews} className="card"><h3>Post news</h3>
      <div className="row"><input name="title" placeholder="Headline" size={40} required /><LeagueSelect leagues={leagues} blank="All sports" /></div>
      <textarea name="body" rows={5} placeholder="Story text. Leave a blank line between paragraphs." required />
      <div className="row"><label className="mu">Image (optional, under 1.5 MB) <input type="file" name="image" accept="image/png,image/jpeg,image/webp" /></label><button className="btn">Publish news</button></div></form>
    <h2>Published news</h2>
    {posts.map((p) => (<div className="fx" key={p.id}><span><b>{p.title}</b> <span className="mu">{fmtDay(p.published_at)}{p.image_path ? " · has image" : ""}</span></span><Del action={A.deleteNews} id={p.id} /></div>))}
  </>);
}

async function LeaguesTab({ leagues, slug, sp }) {
  const cur = leagues.find((l) => l.slug === slug) || leagues[0];
  const [table, fixtures] = cur ? await Promise.all([getTable(cur.id), getFixtures(cur.id)]) : [[], []];
  return (<>
    <form action={A.createLeague} className="card"><h3>Add a league</h3>
      <div className="row"><input name="name" placeholder="League name" required /><input name="short" placeholder="Short code" size={8} /><input name="country" placeholder="Country" /><label className="mu">League colour <input name="color" type="color" defaultValue="#2020cf" /></label><button className="btn">Create league</button></div></form>
    <form action={A.importLeague} className="card" style={{ marginTop: 12 }}><h3>Import standings from a file</h3>
      <p className="mu">Upload a .csv or .xlsx. Columns are found by their header names: Team, Pl, W, D, L, GF, GA, GD, Pts. For Google Sheets, use the card below, where you choose the tab and columns yourself.</p>
      <div className="row"><select name="target"><option value="new">New league</option>{leagues.map((l) => <option key={l.id} value={l.id}>Update: {l.name}</option>)}</select>
        <input name="name" placeholder="New league name" /><input type="file" name="file" accept=".csv,.xlsx,.xls" required /><button className="btn">Import</button></div></form>
    <SheetWizard sp={sp} leagues={leagues} league={cur} kind="standings" />
    {cur && (<>
      <h2>Edit league</h2>
      <div className="row">{leagues.map((l) => <Link key={l.id} className={"btn" + (l.id === cur.id ? "" : " alt")} href={`/admin?tab=leagues&league=${l.slug}`}>{l.short_code}</Link>)}
        <Del action={A.deleteLeague} id={cur.id} /></div>

      <div className="card"><h3>League logo and colour</h3>
        <div className="row"><LeagueMark logo={cur.logo_path} color={cur.color} name={cur.name} size={48} />
          <form action={A.uploadLeagueLogo} className="row" style={{ margin: 0 }}><input type="hidden" name="league_id" value={cur.id} /><input type="file" name="logo" accept={IMG} /><button className="btn alt sm">Upload logo</button></form>
          {cur.logo_path && <form action={A.clearLeagueLogo}><input type="hidden" name="league_id" value={cur.id} /><button className="btn alt sm">Remove logo</button></form>}</div>
        <p className="mu">The league colour is set when the league is created. It colours the top menu while this league's pages are open.</p></div>

      <div className="card" style={{ marginTop: 12 }}><h3>Clubs and standings</h3>
        {table.map((t) => (
          <div key={t.team_id} style={{ borderBottom: "1px solid var(--ln)", padding: "8px 0" }}>
            <form action={A.updateStanding} className="row"><input type="hidden" name="team_id" value={t.team_id} />
              <b style={{ minWidth: 150 }}><Crest name={t.name} path={t.crest_path} color={t.color || cur.color} /> {t.name}</b>
              {COLS.map(([k, l]) => <label className="mu" key={k}>{l} <input name={k} type="number" defaultValue={t[k] ?? ""} style={{ width: 64 }} /></label>)}
              <button className="btn sm">Save</button></form>
            <div className="row">
              <form action={A.uploadCrest} className="row" style={{ margin: 0 }}><input type="hidden" name="team_id" value={t.team_id} /><input type="file" name="crest" accept={IMG} /><button className="btn alt sm">Upload crest</button></form>
              <form action={A.setTeamColor} className="row" style={{ margin: 0 }}><input type="hidden" name="team_id" value={t.team_id} />
                <label className="mu">Club colour <input type="color" name="color" defaultValue={safeColor(t.color, cur.color)} /></label>
                <button className="btn alt sm">Save colour</button>{t.color && <button name="clear" value="1" className="btn alt sm">Use league colour</button>}</form>
              <Del action={A.deleteTeam} id={t.team_id} name="team_id" />
            </div>
          </div>
        ))}
        {!table.length && <p className="mu">No clubs yet.</p>}
        <form action={A.addTeam} className="row"><input type="hidden" name="league_id" value={cur.id} /><input name="name" placeholder="New club name" required /><button className="btn">Add club</button></form>
        <p className="mu">Club colours are used for the glow behind each game's page.</p>
      </div>

      <div className="card" style={{ marginTop: 12 }}><h3>Fixtures</h3>
        {fixtures.map((f) => (
          <div className="fx" key={f.id}><span><Link href={`/game/${f.id}`}>{f.home} v {f.away}</Link> <span className="mu">{fmtDay(f.kickoff_at)} {fmtClock(f.kickoff_at)}{f.matchweek ? ` · MW ${f.matchweek}` : ""}</span></span>
            <span className="row" style={{ margin: 0 }}>
              <form action={A.setResult} className="row" style={{ margin: 0 }}><input type="hidden" name="id" value={f.id} />
                <input name="home_score" type="number" defaultValue={f.home_score ?? ""} style={{ width: 56 }} aria-label="Home score" /><input name="away_score" type="number" defaultValue={f.away_score ?? ""} style={{ width: 56 }} aria-label="Away score" />
                <input name="matchweek" type="number" min="1" defaultValue={f.matchweek ?? ""} placeholder="MW" style={{ width: 62 }} aria-label="Matchweek" />
                <select name="status" defaultValue={f.status}><option>scheduled</option><option>live</option><option>finished</option><option>postponed</option></select><button className="btn sm">Save</button></form>
              <Del action={A.deleteFixture} id={f.id} /></span></div>
        ))}
        {table.length < 2 && <p className="mu">Add at least two clubs before adding fixtures.</p>}
        <form action={A.addFixture} className="row"><input type="hidden" name="league_id" value={cur.id} />
          <select name="home">{table.map((t) => <option key={t.team_id} value={t.team_id}>{t.name}</option>)}</select><span>v</span>
          <select name="away" defaultValue={table[1]?.team_id}>{table.map((t) => <option key={t.team_id} value={t.team_id}>{t.name}</option>)}</select>
          <input name="kickoff" type="datetime-local" /><input name="matchweek" type="number" min="1" placeholder="Matchweek" style={{ width: 100 }} /><input name="venue" placeholder="Venue (optional)" /><button className="btn">Add fixture</button></form>
      </div>

      <form action={A.importFixturesFile} className="card" style={{ marginTop: 12 }}><h3>Import fixtures for {cur.name} from a file</h3>
        <p className="mu">Upload a .csv or .xlsx. Columns are found by their header names: Home, Away, Date, Time, Venue, Home score, Away score, Matchweek. For Google Sheets, use the card below.</p>
        <input type="hidden" name="league_id" value={cur.id} />
        <div className="row"><input type="file" name="file" accept=".csv,.xlsx,.xls" required />
          <label className="mu">Numeric dates are <select name="dfmt"><option value="dmy">day/month/year</option><option value="mdy">month/day/year</option></select></label>
          <label className="mu"><input type="checkbox" name="mk" /> Create missing clubs</label><button className="btn">Import fixtures</button></div></form>
      <SheetWizard sp={sp} leagues={leagues} league={cur} kind="fixtures" teamNames={table.map((t) => t.name)} />
    </>)}
  </>);
}
