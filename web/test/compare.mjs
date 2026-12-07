// Test: JS model (web/js/model.js) musí pro všech 13 předvoleb (vč. H9) dát stejné výsledky jako Python (04_score.py).
// Porovnává C1–C5, vyloučení, skóre (±0,0001), pořadí a top-10 pro každou parcelu orné půdy/TTP
// a Jaccard / Kendall τ-b proti outputs/tables/05_porovnani.csv.
// Spuštění z kořene projektu:  node web/test/compare.mjs
import { readFileSync } from "node:fs";
import { prepare, evaluate, compare, FACTORS } from "../js/model.js";

const root = new URL("../../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const csv = (p) => {
  const [h, ...rows] = readFileSync(new URL(p, root), "utf8").replace(/^﻿/, "").trim().split(/\r?\n/);
  const H = h.split(";");
  return rows.map((r) => Object.fromEntries(r.split(";").map((v, i) => [H[i], v])));
};

const model = json("web/data/model.json");
const parcely = json("web/data/parcely.json").features.map((f) => f.attributes);
const ctx = prepare(parcely, json("web/data/sousede.json"), model);
const n = (v) => (v === "" ? null : Number(v));

let fail = 0;
const results = {};
for (const [k, preset] of Object.entries(model.presets)) {
  const t0 = performance.now();
  const R = evaluate(ctx, preset);
  const ms = performance.now() - t0;
  results[k] = R;
  let bad = 0;
  const py = csv(`outputs/tables/04_vysledky_${k}.csv`);
  for (const row of py) {
    const r = R.res.get(row.PARCELA_ID);
    const msg = [];
    if (!r) { msg.push("chybí v JS"); }
    else {
      for (const c of ["C1", "C2", "C3", "C4", "C5"]) if (r[c] !== Number(row[c])) msg.push(`${c} js=${r[c]} py=${row[c]}`);
      if (r.excluded !== Number(row.VYLOUCENO)) msg.push(`vyloučeno js=${r.excluded} py=${row.VYLOUCENO}`);
      if (!r.excluded) {
        if (Math.abs(r.score - n(row.SKORE)) > 1.01e-4) msg.push(`skóre js=${r.score} py=${row.SKORE}`);
        if (r.rank !== n(row.PORADI)) msg.push(`pořadí js=${r.rank} py=${row.PORADI}`);
        for (const f of FACTORS) if (Math.abs(r.norm[f] - n(row[`${f}_N`])) > 1.01e-4) msg.push(`${f}_N js=${r.norm[f]} py=${row[`${f}_N`]}`);
      }
    }
    if (msg.length) { bad++; if (bad <= 5) console.log(`  ${k} ${row.PARCELA_ID}: ${msg.join(", ")}`); }
  }
  fail += bad;
  console.log(`${k.padEnd(5)} parcel ${py.length}, vhodných JS ${R.counts.suitable}, neshod ${bad}  (${ms.toFixed(0)} ms)`);
}

console.log("\nporovnání s BASE (JS vs. 05_porovnani.csv):");
const p05 = csv("outputs/tables/05_porovnani.csv");
for (const row of p05) {
  const k = row.KONFIG ?? row.konfigurace ?? Object.values(row)[0];
  if (!results[k] || k === "BASE") continue;
  const c = compare(results.BASE, results[k], 10);
  const jPy = Number(String(row.JACCARD_TOP10 ?? row.jaccard_top10 ?? "").replace(",", "."));
  const tPy = Number(String(row.KENDALL_TAU_B ?? row.kendall_tau_b ?? "").replace(",", "."));
  const ok = Math.abs(c.jaccard - jPy) < 0.006 && Math.abs(c.tau - tPy) < 0.006;
  if (!ok) fail++;
  console.log(`  ${k.padEnd(5)} Jaccard js ${c.jaccard.toFixed(3)} py ${jPy}  τ js ${c.tau.toFixed(3)} py ${tPy}  ${ok ? "OK" : "NESHODA"}`);
}
console.log(fail ? `\nNESHOD: ${fail}` : "\nVŠE SHODNÉ");
process.exit(fail ? 1 : 0);
