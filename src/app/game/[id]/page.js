import Link from "next/link";
import { notFound } from "next/navigation";
import { getFixture, getTable, getForm, getHeadToHead, getBroadcastsForFixture } from "@/lib/data";
import { fmtFullDay, fmtClock, TZ_LABEL, safeColor } from "@/lib/format";
import { Table, Crest, LeagueMark } from "@/components/ui";
import { FormChips, FormList, H2H, StatRow } from "@/components/GameParts";
import LeagueTheme from "@/components/LeagueTheme";

const TABS = [["summary", "Summary"], ["table", "Table"], ["stats", "Stats"], ["form", "Last 5 games"]];

function Side({ name, crest, color, row, home }) {
  const rank = row ? `Ranked No. ${row.position}` : null;
  const rec = row ? (row.won != null ? ` (${row.won} W, ${row.drawn ?? 0} D, ${row.lost ?? 0} L)` : ` (${row.points} pts)`) : "";
  return (
    <div className={"gh-t " + (home ? "home" : "away")}>
      <div className="gh-tx"><b className="gh-name">{name}</b>{rank && <span className="gh-rank"><strong>{rank}</strong>{rec}</span>}</div>
      <Crest name={name} path={crest} color={color} size={88} />
    </div>
  );
}

export default async function Game({ params, searchParams }) {
  const { id } = await params;
  const sp = await searchParams;
  const f = await getFixture(id);
  if (!f) notFound();
  const [table, bc, formH, formA, h2h] = await Promise.all([
    getTable(f.league_id), getBroadcastsForFixture(f.id), getForm(f.home_team_id, f.id), getForm(f.away_team_id, f.id), getHeadToHead(f.home_team_id, f.away_team_id, f.id),
  ]);
  const tab = TABS.some(([k]) => k === sp.tab) ? sp.tab : "summary";
  const hRow = table.find((r) => r.team_id === f.home_team_id), aRow = table.find((r) => r.team_id === f.away_team_id);
  const hc = safeColor(f.home_color, f.color), ac = safeColor(f.away_color, f.color);
  const live = f.status === "live", done = f.status === "finished";
  const per = (r) => (r && r.played > 0 && r.goals_for != null ? r.goals_for / r.played : null);
  const rate = (r) => (r && r.played > 0 && r.won != null ? (r.won / r.played) * 100 : null);
  const STATS = [["Played", "played"], ["Won", "won"], ["Drawn", "drawn"], ["Lost", "lost"], ["Goals for", "goals_for"], ["Goals against", "goals_against"], ["Goal difference", "goal_diff"], ["Points", "points"]];

  return (
    <>
      <LeagueTheme color={f.color} />
      <section className="dk gh-hero" style={{ "--hc": hc, "--ac": ac }}>
        <span className="flare l" aria-hidden="true" /><span className="flare r" aria-hidden="true" />
        <div className="gh-in">
          <Link href={`/league/${f.slug}`} className="gh-league"><LeagueMark logo={f.league_logo} color={f.color} name={f.league_name} size={34} /><b>{f.league_name}</b></Link>
          <div className="gh-meta">{fmtFullDay(f.kickoff_at)}{f.kickoff_at ? ` (${TZ_LABEL})` : ""}</div>
          {f.matchweek && <div className="gh-meta">Matchweek {f.matchweek}</div>}
          <div className="gh-teams">
            <Side name={f.home} crest={f.home_crest} color={hc} row={hRow} home />
            <div className="gh-mid">
              <span className={"gh-lbl" + (live ? " live" : "")}>{live ? "LIVE" : done ? "FULL TIME" : f.status === "postponed" ? "POSTPONED" : "KICK OFF"}</span>
              <span className="gh-big">{live || done ? `${f.home_score ?? 0} – ${f.away_score ?? 0}` : f.status === "postponed" ? "P-P" : fmtClock(f.kickoff_at) || "TBC"}</span>
            </div>
            <Side name={f.away} crest={f.away_crest} color={ac} row={aRow} />
          </div>
          <div className="gh-bottom">
            {bc.length ? bc.map((b) => <Link key={b.id} className="fxc-btn" href={`/watch/${b.id}`}>{b.is_live ? "Watch live on Sports+" : "Watch on Sports+"}</Link>) : <span className="mu">No Sports+ broadcast for this game yet</span>}
            {f.venue && <div className="gh-venue">{f.venue}</div>}
          </div>
        </div>
      </section>

      <div className="page">
        <div className="tabs">{TABS.map(([k, v]) => <Link key={k} href={`/game/${f.id}?tab=${k}`} className={"btn alt" + (tab === k ? " on" : "")}>{v}</Link>)}</div>

        {tab === "summary" && (
          <>
            <div className="card"><h3>Match info</h3>
              <dl className="info">
                <dt>Competition</dt><dd>{f.league_name}</dd>
                {f.matchweek && <><dt>Matchweek</dt><dd>{f.matchweek}</dd></>}
                <dt>Kick-off</dt><dd>{f.kickoff_at ? `${fmtFullDay(f.kickoff_at)}, ${fmtClock(f.kickoff_at)} (${TZ_LABEL})` : "To be confirmed"}</dd>
                {f.venue && <><dt>Venue</dt><dd>{f.venue}</dd></>}
                <dt>Status</dt><dd style={{ textTransform: "capitalize" }}>{f.status}</dd>
              </dl>
            </div>
            <div className="grid2" style={{ marginTop: 14 }}>
              <div className="card"><h3>{f.home}: recent form</h3><FormChips games={formH} teamId={f.home_team_id} /></div>
              <div className="card"><h3>{f.away}: recent form</h3><FormChips games={formA} teamId={f.away_team_id} /></div>
            </div>
            <div className="card" style={{ marginTop: 14 }}><h3>Head to head</h3><H2H games={h2h} /></div>
          </>
        )}

        {tab === "table" && (<><h2 style={{ marginTop: 0 }}>{f.league_name}</h2><div className="card"><Table rows={table} color={f.color} highlight={[f.home_team_id, f.away_team_id]} /></div></>)}

        {tab === "stats" && (
          <div className="card">
            <div className="srow head"><b className="gh-name">{f.home_short || f.home}</b><span /><b className="gh-name">{f.away_short || f.away}</b></div>
            {hRow && aRow ? (
              <>
                {STATS.map(([label, k]) => <StatRow key={k} label={label} a={hRow[k]} b={aRow[k]} hc={hc} ac={ac} />)}
                <StatRow label="Goals scored per game" a={per(hRow)} b={per(aRow)} fmt={(x) => x.toFixed(1)} hc={hc} ac={ac} />
                <StatRow label="Win rate" a={rate(hRow)} b={rate(aRow)} fmt={(x) => `${Math.round(x)}%`} hc={hc} ac={ac} />
              </>
            ) : <p className="mu">Both clubs need to be in the league standings to compare them.</p>}
          </div>
        )}

        {tab === "form" && (
          <div className="grid2">
            <div className="card"><h3><Crest name={f.home} path={f.home_crest} color={hc} size={24} /> {f.home}</h3><FormList games={formH} teamId={f.home_team_id} color={hc} /></div>
            <div className="card"><h3><Crest name={f.away} path={f.away_crest} color={ac} size={24} /> {f.away}</h3><FormList games={formA} teamId={f.away_team_id} color={ac} /></div>
          </div>
        )}
      </div>
    </>
  );
}
