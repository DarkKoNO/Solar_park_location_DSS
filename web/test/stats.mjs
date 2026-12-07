// Test: statistiky pohledu 6 (web/js/stats.js) musí pro všech 13 předvoleb dát stejná čísla jako Python
// (scripts/05_compare.py → outputs/tables/05_porovnani.csv): vhodných, společných, Jaccard, τ-b, ρ, vypadlo,
// vyloučeno z top-10 BASE, max. posun top-10 BASE. Navíc kontroly histogramu, rankShifts a weightSensitivity.
// Spuštění z kořene projektu:  node web/test/stats.mjs
import { readFileSync } from "node:fs";
import { prepare, evaluate } from "../js/model.js";
import * as ST from "../js/stats.js";

const root = new URL("../../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const csv = (p) => {
  const [h, ...rows] = readFileSync(new URL(p, root), "utf8").replace(/^﻿/, "").trim().split(/\r?\n/);
  const H = h.split(";");
  return rows.map((r) => Object.fromEntries(r.split(";").map((v, i) => [H[i], v])));
};
const model = json("web/data/model.json");
const ctx = prepare(json("web/data/parcely.json").features.map((f) => f.attributes), json("web/data/sousede.json"), model);
const R = Object.fromEntries(Object.entries(model.presets).map(([k, p]) => [k, evaluate(ctx, p)]));

let fail = 0;
const near = (a, b, tol = 0.0006) => (a == null || Number.isNaN(a) ? b === "" : Math.abs(a - Number(b)) <= tol);
for (const row of csv("outputs/tables/05_porovnani.csv")) {
  const k = row.KONFIG;
  const s = ST.summary(R.BASE, R[k], 10);
  const checks = [
    ["vhodnych", s.suitableB === Number(row.vhodnych_parcel)],
    ["spolecnych", s.common === Number(row.spolecnych_vhodnych)],
    ["jaccard", near(s.jaccard, row.jaccard_top10)],
    ["tau", near(s.tau, row.kendall_tau_b)],
    ["rho", near(s.rho, row.spearman_rho)],
    ["vypadlo", s.dropped.length === Number(row.top10_vypadlo)],
    ["vylouceno", s.topExcluded === Number(row.top10_BASE_vylouceno)],
    ["max_posun", s.maxShiftTop === (row.max_posun_top10_BASE === "" ? null : Number(row.max_posun_top10_BASE))],
  ];
  const bad = checks.filter(([, ok]) => !ok).map(([n]) => n);
  if (bad.length) fail++;
  console.log(`${k.padEnd(5)} J ${s.jaccard.toFixed(3)} τ ${s.tau.toFixed(3)} ρ ${s.rho.toFixed(3)} posun ${s.maxShiftTop}  ${bad.length ? "NESHODA: " + bad.join(", ") : "OK"}`);
}

// vnitřní kontroly
const scores = R.BASE.ranking.map((p) => R.BASE.res.get(p).score);
const h = ST.histogram(scores, 0, 1, 20);
if (h.reduce((s, b) => s + b.n, 0) !== scores.length) { fail++; console.log("histogram: součet košů ≠ počet parcel"); }
const sh = ST.rankShifts(R.BASE, R.BASE);
if (sh.maxAbs !== 0 || sh.unchanged !== R.BASE.counts.suitable) { fail++; console.log("rankShifts BASE×BASE ≠ 0"); }
const m = ST.presetMatrix(R, 10);
if (m.rows.length < 10 || m.rows[0].cells[0].rank !== 1) { fail++; console.log("presetMatrix: první řádek není 1. parcela BASE"); }
const t0 = performance.now();
const ws = ST.weightSensitivity(ctx, model.presets.BASE, evaluate, R.BASE, 0.1);
if (ws.length !== 10 || ws.some((w) => !w.skip && !(w.jaccard >= 0 && w.jaccard <= 1))) { fail++; console.log("weightSensitivity: chybný výstup"); }
console.log(`citlivost na váhy: 10 přepočtů za ${(performance.now() - t0).toFixed(0)} ms; matice předvoleb ${m.rows.length} parcel × ${m.names.length}`);
if (Math.abs(ST.spearman([1, 2, 3, 4], [1, 2, 3, 4]) - 1) > 1e-12 || Math.abs(ST.spearman([1, 2, 3], [3, 2, 1]) + 1) > 1e-12) { fail++; console.log("spearman: základní případy"); }

console.log(fail ? `\nNESHOD: ${fail}` : "\nVŠE SHODNÉ");
process.exit(fail ? 1 : 0);
