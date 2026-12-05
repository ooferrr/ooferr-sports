import Link from "next/link";
import { Crest } from "@/components/ui";
import { fmtDay, safeColor } from "@/lib/format";

// A finished game seen from one club's side.
export function resultOf(g, teamId) {
  const home = g.home_team_id === teamId;
  const gf = (home ? g.home_score : g.away_score) ?? 0, ga = (home ? g.away_score : g.home_score) ?? 0;
  return { gf, ga, home, r: gf > ga ? "W" : gf < ga ? "L" : "D", opp: home ? g.away : g.home, oppCrest: home ? g.away_crest : g.home_crest, oppColor: home ? g.away_color : g.home_color };
}

// W / D / L chips, oldest on the left.
export function FormChips({ games, teamId }) {
  if (!games.length) return <p className="mu">No finished games yet.</p>;
  return (
    <div className="chips">{[...games].reverse().map((g) => {
      const x = resultOf(g, teamId);
      return <Link key={g.id} href={`/game/${g.id}`} className={`chip ${x.r.toLowerCase()}`} title={`${x.home ? "v" : "at"} ${x.opp} ${x.gf}-${x.ga}`}>{x.r}</Link>;
    })}</div>
  );
}

export function FormList({ games, teamId, color }) {
  if (!games.length) return <p className="mu">No finished games yet.</p>;
  return games.map((g) => {
    const x = resultOf(g, teamId);
    return (
      <Link key={g.id} href={`/game/${g.id}`} className="frow">
        <span className={`chip ${x.r.toLowerCase()}`}>{x.r}</span>
        <span className="fopp"><Crest name={x.opp} path={x.oppCrest} color={x.oppColor || color} size={22} /> {x.home ? "v" : "at"} {x.opp}</span>
        <b>{x.gf} – {x.ga}</b>
        <span className="mu">{fmtDay(g.kickoff_at)}</span>
      </Link>
    );
  });
}

export function H2H({ games }) {
  if (!games.length) return <p className="mu">No earlier meetings recorded.</p>;
  return games.map((g) => (
    <Link key={g.id} href={`/game/${g.id}`} className="frow">
      <span className="fopp">{g.home} v {g.away}</span><b>{g.home_score ?? 0} – {g.away_score ?? 0}</b><span className="mu">{fmtDay(g.kickoff_at)}</span>
    </Link>
  ));
}

// Two clubs compared on one stat, as a split bar in each club's colour.
export function StatRow({ label, a, b, fmt = (x) => x, hc, ac }) {
  if (a == null || b == null) return null;
  const A = Math.abs(a), B = Math.abs(b), pa = A + B === 0 ? 50 : (A / (A + B)) * 100;
  return (
    <div className="srow">
      <b className="sv">{fmt(a)}</b>
      <div className="sbar"><span className="sl">{label}</span>
        <div className="bars"><i style={{ width: `${pa}%`, background: safeColor(hc) }} /><i style={{ width: `${100 - pa}%`, background: safeColor(ac) }} /></div></div>
      <b className="sv">{fmt(b)}</b>
    </div>
  );
}
