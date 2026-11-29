import * as XLSX from "xlsx";

const key = (k) => String(k).toLowerCase().replace(/[^a-z]/g, "");
const pick = (o, names) => { for (const k in o) if (names.includes(key(k))) return o[k]; return ""; };
const num = (v) => { const n = parseInt(v, 10); return Number.isFinite(n) ? n : null; };

// Reads the first sheet of a .csv or .xlsx. Needs a header row with a Team column.
export function parseSheet(buffer) {
  const wb = XLSX.read(buffer, { type: "buffer" });
  const rows = XLSX.utils.sheet_to_json(wb.Sheets[wb.SheetNames[0]], { defval: "" });
  return rows.map((o) => {
    const name = String(pick(o, ["team", "club", "name", "squad"])).trim();
    if (!name) return null;
    let played = num(pick(o, ["pl", "p", "played", "mp", "gp"]));
    const won = num(pick(o, ["w", "won", "wins"])), drawn = num(pick(o, ["d", "drawn", "draws", "draw"])), lost = num(pick(o, ["l", "lost", "losses", "loss"]));
    const gf = num(pick(o, ["gf", "f", "for", "goalsfor"])), ga = num(pick(o, ["ga", "a", "against", "goalsagainst"]));
    let gd = num(pick(o, ["gd", "goaldifference", "diff"])), points = num(pick(o, ["pts", "points", "pt"]));
    if (played == null && won != null && drawn != null && lost != null) played = won + drawn + lost;
    if (gd == null && gf != null && ga != null) gd = gf - ga;
    if (points == null && won != null && drawn != null) points = won * 3 + drawn;
    return { name, played: played ?? 0, won, drawn, lost, gf, ga, gd: gd ?? 0, points: points ?? 0 };
  }).filter(Boolean);
}
