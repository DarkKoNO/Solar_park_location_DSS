// parcels.js – porovnání parcel (pohled 8, POROVNANI_NAVRH.md část 3): parcela napříč nastaveními, matice
// parcely × nastavení s robustností, parcely vedle sebe („proč je A před B“) a data pro graf pořadí.
// Čisté funkce nad výsledky modelu (evaluate); sloupec = { id, name, params, res }. Test: web/test/parcels.mjs.
import { FACTORS } from "./model.js";

const PRIORITY = ["C3", "C2", "C4", "C5", "C1", "DATA"];
/** Hlavní důvod vyloučení (stejná priorita jako mapa). */
export function mainReason(r) {
  if (!r?.excluded) return null;
  return PRIORITY.find((c) => r[c] || r.reasons?.some((x) => x.rule === c)) || "X";
}

/** Stav parcely v jednom sloupci. */
export function cell(col, pid) {
  const r = col.res.res.get(pid);
  if (!r) return null;
  const n = col.res.counts.suitable;
  if (r.excluded) return { excluded: true, reason: mainReason(r), rank: null, n, pct: null, score: null, top: false, contrib: null };
  return { excluded: false, reason: null, rank: r.rank, n, pct: n <= 1 ? 1 : 1 - (r.rank - 1) / (n - 1), score: r.score,
    top: r.rank <= col.params.topN, contrib: { ...r.contrib } };
}

/** a) Parcela napříč nastaveními: řádky + shrnutí. ref = id referenčního sloupce (posun ▲▼ proti němu). */
export function across(pid, cols, ref) {
  const refCol = cols.find((c) => c.id === ref) || cols[0];
  const rc = refCol ? cell(refCol, pid) : null;
  const rows = cols.map((c) => {
    const x = cell(c, pid);
    const dRank = x && rc && !x.excluded && !rc.excluded ? x.rank - rc.rank : null;   // záporné = lepší než reference
    return { id: c.id, name: c.name, stale: !!c.stale, ...x, dRank, isRef: c === refCol };
  });
  const ok = rows.filter((r) => !r.excluded);
  const reasons = {};
  for (const r of rows) if (r.excluded) reasons[r.reason] = (reasons[r.reason] || 0) + 1;
  const best = ok.length ? ok.reduce((a, b) => (b.rank < a.rank ? b : a)) : null;
  const worst = ok.length ? ok.reduce((a, b) => (b.rank > a.rank ? b : a)) : null;
  const moved = rows.filter((r) => r.dRank != null && !r.isRef).sort((a, b) => Math.abs(b.dRank) - Math.abs(a.dRank))[0] || null;
  return { rows, summary: { total: rows.length, topCount: rows.filter((r) => r.top).length, excluded: rows.length - ok.length, reasons,
    best, worst, moved: moved && moved.dRank !== 0 ? moved : null } };
}

/** Robustnost parcely: podíl nastavení v top-N, rozpětí pořadí, průměrné pořadí a percentil. */
export function robustness(pid, cols) {
  const xs = cols.map((c) => cell(c, pid));
  const ok = xs.filter((x) => x && !x.excluded);
  const ranks = ok.map((x) => x.rank);
  return {
    topShare: cols.length ? xs.filter((x) => x?.top).length / cols.length : 0,
    excluded: xs.length - ok.length,
    rankMin: ranks.length ? Math.min(...ranks) : null, rankMax: ranks.length ? Math.max(...ranks) : null,
    meanRank: ranks.length ? ranks.reduce((s, r) => s + r, 0) / ranks.length : null,
    meanPct: ok.length ? ok.reduce((s, x) => s + x.pct, 0) / ok.length : null,
  };
}

/** b) Matice parcely × nastavení; sort = "mean" (počet vyloučení, pak průměrné pořadí) | "robust" (podíl v top-N) | "letter". */
export function matrix(favs, cols, sort = "mean") {
  const rows = favs.map((f) => ({ ...f, cells: cols.map((c) => cell(c, f.pid)), rob: robustness(f.pid, cols) }));
  const key = {
    mean: (r) => [r.rob.excluded, r.rob.meanRank ?? Infinity, -r.rob.topShare],   // nejdřív kolikrát vyloučena, pak průměr
    robust: (r) => [-r.rob.topShare, r.rob.meanRank ?? Infinity],
    letter: (r) => [r.letter.length, r.letter],
  }[sort] || ((r) => [0]);
  rows.sort((a, b) => { const ka = key(a), kb = key(b); for (let i = 0; i < ka.length; i++) if (ka[i] !== kb[i]) return ka[i] < kb[i] ? -1 : 1; return 0; });
  return rows;
}

/** c) Parcely vedle sebe v jednom nastavení: surové, normalizované hodnoty a příspěvky F1–F5. */
export function sideBySide(pids, col) {
  return pids.map((pid) => {
    const r = col.res.res.get(pid);
    return { pid, excluded: !!r?.excluded, reason: mainReason(r), rank: r && !r.excluded ? r.rank : null, score: r && !r.excluded ? r.score : null,
      raw: r?.raw ? { ...r.raw } : null, norm: r?.norm ? { ...r.norm } : null, contrib: r?.contrib ? { ...r.contrib } : null };
  });
}
/** „Proč je p před q“: rozdíl příspěvků po faktorech (p − q); součet = rozdíl skóre. null, když některá je vyloučená. */
export function why(col, p, q) {
  const a = col.res.res.get(p), b = col.res.res.get(q);
  if (!a || !b || a.excluded || b.excluded) return null;
  const rows = FACTORS.map((f) => ({ f, d: a.contrib[f] - b.contrib[f], nP: a.norm[f], nQ: b.norm[f], w: col.res.weights[f] }));
  return { rows, dScore: a.score - b.score, sum: rows.reduce((s, r) => s + r.d, 0) };
}

/** d) Graf pořadí (bump chart): série pro každou oblíbenou parcelu, bod = pořadí nebo vyloučení (důvod). */
export function bump(favs, cols) {
  return favs.map((f) => ({ pid: f.pid, letter: f.letter,
    points: cols.map((c, i) => { const x = cell(c, f.pid); return { i, rank: x && !x.excluded ? x.rank : null, reason: x?.excluded ? x.reason : null, top: !!x?.top }; }) }));
}

/** CSV matice (export). */
export function matrixCsv(rows, cols, nameOf = (p) => p) {
  const head = ["pismeno", "PARCELA_ID", "nazev", ...cols.map((c) => c.name), "v_topN_podil", "prumerne_poradi", "rozpeti_poradi", "poznamka"];
  const body = rows.map((r) => [r.letter, r.pid, nameOf(r.pid), ...r.cells.map((x) => (!x ? "" : x.excluded ? `x ${x.reason}` : x.rank)),
    r.rob.topShare.toFixed(3), r.rob.meanRank == null ? "" : r.rob.meanRank.toFixed(2),
    r.rob.rankMin == null ? "" : `${r.rob.rankMin}-${r.rob.rankMax}`, r.note || ""]);
  return [head, ...body];
}
