import Link from "next/link";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/session";
import { can } from "@/lib/roles";
import { getLeagues, getTable, getFixtures, getBroadcasts, getAllPosts } from "@/lib/data";
import * as A from "@/lib/actions";
import { Crest } from "@/components/ui";
import SheetWizard from "@/components/SheetWizard";
import { fmtDay, fmtTime } from "@/lib/format";

const TABS = [["news", "News", "news"], ["broadcasts", "Broadcasts", "broadcasts"], ["leagues", "Leagues & data", "data"]];
const COLS = [["played", "Pl"], ["won", "W"], ["drawn", "D"], ["lost", "L"], ["goals_for", "GF"], ["goals_against", "GA"], ["goal_diff", "GD"], ["points", "Pts"]];
const LeagueSelect = ({ leagues, blank }) => (
  <select name="league_id">{blank && <option value="">{blank}</option>}{leagues.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}</select>
);
const Del = ({ action, id, name = "id" }) => (<form action={action}><input type="hidden" name={name} value={id} /><button className="btn sm del">Delete</button></form>);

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
      {tab === "news" && <NewsTab leagues={leagues} />}
      {tab === "broadcasts" && <BroadcastsTab leagues={leagues} />}
      {tab === "leagues" && <LeaguesTab leagues={leagues} slug={sp.league} crest={sp.crest || sp.msg} sp={sp} />}
    </div>
  );
}

async function BroadcastsTab({ leagues }) {
  const bc = await getBroadcasts();
  return (<>
    <form action={A.addBroadcast} className="card"><h3>Add broadcast</h3>
      <div className="row"><input name="title" placeholder="Title" size={28} required /><input name="youtube" placeholder="YouTube link or ID" size={24} /><input name="starts_at" type="datetime-local" /></div>
      <div className="row"><LeagueSelect leagues={leagues} blank="No league" />
        <select name="category"><option>live</option><option>highlights</option><option>replay</option><option>documentary</option><option>show</option></select>
        <label><input type="checkbox" name="plus_only" defaultChecked /> Plus only</label><label><input type="checkbox" name="is_live" /> Live now</label><button className="btn">Publish</button></div>
      <p className="mu">Times are in your site time zone.</p>
    </form>
    <h2>Published</h2>
    {bc.map((b) => (<div className="fx" key={b.id}><span><b>{b.title}</b> <span className="mu">{b.category} · {b.plus_only ? "Plus" : "Public"} · {b.youtube_id ? "video linked" : "no video"}</span></span><Del action={A.deleteBroadcast} id={b.id} /></div>))}
  </>);
}

async function NewsTab({ leagues }) {
  const posts = await getAllPosts("news");
  return (<>
    <form action={A.addNews} className="card"><h3>Post news</h3>
      <div className="row"><input name="title" placeholder="Headline" size={40} required /><LeagueSelect leagues={leagues} blank="All sports" /></div>
      <textarea name="body" rows={5} placeholder="Story text. Leave a blank line between paragraphs." required /><button className="btn">Publish news</button></form>
    <h2>Published news</h2>
    {posts.map((p) => (<div className="fx" key={p.id}><span><b>{p.title}</b> <span className="mu">{fmtDay(p.published_at)}</span></span><Del action={A.deleteNews} id={p.id} /></div>))}
  </>);
}

const MORE_MSG = {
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
};
const CREST_MSG = {
  ok: ["Crest uploaded.", false],
  noconfig: ["Crest uploads aren't set up yet. Add SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY in Vercel, then redeploy. Open /api/health to check.", true],
  nofile: ["Choose an image first.", true],
  toobig: ["That image is over 400 KB. Use a smaller file.", true],
  badtype: ["Use a PNG, JPG, WebP or SVG image.", true],
  network: ["Couldn't reach Supabase. Check that SUPABASE_URL looks like https://yourproject.supabase.co. Open /api/health to check.", true],
};
const HTTP_HINT = { 400: "Usually the storage bucket named crests doesn't exist.", 401: "The secret key isn't accepted.", 403: "The secret key isn't accepted.", 404: "The storage bucket named crests doesn't exist." };
const crestMsg = (c) => !c ? null : (c.match(/^imp_ok_(\d+)$/) ? [`Imported ${c.match(/^imp_ok_(\d+)$/)[1]} clubs.`, false] : null) ?? MORE_MSG[c] ?? CREST_MSG[c] ?? (c.startsWith("http") ? [`Supabase rejected the upload (error ${c.slice(4)}). ${HTTP_HINT[c.slice(4)] ?? ""} Open /api/health for details.`, true] : ["Upload failed.", true]);

async function LeaguesTab({ leagues, slug, crest, sp }) {
  const msg = crestMsg(crest);
  const cur = leagues.find((l) => l.slug === slug) || leagues[0];
  const [table, fixtures] = cur ? await Promise.all([getTable(cur.id), getFixtures(cur.id)]) : [[], []];
  return (<>
    {msg && <p className="card" style={{ borderColor: msg[1] ? "var(--rd)" : "var(--bl)", marginBottom: 12 }}>{msg[0]}</p>}
    <form action={A.createLeague} className="card"><h3>Add a league</h3>
      <div className="row"><input name="name" placeholder="League name" required /><input name="short" placeholder="Short code" size={8} /><input name="country" placeholder="Country" /><input name="color" type="color" defaultValue="#2020cf" /><button className="btn">Create league</button></div></form>
    <form action={A.importLeague} className="card" style={{ marginTop: 12 }}><h3>Import from a file</h3>
      <p className="mu">Upload a .csv or .xlsx. Columns are found by their header names: Team, Pl, W, D, L, GF, GA, GD, Pts. For Google Sheets, use the card below, where you choose the tab and columns yourself.</p>
      <div className="row"><select name="target"><option value="new">New league</option>{leagues.map((l) => <option key={l.id} value={l.id}>Update: {l.name}</option>)}</select>
        <input name="name" placeholder="New league name" /><input type="file" name="file" accept=".csv,.xlsx,.xls" required /><button className="btn">Import</button></div></form>
    <SheetWizard sp={sp} leagues={leagues} slug={cur?.slug} />
    {cur && (<>
      <h2>Edit league</h2>
      <div className="row">{leagues.map((l) => <Link key={l.id} className={"btn" + (l.id === cur.id ? "" : " alt")} href={`/admin?tab=leagues&league=${l.slug}`}>{l.short_code}</Link>)}
        <Del action={A.deleteLeague} id={cur.id} /></div>
      <div className="card"><h3>Clubs and standings</h3>
        {table.map((t) => (
          <div key={t.team_id} style={{ borderBottom: "1px solid var(--ln)", padding: "8px 0" }}>
            <form action={A.updateStanding} className="row"><input type="hidden" name="team_id" value={t.team_id} />
              <b style={{ minWidth: 150 }}><Crest name={t.name} path={t.crest_path} color={cur.color} /> {t.name}</b>
              {COLS.map(([k, l]) => <label className="mu" key={k}>{l} <input name={k} type="number" defaultValue={t[k] ?? ""} style={{ width: 64 }} /></label>)}
              <button className="btn sm">Save</button></form>
            <div className="row">
              <form action={A.uploadCrest} className="row" style={{ margin: 0 }}><input type="hidden" name="team_id" value={t.team_id} /><input type="file" name="crest" accept="image/png,image/jpeg,image/webp,image/svg+xml" /><button className="btn alt sm">Upload crest</button></form>
              <Del action={A.deleteTeam} id={t.team_id} name="team_id" />
            </div>
          </div>
        ))}
        {!table.length && <p className="mu">No clubs yet.</p>}
        <form action={A.addTeam} className="row"><input type="hidden" name="league_id" value={cur.id} /><input name="name" placeholder="New club name" required /><button className="btn">Add club</button></form>
      </div>
      <div className="card" style={{ marginTop: 12 }}><h3>Fixtures</h3>
        {fixtures.map((f) => (
          <div className="fx" key={f.id}><span>{f.home} v {f.away} <span className="mu">{fmtDay(f.kickoff_at)} {fmtTime(f.kickoff_at)}</span></span>
            <span className="row" style={{ margin: 0 }}>
              <form action={A.setResult} className="row" style={{ margin: 0 }}><input type="hidden" name="id" value={f.id} />
                <input name="home_score" type="number" defaultValue={f.home_score ?? ""} style={{ width: 56 }} /><input name="away_score" type="number" defaultValue={f.away_score ?? ""} style={{ width: 56 }} />
                <select name="status" defaultValue={f.status}><option>scheduled</option><option>live</option><option>finished</option><option>postponed</option></select><button className="btn sm">Save</button></form>
              <Del action={A.deleteFixture} id={f.id} /></span></div>
        ))}
        {table.length < 2 && <p className="mu">Add at least two clubs before adding fixtures.</p>}
        <form action={A.addFixture} className="row"><input type="hidden" name="league_id" value={cur.id} />
          <select name="home">{table.map((t) => <option key={t.team_id} value={t.team_id}>{t.name}</option>)}</select><span>v</span>
          <select name="away" defaultValue={table[1]?.team_id}>{table.map((t) => <option key={t.team_id} value={t.team_id}>{t.name}</option>)}</select>
          <input name="kickoff" type="datetime-local" /><input name="venue" placeholder="Venue (optional)" /><button className="btn">Add fixture</button></form>
      </div>
    </>)}
  </>);
}
