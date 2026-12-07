// lay.js – laické věty pro pohledy 4 a 5 (a laickou vrstvu pohledu 6): pravidla, karta parcely, změny oproti
// výchozímu výpočtu, kontrola záměru. Bez kódů a statistik; čísla jen tam, kde je člověk potřebuje (hranice, počty).
// Čisté funkce nad výsledkem modelu; texty v i18n.js (klíče „lay.*“).
import { T, pct, fmt } from "./i18n.js";
import { FACTORS } from "./model.js";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const classesText = (cls) => T("lay.classes", cls);

/** Seznam vyřazovacích pravidel větami (změněná oproti výchozímu výpočtu označená). */
export function rules(p, B, counts) {
  if (p.method === "raster") return [{ chg: true, text: T("lay.rule.raster", p.area.minHa) }];
  return [
    { chg: !same(p.soil, B.soil), text: p.soil.mode === "exclude" ? T("lay.rule.C2", classesText(p.soil.classes), pct(p.soil.threshold), counts.C2) : T("lay.rule.C2pen") },
    { chg: !same(p.protected, B.protected), text: T("lay.rule.C3", T(`lay.prot.${p.protected.variant}`), p.protected.thresholdPct, counts.C3) },
    { chg: !same(p.terrain, B.terrain), text: T("lay.rule.C4", p.terrain.source, pct(p.terrain.threshold), counts.C4) },
    { chg: !same(p.area, B.area), text: T("lay.rule.C5", p.area.minHa, p.area.mode === "group", counts.C5) },
  ];
}

/** Laický název faktoru; F1 podle toho, k čemu se „připojení“ skutečně měří (náhrada silnicí je vidět).
 *  form = "acc" (do vět: „body za …“) nebo "nom" (popisky). */
export function factorName(f, p, form = "nom") {
  if (f === "F1" && p.grid !== "ZABAGED_OSM") return T(`lay.f1.${p.grid}`);
  return T(form === "acc" ? `lay.f.${f}` : `lay.fn.${f}`);
}

/** Jak se hodnotí zbylé parcely – jedna věta s vahami slovy. */
export function scoring(p, weights) {
  const w = FACTORS.filter((f) => weights[f] > 0).sort((a, b) => weights[b] - weights[a]);
  const equal = w.every((f) => Math.abs(weights[f] - weights[w[0]]) < 1e-9);
  return equal ? T("lay.scoreEqual", w.map((f) => factorName(f, p, "acc")))
    : T("lay.scoreWeighted", w.map((f) => `${factorName(f, p, "acc")} ${Math.round(weights[f] * 100)} %`));
}

/** Jak se hodnotí zbylé parcely – řádek pro každý faktor: co se měří, odkud, jak se z hodnoty stanou body, váha.
 *  res = výsledek modelu (rozsah hodnot mezi vhodnými parcelami pro min-max). Vrací [{ f, chg, name, w, text }]. */
export function factorLines(p, B, res) {
  if (p.method === "raster") return [];
  const suit = [...res.res.values()].filter((r) => !r.excluded && r.raw);
  const range = (f) => {
    let lo = Infinity, hi = -Infinity;
    for (const r of suit) { const v = r.raw[f]; if (v == null) continue; if (v < lo) lo = v; if (v > hi) hi = v; }
    return [lo, hi];
  };
  const m = (v) => `${fmt(v, 0)} m`, pts = (v) => fmt(v, 2);
  const dist = (f) => ["F1", "F2", "F5"].includes(f);
  const normChg = p.normalization !== B.normalization || !same(p.fuzzy, B.fuzzy);
  return FACTORS.map((f) => {
    const w = res.weights[f];
    let what, chg = Math.abs((p.weights[f] ?? 0) - (B.weights[f] ?? 0)) > 1e-9;
    if (f === "F1") { what = T(`lay.fx.F1.${p.grid}`); chg ||= p.grid !== B.grid; }
    else if (f === "F3") { what = T("lay.fx.F3", p.terrain.source); chg ||= p.terrain.source !== B.terrain.source || !same(p.terrain.f3Scores, B.terrain.f3Scores); }
    else if (f === "F4") { what = T("lay.fx.F4", p.soil.scores, p.soil.mode !== "exclude"); chg ||= !same(p.soil.scores, B.soil.scores) || p.soil.mode !== B.soil.mode; }
    else what = T(`lay.fx.${f}`);
    if (dist(f)) { what += " " + T(`lay.fx.from.${p.measure}`); chg ||= p.measure !== B.measure; }
    let how;
    const hiBetter = f === "F3" || f === "F4" || f === "F5";
    if (dist(f) && p.normalization === "fuzzy" && p.fuzzy[f]) {
      const [a1, a0] = p.fuzzy[f];
      how = T(a1 < a0 ? "lay.fx.fuzzyLow" : "lay.fx.fuzzyHigh", m(a1), m(a0)); chg ||= normChg;
    } else {
      const [lo, hi] = range(f);
      if (!Number.isFinite(lo)) how = "";
      else if (!dist(f)) how = T("lay.fx.minmaxPts", pts(lo), pts(hi));
      else how = T(hiBetter ? "lay.fx.minmaxHigh" : "lay.fx.minmaxLow", m(lo), m(hi));
      if (dist(f)) chg ||= normChg;
    }
    return { f, chg, w, name: factorName(f, p, "nom"), text: w > 0 ? `${what}. ${how}` : T("lay.fx.off") };
  });
}

/** Karta parcely větami: { status, reasons[], bars[], strengths } */
export function card(r, nSuitable, p) {
  const out = { reasons: [], bars: [], strengths: "" };
  if (r.excluded) {
    out.status = T("lay.card.excluded");
    out.reasons = r.reasons.map((x) => T(`lay.reason.${x.rule}`, x));
    return out;
  }
  out.status = T("lay.card.suitable", r.rank, nSuitable, !!r.top);
  const ws = Object.values(r.contrib).reduce((s, v) => Math.max(s, v), 0) || 1;
  out.bars = FACTORS.map((f) => ({ f, w: r.contrib[f] / ws }));
  const ranked = FACTORS.filter((f) => r.contrib[f] > 0 || r.norm[f] > 0).sort((a, b) => r.contrib[b] - r.contrib[a]);
  if (ranked.length >= 2) out.strengths = T("lay.card.strengths", factorName(ranked[0], p, "acc"), factorName(ranked[1], p, "acc"));
  const weak = FACTORS.filter((f) => r.norm[f] !== undefined).sort((a, b) => r.norm[a] - r.norm[b])[0];
  if (weak && r.norm[weak] < 0.35) out.strengths += " " + T("lay.card.weak", factorName(weak, p, "acc"));
  return out;
}

/** Které parametry se liší od výchozího výpočtu (laické názvy). */
export function changedParams(p, B) {
  if (p.method === "raster") return [T("lay.chg.raster")];
  const out = [];
  if (p.grid !== B.grid) out.push(T("lay.chg.grid", T(`lay.opts.grid.${p.grid}`)));
  if (p.measure !== B.measure) out.push(T("lay.chg.measure", T(`lay.opts.measure.${p.measure}`)));
  if (!same(p.terrain, B.terrain)) out.push(T("lay.chg.terrain"));
  if (!same(p.soil, B.soil)) out.push(T("lay.chg.soil"));
  if (!same(p.protected, B.protected)) out.push(T("lay.chg.protected"));
  if (!same(p.area, B.area)) out.push(T("lay.chg.area"));
  if (p.normalization !== B.normalization || !same(p.fuzzy, B.fuzzy)) out.push(T("lay.chg.norm"));
  if (!same(p.weights, B.weights)) out.push(T("lay.chg.weights"));
  if (p.topN !== B.topN) out.push(T("lay.chg.topN", p.topN));
  return out;
}

/** Změny oproti výchozímu výpočtu větami. */
export function changes(cmp, p, B, res, base, nameOf) {
  const chg = changedParams(p, B);
  if (!chg.length) return { lines: [T("lay.chg.none")], added: [], dropped: [] };
  const n = p.topN, kept = n - cmp.added.length;
  const lines = [T("lay.chg.because", chg)];
  lines.push(cmp.added.length ? T("lay.chg.stayed", kept, n) : T("lay.chg.allStayed", n));
  const dSuit = res.counts.suitable - base.counts.suitable;
  if (dSuit) lines.push(T("lay.chg.suitable", dSuit));
  const dropped = cmp.dropped.map((pid) => {
    const r = res.res.get(pid);
    return { pid, name: nameOf(pid), why: r.excluded ? T("lay.chg.droppedExcl", r.reasons.map((x) => T(`lay.short.${x.rule}`)).join(", ")) : T("lay.chg.droppedRank", r.rank) };
  });
  return { lines, added: cmp.added, dropped };
}

/** Kontrola záměru větami (stejné testy jako odborná verze). */
export function intentChecks(params, top) {
  const items = [];
  const mv = ["ZABAGED_OSM", "OSM"].includes(params.grid);
  items.push(mv ? ["ok", T("lay.chk.grid.ok")] : ["bad", T("lay.chk.grid.bad", T(`lay.opts.grid.${params.grid}`))]);
  const nProt = top.filter((a) => (a.C3_PCT_VSE ?? 0) > 0).length;
  items.push(nProt ? ["bad", T("lay.chk.prot.bad", nProt)] : ["ok", T("lay.chk.prot.ok")]);
  const nSoil = top.filter((a) => (a.PODIL_TR_I_II ?? 0) >= 0.5).length;
  items.push(nSoil ? ["bad", T("lay.chk.soil.bad", nSoil)] : ["ok", T("lay.chk.soil.ok")]);
  const nTer = top.filter((a) => (a.PODIL_C4_VYL ?? 0) >= 0.5 || (a.PODIL_C4_VYL_DEM ?? 0) >= 0.5).length;
  items.push(nTer ? ["bad", T("lay.chk.terrain.bad", nTer)] : ["ok", T("lay.chk.terrain.ok")]);
  const nSmall = top.filter((a) => (a.VYMERA_M2 ?? 0) < 1e4).length;
  items.push(nSmall ? ["bad", T("lay.chk.size.bad", nSmall)] : ["ok", T("lay.chk.size.ok")]);
  return items;
}

export { fmt };
