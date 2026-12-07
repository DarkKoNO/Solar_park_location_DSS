// diff.js – mapa rozdílů dvou nastavení A → B (pohled 7, POROVNANI_NAVRH.md část 4).
// Čisté funkce nad dvěma výsledky modelu (evaluate): kategorie přechodu každé parcely, tabulka přechodů 3 × 3,
// rozklad rozdílu skóre po faktorech a pravidla, která se u parcely uplatnila jinak. Bez DOM; test web/test/diff.mjs.
import { FACTORS } from "./model.js";

export const RULES = ["C1", "C2", "C3", "C4", "C5"];
export const STATES = ["top", "suit", "excl"];
/** Meze posunu percentilu: |Δ| ≤ EQ beze změny, pak stupně 1 (≤ STEPS[0]), 2 (≤ STEPS[1]), 3 (víc). */
export const EQ = 0.05;
export const STEPS = [0.15, 0.30];
/** Pořadí kategorií pro legendu. */
export const CATS = ["NS", "U3", "U2", "U1", "EQ", "D1", "D2", "D3", "NX", "XX"];

/** Stav parcely ve výsledku: top (v top-N), suit (vhodná mimo top-N), excl (vyloučená). */
export function stateOf(R, pid, topN) {
  const r = R.res.get(pid);
  if (!r || r.excluded) return "excl";
  return r.rank <= topN ? "top" : "suit";
}

/** Percentil pořadí mezi vhodnými parcelami: 1 = nejlepší, 0 = nejhorší (počet vhodných se mezi A a B liší). */
export function percentile(R, pid) {
  const r = R.res.get(pid);
  if (!r || r.excluded) return null;
  const n = R.counts.suitable;
  return n <= 1 ? 1 : 1 - (r.rank - 1) / (n - 1);
}

/** Kategorie posunu z rozdílu percentilu (B − A; kladné = v B lepší). */
export function shiftCat(d) {
  const a = Math.abs(d);
  if (a <= EQ + 1e-12) return "EQ";
  const lvl = a <= STEPS[0] ? 1 : a <= STEPS[1] ? 2 : 3;
  return (d > 0 ? "U" : "D") + lvl;
}

/**
 * Porovnání A → B pro všechny parcely.
 * topA / topB = N pro top-N (u každého nastavení jeho vlastní).
 * Vrací { rows: Map(pid → {pid, sA, sB, cat, dPct, rA, rB, sAScore, sBScore, top: "both"|"in"|"out"|null, rules: [...]}),
 *         matrix: {top:{top,suit,excl}, suit:{…}, excl:{…}}, counts: {cat → n}, changedState, added, dropped }
 */
export function diff(A, B, topA, topB = topA) {
  const rows = new Map();
  const matrix = Object.fromEntries(STATES.map((a) => [a, Object.fromEntries(STATES.map((b) => [b, 0]))]));
  const counts = Object.fromEntries(CATS.map((c) => [c, 0]));
  const added = [], dropped = [];
  for (const [pid, ra] of A.res) {
    const rb = B.res.get(pid);
    if (!rb) continue;
    const sA = stateOf(A, pid, topA), sB = stateOf(B, pid, topB);
    matrix[sA][sB]++;
    let cat, dPct = null;
    if (sA === "excl" && sB === "excl") cat = "XX";
    else if (sB === "excl") cat = "NX";
    else if (sA === "excl") cat = "NS";
    else { dPct = percentile(B, pid) - percentile(A, pid); cat = shiftCat(dPct); }
    counts[cat]++;
    const top = sA === "top" && sB === "top" ? "both" : sB === "top" ? "in" : sA === "top" ? "out" : null;
    if (top === "in") added.push(pid);
    if (top === "out") dropped.push(pid);
    rows.set(pid, {
      pid, sA, sB, cat, dPct,
      rA: ra.excluded ? null : ra.rank, rB: rb.excluded ? null : rb.rank,
      scoreA: ra.excluded ? null : ra.score, scoreB: rb.excluded ? null : rb.score,
      top, rules: ruleChanges(ra, rb),
    });
  }
  const byRank = (R) => (x, y) => R.res.get(x).rank - R.res.get(y).rank;
  added.sort(byRank(B)); dropped.sort(byRank(A));
  const changedState = STATES.reduce((s, a) => s + STATES.reduce((t, b) => t + (a !== b ? matrix[a][b] : 0), 0), 0);
  return { rows, matrix, counts, changedState, added, dropped };
}

/** Pravidla, jejichž výsledek se u parcely v B liší od A: [{rule, a, b}] (a/b = 0/1 = splněno vyloučení). */
export function ruleChanges(ra, rb) {
  const out = [];
  for (const c of RULES) if ((ra[c] || 0) !== (rb[c] || 0)) out.push({ rule: c, a: ra[c] || 0, b: rb[c] || 0 });
  return out;
}

/**
 * Rozklad rozdílu skóre parcely vhodné v A i B po faktorech: Δpříspěvek = wB·nB − wA·nA,
 * rozdělený na část z váhy ((wB − wA)·nA) a část z normalizované hodnoty (wB·(nB − nA)). Součet Δ = scoreB − scoreA.
 * Vrací null, když parcela není vhodná v obou.
 */
export function decompose(A, B, pid) {
  const ra = A.res.get(pid), rb = B.res.get(pid);
  if (!ra || !rb || ra.excluded || rb.excluded) return null;
  const rows = FACTORS.map((f) => {
    const wA = A.weights[f], wB = B.weights[f], nA = ra.norm[f], nB = rb.norm[f];
    return { f, wA, wB, nA, nB, rawA: ra.raw[f], rawB: rb.raw[f], cA: ra.contrib[f], cB: rb.contrib[f],
      d: rb.contrib[f] - ra.contrib[f], dW: (wB - wA) * nA, dN: wB * (nB - nA) };
  });
  return { rows, dScore: rb.score - ra.score, sum: rows.reduce((s, r) => s + r.d, 0) };
}

/** Parcely v buňce tabulky přechodů (pro zvýraznění v mapě). */
export function cellPids(D, sA, sB) {
  return [...D.rows.values()].filter((r) => r.sA === sA && r.sB === sB).map((r) => r.pid);
}

/** CSV kategorií po parcelách (export 2.5). */
export function toCsvRows(D, nameOf = (p) => p) {
  const head = ["PARCELA_ID", "nazev", "stav_A", "stav_B", "kategorie", "posun_percentilu", "poradi_A", "poradi_B", "skore_A", "skore_B", "top", "pravidla_zmena"];
  const rows = [...D.rows.values()].map((r) => [r.pid, nameOf(r.pid), r.sA, r.sB, r.cat, r.dPct == null ? "" : r.dPct.toFixed(4),
    r.rA ?? "", r.rB ?? "", r.scoreA ?? "", r.scoreB ?? "", r.top ?? "", r.rules.map((x) => `${x.rule}:${x.a}->${x.b}`).join(" ")]);
  return [head, ...rows];
}

/** Třída skóre a hlavní důvod vyloučení – stejné jako mapa aplikace (app.js) a FIG_PRIORITA_DUVODU v 00_config.py. */
export const scoreClass = (s) => (s <= 0.36 ? "S1" : s <= 0.52 ? "S2" : s <= 0.68 ? "S3" : s <= 0.84 ? "S4" : "S5");
export const PRIORITY = ["C3", "C2", "C4", "C5"];
export function catExport(r) {
  if (!r.excluded) return scoreClass(r.score);
  return PRIORITY.find((c) => r[c]) || "X";
}

/**
 * Export porovnání A → B (JSON pro scripts/06c_obr_ab.py): obě nastavení, souhrn a kategorie po parcelách.
 * A, B = { name, preset, params, res }; sum = stats.summary(A.res, B.res, topN); D = diff(…); meta = { data, lang, view }.
 */
export function exportAB(A, B, D, sum, meta = {}) {
  return { kind: "ihsi2027-ab", version: 1, exported: new Date().toISOString(), ...meta,
    A: { name: A.name, preset: A.preset, params: A.params }, B: { name: B.name, preset: B.preset, params: B.params },
    summary: { ...sum, changedState: D.changedState, matrix: D.matrix, counts: D.counts, added: D.added, dropped: D.dropped },
    thresholds: { eq: EQ, steps: STEPS },
    // po parcelách: [kategorie rozdílu, kategorie v A, kategorie v B (S1–S5 / C2–C5 / X), pořadí A, pořadí B, top]
    fields: ["cat", "catA", "catB", "rankA", "rankB", "top"],
    parcels: Object.fromEntries([...D.rows.values()].map((r) => [r.pid,
      [r.cat, catExport(A.res.res.get(r.pid)), catExport(B.res.res.get(r.pid)), r.rA, r.rB, r.top]])) };
}
