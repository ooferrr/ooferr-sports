import Link from "next/link";
import { crestUrl, fmtDay, fmtTime, abbr } from "@/lib/format";

export function Crest({ name, path, color }) {
  const u = crestUrl(path);
  return u ? <img className="crest im" src={u} width={24} height={24} alt="" />
           : <span className="crest" style={{ background: color || "#2020cf" }}>{(name || "?").trim()[0]?.toUpperCase()}</span>;
}

export function Table({ rows, color }) {
  return (
    <div className="wrap"><table>
      <thead><tr><th>#</th><th>Club</th><th className="n">Pl</th><th className="n">GD</th><th className="n">Pts</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.team_id}><td>{r.position}</td><td><Crest name={r.name} path={r.crest_path} color={color} />{r.name}</td>
          <td className="n">{r.played}</td><td className="n">{r.goal_diff}</td><td className="n"><b>{r.points}</b></td></tr>
      ))}</tbody>
    </table></div>
  );
}

export function FixtureRows({ fixtures }) {
  if (!fixtures.length) return <p className="mu">No fixtures yet.</p>;
  return fixtures.map((f) => (
    <div className="fx" key={f.id}>
      <span><Crest name={f.home} path={f.home_crest} color={f.color} /> <b>{f.home}</b> v <Crest name={f.away} path={f.away_crest} color={f.color} /> <b>{f.away}</b></span>
      <span className="mu">{f.status === "finished" ? `${f.home_score ?? 0} – ${f.away_score ?? 0}` : `${fmtDay(f.kickoff_at)} ${fmtTime(f.kickoff_at)}`}</span>
    </div>
  ));
}

export function MatchStrip({ fixtures, broadcasts }) {
  const groups = [];
  for (const f of fixtures) {
    const d = fmtDay(f.kickoff_at), k = f.league_id + d;
    let g = groups.find((x) => x.k === k);
    if (!g) { g = { k, d, name: f.league_name, items: [] }; groups.push(g); }
    g.items.push(f);
  }
  if (!groups.length) return <p className="mu" style={{ padding: "14px 24px" }}>No fixtures yet.</p>;
  return (
    <div className="strip">{groups.map((g) => (
      <section className="grp" key={g.k}>
        <h3 className="gh"><span>{g.d}</span> {g.name}</h3>
        <div className="mrow">{g.items.map((f) => {
          const b = broadcasts.find((x) => x.league_id === f.league_id && x.is_live) || broadcasts.find((x) => x.league_id === f.league_id);
          return (
            <div className="mc" key={f.id}>
              <div className="mt">{f.status === "live" ? "LIVE" : fmtTime(f.kickoff_at) || "TBC"}</div>
              <div className="tm"><Crest name={f.home} path={f.home_crest} color={f.color} />{f.home_short || abbr(f.home)}</div>
              <div className="tm"><Crest name={f.away} path={f.away_crest} color={f.color} />{f.away_short || abbr(f.away)}</div>
              <Link className="mf" href={b ? `/watch/${b.id}` : `/league/${f.slug}`}>{b ? "Watch on Plus" : "View league"}</Link>
            </div>
          );
        })}</div>
      </section>
    ))}</div>
  );
}

export function PostCard({ p }) {
  const by = p.type === "news" ? "Ooferr Sports" : p.author || "A fan";
  return (
    <Link className="card" href={`/story/${p.id}`}>
      <div className="row" style={{ marginTop: 0 }}><span className="tag">{p.type}</span>{p.short_code && <span className="tag">{p.short_code}</span>}</div>
      <h3>{p.title}</h3>
      <div className="mu">{by} · {fmtDay(p.published_at || p.created_at)}</div>
      <p className="mu" style={{ margin: "8px 0 0" }}>{p.body.slice(0, 120)}{p.body.length > 120 ? "…" : ""}</p>
    </Link>
  );
}

export function BroadcastCard({ b, locked }) {
  return (
    <Link className="card" href={`/watch/${b.id}`}>
      <div className="row" style={{ marginTop: 0 }}>{b.is_live && <span className="tag live">Live</span>}<span className="tag">{b.category}</span>{b.plus_only && <span className="plus">Plus</span>}</div>
      <h3>{b.title}</h3>
      <div className="mu">{b.short_code ? b.short_code + " · " : ""}{b.starts_at ? `${fmtDay(b.starts_at)} ${fmtTime(b.starts_at)}` : "Available now"}{locked ? " · Sign in to watch" : ""}</div>
    </Link>
  );
}

export function Paras({ text }) {
  return text.split(/\n{2,}/).map((x, i) => <p key={i} style={{ whiteSpace: "pre-line" }}>{x}</p>);
}
