import Link from "next/link";
import { importMapped, importFixturesMapped } from "@/lib/actions";
import { loadGoogleSheets, detectHeaderRow, suggestMapping, buildClubs, buildFixtures, FIELDS, FIX_FIELDS, FIX_SYN, FIX_SET, colLetter } from "@/lib/import";
import { fmtDay, fmtClock } from "@/lib/format";

const ERRORS = {
  link: "That doesn't look like a Google Sheets link.",
  private: "Couldn't open that Google Sheet. Click Share in Google Sheets, set General access to Anyone with the link (Viewer), then try again.",
  read: "Couldn't read that Google Sheet. Try again in a moment.",
};

// Guided Google Sheet import. kind = "standings" (clubs and points) or "fixtures" (games for one league).
export default async function SheetWizard({ sp, leagues, league, kind = "standings", teamNames = [] }) {
  const fx = kind === "fixtures";
  const P = fx ? "f" : "";                       // the fixtures wizard uses its own URL parameters
  const slug = league?.slug || "";
  const link = sp[P + "sheet"] || "";
  const data = link ? await loadGoogleSheets(link) : null;
  const fields = fx ? FIX_FIELDS : FIELDS;

  const head = (
    <>
      <h3>{fx ? `Import fixtures for ${league?.name || "this league"} from a Google Sheet` : "Import standings from a Google Sheet"}</h3>
      <p className="mu">Share the sheet with <b>Anyone with the link</b> (Viewer), paste the link, and press Check sheet. You then pick the tab and columns and see a preview with checks before anything is imported.</p>
      <form method="get" action="/admin" className="row">
        <input type="hidden" name="tab" value="leagues" /><input type="hidden" name="league" value={slug} />
        <input name={P + "sheet"} defaultValue={link} placeholder="Google Sheets link" size={42} required /><button className="btn">Check sheet</button>
      </form>
    </>
  );
  const wrap = (children) => <div className="card" style={{ marginTop: 12 }}>{head}{children}</div>;
  if (!data) return wrap(null);
  if (data.error) return wrap(<p style={{ color: "var(--rd)" }}>{ERRORS[data.error]}</p>);

  const sheets = data.sheets;
  const set = fx ? FIX_SET : undefined;
  const scores = sheets.map((s) => detectHeaderRow(s.rows, set).score);
  const auto = Math.max(0, scores.indexOf(Math.max(...scores)));
  const stN = parseInt(sp[P + "st"], 10), st = sheets[stN] ? stN : auto;
  const sheet = sheets[st], det = detectHeaderRow(sheet.rows, set);
  const hrN = parseInt(sp[P + "hr"], 10), hr = hrN >= 1 && hrN <= sheet.rows.length ? hrN - 1 : det.index;
  const header = sheet.rows[hr] || [];
  const ncols = Math.max(header.length, ...sheet.rows.slice(0, 30).map((r) => r.length));
  const sug = fx ? suggestMapping(sheet.rows, hr, FIX_FIELDS, FIX_SYN) : suggestMapping(sheet.rows, hr);
  const map = Object.fromEntries(fields.map(([k]) => [k, sp[P + "m_" + k] !== undefined ? String(sp[P + "m_" + k]) : String(sug[k])]));
  const dfmt = sp.dfmt === "mdy" ? "mdy" : "dmy", yr = parseInt(sp.yr, 10) || new Date().getFullYear(), mk = sp.mk === "1";
  const res = fx ? buildFixtures(sheet.rows, hr, map, { teams: teamNames, createMissing: mk, dfmt, year: yr }) : buildClubs(sheet.rows, hr, map);
  const items = fx ? res.items : res.clubs;
  const ok = res.errors.length === 0;
  const sample = (i) => (sheet.rows.slice(hr + 1, hr + 6).map((r) => r[i]).find((x) => x) || "");
  const cols = Array.from({ length: ncols }, (_, i) => i);
  const keep = fx ? `&fsheet=${encodeURIComponent(link)}` : `&sheet=${encodeURIComponent(link)}`;

  return wrap(
    <>
      {data.source === "csv" && <p className="mu">Couldn't list this sheet's tabs, so only one tab was read.</p>}
      {sheets.length > 1 && (
        <div className="row"><span className="mu">Tab:</span>
          {sheets.map((s, i) => <Link key={i} className={"btn sm" + (i === st ? "" : " alt")} href={`/admin?tab=leagues&league=${slug}${keep}&${P}st=${i}`}>{s.name}</Link>)}
        </div>
      )}
      <form method="get" action="/admin">
        <input type="hidden" name="tab" value="leagues" /><input type="hidden" name="league" value={slug} />
        <input type="hidden" name={P + "sheet"} value={link} /><input type="hidden" name={P + "st"} value={st} />
        <h3 style={{ marginTop: 12 }}>Which column is which? <span className="mu">(tab: {sheet.name})</span></h3>
        <div className="row">
          <label className="mu">Header row <input name={P + "hr"} type="number" min="1" defaultValue={hr + 1} style={{ width: 70 }} /></label>
          {fx && <>
            <label className="mu">Numeric dates are <select name="dfmt" defaultValue={dfmt}><option value="dmy">day/month/year</option><option value="mdy">month/day/year</option></select></label>
            <label className="mu">Year if missing <input name="yr" type="number" defaultValue={yr} style={{ width: 80 }} /></label>
            <label className="mu"><input type="checkbox" name="mk" value="1" defaultChecked={mk} /> Create missing clubs</label>
          </>}
        </div>
        <div className="row">
          {fields.map(([k, label]) => (
            <label className="mu" key={k}>{label}{k === "team" || k === "home" || k === "away" ? " *" : ""}<br />
              <select name={P + "m_" + k} defaultValue={map[k]}>
                <option value="">(none)</option>
                {cols.map((i) => <option key={i} value={i}>{colLetter(i)}: {header[i] || "(blank)"}{sample(i) ? ` (${String(sample(i)).slice(0, 14)})` : ""}</option>)}
              </select>
            </label>
          ))}
        </div>
        <button className="btn alt sm">Update preview</button>
      </form>

      <h3 style={{ marginTop: 16 }}>Preview and checks</h3>
      {res.errors.map((e, i) => <p key={i} style={{ color: "var(--rd)", margin: "4px 0" }}>Problem: {e}</p>)}
      {res.warnings.map((w, i) => <p key={i} className="mu" style={{ margin: "4px 0" }}>Note: {w}</p>)}
      {ok && <p style={{ margin: "4px 0" }}><b>{fx ? `Looks good: ${items.length} fixtures found.` : `Looks like valid standings: ${items.length} clubs found.`}</b></p>}
      {items.length > 0 && (
        <div className="wrap"><table>
          {fx ? (
            <>
              <thead><tr><th>Home</th><th>Away</th><th>Kick-off</th><th>Venue</th><th className="n">Score</th><th className="n">MW</th></tr></thead>
              <tbody>{items.slice(0, 8).map((c, i) => (
                <tr key={i}><td>{c.home}</td><td>{c.away}</td><td>{c.when ? `${fmtDay(c.when)} ${fmtClock(c.when)}` : "TBC"}</td><td>{c.venue || "–"}</td>
                  <td className="n">{c.hs != null ? `${c.hs}–${c.ascore}` : "–"}</td><td className="n">{c.mw ?? "–"}</td></tr>
              ))}</tbody>
            </>
          ) : (
            <>
              <thead><tr><th>Club</th>{["Pl", "W", "D", "L", "GF", "GA", "GD", "Pts"].map((h) => <th className="n" key={h}>{h}</th>)}</tr></thead>
              <tbody>{items.slice(0, 8).map((c, i) => (
                <tr key={i}><td>{c.name}</td>{[c.played, c.won, c.drawn, c.lost, c.gf, c.ga, c.gd, c.points].map((x, j) => <td className="n" key={j}>{x ?? "–"}</td>)}</tr>
              ))}</tbody>
            </>
          )}
        </table></div>
      )}
      {items.length > 8 && <p className="mu">Showing 8 of {items.length}.</p>}

      <form action={fx ? importFixturesMapped : importMapped} className="row" style={{ marginTop: 12 }}>
        <input type="hidden" name="sheet" value={link} /><input type="hidden" name="st" value={st} /><input type="hidden" name="hr" value={hr + 1} />
        {fields.map(([k]) => <input key={k} type="hidden" name={"m_" + k} value={map[k]} />)}
        {fx ? (
          <><input type="hidden" name="league_id" value={league?.id || ""} /><input type="hidden" name="dfmt" value={dfmt} /><input type="hidden" name="yr" value={yr} /><input type="hidden" name="mk" value={mk ? "1" : ""} /></>
        ) : (
          <><select name="target"><option value="">New league</option>{leagues.map((l) => <option key={l.id} value={l.id}>Update: {l.name}</option>)}</select>
            <input name="name" placeholder={`New league name (default: ${sheet.name})`} size={30} /></>
        )}
        <button className="btn" disabled={!ok}>{ok ? `Import ${items.length} ${fx ? "fixtures" : "clubs"}` : "Fix the problems first"}</button>
      </form>
      <p className="mu">The preview shows exactly what will be imported. {fx ? "Games that already exist (same clubs and kick-off) are updated with the new score, venue and matchweek; nothing is deleted." : "Existing clubs are updated; clubs not in the sheet are kept."}</p>
    </>
  );
}
