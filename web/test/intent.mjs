// Test: kontrola záměru (web/js/intent.js) pro všech 13 předvoleb – stavy požadavků a texty (en, cs, odborně i laicky).
// Hlídá hlavní případy z článku: BASE bez porušení, H5 (parcela s 72 % kvalitní půdy v top-10),
// H9 (parcela s 57 % kvalitní půdy mimo top-10), H3b (připojení měřené k silnici), H8a/H8b (chráněná území).
// Spuštění z kořene projektu:  node web/test/intent.mjs   (s --print vypíše všechny texty)
import { readFileSync } from "node:fs";
import { prepare, evaluate } from "../js/model.js";
import { intentTests } from "../js/intent.js";
import { T, setLang, fmt } from "../js/i18n.js";
import { intentChecks } from "../js/lay.js";

const root = new URL("../../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const model = json("web/data/model.json");
const P = json("web/data/parcely.json").features.map((f) => f.attributes);
const ctx = prepare(P, json("web/data/sousede.json"), model);
const print = process.argv.includes("--print");

const expect = {   // req → stav
  BASE: { grid: "unk", prot: "ok", soil: "ok", size: "ok" },
  H5: { soil: "bad" },
  H9: { soil: "bad" },
  H3b: { grid: "bad" },
  H8a: { prot: "bad" },
  H8b: { prot: "bad" },
  H6: { size: "bad" },
};
let fail = 0;
for (const [k, p] of Object.entries(model.presets)) {
  const R = evaluate(ctx, p);
  const all = R.ranking.map((pid) => ctx.byId.get(pid));
  const top = all.slice(0, p.topN), rest = all.slice(p.topN);
  const tests = intentTests(p, top, rest);
  const st = Object.fromEntries(tests.map((r) => [r.req, r.state]));
  for (const [req, s] of Object.entries(expect[k] || {})) {
    if (st[req] !== s) { fail++; console.log(`CHYBA ${k} ${req}: ${st[req]}, čekáno ${s}`); }
  }
  if (k === "H5" && tests.find((r) => r.req === "soil").top !== 1) { fail++; console.log("CHYBA H5: kvalitní půda v top-10 ≠ 1"); }
  if (k === "H9") { const s = tests.find((r) => r.req === "soil"); if (s.top !== 0 || s.rest !== 1) { fail++; console.log("CHYBA H9: čekána 1 parcela mimo top-10"); } }
  console.log(k.padEnd(5), tests.map((r) => `${r.req}:${r.state}${r.top || r.rest ? ` ${r.top}/${r.rest}` : ""}${r.unkTop || r.unkRest ? ` ?${r.unkTop}/${r.unkRest}` : ""}`).join("  "));
  for (const l of ["en", "cs"]) {
    setLang(l);
    const lay = intentChecks(p, top, rest);
    const exp = tests.map((r) => r.req === "grid" ? T("checks.grid", fmt(r.dist, 0), r.proxy ? T(`gridOpts.${r.proxy}`) : null)
      : `${T(`checks.label.${r.req}`)}: ${r.state === "ok" ? T("checks.ok") : r.state === "bad" ? T("checks.bad", T("checks.cnt", r.top, r.rest, p.topN)) : T("checks.unk", T("checks.cnt", r.unkTop, r.unkRest, p.topN))}`);
    for (const t of [...lay.map((x) => x[1]), ...exp]) if (typeof t !== "string" || /undefined|NaN|checks\.|lay\./.test(t)) { fail++; console.log(`CHYBA text ${k} ${l}: ${t}`); }
    if (print) { console.log(`  [${l}]`); exp.forEach((t) => console.log("   ", t)); lay.forEach(([c, t]) => console.log("    lay", c, t)); }
  }
}
console.log(fail ? `\n${fail} CHYB` : "\nVŠE V POŘÁDKU");
process.exit(fail ? 1 : 0);
