// Test: data ze služby (config.js serviceUrl, načtená stejným kódem jako v aplikaci – js/data.js) musí dát
// stejný výpočet jako lokální kopie web/data/. Porovná atributy parcel, sousednost a pro všech 13 předvoleb
// vyloučení, skóre, pořadí a top-N. Navíc H9 s nižší min. plochou (živá změna v aplikaci).
// Spuštění z kořene projektu (potřebuje síť):  node web/test/service.mjs
import { readFileSync } from "node:fs";
import { CONFIG } from "../js/config.js";
import { loadLocal, loadService } from "../js/data.js";
import { prepare, evaluate, clone } from "../js/model.js";

const web = new URL("../", import.meta.url);
const get = async (u) => {
  if (/^https?:/.test(u)) { const r = await fetch(u); if (!r.ok) throw new Error(`${u}: ${r.status}`); return r.json(); }
  return JSON.parse(readFileSync(new URL(u, web), "utf8"));
};

if (!CONFIG.serviceUrl) { console.log("config.js: serviceUrl není nastavené"); process.exit(1); }
const t0 = performance.now();
const S = await loadService(CONFIG.serviceUrl, CONFIG, get);
console.log(`služba načtena za ${((performance.now() - t0) / 1000).toFixed(1)} s: ${S.features.length} parcel, ${S.pairs.length} párů, vrstvy: ${Object.keys(S.ctxLayers).join(", ")}`);
const L = await loadLocal(CONFIG, get);

let fail = 0;
const la = new Map(L.features.map((f) => [f.attributes.PARCELA_ID, f.attributes]));
const sa = new Map(S.features.map((f) => [f.attributes.PARCELA_ID, f.attributes]));
if (la.size !== sa.size || [...la.keys()].some((k) => !sa.has(k))) { console.log("ROZDÍL: jiná sada parcel"); fail++; }
const diffF = {};
for (const [id, a] of la) {
  const b = sa.get(id) || {};
  for (const [k, v] of Object.entries(a)) {
    const w = b[k];
    const same = typeof v === "number" && typeof w === "number" ? Math.abs(v - w) <= 1e-6 * Math.max(1, Math.abs(v)) : v === w;
    if (!same) (diffF[k] ??= []).push(id);
  }
}
for (const [k, ids] of Object.entries(diffF)) console.log(`pole ${k}: ${ids.length} parcel se liší (např. ${ids[0]}: lokálně ${la.get(ids[0])[k]}, služba ${sa.get(ids[0])[k]})`);
fail += Object.keys(diffF).length;
const key = ([a, b]) => [a, b].sort().join("|");
const lp = new Set(L.pairs.map(key)), sp = new Set(S.pairs.map(key));
if (lp.size !== sp.size || [...lp].some((k) => !sp.has(k))) { console.log(`ROZDÍL sousednosti: lokálně ${lp.size}, služba ${sp.size}`); fail++; }

const model = L.model;
const cl = prepare(L.features.map((f) => f.attributes), L.pairs, model);
const cs = prepare(S.features.map((f) => f.attributes), S.pairs, model);
const cmp = (name, p) => {
  const A = evaluate(cl, p), B = evaluate(cs, p);
  const ra = A.res, rb = B.res;
  let bad = 0;
  for (const [id, r] of ra) {
    const s = rb.get(id);
    if (!s || r.excluded !== s.excluded || r.rank !== s.rank || r.top !== s.top || Math.abs((r.score ?? 0) - (s.score ?? 0)) > 1e-4) bad++;
  }
  console.log(`  ${name.padEnd(14)} vhodných ${String(A.counts.suitable).padStart(4)} / ${String(B.counts.suitable).padStart(4)}  ${bad ? `ROZDÍL u ${bad} parcel` : "OK"}`);
  return bad;
};
console.log("předvolby (lokálně / služba):");
for (const [k, p] of Object.entries(model.presets)) fail += cmp(k, p) ? 1 : 0;
const h9 = clone(model.presets.H9);
const live = [];
for (const ha of [0.5, 0.25]) { const p = clone(h9); p.area.minHa = ha; live.push(cmp(`H9 min ${ha} ha`, p)); }
if (live.some(Boolean)) fail++, console.log("  → H9 při živé změně min. plochy: ve službě chybí H9_F*_N u parcel mimo vhodné (09_arcgis_mapy.py přepisuje vstupy výsledky konfigurace H9)");
console.log(fail ? `\nROZDÍLY: ${fail}` : "\nVŠE SHODNÉ");
process.exit(fail ? 1 : 0);
