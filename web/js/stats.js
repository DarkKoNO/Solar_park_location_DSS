// stats.js – statistiky porovnání konfigurací pro pohled 6 (čisté funkce, běží i v Node: web/test/stats.mjs).
// Definice jako scripts/05_compare.py: Jaccard top-N, Kendall τ-b a Spearman ρ na skóre společných vhodných parcel,
// posun pořadí, počty vypadlých / vyloučených; navíc histogramy a citlivost (předvolby, váhy).
import { kendallTauB, FACTORS } from "./model.js";

/** Průměrná pořadí (shody = průměr), jako ranks() v 05_compare.py. */
export function avgRanks(v) {
  const order = v.map((x, i) => i).sort((a, b) => v[a] - v[b]);
  const r = new Array(v.length);
  for (let i = 0; i < v.length;) {
    let j = i;
    while (j + 1 < v.length && v[order[j + 1]] === v[order[i]]) j++;
    for (let k = i; k <= j; k++) r[order[k]] = (i + j) / 2 + 1;
    i = j + 1;
  }
  return r;
}

export function spearman(x, y) {
  if (x.length < 2) return NaN;
  const rx = avgRanks(x), ry = avgRanks(y);
  const mx = rx.reduce((s, a) => s + a, 0) / rx.length, my = ry.reduce((s, a) => s + a, 0) / ry.length;
  let sxy = 0, sx = 0, sy = 0;
  for (let i = 0; i < rx.length; i++) { sxy += (rx[i] - mx) * (ry[i] - my); sx += (rx[i] - mx) ** 2; sy += (ry[i] - my) ** 2; }
  return sx && sy ? sxy / Math.sqrt(sx * sy) : NaN;
}

export function jaccard(a, b) {
  const A = new Set(a), B = new Set(b);
  const inter = [...A].filter((x) => B.has(x)).length;
  return inter / (A.size + B.size - inter || 1);
}

/**
 * Souhrn porovnání výsledku B s referencí A (Tab. 1 živě).
 * topN = počet nejlepších (u A i B stejný, jako 05_compare.py s top-10).
 */
export function summary(A, B, topN) {
  const topA = A.ranking.slice(0, topN), topB = B.ranking.slice(0, topN);
  const sB = new Set(topB), sA = new Set(topA);
  const common = A.ranking.filter((p) => B.res.get(p) && !B.res.get(p).excluded).sort();
  const x = common.map((p) => A.res.get(p).score), y = common.map((p) => B.res.get(p).score);
  const shiftsTop = topA.filter((p) => !B.res.get(p).excluded).map((p) => Math.abs(A.res.get(p).rank - B.res.get(p).rank));
  return {
    suitableA: A.counts.suitable, suitableB: B.counts.suitable, diff: B.counts.suitable - A.counts.suitable,
    common: common.length, jaccard: jaccard(topA, topB), tau: kendallTauB(x, y), rho: spearman(x, y),
    added: topB.filter((p) => !sA.has(p)), dropped: topA.filter((p) => !sB.has(p)),
    topExcluded: topA.filter((p) => B.res.get(p).excluded).length,
    maxShiftTop: shiftsTop.length ? Math.max(...shiftsTop) : null,
  };
}

/** Posun pořadí společných vhodných parcel: seznam a rozdělení (záporné = v B lepší pořadí). */
export function rankShifts(A, B) {
  const rows = A.ranking.filter((p) => B.res.get(p) && !B.res.get(p).excluded)
    .map((p) => ({ pid: p, rA: A.res.get(p).rank, rB: B.res.get(p).rank, d: B.res.get(p).rank - A.res.get(p).rank }));
  const abs = rows.map((r) => Math.abs(r.d)).sort((a, b) => a - b);
  const q = (f) => (abs.length ? abs[Math.min(abs.length - 1, Math.floor(f * (abs.length - 1) + 0.5))] : null);
  return {
    rows,
    unchanged: rows.filter((r) => r.d === 0).length,
    meanAbs: abs.length ? abs.reduce((s, a) => s + a, 0) / abs.length : null,
    medianAbs: q(0.5), p90Abs: q(0.9), maxAbs: abs.length ? abs[abs.length - 1] : null,
  };
}

/** Histogram hodnot do pevných košů [lo, hi]. */
export function histogram(values, lo, hi, bins) {
  const counts = new Array(bins).fill(0), w = (hi - lo) / bins;
  for (const v of values) {
    if (v == null || Number.isNaN(v)) continue;
    counts[Math.min(bins - 1, Math.max(0, Math.floor((v - lo) / w)))]++;
  }
  return counts.map((n, i) => ({ from: lo + i * w, to: lo + (i + 1) * w, n }));
}

/** Popisná statistika skóre vhodných parcel. */
export function describe(values) {
  const v = values.filter((x) => x != null).sort((a, b) => a - b);
  if (!v.length) return null;
  const mean = v.reduce((s, a) => s + a, 0) / v.length;
  const sd = Math.sqrt(v.reduce((s, a) => s + (a - mean) ** 2, 0) / (v.length > 1 ? v.length - 1 : 1));
  const q = (f) => { const i = f * (v.length - 1), lo = Math.floor(i); return v[lo] + (v[Math.ceil(i)] - v[lo]) * (i - lo); };
  return { n: v.length, min: v[0], q1: q(0.25), median: q(0.5), q3: q(0.75), max: v[v.length - 1], mean, sd };
}

/**
 * Citlivost napříč předvolbami: řádky = parcely, které jsou v top-N aspoň jedné konfigurace (živá obdoba Obr. C),
 * sloupce = konfigurace. Buňka = pořadí, nebo vyloučení s kódem prvního pravidla.
 * results = { název: výsledek evaluate() }; pořadí řádků podle prvního sloupce (reference).
 */
export function presetMatrix(results, topN) {
  const names = Object.keys(results);
  const pids = new Set();
  for (const k of names) results[k].ranking.slice(0, topN).forEach((p) => pids.add(p));
  const ref = results[names[0]];
  const key = (p) => { const r = ref.res.get(p); return r.excluded ? 1e9 : r.rank; };
  const rows = [...pids].sort((a, b) => key(a) - key(b) || (a < b ? -1 : 1)).map((pid) => {
    const cells = names.map((k) => {
      const r = results[k].res.get(pid);
      if (r.excluded) return { excl: true, rule: (r.reasons[0] && r.reasons[0].rule) || "X" };
      return { rank: r.rank, top: r.rank <= topN };
    });
    const ranks = cells.filter((c) => !c.excl).map((c) => c.rank);
    return { pid, cells, inTop: cells.filter((c) => c.top).length, best: ranks.length ? Math.min(...ranks) : null, worst: ranks.length ? Math.max(...ranks) : null, nExcl: cells.filter((c) => c.excl).length };
  });
  return { names, rows };
}

/**
 * Citlivost na váhy (one-at-a-time): váha jednoho faktoru ± delta (ostatní beze změny, pak přepočet na součet 1),
 * Jaccard top-N a τ-b vůči aktuálnímu výsledku. evaluate = model.evaluate (předává se kvůli testovatelnosti).
 */
export function weightSensitivity(ctx, params, evaluate, cur, delta = 0.1) {
  const out = [];
  for (const f of FACTORS) {
    for (const sgn of [-1, +1]) {
      const p = JSON.parse(JSON.stringify(params));
      const w0 = Number(p.weights[f] || 0);
      const w1 = Math.max(0, w0 + sgn * delta);
      if (w1 === w0) { out.push({ f, sgn, skip: true }); continue; }
      p.weights[f] = w1;
      const R = evaluate(ctx, p);
      const s = summary(cur, R, params.topN);
      out.push({ f, sgn, w: w1, jaccard: s.jaccard, tau: s.tau, added: s.added.length });
    }
  }
  return out;
}

/** CSV (středník, desetinná čárka podle locale volajícího) – hodnoty už musí být řetězce nebo čísla. */
export function toCsv(header, rows) {
  const q = (v) => (v == null ? "" : /[;"\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v));
  return "﻿" + [header, ...rows].map((r) => r.map(q).join(";")).join("\r\n");
}
