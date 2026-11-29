import Link from "next/link";
import { getLeagues, getTable } from "@/lib/data";
import { Crest } from "@/components/ui";

export default async function Stats({ searchParams }) {
  const sp = await searchParams;
  const leagues = await getLeagues();
  const l = leagues.find((x) => x.slug === sp.league) || leagues[0];
  if (!l) return <div className="page"><h1>Stats</h1><p className="mu">No leagues yet.</p></div>;
  const T = await getTable(l.id);
  const best = (k, d) => { const a = T.filter((t) => t[k] != null); return a.length ? a.reduce((m, t) => (d * (t[k] - m[k]) > 0 ? t : m)) : null; };
  const cards = [["Best attack", best("goals_for", 1), "goals_for", "goals scored"], ["Best defence", best("goals_against", -1), "goals_against", "goals conceded"],
    ["Most wins", best("won", 1), "won", "wins"], ["Best goal difference", best("goal_diff", 1), "goal_diff", "goal difference"]].filter((c) => c[1]);
  const v = (x) => (x == null ? "–" : x);
  return (
    <div className="page"><h1>Stats</h1>
      <div className="row">{leagues.map((x) => <Link key={x.id} className={"btn" + (x.id === l.id ? "" : " alt")} href={`/stats?league=${x.slug}`}>{x.short_code}</Link>)}</div>
      <h2>{l.name}</h2>
      <div className="grid">{cards.map(([n, t, k, u]) => (
        <div className="card" key={n}><div className="mu">{n}</div><h3><Crest name={t.name} path={t.crest_path} color={l.color} />{t.name}</h3><div className="mu">{t[k]} {u}</div></div>
      ))}</div>
      <h2>Full table</h2>
      <div className="card wrap"><table>
        <thead><tr><th>#</th><th>Club</th>{["Pl", "W", "D", "L", "GF", "GA", "GD", "Pts"].map((h) => <th className="n" key={h}>{h}</th>)}</tr></thead>
        <tbody>{T.map((t) => (
          <tr key={t.team_id}><td>{t.position}</td><td><Crest name={t.name} path={t.crest_path} color={l.color} />{t.name}</td>
            {[t.played, t.won, t.drawn, t.lost, t.goals_for, t.goals_against, t.goal_diff].map((x, i) => <td className="n" key={i}>{v(x)}</td>)}<td className="n"><b>{t.points}</b></td></tr>
        ))}</tbody>
      </table></div>
      {!T.some((t) => t.goals_for != null) && <p className="mu">Import a spreadsheet with W, D, L, GF and GA columns in the Admin hub to unlock more stats.</p>}
    </div>
  );
}
