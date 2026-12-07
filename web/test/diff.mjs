// Test: mapa rozdílů A → B (web/js/diff.js) pro BASE proti všem předvolbám a obráceně.
// Kontroly: tabulka přechodů sčítá na počet parcel a souhlasí s počty vhodných/top-N, přibyla/vypadla = stats.summary,
// kategorie odpovídají stavům, rozklad Δskóre po faktorech sčítá na rozdíl skóre, obrácené porovnání je zrcadlové.
// Spuštění z kořene projektu:  node web/test/diff.mjs
import { readFileSync } from "node:fs";
import { prepare, evaluate } from "../js/model.js";
import * as ST from "../js/stats.js";
import * as DF from "../js/diff.js";

const root = new URL("../../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const model = json("web/data/model.json");
const ctx = prepare(json("web/data/parcely.json").features.map((f) => f.attributes), json("web/data/sousede.json"), model);
const R = Object.fromEntries(Object.entries(model.presets).map(([k, p]) => [k, evaluate(ctx, p)]));
const N = ctx.parcels.length;

let fail = 0;
const check = (name, ok, info = "") => { if (!ok) { fail++; console.log(`  NESHODA ${name} ${info}`); } return ok; };
const sameSet = (a, b) => a.length === b.length && a.every((x) => b.includes(x));
const MIRROR = { NS: "NX", NX: "NS", XX: "XX", EQ: "EQ", U1: "D1", U2: "D2", U3: "D3", D1: "U1", D2: "U2", D3: "U3" };

for (const k of Object.keys(model.presets)) {
  const A = R.BASE, B = R[k], tA = model.presets.BASE.topN, tB = model.presets[k].topN;
  const D = DF.diff(A, B, tA, tB);
  const M = D.matrix;
  const sum = (o) => Object.values(o).reduce((s, v) => s + v, 0);
  const before = fail;
  check("součet matice", DF.STATES.reduce((s, a) => s + sum(M[a]), 0) === N);
  check("součet kategorií", sum(D.counts) === N);
  check("top-N A", sum(M.top) === Math.min(tA, A.counts.suitable));
  check("top-N B", M.top.top + M.suit.top + M.excl.top === Math.min(tB, B.counts.suitable));
  check("vhodné A", sum(M.top) + sum(M.suit) === A.counts.suitable);
  check("vhodné B", M.top.top + M.suit.top + M.excl.top + M.top.suit + M.suit.suit + M.excl.suit === B.counts.suitable);
  check("NX", D.counts.NX === M.top.excl + M.suit.excl);
  check("NS", D.counts.NS === M.excl.top + M.excl.suit);
  check("XX", D.counts.XX === M.excl.excl);
  if (tA === tB) {
    const s = ST.summary(A, B, tA);
    check("přibyla", sameSet(D.added, s.added), `${D.added} vs ${s.added}`);
    check("vypadla", sameSet(D.dropped, s.dropped));
  }
  let decompOk = true, catOk = true, n = 0;
  for (const r of D.rows.values()) {
    if (r.sA !== "excl" && r.sB !== "excl") {
      const dc = DF.decompose(A, B, r.pid);
      if (Math.abs(dc.sum - dc.dScore) > 2e-4) decompOk = false;            // skóre zaokrouhleno na 4 místa
      if (dc.rows.some((x) => Math.abs(x.dW + x.dN - x.d) > 1e-9)) decompOk = false;
      n++;
    } else if (DF.decompose(A, B, r.pid) !== null) decompOk = false;
    const exp = r.sA === "excl" ? (r.sB === "excl" ? "XX" : "NS") : r.sB === "excl" ? "NX" : null;
    if (exp && r.cat !== exp) catOk = false;
    if (!exp && !/^(EQ|U[123]|D[123])$/.test(r.cat)) catOk = false;
    if (r.sB === "excl" && r.sA !== "excl" && !r.rules.length && !B.res.get(r.pid).reasons.some((x) => x.rule === "DATA")) catOk = false;
  }
  check("rozklad Δskóre", decompOk);
  check("kategorie", catOk);
  // zrcadlo B → A
  const Dr = DF.diff(B, A, tB, tA);
  let mirror = true;
  for (const [pid, r] of D.rows) if (Dr.rows.get(pid).cat !== MIRROR[r.cat]) mirror = false;
  check("zrcadlo", mirror);
  check("zrcadlo přibyla/vypadla", sameSet(Dr.added, D.dropped) && sameSet(Dr.dropped, D.added));
  console.log(`${k.padEnd(5)} změna stavu ${String(D.changedState).padStart(4)}  NX ${String(D.counts.NX).padStart(4)}  NS ${String(D.counts.NS).padStart(4)}  ▲${D.added.length} ▼${D.dropped.length}  společných ${n}  ${fail === before ? "OK" : "CHYBA"}`);
}

// BASE proti sobě: vše beze změny
const D0 = DF.diff(R.BASE, R.BASE, 10);
check("BASE=BASE", D0.changedState === 0 && D0.counts.EQ === R.BASE.counts.suitable && D0.added.length === 0);
check("shiftCat", DF.shiftCat(0.05) === "EQ" && DF.shiftCat(0.06) === "U1" && DF.shiftCat(-0.2) === "D2" && DF.shiftCat(0.5) === "U3");

console.log(fail ? `\n${fail} NESHOD` : "\nVŠE SHODNÉ");
process.exit(fail ? 1 : 0);
