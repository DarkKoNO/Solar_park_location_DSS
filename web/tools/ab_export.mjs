// Export porovnání A → B bez prohlížeče (stejný JSON jako tlačítko „JSON obou nastavení“ v pohledu 7).
// Nastavení = název předvolby z model.json nebo cesta k JSON (export z aplikace: vezme se jeho A / B, nebo čistý objekt parametrů).
// Spuštění z kořene projektu:
//   node web/tools/ab_export.mjs BASE H8b            → outputs/web/ab_BASE_vs_H8b.json
//   node web/tools/ab_export.mjs BASE moje.json B    → B z uloženého exportu
// Pak:  & $PY scripts\06c_obr_ab.py outputs\web\ab_BASE_vs_H8b.json
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { prepare, evaluate } from "../js/model.js";
import * as ST from "../js/stats.js";
import * as DF from "../js/diff.js";

const root = new URL("../../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const model = json("web/data/model.json");
const features = json("web/data/parcely.json").features;
const ctx = prepare(features.map((f) => f.attributes), json("web/data/sousede.json"), model);

function load(arg, side) {
  if (model.presets[arg]) return { name: arg, preset: arg, params: model.presets[arg] };
  const o = JSON.parse(readFileSync(arg, "utf8"));
  if (o.kind === "ihsi2027-ab") return { ...o[side] };
  return { name: arg, preset: "custom", params: o.params ?? o };
}
const [a, b, pick] = process.argv.slice(2);
if (!a || !b) { console.error("použití: node web/tools/ab_export.mjs <A> <B> [A|B]"); process.exit(1); }
const A = load(a, pick || "A"), B = load(b, pick || "B");
A.res = evaluate(ctx, A.params); B.res = evaluate(ctx, B.params);
const D = DF.diff(A.res, B.res, A.params.topN, B.params.topN);
const sum = ST.summary(A.res, B.res, A.params.topN);
const out = DF.exportAB(A, B, D, sum, { data: { source: model.zdroj, area: model.studijniUzemi, parcels: features.length }, lang: "cs", tool: "ab_export.mjs" });
const safe = (s) => String(s).replace(/[^\w.-]+/g, "_").slice(0, 40);
mkdirSync(new URL("outputs/web/", root), { recursive: true });
const file = new URL(`outputs/web/ab_${safe(A.name)}_vs_${safe(B.name)}.json`, root);
writeFileSync(file, JSON.stringify(out, null, 1));
console.log(`${A.name} → ${B.name}: změna stavu ${D.changedState}, ▲${D.added.length} ▼${D.dropped.length}, Jaccard ${sum.jaccard.toFixed(3)}  →  ${decodeURIComponent(file.pathname).slice(1)}`);
