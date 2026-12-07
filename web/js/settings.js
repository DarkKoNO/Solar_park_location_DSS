// settings.js – schéma nastavení rozhraní a profily pohledů (ROZVOJ_WEB.md).
// Pohled = pojmenovaný profil: plochý objekt { klíč schématu: hodnota }. Výchozí hodnoty schématu
// + výchozí profil pohledu + úpravy uživatele (localStorage) = efektivní nastavení (S.cfg).
// Přidat volbu = přidat řádek do SCHEMA (stránka nastavení se generuje sama). Modul je čistý (bez DOM).

const L = (en, cs) => ({ en, cs });

/** Skupiny stránky nastavení (pořadí = pořadí záložek). */
export const GROUPS = {
  content: L("Content", "Obsah"),
  card: L("Parcel card", "Karta parcely"),
  language: L("Language and register", "Jazyk a rejstřík"),
  format: L("Formatting", "Formátování"),
  behavior: L("Behaviour", "Chování"),
};

/** type: bool | enum (options: {hodnota: popis}) */
export const SCHEMA = [
  // --- obsah: zobrazit / skrýt bloky
  { key: "b.intent", group: "content", type: "bool", def: true, label: L("User's intention", "Záměr uživatele") },
  { key: "b.howItWorks", group: "content", type: "bool", def: false, label: L("How it works (5 steps)", "Jak to funguje (5 kroků)") },
  { key: "b.top", group: "content", type: "bool", def: true, label: L("Top parcels list", "Seznam nejlepších parcel") },
  { key: "b.topScore", group: "content", type: "bool", def: true, label: L("… score column", "… sloupec skóre") },
  { key: "b.topStack", group: "content", type: "bool", def: false, label: L("… factor contribution bars", "… pruhy příspěvků faktorů") },
  { key: "b.rules", group: "content", type: "bool", def: false, label: L("Rules and assumptions applied", "Použitá pravidla a předpoklady") },
  { key: "b.exclCounts", group: "content", type: "bool", def: false, label: L("Excluded parcels by rule", "Vyloučené parcely podle pravidla") },
  { key: "b.params", group: "content", type: "bool", def: false, label: L("Decision parameters (editable)", "Rozhodovací parametry (měnitelné)") },
  { key: "b.saved", group: "content", type: "bool", def: false, label: L("Saved settings", "Uložená nastavení") },
  { key: "b.layers", group: "content", type: "bool", def: false, label: L("Map layers", "Vrstvy mapy") },
  { key: "b.legend", group: "content", type: "bool", def: true, label: L("Legend", "Legenda") },
  { key: "b.compare", group: "content", type: "bool", def: false, label: L("Comparison with baseline", "Porovnání s baseline") },
  { key: "b.intentCheck", group: "content", type: "bool", def: false, label: L("Intention check", "Kontrola záměru") },
  { key: "b.stats", group: "content", type: "bool", def: false, label: L("Statistics panel (bottom)", "Panel statistik (dole)") },
  { key: "b.glossary", group: "content", type: "bool", def: false, label: L("Glossary", "Slovníček") },
  { key: "map.exclReasons", group: "content", type: "bool", def: true, label: L("Map: excluded parcels by reason (C2–C5)", "Mapa: vyloučené parcely podle důvodu (C2–C5)") },
  // --- karta parcely
  { key: "card.reasons", group: "card", type: "bool", def: false, label: L("Why excluded", "Proč vyloučena") },
  { key: "card.factors", group: "card", type: "bool", def: false, label: L("Factors and contributions", "Faktory a příspěvky") },
  { key: "card.measured", group: "card", type: "bool", def: false, label: L("Measured on the parcel", "Naměřeno na parcele") },
  { key: "card.across", group: "card", type: "bool", def: false, label: L("Rank in each configuration", "Pořadí v jednotlivých konfiguracích") },
  // --- jazyk a rejstřík
  { key: "register", group: "language", type: "enum", def: "expert", label: L("Register", "Rejstřík"),
    options: { expert: L("expert", "odborně"), lay: L("plain language", "laicky"), both: L("both", "obojí") } },
  { key: "showCodes", group: "language", type: "bool", def: true, label: L("Show codes (H1–H9, C1–C5, F1–F5)", "Zobrazovat kódy (H1–H9, C1–C5, F1–F5)") },
  { key: "b.info", group: "language", type: "bool", def: false, label: L("Explanations (i) at layers, parameters and rules", "Vysvětlení (i) u vrstev, parametrů a pravidel") },
  { key: "detailForm", group: "language", type: "enum", def: "auto", label: L("Form of details (ⓘ)", "Forma podrobností (ⓘ)"),
    options: { auto: L("bubble + window for long texts", "bublina + okno u delších textů"), popover: L("bubble", "bublina"),
      collapse: L("collapsible block", "sbalitelný blok"), window: L("floating window", "plovoucí okno") } },
  // --- formátování (krok 1.6)
  { key: "fmt.palette", group: "format", type: "enum", def: "ylgnbu", label: L("Score colours", "Barvy skóre"),
    options: { ylgnbu: L("yellow–green–blue (default)", "žlutá–zelená–modrá (výchozí)"), viridis: L("viridis", "viridis"),
      cbsafe: L("colour-blind safe (cividis)", "bezpečné pro barvoslepé (cividis)"), gray: L("greys (black-and-white print)", "odstíny šedi (černobílý tisk)") } },
  { key: "fmt.excl", group: "format", type: "enum", def: "hatch", label: L("Excluded parcels in the map", "Vyloučené parcely v mapě"),
    options: { hatch: L("hatching by reason", "šrafy podle důvodu"), gray: L("grey shades", "odstíny šedé"), hide: L("hidden (outline only)", "skryté (jen obrys)") } },
  { key: "fmt.basemap", group: "format", type: "enum", def: "ztmGray", label: L("Basemap", "Podkladová mapa"),
    options: { ztmGray: L("topographic map, grey", "základní mapa šedě"), ztm: L("topographic map, colour", "základní mapa barevně"), ortho: L("orthophoto", "ortofoto"), none: L("none", "žádná") } },
  { key: "fmt.labels", group: "format", type: "bool", def: true, label: L("Rank numbers of the best parcels in the map", "Pořadí nejlepších parcel v mapě") },
  { key: "fmt.theme", group: "format", type: "enum", def: "light", label: L("Theme", "Téma"), options: { light: L("light", "světlé"), dark: L("dark", "tmavé") } },
  { key: "fmt.font", group: "format", type: "enum", def: "m", label: L("Font size", "Velikost písma"), options: { s: L("small", "malé"), m: L("normal", "běžné"), l: L("large", "velké") } },
  { key: "fmt.layout", group: "format", type: "enum", def: "lr", label: L("Panel layout", "Rozvržení panelů"),
    options: { lr: L("list left, details right", "seznam vlevo, podrobnosti vpravo"), rl: L("swapped", "prohozené"), compact: L("compact (narrower panels)", "kompaktní (užší panely)") } },
  { key: "fmt.decimals", group: "format", type: "enum", def: "3", label: L("Decimal places of scores", "Desetinná místa skóre"), options: { 2: L("2", "2"), 3: L("3", "3") } },
  // --- chování
  { key: "params.presets", group: "behavior", type: "bool", def: true, label: L("Offer predefined configurations", "Nabízet předvolby konfigurací") },
  { key: "params.locked", group: "behavior", type: "bool", def: false, label: L("Parameters read-only", "Parametry jen ke čtení") },
  { key: "panel.rightAuto", group: "behavior", type: "bool", def: false, label: L("Right panel only after clicking a parcel", "Pravý panel až po kliknutí na parcelu") },
];

export const KEYS = SCHEMA.map((s) => s.key);
export const SCHEMA_BY_KEY = Object.fromEntries(SCHEMA.map((s) => [s.key, s]));

/** Úroveň pohledu (1 výsledek, 2 vysvětlení, 3 parametry, 6 kompletní) a publikum – pevné, nejsou v nastavení. */
export const VIEWS = {
  1: { level: 1, audience: "expert" },
  2: { level: 2, audience: "expert" },
  3: { level: 3, audience: "expert" },
  4: { level: 2, audience: "lay" },
  5: { level: 3, audience: "lay" },
  6: { level: 6, audience: "expert" },
  7: { level: 7, audience: "expert" },   // porovnání A | B (mapa rozdílů, etapa 2)
  8: { level: 8, audience: "expert" },   // porovnání parcel (oblíbené × nastavení, etapa 3)
};
/** pohled z úrovně a publika (přepínač v hlavičce) */
export function viewOf(level, audience) {
  if (level === 2) return audience === "lay" ? "4" : "2";
  if (level === 3) return audience === "lay" ? "5" : "3";
  return String(level);
}

const EXPL = { "b.topStack": true, "b.rules": true, "b.exclCounts": true, "b.layers": true,
  "card.reasons": true, "card.factors": true, "card.measured": true, "card.across": true };
const PARAMS = { "b.params": true, "b.compare": true, "b.intentCheck": true, "b.saved": true };
const LAY = { register: "lay", "b.info": true, showCodes: false, "b.howItWorks": true, "b.glossary": true, "b.topScore": false,
  "card.measured": false, "card.across": false };

/** Výchozí profily pohledů = úpravy proti výchozím hodnotám schématu. */
export const PROFILES = {
  1: { "map.exclReasons": false, "panel.rightAuto": true },
  2: { ...EXPL },
  3: { ...EXPL, ...PARAMS },
  4: { ...EXPL, ...LAY },
  5: { ...EXPL, ...PARAMS, ...LAY },
  6: { ...EXPL, ...PARAMS, register: "both", "b.stats": true, "b.glossary": true, "b.info": true },
  7: { "b.params": true, "b.layers": true, "b.intent": false, "b.top": false, "b.legend": false, "card.reasons": true, "card.factors": true },
  8: { "b.intent": false, "b.top": false, "b.legend": true, "b.layers": false },
};

export function defaults(view) {
  const d = Object.fromEntries(SCHEMA.map((s) => [s.key, s.def]));
  return { ...d, ...(PROFILES[view] || {}) };
}

/** Jen platné klíče a hodnoty (import, odkaz, localStorage). */
export function sanitize(o) {
  const out = {};
  for (const [k, v] of Object.entries(o || {})) {
    const s = SCHEMA_BY_KEY[k];
    if (!s) continue;
    if (s.type === "bool" && typeof v === "boolean") out[k] = v;
    else if (s.type === "enum" && Object.hasOwn(s.options, v)) out[k] = v;
  }
  return out;
}

/** Úpravy uživatele = rozdíl proti výchozímu profilu pohledu. */
export function overridesOf(view, cfg) {
  const d = defaults(view), out = {};
  for (const k of KEYS) if (cfg[k] !== d[k]) out[k] = cfg[k];
  return out;
}

export function effective(view, overrides) {
  return { ...defaults(view), ...sanitize(overrides) };
}

// ---------------------------------------------------------------- úložiště (localStorage nebo náhrada v Node)
export const STORE_KEY = "ihsi2027.profiles.v1";
export const FILE_KIND = "ihsi2027-profiles";

export function loadAll(storage) {
  try {
    const o = JSON.parse(storage.getItem(STORE_KEY) || "{}");
    return Object.fromEntries(Object.keys(VIEWS).filter((v) => o[v]).map((v) => [v, sanitize(o[v])]));
  } catch { return {}; }
}
export function saveAll(storage, all) {
  const clean = Object.fromEntries(Object.entries(all).filter(([, o]) => Object.keys(o).length));
  storage.setItem(STORE_KEY, JSON.stringify(clean));
}

/** Export: soubor JSON se všemi upravenými profily. */
export function exportFile(all) {
  return { kind: FILE_KIND, version: 1, exported: new Date().toISOString(), profiles: all };
}
export function importFile(obj) {
  if (!obj || obj.kind !== FILE_KIND || typeof obj.profiles !== "object") throw new Error("not a profile file");
  return Object.fromEntries(Object.keys(VIEWS).filter((v) => obj.profiles[v]).map((v) => [v, sanitize(obj.profiles[v])]));
}

// ---------------------------------------------------------------- odkaz (#s=…)
export function encode(o) { return btoa(unescape(encodeURIComponent(JSON.stringify(o)))); }
export function decode(s) { return JSON.parse(decodeURIComponent(escape(atob(s)))); }
