// Test: porovnání parcel (web/js/parcels.js) – oblíbené = top-10 BASE, sloupce = všech 13 předvoleb.
// Kontroly: buňky souhlasí s výsledky modelu, robustnost (podíl v top-N, rozpětí) a shrnutí parcely jsou konzistentní,
// matice je seřazená, „proč je A před B“ sčítá na rozdíl skóre, bump chart má bod pro každé nastavení.
// Spuštění z kořene projektu:  node web/test/parcels.mjs
import { readFileSync } from "node:fs";
import { prepare, evaluate } from "../js/model.js";
import * as PC from "../js/parcels.js";
import * as WS from "../js/workspace.js";

const root = new URL("../../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const model = json("web/data/model.json");
const ctx = prepare(json("web/data/parcely.json").features.map((f) => f.attributes), json("web/data/sousede.json"), model);
const cols = Object.entries(model.presets).map(([k, p]) => ({ id: k, name: k, params: p, res: evaluate(ctx, p) }));
const base = cols[0];

let fail = 0;
const check = (name, ok) => { console.log(`${ok ? "OK      " : "NESHODA "} ${name}`); if (!ok) fail++; };
const favs = WS.addManyFav([], base.res.ranking.slice(0, 10)).favs;
favs.push({ pid: [...base.res.res.keys()].find((p) => base.res.res.get(p).excluded), letter: "Z", note: "" });   // jedna vyloučená

let cellsOk = true;
for (const c of cols) for (const f of favs) {
  const x = PC.cell(c, f.pid), r = c.res.res.get(f.pid);
  if (x.excluded !== !!r.excluded) cellsOk = false;
  if (!x.excluded && (x.rank !== r.rank || x.score !== r.score || x.top !== (r.rank <= c.params.topN))) cellsOk = false;
  if (x.excluded && !x.reason) cellsOk = false;
}
check("buňky = výsledky modelu (stav, pořadí, skóre, top-N, důvod)", cellsOk);

const a = PC.across(favs[0].pid, cols, "BASE");
check("parcela napříč: řádek pro každé nastavení", a.rows.length === cols.length && a.rows.find((r) => r.id === "BASE").dRank === 0);
check("shrnutí: počet v top-N a vyloučení", a.summary.topCount === a.rows.filter((r) => r.top).length && a.summary.excluded === a.rows.filter((r) => r.excluded).length);
check("shrnutí: nejlepší ≤ nejhorší pořadí", !a.summary.best || a.summary.best.rank <= a.summary.worst.rank);

const rob = PC.robustness(favs[0].pid, cols);
check("robustnost: podíl v top-N", Math.abs(rob.topShare - a.summary.topCount / cols.length) < 1e-12);
const M = PC.matrix(favs, cols, "mean");
const means = M.map((r) => r.rob.meanRank ?? Infinity);
check("matice seřazená podle průměrného pořadí", means.every((m, i) => i === 0 || means[i - 1] <= m));
check("parcela vyloučená skoro všude je v matici poslední", M[M.length - 1].letter === "Z" && M[M.length - 1].rob.excluded >= cols.length - 1);
const MR = PC.matrix(favs, cols, "robust");
check("řazení podle robustnosti", MR.every((r, i) => i === 0 || MR[i - 1].rob.topShare >= r.rob.topShare));

const w = PC.why(base, base.res.ranking[0], base.res.ranking[1]);
check("proč je 1. před 2.: rozdíl příspěvků sčítá na rozdíl skóre", Math.abs(w.sum - w.dScore) < 2e-4 && w.dScore >= 0);
check("proč: s vyloučenou parcelou není rozklad", PC.why(base, favs[0].pid, favs[10].pid) === null);

const sbs = PC.sideBySide(favs.slice(0, 3).map((f) => f.pid), base);
check("vedle sebe: hodnoty F1–F5", sbs.every((s) => s.raw && s.norm && Object.keys(s.contrib).length === 5));
const B = PC.bump(favs, cols);
check("graf pořadí: bod pro každé nastavení, vyloučení s důvodem", B.every((s) => s.points.length === cols.length && s.points.every((p) => (p.rank === null) === (p.reason !== null))));
const csv = PC.matrixCsv(M, cols);
check("CSV matice", csv.length === favs.length + 1 && csv[0].length === cols.length + 7);

// tabulka robustnosti (informativně)
for (const r of M) console.log(`  ${r.letter.padEnd(2)} ${r.pid.padEnd(12)} top ${(r.rob.topShare * 100).toFixed(0).padStart(3)} %  pořadí ${r.rob.rankMin ?? "–"}–${r.rob.rankMax ?? "–"}  ${r.cells.map((x) => (x.excluded ? "×" + x.reason : x.rank)).join(" ")}`);
console.log(fail ? `\nNESHOD: ${fail}` : "\nVŠE SHODNÉ");
process.exit(fail ? 1 : 0);
