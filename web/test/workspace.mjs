// Test: uložená nastavení (web/js/workspace.js) – ukládání bez duplicit, předvolby, export → import (přidat / nahradit),
// popis rozdílů a reprodukovatelnost: nastavení po exportu a importu dá přesně stejný výsledek modelu.
// Spuštění z kořene projektu:  node web/test/workspace.mjs
import { readFileSync } from "node:fs";
import { prepare, evaluate } from "../js/model.js";
import * as WS from "../js/workspace.js";
import { setLang } from "../js/i18n.js";

const root = new URL("../../", import.meta.url);
const json = (p) => JSON.parse(readFileSync(new URL(p, root), "utf8"));
const model = json("web/data/model.json");
const ctx = prepare(json("web/data/parcely.json").features.map((f) => f.attributes), json("web/data/sousede.json"), model);
const data = { source: model.zdroj, area: model.studijniUzemi, parcels: ctx.parcels.length };

let fail = 0;
const check = (name, ok) => { console.log(`${ok ? "OK      " : "NESHODA "} ${name}`); if (!ok) fail++; };
const mem = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)) }; };
setLang("cs");

// vlastní nastavení: H3b + váha F1 0,4
const p1 = JSON.parse(JSON.stringify(model.presets.H3b));
p1.weights.F1 = 0.4;
let list = [];
let r = WS.add(list, WS.makeEntry(WS.suggestName(p1, model.presets), p1, data));
list = r.list;
check("návrh názvu z rozdílů proti BASE", r.entry.name.includes("F1") && r.entry.name.includes("0,40"));
r = WS.add(list, WS.makeEntry("jiný název", JSON.parse(JSON.stringify(p1)), data));
check("stejné nastavení se neuloží dvakrát", r.duplicate && r.list.length === 1);
const reordered = JSON.parse(JSON.stringify({ ...p1, weights: { F5: 0.2, F4: 0.2, F3: 0.2, F2: 0.2, F1: 0.4 } }));
check("shoda nezávisle na pořadí klíčů", WS.sameParams(p1, reordered));

const pr = WS.addPresets(list, model.presets, data);
list = pr.list;
check(`přidány všechny předvolby (${pr.added})`, pr.added === Object.keys(model.presets).length && list.length === 1 + pr.added);
check("předvolby podruhé nepřibudou", WS.addPresets(list, model.presets, data).added === 0);
check("návrh názvu u předvolby = její kód", WS.suggestName(model.presets.H6, model.presets) === "H6");
check("popis rozdílů BASE je prázdný", WS.describeDiff(model.presets.BASE, model.presets.BASE).length === 0);
check("popis rozdílů H5 zmiňuje C2", WS.describeDiff(model.presets.H5, model.presets.BASE).some((t) => t.startsWith("C2")));

list = WS.rename(list, list[0].id, "Silnice, vyšší váha");
list = WS.move(list, list[0].id, +1);
check("přejmenovat a posunout", list[1].name === "Silnice, vyšší váha");

// localStorage
const st = mem();
WS.save(st, list);
check("uložení a načtení z úložiště", WS.load(st).length === list.length);

// export → JSON text → import
const file = JSON.parse(JSON.stringify(WS.exportFile(list, data)));
const imp1 = WS.importFile(file, [], "merge");
check("import do prázdného seznamu", imp1.added === list.length && imp1.skipped === 0);
const imp2 = WS.importFile(file, list, "merge");
check("import duplicit se přeskočí", imp2.added === 0 && imp2.skipped === list.length);
const imp3 = WS.importFile(file, [list[0]], "replace");
check("import s nahrazením", imp3.list.length === list.length);
let bad = false;
try { WS.importFile({ kind: "něco jiného" }, list); } catch { bad = true; }
check("cizí soubor se odmítne", bad);

// reprodukovatelnost: stejný výsledek z importovaného nastavení
const back = imp1.list.find((e) => e.name === "Silnice, vyšší váha");
const A = evaluate(ctx, p1), B = evaluate(ctx, back.params);
check("importované nastavení dá stejné pořadí top-10", A.ranking.slice(0, 10).join() === B.ranking.slice(0, 10).join() && A.counts.suitable === B.counts.suitable);
check("upozornění na změnu dat", WS.dataChanged({ data: { ...data, parcels: 1 } }, data) && !WS.dataChanged(back, data));

// oblíbené parcely (etapa 3)
check("písmena A…Z, AA", WS.letterOf(0) === "A" && WS.letterOf(25) === "Z" && WS.letterOf(26) === "AA" && WS.letterOf(27) === "AB");
const R0 = evaluate(ctx, model.presets.BASE);
let fav = [];
fav = WS.addFav(fav, R0.ranking[0]); fav = WS.addFav(fav, R0.ranking[1]); fav = WS.addFav(fav, R0.ranking[0]);
check("oblíbené bez duplicit, písmena A, B", fav.length === 2 && fav[0].letter === "A" && fav[1].letter === "B");
fav = WS.removeFav(fav, R0.ranking[0]);
fav = WS.addFav(fav, R0.ranking[2]);
check("uvolněné písmeno se použije znovu, ostatní se nemění", fav.find((f) => f.pid === R0.ranking[1]).letter === "B" && fav.find((f) => f.pid === R0.ranking[2]).letter === "A");
const many = WS.addManyFav(fav, R0.ranking.slice(0, 10));
check("hromadné přidání top-10", many.favs.length === 10 && many.added === 8);
const note = WS.setNote(many.favs, R0.ranking[1], "u lesa");
const wsFile = JSON.parse(JSON.stringify(WS.exportFile(list, data, note)));
const fi = WS.importFav(wsFile, [], "merge");
check("export → import oblíbených (písmena a poznámky)", fi.added === 10 && fi.favs.find((f) => f.pid === R0.ranking[1]).note === "u lesa"
  && fi.favs.every((f) => note.find((x) => x.pid === f.pid).letter === f.letter));
const fi2 = WS.importFav(wsFile, [{ pid: "x", letter: "A", note: "" }], "merge");
check("import: obsazené písmeno se přidělí znovu", new Set(fi2.favs.map((f) => f.letter)).size === fi2.favs.length);
const fp = WS.fingerprint(R0, note.map((f) => f.pid));
check("otisk výsledku beze změny", WS.fingerprintDiff(fp, R0).length === 0);
check("otisk výsledku pozná změnu", WS.fingerprintDiff(fp, evaluate(ctx, model.presets.H8b)).length > 0);
const link = WS.encodeLink(list, note);
check("odkaz #ws tam a zpět", link && WS.decodeLink(link).favorites.length === 10 && WS.decodeLink(link).settings.length === list.length);

console.log(fail ? `\nNESHOD: ${fail}` : "\nVŠE SHODNÉ");
process.exit(fail ? 1 : 0);
