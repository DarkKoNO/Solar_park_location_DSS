// model.js – vyhodnocení modelu vhodnosti parcel v prohlížeči.
// Přepis scripts/_model.py + scripts/04_score.py (pravidla C1–C5, faktory F1–F5, normalizace, WLC, pořadí).
// Vstupem jsou NAMĚŘENÉ hodnoty na parcelu (vrstva služby / web/data/parcely.json); geometrie se tu nepočítá.
// Shoda s Pythonem pro všech 13 předvoleb (vč. H9 = rastrový postup, viz evaluateRaster): web/test/compare.mjs.
// Modul je čistý (bez DOM a ArcGIS), běží v prohlížeči i v Node.

export const FACTORS = ["F1", "F2", "F3", "F4", "F5"];
export const RULES = ["C1", "C2", "C3", "C4", "C5"];
const DIR = { F1: -1, F2: -1, F3: +1, F4: +1, F5: +1 };      // +1 = vyšší surová hodnota je lepší
const F1_KEY = { ZABAGED_OSM: "F1_VN", ZABAGED: "F1_ZAB", OSM: "F1_OSM", SILNICE: "F2" };

// Python round(x, 4); přesné poloviny na 4 desetinných místech se u měřených hodnot nevyskytují
export const r4 = (x) => Number(x.toFixed(4));
const sameSet = (a, b) => a.length === b.length && [...a].map(String).sort().join() === [...b].map(String).sort().join();
const sameMap = (a, b) => Object.keys(a).length === Object.keys(b).length &&
  Object.keys(a).every((k) => Number(a[k]) === Number(b[k]));
const num = (v) => (v === null || v === undefined ? 0 : v);

export function clone(o) { return JSON.parse(JSON.stringify(o)); }

/** Připraví kontext: parcely (pole atributů), sousednost a výchozí hodnoty pro rozpoznání „beze změny“. */
export function prepare(parcels, pairs, model) {
  const byId = new Map(parcels.map((a) => [a.PARCELA_ID, a]));
  const adj = new Map();
  for (const [a, b] of pairs) {
    if (!byId.has(a) || !byId.has(b)) continue;
    if (!adj.has(a)) adj.set(a, []);
    if (!adj.has(b)) adj.set(b, []);
    adj.get(a).push(b);
    adj.get(b).push(a);
  }
  return { parcels, byId, adj, base: model.presets.BASE, model };
}

/** Měřené hodnoty pro pravidla podle parametrů (se zkratkou na předpočítané hodnoty, když se tabulky nemění). */
function measures(a, p, base) {
  const soilShare = sameSet(p.soil.classes, base.soil.classes)
    ? num(a.PODIL_TR_I_II)
    : p.soil.classes.reduce((s, c) => s + num(a[`PODIL_TR${c}`]), 0);
  const dem = p.terrain.source === "DEM";
  let terrainShare;
  if (dem) terrainShare = a.PODIL_C4_VYL_DEM;
  else if (sameSet(p.terrain.excludedCodes, base.terrain.excludedCodes)) terrainShare = num(a.PODIL_C4_VYL);
  else terrainShare = p.terrain.excludedCodes.reduce((s, c) => s + num(a[`PODIL_K4_${c}`]), 0);
  const protPct = num(a[`C3_PCT_${p.protected.variant}`]);
  return { soilShare, terrainShare, protPct, area: num(a.VYMERA_M2) };
}

function rules(a, m, p, groupArea) {
  const out = { C1: 0, C2: 0, C3: 0, C4: 0, C5: 0, reasons: [] };
  // C1: ve vrstvě jsou jen parcely orné půdy a TTP (C1 v BASE už prošly)
  out.C2 = +(p.soil.mode === "exclude" && m.soilShare >= p.soil.threshold);
  if (out.C2) out.reasons.push({ rule: "C2", value: m.soilShare, threshold: p.soil.threshold, classes: p.soil.classes });
  out.C3 = +(m.protPct >= p.protected.thresholdPct);
  if (out.C3) out.reasons.push({ rule: "C3", value: m.protPct, threshold: p.protected.thresholdPct, detail: a.C3_DETAIL });
  out.C4 = +(m.terrainShare !== null && m.terrainShare !== undefined && m.terrainShare >= p.terrain.threshold);
  if (out.C4) out.reasons.push({ rule: "C4", value: m.terrainShare, threshold: p.terrain.threshold, source: p.terrain.source });
  const min = p.area.minHa * 1e4;
  if (p.area.mode === "group" && groupArea !== undefined) {
    out.C5 = +(groupArea < min);
    if (out.C5) out.reasons.push({ rule: "C5", value: groupArea / 1e4, threshold: p.area.minHa, group: true });
  } else {
    out.C5 = +(m.area < min);
    if (out.C5) out.reasons.push({ rule: "C5", value: m.area / 1e4, threshold: p.area.minHa, group: false });
  }
  out.excluded = +(out.C1 || out.C2 || out.C3 || out.C4 || out.C5);
  out.noBpej = +(num(a.BPEJ_POKRYTI) < 0.5);
  return out;
}

/** Union-find přes sousedy; id skupiny = nejmenší PARCELA_ID (jako _model.skupiny). */
function groups(cands, adj) {
  const parent = new Map([...cands].map((p) => [p, p]));
  const root = (p) => { while (parent.get(p) !== p) { parent.set(p, parent.get(parent.get(p))); p = parent.get(p); } return p; };
  for (const a of cands) {
    for (const b of adj.get(a) || []) {
      if (!parent.has(b)) continue;
      const ra = root(a), rb = root(b);
      if (ra !== rb) { if (ra < rb) parent.set(rb, ra); else parent.set(ra, rb); }
    }
  }
  const g = new Map();
  for (const p of cands) g.set(p, root(p));
  return g;
}

function rawFactors(a, p, base) {
  const s = p.measure === "edge" ? "HRANA" : "CENTR";
  let f3;
  if (p.terrain.source === "DEM") f3 = a.F3_DEM;
  else if (sameMap(p.terrain.f3Scores, base.terrain.f3Scores)) f3 = a.F3_RAW;
  else {
    let w = 0, v = 0;
    for (let c = 0; c <= 9; c++) { const sh = num(a[`PODIL_K4_${c}`]); w += sh; v += sh * p.terrain.f3Scores[c]; }
    f3 = w > 0 ? r4(v / w) : null;
  }
  let f4;
  if (sameMap(p.soil.scores, base.soil.scores)) f4 = a.F4_RAW;
  else {
    let w = 0, v = 0;
    for (let t = 1; t <= 5; t++) { const sh = num(a[`PODIL_TR${t}`]); w += sh; v += sh * p.soil.scores[t]; }
    f4 = w > 0 ? r4(v / w) : null;
  }
  return { F1: a[`${F1_KEY[p.grid]}_${s}`], F2: a[`F2_${s}`], F3: f3, F4: f4, F5: a[`F5_${s}`] };
}

function normalize(vals, f, p) {
  const out = new Map();
  if (p.normalization === "fuzzy" && p.fuzzy[f]) {
    const [a1, a0] = p.fuzzy[f];                     // hodnota → 1, hodnota → 0
    for (const [k, v] of vals) out.set(k, Math.min(1, Math.max(0, (v - a0) / (a1 - a0))));
    return out;
  }
  let lo = Infinity, hi = -Infinity;
  for (const v of vals.values()) { if (v < lo) lo = v; if (v > hi) hi = v; }
  for (const [k, v] of vals) out.set(k, hi === lo ? 1 : (DIR[f] > 0 ? v - lo : hi - v) / (hi - lo));
  return out;
}

/**
 * Vyhodnotí konfiguraci p pro všechny parcely.
 * Vrací { res: Map(pid → {C1..C5, excluded, reasons, raw, norm, contrib, score, rank, top, groupId, groupHa}),
 *         ranking: [pid…], counts: {C2..C5, suitable}, weights }
 */
export function evaluate(ctx, p) {
  if (p.method === "raster") return evaluateRaster(ctx, p);
  const { parcels, adj, base } = ctx;
  const res = new Map();
  const meas = new Map(parcels.map((a) => [a.PARCELA_ID, measures(a, p, base)]));

  let grp = new Map(), grpArea = new Map();
  if (p.area.mode === "group") {
    const pp = { ...p, area: { ...p.area, mode: "parcel" } };
    const cands = new Set(parcels.filter((a) => {
      const r = rules(a, meas.get(a.PARCELA_ID), pp);
      return !(r.C1 || r.C2 || r.C3 || r.C4);
    }).map((a) => a.PARCELA_ID));
    grp = groups(cands, adj);
    for (const [pid, g] of grp) grpArea.set(g, (grpArea.get(g) || 0) + meas.get(pid).area);
  }

  for (const a of parcels) {
    const pid = a.PARCELA_ID;
    const g = grp.get(pid);
    const r = rules(a, meas.get(pid), p, g !== undefined ? grpArea.get(g) : undefined);
    r.groupId = g ?? null;
    r.groupHa = g !== undefined ? r4(grpArea.get(g) / 1e4) : null;
    r.measures = meas.get(pid);
    r.raw = rawFactors(a, p, base);
    if (!r.excluded && FACTORS.some((f) => r.raw[f] === null || r.raw[f] === undefined)) {
      r.excluded = 1;                                   // Python by skončil chybou; v aplikaci jen vyloučit a říct proč
      r.reasons.push({ rule: "DATA", missing: FACTORS.filter((f) => r.raw[f] == null) });
    }
    res.set(pid, r);
  }

  const suitable = parcels.map((a) => a.PARCELA_ID).filter((pid) => !res.get(pid).excluded);
  for (const f of FACTORS) {
    const n = normalize(new Map(suitable.map((pid) => [pid, res.get(pid).raw[f]])), f, p);
    for (const pid of suitable) {
      const r = res.get(pid);
      r.norm = r.norm || {};
      r.norm[f] = r4(n.get(pid));
    }
  }
  return finish(parcels, res, suitable, p, weightsOf(p));
}

function weightsOf(p) {
  const wsum = FACTORS.reduce((s, f) => s + Number(p.weights[f] || 0), 0);
  const w = {};
  for (const f of FACTORS) w[f] = Math.abs(wsum - 1) < 1e-9 ? Number(p.weights[f] || 0) : (wsum > 0 ? Number(p.weights[f] || 0) / wsum : 0);
  return w;
}

/** Skóre, pořadí, top-N a počty (společné pro vektorový model a H9). */
function finish(parcels, res, suitable, p, w) {
  for (const pid of suitable) {
    const r = res.get(pid);
    r.contrib = {};
    let s = 0;
    for (const f of FACTORS) { r.contrib[f] = w[f] * r.norm[f]; s += r.contrib[f]; }
    r.score = r4(s);
  }
  const ranking = [...suitable].sort((x, y) => (res.get(y).score - res.get(x).score) || (x < y ? -1 : x > y ? 1 : 0));
  ranking.forEach((pid, i) => { const r = res.get(pid); r.rank = i + 1; r.top = +(i < p.topN); });
  const counts = { suitable: suitable.length };
  for (const c of RULES) counts[c] = parcels.reduce((s, a) => s + res.get(a.PARCELA_ID)[c], 0);
  return { res, ranking, counts, weights: w };
}

// ---------------------------------------------------------------- H9: rastrový postup Suitability Modeleru
// Přepis scripts/_model.omezeni_rastr + větve RASTR v 04_score.py. Masky buněk, transformace (Rescale by Function)
// a průměry na parcelu spočítal scripts/03b_h9_rastr.py (pole H9_* ve vrstvě parcel). Živě jde měnit jen to, co
// je lineární nad těmito průměry: váhy, minimální plocha (nad plochou nemaskovaných buněk) a top-N.
const H9_MASKS = ["C2", "C3", "C4"];
function evaluateRaster(ctx, p) {
  const { parcels } = ctx;
  const res = new Map();
  const min = p.area.minHa * 1e4;
  for (const a of parcels) {
    const ok = num(a.H9_PLOCHA_OK_M2);
    const masks = Object.fromEntries(H9_MASKS.map((c) => [c, num(a[`H9_MASKA_${c}`])]));
    const r = { C1: 0, C2: 0, C3: 0, C4: 0, C5: +(ok < min), reasons: [], raster: true, masks, okHa: ok / 1e4 };
    if (r.C5) {
      for (const c of H9_MASKS) r[c] = +(masks[c] > 0);
      r.reasons.push({ rule: "C5r", value: ok / 1e4, threshold: p.area.minHa, masks });
    }
    r.excluded = r.C5;
    r.noBpej = +(num(a.BPEJ_POKRYTI) < 0.5);
    r.groupId = null; r.groupHa = null;
    r.raw = Object.fromEntries(FACTORS.map((f) => [f, a[`H9_${f}_R`] ?? null]));
    if (!r.excluded && FACTORS.some((f) => a[`H9_${f}_N`] == null)) {
      r.excluded = 1;
      r.reasons.push({ rule: "DATA", missing: FACTORS.filter((f) => a[`H9_${f}_N`] == null) });
    }
    if (!r.excluded) r.norm = Object.fromEntries(FACTORS.map((f) => [f, a[`H9_${f}_N`]]));
    res.set(a.PARCELA_ID, r);
  }
  const suitable = parcels.map((a) => a.PARCELA_ID).filter((pid) => !res.get(pid).excluded);
  return finish(parcels, res, suitable, p, weightsOf(p));
}

// ---------------------------------------------------------------- porovnání dvou výsledků (Tab. 1 živě)
export function compare(A, B, topN) {
  const ta = new Set(A.ranking.slice(0, topN)), tb = new Set(B.ranking.slice(0, topN));
  const inter = [...ta].filter((x) => tb.has(x)).length;
  const jaccard = inter / (ta.size + tb.size - inter || 1);
  const common = A.ranking.filter((p) => B.res.get(p) && !B.res.get(p).excluded);
  return { jaccard, tau: kendallTauB(common.map((p) => A.res.get(p).score), common.map((p) => B.res.get(p).score)),
    added: [...tb].filter((x) => !ta.has(x)), dropped: [...ta].filter((x) => !tb.has(x)), common: common.length };
}

/** Kendallovo τ-b (O(n²), n ≤ ~1 200 → desítky ms). */
export function kendallTauB(x, y) {
  const n = x.length;
  if (n < 2) return NaN;
  let c = 0, d = 0, tx = 0, ty = 0;
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      const a = Math.sign(x[i] - x[j]), b = Math.sign(y[i] - y[j]);
      if (a === 0 && b === 0) continue;
      if (a === 0) tx++;
      else if (b === 0) ty++;
      else if (a === b) c++;
      else d++;
    }
  }
  const den = Math.sqrt((c + d + tx) * (c + d + ty));
  return den ? (c - d) / den : NaN;
}
