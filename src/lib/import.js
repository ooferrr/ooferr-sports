const MAX_ROWS = 2000, MAX_COLS = 60;
const norm = (k) => String(k ?? "").toLowerCase().replace(/[^a-z]/g, "");

export const FIELDS = [
  ["team", "Club name"], ["played", "Played"], ["won", "Won"], ["drawn", "Drawn"], ["lost", "Lost"],
  ["gf", "Goals for"], ["ga", "Goals against"], ["gd", "Goal difference"], ["points", "Points"],
];
const LABEL = Object.fromEntries(FIELDS);
const SYN = {
  team: ["team", "club", "name", "squad", "side"],
  played: ["pl", "p", "played", "mp", "gp", "games"],
  won: ["w", "won", "wins", "win"],
  drawn: ["d", "drawn", "draws", "draw"],
  lost: ["l", "lost", "losses", "loss"],
  gf: ["gf", "f", "for", "goalsfor", "scored", "gs"],
  ga: ["ga", "a", "against", "goalsagainst", "conceded", "gc"],
  gd: ["gd", "goaldifference", "diff", "goaldiff"],
  points: ["pts", "points", "pt"],
};
const ALL_SYN = new Set(Object.values(SYN).flat());

export const colLetter = (i) => { let s = ""; i++; while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };

const toInt = (s) => {
  const t = String(s).replace(/\u2212/g, "-").replace(/\s/g, "").replace(/^\+/, "");
  if (/^-?\d+$/.test(t)) return parseInt(t, 10);
  if (/^-?\d+\.0+$/.test(t)) return parseInt(t, 10);
  return null;
};

// ---------- CSV ----------
export function parseCsvRows(text) {
  text = text.replace(/^\uFEFF/, "");
  const lines = text.split(/\r?\n/).filter((l) => l.trim()).slice(0, 10);
  const delim = [",", ";", "\t"].map((d) => [d, lines.reduce((n, l) => n + l.split(d).length - 1, 0)]).sort((a, b) => b[1] - a[1])[0][0];
  const rows = []; let row = [], cell = "", q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
    else if (c === '"') q = true;
    else if (c === delim) { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && text[i + 1] === "\n") i++; row.push(cell); rows.push(row); row = []; cell = ""; }
    else cell += c;
  }
  if (cell !== "" || row.length) { row.push(cell); rows.push(row); }
  return rows.slice(0, MAX_ROWS).map((r) => r.slice(0, MAX_COLS).map((c) => c.trim()));
}

// ---------- workbooks ----------
async function workbookToSheets(buffer) {
  const mod = await import("xlsx");
  const X = mod.read ? mod : mod.default;
  const wb = X.read(buffer, { type: "buffer" });
  return wb.SheetNames.map((name) => ({
    name,
    rows: X.utils.sheet_to_json(wb.Sheets[name], { header: 1, defval: "", raw: false })
      .slice(0, MAX_ROWS).map((r) => r.slice(0, MAX_COLS).map((c) => String(c ?? "").trim())),
  }));
}

// Only docs.google.com sheet links are accepted.
export function googleUrls(link) {
  let u; try { u = new URL(link); } catch { return null; }
  if (u.hostname !== "docs.google.com" || !u.pathname.startsWith("/spreadsheets/")) return null;
  const gid = u.searchParams.get("gid") || new URLSearchParams(u.hash.replace(/^#/, "")).get("gid");
  const pub = u.pathname.match(/\/d\/e\/([\w-]+)/);
  if (pub) {
    const b = `https://docs.google.com/spreadsheets/d/e/${pub[1]}/pub?`;
    return { xlsx: b + "output=xlsx", csv: b + "output=csv" + (gid ? "&gid=" + gid : "") };
  }
  const m = u.pathname.match(/\/d\/([\w-]+)/);
  if (!m) return null;
  const b = `https://docs.google.com/spreadsheets/d/${m[1]}/export?`;
  return { xlsx: b + "format=xlsx", csv: b + "format=csv" + (gid ? "&gid=" + gid : "") };
}
export const googleCsvUrl = (link) => googleUrls(link)?.csv ?? null;

// Downloads the whole Google Sheet (all tabs). Returns { sheets } or { error: "link" | "private" | "read" }.
export async function loadGoogleSheets(link, fresh = false) {
  const urls = googleUrls(link);
  if (!urls) return { error: "link" };
  const opts = fresh ? { cache: "no-store" } : { next: { revalidate: 30 } };
  const get = (u) => fetch(u, { redirect: "follow", headers: { "User-Agent": "Mozilla/5.0" }, ...opts });
  let r = null;
  try { r = await get(urls.xlsx); } catch (e) { console.error("Sheet download failed", e); }
  if (r) {
    const type = r.headers.get("content-type") || "";
    if (type.includes("html") || [401, 403, 404].includes(r.status)) return { error: "private" };
    if (r.ok) {
      try { return { sheets: await workbookToSheets(Buffer.from(await r.arrayBuffer())), source: "xlsx" }; }
      catch (e) { console.error("Workbook read failed, trying CSV", e); }
    }
  }
  try {
    const r2 = await get(urls.csv);
    const text = await r2.text();
    if (!r2.ok || /^\s*<(!doctype|html)/i.test(text)) return { error: "private" };
    return { sheets: [{ name: "Sheet", rows: parseCsvRows(text) }], source: "csv" };
  } catch (e) { console.error("CSV fallback failed", e); return { error: "read" }; }
}

// ---------- detection ----------
export function detectHeaderRow(rows) {
  let best = 0, score = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const s = rows[i].filter((c) => ALL_SYN.has(norm(c))).length;
    if (s > score) { score = s; best = i; }
  }
  return { index: best, score: Math.max(score, 0) };
}

export function suggestMapping(rows, headerIdx) {
  const header = rows[headerIdx] || [], map = {}, used = new Set();
  for (const [k] of FIELDS) {
    const i = header.findIndex((h, idx) => !used.has(idx) && SYN[k].includes(norm(h)));
    map[k] = i >= 0 ? i : "";
    if (i >= 0) used.add(i);
  }
  if (map.team === "") {
    const data = rows.slice(headerIdx + 1, headerIdx + 21);
    for (let c = 0; c < header.length; c++) {
      if (used.has(c)) continue;
      const cells = data.map((r) => r[c] ?? "").filter((x) => x !== "");
      if (cells.length >= 2 && cells.filter((x) => toInt(x) == null).length / cells.length > 0.6) { map.team = c; break; }
    }
  }
  return map;
}

// ---------- validation ----------
const list = (a) => a.slice(0, 5).join(", ") + (a.length > 5 ? ` and ${a.length - 5} more` : "");

export function buildClubs(rows, headerIdx, map) {
  const errors = [], warnings = [], col = {};
  for (const [k] of FIELDS) { const v = map[k]; col[k] = v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v); }
  if (col.team == null) errors.push("Choose which column holds the club names.");
  if (col.points == null && !(col.won != null && col.drawn != null)) errors.push("Choose a Points column, or both Won and Drawn so points can be worked out.");
  const used = FIELDS.map(([k]) => col[k]).filter((v) => v != null);
  if (new Set(used).size !== used.length) errors.push("The same column is chosen for more than one field.");
  if (errors.length) return { clubs: [], errors, warnings };

  const NUM = ["played", "won", "drawn", "lost", "gf", "ga", "gd", "points"];
  const clubs = [], seen = new Map(), bad = [], neg = [], dup = [], noPts = [];
  const wPlayed = [], wPts = [], wGd = [], wBig = [];
  let noName = 0;
  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i], rowNo = i + 1;
    if (r.every((c) => c === "")) { if (clubs.length >= 2) break; continue; }   // a blank row ends the table
    const name = (r[col.team] ?? "").trim();
    const v = {}; let any = false;
    for (const k of NUM) {
      if (col[k] == null) { v[k] = null; continue; }
      const raw = (r[col[k]] ?? "").trim();
      if (raw === "") { v[k] = null; continue; }
      const n = toInt(raw);
      if (n == null) bad.push(`${LABEL[k]} on row ${rowNo} ("${raw.slice(0, 15)}")`); else any = true;
      v[k] = n;
    }
    if (!name) { if (any) noName++; continue; }
    const key = name.toLowerCase();
    if (seen.has(key)) dup.push(`${name} (rows ${seen.get(key)} and ${rowNo})`); else seen.set(key, rowNo);
    for (const k of ["played", "won", "drawn", "lost", "gf", "ga"]) if (v[k] != null && v[k] < 0) neg.push(`${name}: ${LABEL[k]}`);
    const { played: p0, won: w, drawn: d, lost: l, gf, ga, gd: gd0, points: pts0 } = v;
    if (p0 != null && w != null && d != null && l != null && p0 !== w + d + l) wPlayed.push(name);
    if (pts0 != null && w != null && d != null && pts0 !== w * 3 + d) wPts.push(name);
    if (gd0 != null && gf != null && ga != null && gd0 !== gf - ga) wGd.push(name);
    const played = p0 ?? (w != null && d != null && l != null ? w + d + l : 0);
    const gd = gd0 ?? (gf != null && ga != null ? gf - ga : 0);
    const points = pts0 ?? (w != null && d != null ? w * 3 + d : null);
    if (points == null) noPts.push(name);
    if (played > 100 || (points ?? 0) > 300) wBig.push(name);
    clubs.push({ name: name.slice(0, 80), played, won: w, drawn: d, lost: l, gf, ga, gd, points: points ?? 0 });
  }
  if (bad.length) errors.push(`These cells are not whole numbers: ${list(bad)}. Check the chosen columns and the header row.`);
  if (neg.length) errors.push(`Negative values are not allowed for: ${list(neg)}.`);
  if (dup.length) errors.push(`Duplicate clubs: ${list(dup)}.`);
  if (noPts.length) errors.push(`No points for: ${list(noPts)}.`);
  if (clubs.length < 2) errors.push("Found fewer than 2 clubs in the chosen columns. Check the tab, the header row and the club column.");
  if (noName) warnings.push(`${noName} row(s) had numbers but no club name and were skipped.`);
  if (wPlayed.length) warnings.push(`Played does not equal Won + Drawn + Lost for: ${list(wPlayed)}.`);
  if (wPts.length) warnings.push(`Points do not equal 3 x Won + Drawn for: ${list(wPts)} (fine if the league uses deductions or a different points system).`);
  if (wGd.length) warnings.push(`Goal difference does not equal Goals for minus Goals against for: ${list(wGd)}.`);
  if (wBig.length) warnings.push(`Unusually large numbers for: ${list(wBig)}.`);
  return { clubs, errors, warnings };
}

// ---------- simple file import (columns found by their names) ----------
function pickByName(headers, row, field) {
  const i = headers.findIndex((h) => SYN[field].includes(norm(h)));
  return i >= 0 ? row[i] : "";
}
function clubsFromTable(rows) {
  const { index } = detectHeaderRow(rows);
  const map = suggestMapping(rows, index);
  return buildClubs(rows, index, map).clubs;
}
export const teamsFromCsvText = (text) => clubsFromTable(parseCsvRows(text));

// .csv is read directly; .xlsx/.xls use the spreadsheet library, which is only loaded when needed.
export async function readFileTeams(buffer, filename = "") {
  if (/\.(csv|txt)$/i.test(filename)) return teamsFromCsvText(buffer.toString("utf8"));
  const sheets = await workbookToSheets(buffer);
  const scored = sheets.map((s) => detectHeaderRow(s.rows).score);
  return clubsFromTable(sheets[Math.max(0, scored.indexOf(Math.max(...scored)))]?.rows ?? []);
}
