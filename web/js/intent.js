// intent.js – kontrola záměru: každý požadavek záměru jako test nad výsledkem, nezávisle na zvolené konfiguraci.
// Testuje se top-list I všechny ostatní vhodné parcely (jinak by porušení mimo top-list, např. H9, nebylo vidět).
// Stav požadavku: "ok" splněno, "bad" porušeno, "unk" neověřitelné (jen náhradní ukazatel nebo zdroje se neshodnou).
// Prahy jsou referenční operacionalizace (BASE): kvalitní půda ≥ 50 %, chráněné území ≥ 1 %, nevhodný terén ≥ 50 %,
// plocha parcely ≥ 1 ha. Čistý modul bez DOM (test: web/test/intent.mjs).

const MV_GRIDS = ["ZABAGED_OSM", "OSM"];

/**
 * @param params  aktivní konfigurace (jen pro upozornění, že „připojení“ měří náhradou jinou než vedení VN)
 * @param top     atributy parcel top-listu
 * @param rest    atributy ostatních vhodných parcel (mimo top-list)
 * @returns [{ req, state, top, rest, unkTop, unkRest, dist, proxy }]
 */
export function intentTests(params, top, rest) {
  const out = [];
  // levné připojení: data dávají jen vzdálenost k vedení VN (kapacita ani cena nejsou známé) → vždy neověřitelné
  const dist = top.length ? Math.max(...top.map((a) => a.F1_VN_HRANA ?? 0)) : null;
  const proxy = MV_GRIDS.includes(params.grid) ? null : params.grid;
  out.push({ req: "grid", state: proxy ? "bad" : "unk", dist, proxy });

  const hard = {
    prot: (a) => ((a.C3_PCT_VSE ?? 0) >= 1 ? "bad" : "ok"),
    soil: (a) => ((a.PODIL_TR_I_II ?? 0) >= 0.5 ? "bad" : "ok"),
    // terén: porušeno, když je nevhodný podle BPEJ i DMR 5G; neověřitelné, když se zdroje neshodnou
    terrain: (a) => {
      const b = (a.PODIL_C4_VYL ?? 0) >= 0.5, d = (a.PODIL_C4_VYL_DEM ?? 0) >= 0.5;
      return b && d ? "bad" : b || d ? "unk" : "ok";
    },
    size: (a) => ((a.VYMERA_M2 ?? 0) < 1e4 ? "bad" : "ok"),
  };
  for (const [req, f] of Object.entries(hard)) {
    const n = (arr, s) => arr.filter((a) => f(a) === s).length;
    const r = { req, top: n(top, "bad"), rest: n(rest, "bad"), unkTop: n(top, "unk"), unkRest: n(rest, "unk") };
    r.state = r.top || r.rest ? "bad" : r.unkTop || r.unkRest ? "unk" : "ok";
    out.push(r);
  }
  return out;
}
