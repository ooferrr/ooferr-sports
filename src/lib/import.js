import { zonedToUtc } from "./format.js";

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

// ---- fixtures ----
export const FIX_FIELDS = [
  ["home", "Home club"], ["away", "Away club"], ["date", "Date"], ["time", "Time"], ["venue", "Venue"],
  ["hscore", "Home score"], ["ascore", "Away score"], ["mw", "Matchweek"],
];
const FLABEL = Object.fromEntries(FIX_FIELDS);
export const FIX_SYN = {
  home: ["home", "hometeam", "homeclub", "team1", "h"],
  away: ["away", "awayteam", "awayclub", "team2", "visitor", "visitors"],
  date: ["date", "day", "matchdate", "kickoffdate", "kickoff"],
  time: ["time", "ko", "kot", "kickofftime"],
  venue: ["venue", "stadium", "ground", "location"],
  hscore: ["hs", "homescore", "homegoals", "hg", "score1", "fthg"],
  ascore: ["as", "awayscore", "awaygoals", "ag", "score2", "ftag"],
  mw: ["mw", "matchweek", "week", "round", "gameweek", "gw", "md", "matchday"],
};
export const FIX_SET = new Set(Object.values(FIX_SYN).flat());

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
export function detectHeaderRow(rows, set = ALL_SYN) {
  let best = 0, score = -1;
  for (let i = 0; i < Math.min(rows.length, 15); i++) {
    const s = rows[i].filter((c) => set.has(norm(c))).length;
    if (s > score) { score = s; best = i; }
  }
  return { index: best, score: Math.max(score, 0) };
}

export function suggestMapping(rows, headerIdx, fields = FIELDS, syn = SYN) {
  const header = rows[headerIdx] || [], map = {}, used = new Set();
  for (const [k] of fields) {
    const i = header.findIndex((h, idx) => !used.has(idx) && syn[k].includes(norm(h)));
    map[k] = i >= 0 ? i : "";
    if (i >= 0) used.add(i);
  }
  if (fields === FIELDS && map.team === "") {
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
export async function readFileSheets(buffer, filename = "") {
  if (/\.(csv|txt)$/i.test(filename)) return [{ name: "Sheet", rows: parseCsvRows(buffer.toString("utf8")) }];
  return workbookToSheets(buffer);
}
export async function readFileTeams(buffer, filename = "") {
  if (/\.(csv|txt)$/i.test(filename)) return teamsFromCsvText(buffer.toString("utf8"));
  const sheets = await workbookToSheets(buffer);
  const scored = sheets.map((s) => detectHeaderRow(s.rows).score);
  return clubsFromTable(sheets[Math.max(0, scored.indexOf(Math.max(...scored)))]?.rows ?? []);
}


// ---------- fixtures: dates and times ----------
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n) => String(n).padStart(2, "0");
const realDate = (y, mo, d) => { const t = new Date(Date.UTC(y, mo - 1, d)); return t.getUTCFullYear() === y && t.getUTCMonth() === mo - 1 && t.getUTCDate() === d; };

function parseTime(s) {
  const m = String(s).trim().match(/(\d{1,2})[:.](\d{2})(?::\d{2})?\s*([ap]\.?m\.?)?/i);
  if (!m) return null;
  let h = +m[1]; const mi = +m[2], ap = m[3]?.toLowerCase().replace(/\./g, "");
  if (ap === "pm" && h < 12) h += 12;
  if (ap === "am" && h === 12) h = 0;
  return h < 24 && mi < 60 ? { h, mi } : null;
}

// Returns { y, mo, d, rest } or null. dfmt is "dmy" or "mdy" for numeric dates like 4/12/2026.
function parseDateParts(raw, dfmt, defYear) {
  const s = String(raw).trim().replace(/^(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s+/i, "");
  let m;
  if ((m = s.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/))) return { y: +m[1], mo: +m[2], d: +m[3], rest: s.slice(m[0].length) };
  if ((m = s.match(/^(\d{1,2})[-/.](\d{1,2})[-/.](\d{2,4})/))) {
    let y = +m[3]; if (y < 100) y += 2000;
    const [d, mo] = dfmt === "mdy" ? [+m[2], +m[1]] : [+m[1], +m[2]];
    return { y, mo, d, rest: s.slice(m[0].length) };
  }
  if ((m = s.match(/^(\d{1,2})(?:st|nd|rd|th)?\s+([A-Za-z]{3,9})\.?,?\s*(\d{4})?/)) && MONTHS[m[2].slice(0, 3).toLowerCase()])
    return { y: m[3] ? +m[3] : defYear, mo: MONTHS[m[2].slice(0, 3).toLowerCase()], d: +m[1], rest: s.slice(m[0].length) };
  if ((m = s.match(/^([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s*(\d{4})?/)) && MONTHS[m[1].slice(0, 3).toLowerCase()])
    return { y: m[3] ? +m[3] : defYear, mo: MONTHS[m[1].slice(0, 3).toLowerCase()], d: +m[2], rest: s.slice(m[0].length) };
  return null;
}

// Returns { when: Date|null, noTime: bool } or { error }.
export function parseWhen(dateRaw, timeRaw, { dfmt = "dmy", year = new Date().getFullYear() } = {}) {
  const dr = String(dateRaw ?? "").trim(), tr = String(timeRaw ?? "").trim();
  if (!dr) return { when: null, noTime: false };
  const p = parseDateParts(dr, dfmt, year);
  if (!p || p.mo < 1 || p.mo > 12 || p.d < 1 || !realDate(p.y, p.mo, p.d)) return { error: "date" };
  let t = tr ? parseTime(tr) : parseTime(p.rest);
  if (tr && !t) return { error: "time" };
  const noTime = !t; t = t || { h: 12, mi: 0 };
  return { when: zonedToUtc(`${p.y}-${pad(p.mo)}-${pad(p.d)}T${pad(t.h)}:${pad(t.mi)}`), noTime };
}

// ---------- fixtures: validation ----------
// ctx: { teams: [club names already in the league], createMissing, dfmt, year }
export function buildFixtures(rows, headerIdx, map, ctx = {}) {
  const errors = [], warnings = [], col = {};
  for (const [k] of FIX_FIELDS) { const v = map[k]; col[k] = v === "" || v == null || Number.isNaN(Number(v)) ? null : Number(v); }
  if (col.home == null || col.away == null) errors.push("Choose the home club and away club columns.");
  const used = FIX_FIELDS.map(([k]) => col[k]).filter((v) => v != null);
  if (new Set(used).size !== used.length) errors.push("The same column is chosen for more than one field.");
  if (errors.length) return { items: [], errors, warnings };

  const known = new Map((ctx.teams || []).map((n) => [n.trim().toLowerCase(), n]));
  const items = [], unknown = new Set(), same = [], badDate = [], badTime = [], badScore = [], half = [], negs = [], badMw = [], dupe = [], seen = new Set();
  let noDate = 0, noTime = 0;
  const cell = (r, k) => (col[k] == null ? "" : String(r[col[k]] ?? "").trim());
  const score = (raw) => { if (raw === "" || /^[-–—?]+$/.test(raw) || /^(tbd|tbc|v|vs)$/i.test(raw)) return { v: null }; const n = toInt(raw); return n == null ? { bad: true } : { v: n }; };

  for (let i = headerIdx + 1; i < rows.length; i++) {
    const r = rows[i], rowNo = i + 1;
    if (r.every((c) => c === "")) continue;
    const home = cell(r, "home"), away = cell(r, "away");
    if (!home && !away) continue;
    if (!home || !away) { same.push(`row ${rowNo} is missing a club`); continue; }
    if (home.toLowerCase() === away.toLowerCase()) { same.push(`row ${rowNo}: ${home} v ${away}`); continue; }
    for (const n of [home, away]) if (!known.has(n.toLowerCase())) unknown.add(n);

    const w = parseWhen(cell(r, "date"), cell(r, "time"), { dfmt: ctx.dfmt, year: ctx.year });
    if (w.error === "date") badDate.push(`row ${rowNo} ("${cell(r, "date").slice(0, 20)}")`);
    else if (w.error === "time") badTime.push(`row ${rowNo} ("${cell(r, "time").slice(0, 12)}")`);
    if (w.when === null && !w.error) noDate++;
    if (w.noTime) noTime++;

    const hs = score(cell(r, "hscore")), as = score(cell(r, "ascore"));
    if (hs.bad || as.bad) badScore.push(`row ${rowNo}`);
    else if ((hs.v == null) !== (as.v == null)) half.push(`row ${rowNo}`);
    else if ((hs.v ?? 0) < 0 || (as.v ?? 0) < 0) negs.push(`row ${rowNo}`);

    let mw = null; const mwRaw = cell(r, "mw");
    if (mwRaw !== "") { mw = toInt(mwRaw.replace(/^\D+/, "")); if (mw == null || mw < 1) { badMw.push(`row ${rowNo} ("${mwRaw.slice(0, 12)}")`); mw = null; } }

    const key = `${home.toLowerCase()}|${away.toLowerCase()}|${w.when ? w.when.getTime() : ""}`;
    if (seen.has(key)) dupe.push(`${home} v ${away} (row ${rowNo})`); else seen.add(key);
    items.push({ home: known.get(home.toLowerCase()) ?? home, away: known.get(away.toLowerCase()) ?? away, when: w.when ?? null, venue: cell(r, "venue") || null, hs: hs.v ?? null, ascore: as.v ?? null, mw });
  }
  if (same.length) errors.push(`These rows can't be used: ${list(same)}.`);
  if (badDate.length) errors.push(`Couldn't read the date on ${list(badDate)}. Try the other date order (day/month or month/day) below.`);
  if (badTime.length) errors.push(`Couldn't read the time on ${list(badTime)}.`);
  if (badScore.length) errors.push(`Scores that aren't whole numbers on ${list(badScore)}.`);
  if (half.length) errors.push(`Only one score filled in on ${list(half)}. Fill in both or neither.`);
  if (negs.length) errors.push(`Negative scores on ${list(negs)}.`);
  if (badMw.length) errors.push(`Matchweek isn't a number on ${list(badMw)}.`);
  if (unknown.size && !ctx.createMissing) errors.push(`These clubs aren't in this league yet: ${list([...unknown])}. Add them first, or tick "Create missing clubs".`);
  if (unknown.size && ctx.createMissing) warnings.push(`New clubs will be created: ${list([...unknown])}.`);
  if (!items.length && !errors.length) errors.push("No fixtures found. Check the tab, the header row and the club columns.");
  if (dupe.length) warnings.push(`Repeated fixtures in the sheet: ${list(dupe)}.`);
  if (noDate) warnings.push(`${noDate} fixture(s) have no date and will show as "to be confirmed".`);
  if (noTime) warnings.push(`${noTime} fixture(s) have a date but no kick-off time; 12:00 was used.`);
  return { items, errors, warnings };
}

// For file uploads: pick the best tab and map the columns by their header names.
export function autoFixtures(sheets, ctx) {
  const scored = sheets.map((s) => detectHeaderRow(s.rows, FIX_SET).score);
  const sheet = sheets[Math.max(0, scored.indexOf(Math.max(...scored)))];
  if (!sheet) return { items: [], errors: ["The file has no data."], warnings: [] };
  const hr = detectHeaderRow(sheet.rows, FIX_SET).index;
  return buildFixtures(sheet.rows, hr, suggestMapping(sheet.rows, hr, FIX_FIELDS, FIX_SYN), ctx);
}
