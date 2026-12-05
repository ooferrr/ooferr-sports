import Link from "next/link";
import { crestUrl, fmtDay, fmtClock, abbr, safeColor } from "@/lib/format";

export function Crest({ name, path, color, size }) {
  const u = crestUrl(path), st = size ? { width: size, height: size, fontSize: size * 0.4 } : undefined;
  return u ? <img className="crest im" src={u} width={size || 24} height={size || 24} alt="" />
           : <span className="crest" style={{ background: safeColor(color), ...st }}>{(name || "?").trim()[0]?.toUpperCase()}</span>;
}

export function LeagueMark({ logo, color, name, size = 22 }) {
  const u = crestUrl(logo);
  return u ? <img className="lmark" src={u} width={size} height={size} alt="" /> : <span className="dot" style={{ background: safeColor(color) }} title={name} />;
}

export function Table({ rows, color, highlight = [] }) {
  return (
    <div className="wrap"><table>
      <thead><tr><th>#</th><th>Club</th><th className="n">Pl</th><th className="n">GD</th><th className="n">Pts</th></tr></thead>
      <tbody>{rows.map((r) => (
        <tr key={r.team_id} className={highlight.includes(r.team_id) ? "hl" : ""} style={highlight.includes(r.team_id) ? { boxShadow: `inset 4px 0 0 ${safeColor(r.color, color)}` } : undefined}>
          <td>{r.position}</td><td><Crest name={r.name} path={r.crest_path} color={r.color || color} />{r.name}</td>
          <td className="n">{r.played}</td><td className="n">{r.goal_diff}</td><td className="n"><b>{r.points}</b></td></tr>
      ))}</tbody>
    </table></div>
  );
}

// One game as a card: home, time or score, away, venue, and a link into the game hub.
export function FixtureCard({ f, broadcast }) {
  const showScore = f.status === "finished" || f.status === "live";
  return (
    <div className="fxc">
      <Link href={`/game/${f.id}`} className="fxc-main">
        <span className="fxc-side r"><b>{f.home}</b><Crest name={f.home} path={f.home_crest} color={f.home_color || f.color} size={30} /></span>
        <span className="fxc-mid">
          {f.status === "live" && <em className="livetag">Live</em>}
          {showScore ? `${f.home_score ?? 0} – ${f.away_score ?? 0}` : f.status === "postponed" ? "P-P" : fmtClock(f.kickoff_at) || "TBC"}
        </span>
        <span className="fxc-side"><Crest name={f.away} path={f.away_crest} color={f.away_color || f.color} size={30} /><b>{f.away}</b></span>
        {f.venue && <span className="fxc-venue">{f.venue}</span>}
      </Link>
      {broadcast && <Link className="fxc-btn" href={`/watch/${broadcast.id}`}>Watch on Sports+</Link>}
      <Link className="fxc-arrow" href={`/game/${f.id}`} aria-label="Open game hub">&raquo;</Link>
    </div>
  );
}

// Games grouped under a heading per day.
export function FixtureGroups({ fixtures, broadcasts = [] }) {
  if (!fixtures.length) return <p className="mu">No games here yet.</p>;
  const groups = [];
  for (const f of fixtures) {
    const d = fmtDay(f.kickoff_at);
    const g = groups[groups.length - 1];
    if (g && g.d === d) g.items.push(f); else groups.push({ d, items: [f] });
  }
  return groups.map((g, i) => (
    <section key={i} className="fxgroup">
      <h3 className="gh"><span>{g.d}</span></h3>
      {g.items.map((f) => <FixtureCard key={f.id} f={f} broadcast={broadcasts.find((b) => b.fixture_id === f.id)} />)}
    </section>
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
          const b = broadcasts.find((x) => x.fixture_id === f.id);
          return (
            <div className="mc" key={f.id}>
              <Link href={`/game/${f.id}`} className="mc-top">
                <div className="mt">{f.status === "live" ? "LIVE" : fmtClock(f.kickoff_at) || "TBC"}</div>
                <div className="tm"><Crest name={f.home} path={f.home_crest} color={f.home_color || f.color} />{f.home_short || abbr(f.home)}</div>
                <div className="tm"><Crest name={f.away} path={f.away_crest} color={f.away_color || f.color} />{f.away_short || abbr(f.away)}</div>
              </Link>
              <Link className="mf" href={b ? `/watch/${b.id}` : `/game/${f.id}`}>{b ? "Watch on Sports+" : "Game hub"}</Link>
            </div>
          );
        })}</div>
      </section>
    ))}</div>
  );
}

export function PostCard({ p }) {
  const by = p.author || "Ooferr Sports", img = crestUrl(p.image_path);
  return (
    <Link className="card pcard" href={`/story/${p.id}`}>
      {img && <img className="pimg" src={img} alt="" />}
      <div className="row" style={{ marginTop: 0 }}><span className="tag">{p.type}</span>{p.short_code && <span className="tag">{p.short_code}</span>}</div>
      <h3>{p.title}</h3>
      <div className="mu">{by} · {fmtDay(p.published_at || p.created_at)}</div>
      <p className="mu" style={{ margin: "8px 0 0" }}>{p.body.slice(0, 120)}{p.body.length > 120 ? "…" : ""}</p>
    </Link>
  );
}

// A big lead story with smaller stories beside it.
export function NewsShowcase({ posts }) {
  if (!posts.length) return <p className="mu">No news yet.</p>;
  const [lead, ...rest] = posts, img = crestUrl(lead.image_path);
  return (
    <div className="nsw">
      <Link href={`/story/${lead.id}`} className="nfeat">
        {img ? <img src={img} alt="" /> : <img className="ph" src="/mark-white.png" alt="" />}
        <span className="tx"><span className="tag">{lead.short_code || "News"}</span><b>{lead.title}</b><small>{lead.author || "Ooferr Sports"} · {fmtDay(lead.published_at || lead.created_at)}</small></span>
      </Link>
      <div className="nside">{rest.slice(0, 4).map((p) => {
        const t = crestUrl(p.image_path);
        return (
          <Link key={p.id} href={`/story/${p.id}`} className="nitem">
            <span className="nthumb">{t ? <img src={t} alt="" /> : <img className="ph" src="/mark-white.png" alt="" />}</span>
            <span><b>{p.title}</b><small className="mu">{fmtDay(p.published_at || p.created_at)}</small></span>
          </Link>
        );
      })}</div>
    </div>
  );
}

export function BroadcastCard({ b, locked }) {
  return (
    <Link className="card" href={`/watch/${b.id}`}>
      <div className="row" style={{ marginTop: 0 }}>{b.is_live && <span className="tag live">Live</span>}<span className="tag">{b.category}</span>{b.plus_only && <span className="plus">Sports+</span>}</div>
      <h3>{b.title}</h3>
      <div className="mu">{b.short_code ? b.short_code + " · " : ""}{b.starts_at ? `${fmtDay(b.starts_at)} ${fmtClock(b.starts_at)}` : "Available now"}{locked ? " · Sign in to watch" : ""}</div>
    </Link>
  );
}

export function Paras({ text }) {
  return text.split(/\n{2,}/).map((x, i) => <p key={i} style={{ whiteSpace: "pre-line" }}>{x}</p>);
}
