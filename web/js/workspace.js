// workspace.js – uložená nastavení parametrů modelu (POROVNANI_NAVRH.md, PLAN 1.5): ukládá se jen nastavení
// (S.params), výsledky se dopočítají. Úložiště localStorage + export/import všech najednou (JSON).
// Na tento seznam navazují pohled 7 (A | B) a 8 (porovnání parcel); soubor je připravený i na oblíbené parcely.
// Čisté funkce (bez DOM), test: web/test/workspace.mjs.
import { T, fmt, pct } from "./i18n.js";
import { FACTORS } from "./model.js";

export const STORE_KEY = "ihsi2027.settings.v1";
export const FILE_KIND = "ihsi2027-workspace";

/** Kanonický JSON (seřazené klíče) – shoda nastavení nezávisle na pořadí klíčů. */
export function canon(o) {
  if (Array.isArray(o)) return `[${o.map(canon).join(",")}]`;
  if (o && typeof o === "object") return `{${Object.keys(o).sort().map((k) => `${JSON.stringify(k)}:${canon(o[k])}`).join(",")}}`;
  return JSON.stringify(typeof o === "number" ? Number(o) : o);
}
export const sameParams = (a, b) => canon(a) === canon(b);

/** Rozdíly nastavení p proti výchozímu B jako krátké odborné texty (aktuální jazyk). */
export function describeDiff(p, B) {
  const out = [];
  const eq = (a, b) => canon(a) === canon(b);
  if (p.method === "raster") {
    out.push(T("ws.d.raster"));
    if (p.area.minHa !== B.area.minHa) out.push(`C5 ≥ ${p.area.minHa} ha`);
  } else {
    if (p.grid !== B.grid) out.push(`F1: ${T(`gridOpts.${p.grid}`)}`);
    if (p.measure !== B.measure) out.push(`${T("ws.d.measure")}: ${T(`measureOpts.${p.measure}`)}`);
    if (p.terrain.source !== B.terrain.source) out.push(`C4/F3: ${T(`terrainOpts.${p.terrain.source}`)}`);
    if (p.terrain.threshold !== B.terrain.threshold) out.push(`C4 ≥ ${pct(p.terrain.threshold)}`);
    if (!eq(p.terrain.excludedCodes, B.terrain.excludedCodes) && p.terrain.source === "BPEJ") out.push(`C4 ${T("ws.d.codes")} ${p.terrain.excludedCodes.join(",")}`);
    if (!eq(p.terrain.f3Scores, B.terrain.f3Scores)) out.push(T("ws.d.f3"));
    if (p.soil.mode !== B.soil.mode) out.push(`C2: ${T(`soilOpts.${p.soil.mode}`)}`);
    if (p.soil.mode === "exclude" && p.soil.threshold !== B.soil.threshold) out.push(`C2 ≥ ${pct(p.soil.threshold)}`);
    if (!eq(p.soil.classes, B.soil.classes)) out.push(`C2 ${T("ws.d.classes")} ${p.soil.classes.join("+")}`);
    if (!eq(p.soil.scores, B.soil.scores)) out.push(T("ws.d.f4"));
    if (p.protected.variant !== B.protected.variant) out.push(`C3: ${T(`protOpts.${p.protected.variant}`)}`);
    if (p.protected.thresholdPct !== B.protected.thresholdPct) out.push(`C3 ≥ ${p.protected.thresholdPct} %`);
    if (p.area.mode !== B.area.mode) out.push(`C5: ${T(`areaOpts.${p.area.mode}`)}`);
    if (p.area.minHa !== B.area.minHa) out.push(`C5 ≥ ${p.area.minHa} ha`);
    if (p.normalization !== B.normalization) out.push(`${T("ws.d.norm")}: ${T(`normOpts.${p.normalization}`)}`);
    else if (p.normalization === "fuzzy" && !eq(p.fuzzy, B.fuzzy)) out.push(T("ws.d.bounds"));
  }
  const wch = FACTORS.filter((f) => Number(p.weights[f] || 0) !== Number(B.weights[f] || 0));
  if (wch.length) out.push(`${T("ws.d.weights")} ${wch.map((f) => `${f} ${fmt(Number(p.weights[f] || 0), 2)}`).join(", ")}`);
  if (p.topN !== B.topN) out.push(`top ${p.topN}`);
  return out;
}

/** Návrh názvu: název předvolby, jinak rozdíly proti BASE (zkrácené). */
export function suggestName(p, presets) {
  const k = Object.keys(presets).find((x) => sameParams(presets[x], p));
  if (k) return k;
  const d = describeDiff(p, presets.BASE);
  if (!d.length) return "BASE";
  const s = d.join("; ");
  return s.length > 60 ? s.slice(0, 57) + "…" : s;
}

let seq = 0;
const newId = () => `s${Date.now().toString(36)}${(seq++).toString(36)}`;

export function makeEntry(name, params, data, source = "custom") {
  const now = new Date().toISOString();
  return { id: newId(), name: String(name || "").trim() || "?", params: JSON.parse(JSON.stringify(params)), source, created: now, updated: now, data };
}

/** Uložení nastavení; když stejné už existuje, vrátí existující (bez duplicity). */
export function add(list, entry) {
  const ex = list.find((e) => sameParams(e.params, entry.params));
  if (ex) return { list, entry: ex, duplicate: true };
  return { list: [...list, entry], entry, duplicate: false };
}
export const rename = (list, id, name) => list.map((e) => (e.id === id ? { ...e, name: String(name).trim() || e.name, updated: new Date().toISOString() } : e));
export const remove = (list, id) => list.filter((e) => e.id !== id);
export function move(list, id, dir) {
  const i = list.findIndex((e) => e.id === id), j = i + dir;
  if (i < 0 || j < 0 || j >= list.length) return list;
  const out = [...list];
  [out[i], out[j]] = [out[j], out[i]];
  return out;
}

/** Přidá všechny předvolby, které v seznamu ještě nejsou. */
export function addPresets(list, presets, data) {
  let out = list, n = 0;
  for (const [k, p] of Object.entries(presets)) {
    const r = add(out, makeEntry(k, p, data, k));
    if (!r.duplicate) { out = r.list; n++; }
  }
  return { list: out, added: n };
}

/** Změnila se od uložení data (jiná verze dat nebo počet parcel)? */
export function dataChanged(entry, data) {
  return !!entry.data && !!data && (entry.data.parcels !== data.parcels || entry.data.source !== data.source || entry.data.area !== data.area);
}

// ---------------------------------------------------------------- úložiště
function valid(e) {
  return e && typeof e === "object" && typeof e.name === "string" && e.params && typeof e.params === "object"
    && e.params.weights && e.params.area && typeof e.params.topN === "number";
}
export function load(storage) {
  try {
    const o = JSON.parse(storage.getItem(STORE_KEY) || "[]");
    return Array.isArray(o) ? o.filter(valid) : [];
  } catch { return []; }
}
export function save(storage, list) { storage.setItem(STORE_KEY, JSON.stringify(list)); }

// ---------------------------------------------------------------- export / import všech najednou
export function exportFile(list, data, favorites = []) {
  return { kind: FILE_KIND, version: 1, exported: new Date().toISOString(), data, settings: list, favorites };
}

/**
 * Import: mode "merge" (přidat k uloženým, duplicity podle obsahu nastavení přeskočit) nebo "replace".
 * Přijme i samotné pole nastavení. Vrací { list, added, skipped, total }.
 */
export function importFile(obj, list, mode = "merge") {
  const arr = Array.isArray(obj) ? obj : obj && obj.kind === FILE_KIND ? obj.settings : null;
  if (!Array.isArray(arr)) throw new Error("not a settings file");
  const ok = arr.filter(valid);
  let out = mode === "replace" ? [] : list, added = 0, skipped = 0;
  for (const e of ok) {
    const r = add(out, { ...e, id: out.some((x) => x.id === e.id) || !e.id ? newId() : e.id });
    if (r.duplicate) skipped++; else { out = r.list; added++; }
  }
  return { list: out, added, skipped, total: arr.length, invalid: arr.length - ok.length };
}

// ---------------------------------------------------------------- oblíbené parcely (etapa 3, POROVNANI_NAVRH.md část 1)
// Záznam: { pid, letter, note, added }. Písmeno A, B, C… (pak AA, AB…) se přidělí jednou a nemění se – stejné ve
// všech tabulkách, grafech i v mapě. Výsledky se nikdy neukládají, jen se dopočítají (kromě otisku u nastavení).
export const FAV_KEY = "ihsi2027.favorites.v1";

/** n-té písmeno: 0 → A, 25 → Z, 26 → AA … */
export function letterOf(n) {
  let s = "";
  n += 1;
  while (n > 0) { const m = (n - 1) % 26; s = String.fromCharCode(65 + m) + s; n = Math.floor((n - 1) / 26); }
  return s;
}
/** První volné písmeno (po odebrání parcely se písmeno uvolní). */
export function nextLetter(favs) {
  const used = new Set(favs.map((f) => f.letter));
  for (let i = 0; ; i++) if (!used.has(letterOf(i))) return letterOf(i);
}
export const isFav = (favs, pid) => favs.some((f) => f.pid === pid);
export const favOf = (favs, pid) => favs.find((f) => f.pid === pid) || null;
export function addFav(favs, pid, note = "") {
  if (isFav(favs, pid)) return favs;
  return [...favs, { pid: String(pid), letter: nextLetter(favs), note, added: new Date().toISOString() }];
}
export const removeFav = (favs, pid) => favs.filter((f) => f.pid !== pid);
export const toggleFav = (favs, pid) => (isFav(favs, pid) ? removeFav(favs, pid) : addFav(favs, pid));
export const setNote = (favs, pid, note) => favs.map((f) => (f.pid === pid ? { ...f, note: String(note) } : f));
/** Hromadné přidání (pořadí zachováno, duplicity přeskočeny). Vrací { favs, added }. */
export function addManyFav(favs, pids) {
  let out = favs, added = 0;
  for (const p of pids) if (!isFav(out, p)) { out = addFav(out, p); added++; }
  return { favs: out, added };
}
function validFav(f) { return f && typeof f.pid === "string" && typeof f.letter === "string"; }
export function loadFav(storage) {
  try { const o = JSON.parse(storage.getItem(FAV_KEY) || "[]"); return Array.isArray(o) ? o.filter(validFav) : []; } catch { return []; }
}
export function saveFav(storage, favs) { storage.setItem(FAV_KEY, JSON.stringify(favs)); }
/** Import oblíbených ze souboru workspace: merge = přidat chybějící (písmeno ze souboru, když je volné), replace = převzít. */
export function importFav(obj, favs, mode = "merge") {
  const arr = obj && obj.kind === FILE_KIND && Array.isArray(obj.favorites) ? obj.favorites.filter(validFav) : [];
  if (mode === "replace") return { favs: arr.map((f) => ({ ...f })), added: arr.length };
  let out = favs, added = 0;
  for (const f of arr) {
    if (isFav(out, f.pid)) continue;
    const letter = out.some((x) => x.letter === f.letter) ? nextLetter(out) : f.letter;
    out = [...out, { ...f, letter }];
    added++;
  }
  return { favs: out, added };
}

/** Otisk výsledku pro oblíbené parcely: { pid: [pořadí | null, skóre | null, důvod vyloučení | null] }. */
export function fingerprint(res, pids) {
  return Object.fromEntries(pids.map((p) => {
    const r = res.res.get(p);
    if (!r) return [p, [null, null, "?"]];
    return [p, r.excluded ? [null, null, (r.reasons[0]?.rule) || "X"] : [r.rank, r.score, null]];
  }));
}
/** Parcely, u kterých se výsledek od uložení změnil (jiná data / jiný model): [pid…]. */
export function fingerprintDiff(fp, res) {
  if (!fp) return [];
  const now = fingerprint(res, Object.keys(fp));
  return Object.keys(fp).filter((p) => JSON.stringify(fp[p]) !== JSON.stringify(now[p]));
}

/** Odkaz #ws=… (uložená nastavení + oblíbené) – base64 JSON; null, když by byl příliš dlouhý. */
export function encodeLink(list, favs, max = 60000) {
  const s = btoa(unescape(encodeURIComponent(JSON.stringify({ kind: FILE_KIND, version: 1, settings: list.map(({ data, ...e }) => e), favorites: favs }))));
  return s.length <= max ? s : null;
}
export function decodeLink(s) { return JSON.parse(decodeURIComponent(escape(atob(s)))); }
