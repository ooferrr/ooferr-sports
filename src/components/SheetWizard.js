import Link from "next/link";
import { importMapped } from "@/lib/actions";
import { loadGoogleSheets, detectHeaderRow, suggestMapping, buildClubs, FIELDS, colLetter } from "@/lib/import";

const ERRORS = {
  link: "That doesn't look like a Google Sheets link.",
  private: "Couldn't open that Google Sheet. Click Share in Google Sheets, set General access to Anyone with the link (Viewer), then try again.",
  read: "Couldn't read that Google Sheet. Try again in a moment.",
};

export default async function SheetWizard({ sp, leagues, slug }) {
  const link = sp.sheet || "";
  const data = link ? await loadGoogleSheets(link) : null;
  const head = (
    <>
      <h3>Import from a Google Sheet</h3>
      <p className="mu">Share the sheet with <b>Anyone with the link</b> (Viewer), paste the link, and press Check sheet. You then pick the tab and columns and see a preview with checks before anything is imported.</p>
      <form method="get" action="/admin" className="row">
        <input type="hidden" name="tab" value="leagues" /><input type="hidden" name="league" value={slug || ""} />
        <input name="sheet" defaultValue={link} placeholder="Google Sheets link" size={42} required /><button className="btn">Check sheet</button>
      </form>
    </>
  );
  if (!data) return <div className="card" style={{ marginTop: 12 }}>{head}</div>;
  if (data.error) return <div className="card" style={{ marginTop: 12 }}>{head}<p style={{ color: "var(--rd)" }}>{ERRORS[data.error]}</p></div>;

  const sheets = data.sheets;
  const scores = sheets.map((s) => detectHeaderRow(s.rows).score);
  const auto = Math.max(0, scores.indexOf(Math.max(...scores)));
  const stN = parseInt(sp.st, 10);
  const st = sheets[stN] ? stN : auto;
  const sheet = sheets[st];
  const det = detectHeaderRow(sheet.rows);
  const hrN = parseInt(sp.hr, 10);
  const hr = hrN >= 1 && hrN <= sheet.rows.length ? hrN - 1 : det.index;
  const header = sheet.rows[hr] || [];
  const ncols = Math.max(header.length, ...sheet.rows.slice(0, 30).map((r) => r.length));
  const sug = suggestMapping(sheet.rows, hr);
  const map = Object.fromEntries(FIELDS.map(([k]) => [k, sp["m_" + k] !== undefined ? String(sp["m_" + k]) : String(sug[k])]));
  const res = buildClubs(sheet.rows, hr, map);
  const sample = (i) => (sheet.rows.slice(hr + 1, hr + 6).map((r) => r[i]).find((x) => x) || "");
  const cols = Array.from({ length: ncols }, (_, i) => i);
  const ok = res.errors.length === 0;

  return (
    <div className="card" style={{ marginTop: 12 }}>
      {head}
      {data.source === "csv" && <p className="mu">Couldn't list this sheet's tabs, so only one tab was read.</p>}
      {sheets.length > 1 && (
        <div className="row"><span className="mu">Tab:</span>
          {sheets.map((s, i) => <Link key={i} className={"btn sm" + (i === st ? "" : " alt")} href={`/admin?tab=leagues&league=${slug || ""}&sheet=${encodeURIComponent(link)}&st=${i}`}>{s.name}</Link>)}
        </div>
      )}
      <form method="get" action="/admin">
        <input type="hidden" name="tab" value="leagues" /><input type="hidden" name="league" value={slug || ""} />
        <input type="hidden" name="sheet" value={link} /><input type="hidden" name="st" value={st} />
        <h3 style={{ marginTop: 12 }}>Which column is which? <span className="mu">(tab: {sheet.name})</span></h3>
        <div className="row">
          <label className="mu">Header row <input name="hr" type="number" min="1" defaultValue={hr + 1} style={{ width: 70 }} /></label>
        </div>
        <div className="row">
          {FIELDS.map(([k, label]) => (
            <label className="mu" key={k}>{label}{k === "team" ? " *" : ""}<br />
              <select name={"m_" + k} defaultValue={map[k]}>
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
      {ok && <p style={{ margin: "4px 0" }}><b>Looks like valid standings: {res.clubs.length} clubs found.</b></p>}
      {res.clubs.length > 0 && (
        <div className="wrap"><table>
          <thead><tr><th>Club</th>{["Pl", "W", "D", "L", "GF", "GA", "GD", "Pts"].map((h) => <th className="n" key={h}>{h}</th>)}</tr></thead>
          <tbody>{res.clubs.slice(0, 8).map((c, i) => (
            <tr key={i}><td>{c.name}</td>{[c.played, c.won, c.drawn, c.lost, c.gf, c.ga, c.gd, c.points].map((x, j) => <td className="n" key={j}>{x ?? "–"}</td>)}</tr>
          ))}</tbody>
        </table></div>
      )}
      {res.clubs.length > 8 && <p className="mu">Showing 8 of {res.clubs.length} clubs.</p>}

      <form action={importMapped} className="row" style={{ marginTop: 12 }}>
        <input type="hidden" name="sheet" value={link} /><input type="hidden" name="st" value={st} /><input type="hidden" name="hr" value={hr + 1} />
        {FIELDS.map(([k]) => <input key={k} type="hidden" name={"m_" + k} value={map[k]} />)}
        <select name="target"><option value="">New league</option>{leagues.map((l) => <option key={l.id} value={l.id}>Update: {l.name}</option>)}</select>
        <input name="name" placeholder={`New league name (default: ${sheet.name})`} size={30} />
        <button className="btn" disabled={!ok}>{ok ? `Import ${res.clubs.length} clubs` : "Fix the problems first"}</button>
      </form>
      <p className="mu">The preview shows exactly what will be imported. Existing clubs are updated; clubs not in the sheet are kept.</p>
    </div>
  );
}
