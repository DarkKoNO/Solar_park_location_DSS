// app.js – webová aplikace IHSI 2027: pohledy na tentýž model vhodnosti parcel.
//   1 Výsledek    – jen výsledek (skóre, nejlepší parcely), předpoklady skryté
//   2 Vysvětlení  – + karta důvodů, vyloučení podle pravidla, vypsaná pravidla a předpoklady
//   3 Parametry   – + změna všech rozhodovacích parametrů, porovnání s baseline, kontrola záměru
//   4, 5          – laické verze 2 a 3;  6 – kompletní (odborné + laické + statistiky)
// Co se zobrazí, neurčuje číslo pohledu, ale jeho PROFIL nastavení (settings.js, S.cfg); stránka nastavení ho mění.
// URL: ?view=1…6 &preset=BASE|H1…  &lang=en|cs  &lock=1 (skrýt přepínač pohledů)  &exp=1 (režim experimentu:
//      bez přepínače i nastavení)  &log=1 (záznam interakcí)
//      #p=<base64 JSON parametrů> (vlastní konfigurace modelu)  #s=<base64 úprav profilu> (sdílené nastavení rozhraní)
import { CONFIG } from "./config.js";
import { loadLocal, loadService } from "./data.js";
import { prepare, evaluate, compare, clone, FACTORS } from "./model.js";
// model.js se v etapě 1 nemění (shoda s Pythonem: web/test/compare.mjs); statistiky: stats.js (web/test/stats.mjs)
import { T, setLang, lang, pct, fmt } from "./i18n.js";
import * as SET from "./settings.js";
import { openSettings } from "./settingsPage.js";
import * as CT from "./content.js";
import * as DT from "./details.js";
import * as LAY from "./lay.js";
import * as SV from "./statsView.js";
import * as WS from "./workspace.js";
import * as ST from "./stats.js";
import * as DF from "./diff.js";
import * as ABV from "./abView.js";
import * as PCalc from "./parcels.js";
import * as PV from "./parcelsView.js";

const [EsriMap, MapView, FeatureLayer, GraphicsLayer, Graphic, TileLayer, Polygon, SpatialReference, ScaleBar, Swipe, reactiveUtils] =
  await $arcgis.import([
    "@arcgis/core/Map.js", "@arcgis/core/views/MapView.js", "@arcgis/core/layers/FeatureLayer.js",
    "@arcgis/core/layers/GraphicsLayer.js", "@arcgis/core/Graphic.js", "@arcgis/core/layers/TileLayer.js",
    "@arcgis/core/geometry/Polygon.js", "@arcgis/core/geometry/SpatialReference.js", "@arcgis/core/widgets/ScaleBar.js",
    "@arcgis/core/widgets/Swipe.js", "@arcgis/core/core/reactiveUtils.js",
  ]);

const SR = new SpatialReference({ wkid: 5514 });
const $ = (s) => document.querySelector(s);
const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// ------------------------------------------------------------------ stav
const url = new URLSearchParams(location.search);
const S = {
  view: Object.keys(SET.VIEWS).includes(url.get("view")) ? url.get("view") : "3",
  exp: url.get("exp") === "1",
  lock: url.get("lock") === "1" || url.get("exp") === "1",
  cfg: null, profiles: {}, linkProfile: null,
  logOn: url.get("log") === "1",
  log: [],
  params: null, preset: "BASE",
  res: null, base: null, cmp: null, presetRes: {},
  selected: null,
  fav: [],             // oblíbené parcely [{pid, letter, note, added}] (etapa 3)
  p8: null,            // pohled 8: { cols, ref, mapCol, tab, sort, cmp } 
  ab: null,            // pohled 7: { A:{params,preset}, B:{…}, resA, resB, D, sum, mode, cell, pop }
  layersOn: { vn: true, lines: false, osm: false, roads: false, chko: true, zones: false, evl: false, mzchu: false, ku: true, regions: false, ortho: false },
};
setLang(url.get("lang") || "en");

// ------------------------------------------------------------------ profily pohledů (settings.js)
const hashGet = (k) => new URLSearchParams(location.hash.slice(1)).get(k);
function hashSet(k, v) {
  const h = new URLSearchParams(location.hash.slice(1));
  if (v == null) h.delete(k); else h.set(k, v);
  const str = h.toString();
  history.replaceState(null, "", location.pathname + location.search + (str ? "#" + str : ""));
}
const C = (k) => S.cfg[k];
const SD = () => Number(C("fmt.decimals") || 3);
const AB = () => SET.VIEWS[S.view]?.level === 7;

/** Formátování z profilu (1.6): téma, písmo, rozvržení panelů, symbolika parcel, podklad. */
function applyFormat() {
  document.body.classList.toggle("dark", C("fmt.theme") === "dark");
  document.body.classList.toggle("calcite-mode-dark", C("fmt.theme") === "dark");
  document.documentElement.style.fontSize = { s: "14px", m: "16px", l: "18px" }[C("fmt.font")] || "16px";
  const lay = C("fmt.layout"), L = $("#leftShell"), Rp = $("#rightShell");
  L.slot = lay === "rl" ? "panel-end" : "panel-start";
  Rp.slot = lay === "rl" ? "panel-start" : "panel-end";
  L.position = lay === "rl" ? "end" : "start";
  Rp.position = lay === "rl" ? "start" : "end";
  L.widthScale = Rp.widthScale = lay === "compact" || AB() || P8() ? "m" : "l";
  setSymbols();
  if (parcelsLayer) parcelsLayer.renderer = currentRenderer();
  if (abLayers) for (const k of ["A", "B", "B2"]) abLayers[k].renderer = parcelRenderer();
  if (orthoLayer) applyLayerVisibility();
  applyPanes();
}
// ---- poměr bloků (šířky panelů, výška doku) – per pohled
const PANES_KEY = "ihsi2027.panes.v1";
const panesAll = () => { try { return JSON.parse(store?.getItem(PANES_KEY) || "{}"); } catch { return {}; } };
function savePane(key, v) {
  if (!store) return;
  const all = panesAll(), cur = { ...(all[S.view] || {}) };
  if (v == null) delete cur[key]; else cur[key] = Math.round(v);
  all[S.view] = cur; store.setItem(PANES_KEY, JSON.stringify(all));
}
function setPaneWidth(shell, w) {
  const px = Math.max(220, Math.min(window.innerWidth * 0.6, w));
  for (const v of ["--calcite-shell-panel-width", "--calcite-shell-panel-max-width", "--calcite-shell-panel-min-width"]) shell.style.setProperty(v, `${px}px`);
}
function clearPaneWidth(shell) {
  for (const v of ["--calcite-shell-panel-width", "--calcite-shell-panel-max-width", "--calcite-shell-panel-min-width"]) shell.style.removeProperty(v);
}
function applyPanes() {
  const P = panesAll()[S.view] || {};
  for (const [k, id] of [["left", "#leftShell"], ["right", "#rightShell"]]) P[k] ? setPaneWidth($(id), P[k]) : clearPaneWidth($(id));
  $("#bottom").style.height = P.bottom ? `${P.bottom}px` : "";
  view?.resize?.();
}
const lay = () => C("register") === "lay";
const both = () => C("register") === "both";
const store = (() => { try { localStorage.setItem("__t", "1"); localStorage.removeItem("__t"); return localStorage; } catch { return null; } })();

function initProfiles() {
  S.profiles = store && !S.exp ? SET.loadAll(store) : {};
  const s = hashGet("s");
  if (s) {                     // odkaz se sdíleným nastavením: platí pro pohled v odkazu, neukládá se
    try { const o = SET.decode(s); if (SET.VIEWS[o.v]) { S.linkProfile = { v: o.v, ov: SET.sanitize(o.ov) }; S.view = o.v; } } catch { /* neplatný */ }
  }
  S.cfg = cfgOf(S.view);
}
function overridesOf(v) { return S.linkProfile?.v === v ? S.linkProfile.ov : (S.profiles[v] || {}); }
function cfgOf(v) { return SET.effective(v, overridesOf(v)); }
function persist() { if (store && !S.exp) SET.saveAll(store, S.profiles); }

function logEv(type, detail) {
  if (S.logOn) S.log.push({ t: new Date().toISOString(), view: S.view, type, detail });
}

// ------------------------------------------------------------------ data
// ------------------------------------------------------------------ symbolika
// Palety skóre (S1 nejhorší → S5 nejlepší) a styly vyloučených – volí profil (fmt.palette, fmt.excl; krok 1.6).
const PALETTES = {
  ylgnbu: ["#edf8b1", "#a1dab4", "#41b6c4", "#2c7fb8", "#253494"],
  viridis: ["#fde725", "#5ec962", "#21918c", "#3b528b", "#440154"],
  cbsafe: ["#fee838", "#c3b369", "#7f7c75", "#3c4d6e", "#00224e"],
  gray: ["#f0f0f0", "#c8c8c8", "#969696", "#636363", "#252525"],
};
let SCORE_COL = {}, EXCL = {};
function setSymbols() {
  const pal = PALETTES[C("fmt.palette")] || PALETTES.ylgnbu;
  SCORE_COL = Object.fromEntries(["S1", "S2", "S3", "S4", "S5"].map((k, i) => [k, pal[i]]));
  const bw = C("fmt.palette") === "gray";
  const hatch = {
    C2: { color: bw ? [40, 40, 40, 0.9] : [166, 97, 26, 0.9], style: "backward-diagonal" },
    C3: { color: bw ? [40, 40, 40, 0.9] : [27, 120, 55, 0.9], style: "forward-diagonal" },
    C4: { color: bw ? [40, 40, 40, 0.9] : [118, 42, 131, 0.9], style: "cross" },
    C5: { color: [200, 200, 200, 0.55], style: "solid" },
    X: { color: [215, 215, 215, 0.45], style: "solid" },
  };
  const grey = { C2: [150, 150, 150, 0.7], C3: [120, 120, 120, 0.7], C4: [180, 180, 180, 0.7], C5: [210, 210, 210, 0.6], X: [205, 205, 205, 0.5] };
  EXCL = C("fmt.excl") === "gray" ? Object.fromEntries(Object.entries(grey).map(([k, c]) => [k, { color: c, style: "solid" }])) : hatch;
}
const { scoreClass, PRIORITY } = DF;      // společné s exportem pro 06c_obr_ab.py

function parcelRenderer() {
  const out = { type: "simple-line", color: [110, 110, 110, 0.7], width: 0.4 };
  const infos = Object.entries(SCORE_COL).map(([v, c]) => ({ value: v, label: T(`legend.${v}`),
    symbol: { type: "simple-fill", color: c, outline: { type: "simple-line", color: [60, 60, 60, 0.8], width: 0.5 } } }));
  for (const [v, s] of Object.entries(EXCL)) {
    infos.push({ value: v, label: T(`legend.${v}`), symbol: { type: "simple-fill", style: s.style, color: s.color, outline: out } });
  }
  return { type: "unique-value", field: "CAT", uniqueValueInfos: infos,
    defaultSymbol: { type: "simple-fill", color: [0, 0, 0, 0], outline: out } };
}

// PRIORITY (diff.js) jako FIG_PRIORITA_DUVODU – pořadí důvodů je kartografická volba!
function category(r) {
  if (!r.excluded) return scoreClass(r.score);
  if (C("fmt.excl") === "hide") return "";
  if (!C("map.exclReasons")) return "X";
  return PRIORITY.find((c) => r[c]) || "X";
}

// ------------------------------------------------------------------ mapa
let view, parcelsLayer, overlay, selLayer, ctxMap = {}, orthoLayer, ztmLayer, graphicsById = new Map();

function lineSym(color, width, style = "solid") { return { type: "simple-line", color, width, style }; }

// Kontextové vrstvy: jeden zdroj symbolů pro mapu i legendu (line = barva čáry, w = šířka v pt, st = styl, fill = výplň).
// Elektrická vedení červeně (různé typy čar), aby se neslévala s černou hranicí zájmového území.
const CTX_SYM = {
  uzemi: { line: [0, 0, 0], w: 1.6, fill: [0, 0, 0, 0] },
  vn: { line: [215, 25, 28], w: 2 },
  lines: { line: [215, 25, 28, 0.8], w: 1, st: "dash" },
  osm: { line: [165, 0, 38], w: 1.4, st: "dot" },
  roads: { line: [150, 90, 40], w: 1.2 },
  chko: { line: [27, 120, 55], w: 1.6, st: "dash", fill: [0, 0, 0, 0] },
  zones: { line: [27, 120, 55], w: 0.6, st: "short-dot", fill: [27, 120, 55, 0.2] },
  evl: { line: [0, 110, 80], w: 1.2, st: "long-dash-dot", fill: [0, 0, 0, 0] },
  mzchu: { line: [27, 120, 55], w: 1, fill: [27, 120, 55, 0.15] },
  ku: { line: [60, 60, 60], w: 0.8, st: "short-dash", fill: [0, 0, 0, 0] },
  regions: { line: [180, 60, 0], w: 1.6, st: "dash", fill: [230, 90, 0, 0.18] },
};
const ctxSym = (k) => { const s = CTX_SYM[k]; return s.fill ? { type: "simple-fill", color: s.fill, outline: lineSym(s.line, s.w, s.st) } : lineSym(s.line, s.w, s.st); };
const ctxRen = (k) => ({ type: "simple", symbol: ctxSym(k) });
const rgba = (c) => `rgba(${c[0]},${c[1]},${c[2]},${c[3] ?? 1})`;
/** CSS vzorku v legendě: čára (vodorovná) nebo plocha s obrysem. */
function ctxSwatchCss(s) {
  const px = Math.max(1, Math.round(s.w * 1.33));
  const bs = !s.st ? "solid" : /dot/.test(s.st) && !/dash/.test(s.st) ? "dotted" : "dashed";
  return s.fill ? `background:${rgba(s.fill)};border:${Math.min(px, 2)}px ${bs} ${rgba(s.line)}`
    : `height:0;border:none;border-top:${px}px ${bs} ${rgba(s.line)}`;
}
/** Položky legendy pro vrstvy nad parcelami (ne podkladové mapy): hranice území, zapnuté kontextové vrstvy, výběr, oblíbené. */
function mapLegendItems() {
  const items = [{ key: "uzemi", css: ctxSwatchCss(CTX_SYM.uzemi), label: T("mapLeg.uzemi"), sym: CTX_SYM.uzemi }];
  for (const k of ["vn", "lines", "osm", "roads", "chko", "zones", "evl", "mzchu", "ku", "regions"]) {
    if (ctxMap[k]?.visible) items.push({ key: k, css: ctxSwatchCss(CTX_SYM[k]), label: T(`lyr.${k}`), sym: CTX_SYM[k] });
  }
  items.push({ key: "sel", css: "background:rgba(255,230,0,.25);border:3px solid rgb(255,200,0)", label: T("mapLeg.sel"),
    sym: { line: [255, 200, 0], w: 2.2, fill: [255, 230, 0, 0.25] } });
  if (S.fav.length) {
    items.push(P8() ? { key: "fav", css: "background:rgba(150,20,20,.12);border:2px solid rgb(150,20,20)", label: T("mapLeg.fav"), sym: { line: [150, 20, 20], w: 1.6, fill: [150, 20, 20, 0.12] } }
      : { key: "fav", css: "border:none;background:none", text: "A", label: T("mapLeg.favLetter") });
  }
  return items;
}
function mapLegendHtml() {
  return mapLegendItems().map((it) => `<i style="${it.css}"${it.text ? ` class="txt"` : ""}>${it.text || ""}</i><span>${esc(it.label)}</span>`).join("");
}

function ctxLayer(key, src, renderer, extra = {}) {
  let lyr;
  if (src.url) lyr = new FeatureLayer({ url: src.url, renderer, outFields: ["*"], ...extra });
  else {
    const j = src.local;
    const gtype = j.geometryType === "Polyline" ? "polyline" : "polygon";
    const fields = [{ name: "OID", type: "oid" }, ...j.fields.map((f) => ({ name: f, type: typeof j.features.find((x) => x.attributes[f] != null)?.attributes[f] === "number" ? "double" : "string" }))];
    lyr = new FeatureLayer({
      source: j.features.map((f, i) => new Graphic({ geometry: { type: gtype, spatialReference: SR, ...f.geometry }, attributes: { OID: i + 1, ...f.attributes } })),
      objectIdField: "OID", fields, geometryType: gtype, spatialReference: SR, renderer, ...extra,
    });
  }
  lyr.listMode = "hide";
  lyr.ctxArgs = [key, src, renderer, extra];   // pro kopii do druhé mapy (pohled 7) – vrstvy ze zdroje v paměti nejdou klonovat
  return lyr;
}

async function buildMap(data) {
  const ztm = ztmLayer = new TileLayer({ url: CONFIG.basemaps.ztm, effect: "grayscale(100%) opacity(55%)" });
  orthoLayer = new TileLayer({ url: CONFIG.basemaps.ortho, visible: false, opacity: 0.85 });
  const map = new EsriMap({ basemap: { baseLayers: [ztm, orthoLayer] } });

  const C = data.ctxLayers;
  const vnZdroje = data.model.f1VnZdroje.map((z) => `'${z}'`).join(",");
  ctxMap.chko = ctxLayer("chko", C.chko, ctxRen("chko"));
  ctxMap.zones = ctxLayer("chko_zony", C.chko_zony, { type: "unique-value", field: "ZONA", defaultSymbol: ctxSym("zones"),
    uniqueValueInfos: ["I", "II", "III", "IV"].map((z, i) => ({ value: z, label: `zone ${z}`, symbol: { type: "simple-fill", color: [27, 120, 55, 0.25 - i * 0.05], outline: lineSym([27, 120, 55], 0.6, "short-dot") } })) },
    { labelingInfo: [{ labelExpressionInfo: { expression: "$feature.ZONA" }, symbol: { type: "text", color: [27, 120, 55], haloColor: "white", haloSize: 1, font: { size: 9 } } }] });
  ctxMap.evl = ctxLayer("evl", C.evl, ctxRen("evl"));
  ctxMap.mzchu = ctxLayer("mzchu", C.mzchu, ctxRen("mzchu"));
  ctxMap.roads = ctxLayer("silnice", C.silnice, ctxRen("roads"));
  ctxMap.lines = ctxLayer("vedeni", C.vedeni, ctxRen("lines"));
  ctxMap.osm = ctxLayer("osm_vedeni", C.osm_vedeni, ctxRen("osm"));
  ctxMap.vn = ctxLayer("vedeni", C.vedeni, ctxRen("vn"),
    { definitionExpression: `NAPETI_TRIDA = 'VN' AND NAPETI_ZDROJ IN (${vnZdroje})` });
  ctxMap.ku = ctxLayer("ku", C.ku, ctxRen("ku"),
    { labelingInfo: [{ labelExpressionInfo: { expression: "$feature.KU_NAZEV" }, symbol: { type: "text", color: [50, 50, 50], haloColor: "white", haloSize: 1.2, font: { size: 10, style: "italic" } } }] });
  if (C.h9_regiony) {   // H9: oblasti Locate Regions (Suitability Modeler) – nerespektují hranice parcel
    ctxMap.regions = ctxLayer("h9_regiony", C.h9_regiony, ctxRen("regions"),
      { labelingInfo: [{ labelExpressionInfo: { expression: "'R' + $feature.gridcode" }, symbol: { type: "text", color: [150, 50, 0], haloColor: "white", haloSize: 1.2, font: { size: 10, weight: "bold" } } }] });
  }
  const uz = ctxLayer("uzemi", C.uzemi, ctxRen("uzemi"));

  // parcely: klientská vrstva, atributy CAT se mění přes applyEdits
  const graphics = data.features.map((f, i) => {
    const g = new Graphic({ geometry: new Polygon({ rings: f.geometry.rings, spatialReference: SR }),
      attributes: { OBJECTID: i + 1, PID: f.attributes.PARCELA_ID, CAT: "" } });
    graphicsById.set(f.attributes.PARCELA_ID, g);
    return g;
  });
  parcelsLayer = new FeatureLayer({
    source: graphics, objectIdField: "OBJECTID", geometryType: "polygon", spatialReference: SR,
    fields: [{ name: "OBJECTID", type: "oid" }, { name: "PID", type: "string" }, { name: "CAT", type: "string" }],
    renderer: currentRenderer(), title: "parcels",
  });
  overlay = new GraphicsLayer();
  selLayer = new GraphicsLayer();
  map.addMany([parcelsLayer, ctxMap.zones, ctxMap.chko, ctxMap.evl, ctxMap.mzchu, ctxMap.roads, ctxMap.lines, ctxMap.osm, ctxMap.vn, ctxMap.ku, ...(ctxMap.regions ? [ctxMap.regions] : []), uz, overlay, selLayer]);

  view = new MapView({ container: "viewDiv", map, spatialReference: SR, constraints: { snapToZoom: false },
    padding: { left: 0, right: 0 }, popupEnabled: false });
  view.ui.add(new ScaleBar({ view, unit: "metric" }), "bottom-right");
  await view.when();
  const ext = graphics.reduce((e, g) => (e ? e.union(g.geometry.extent) : g.geometry.extent.clone()), null);
  await view.goTo(ext.expand(1.05), { animate: false });

  view.on("click", async (ev) => {
    const h = await view.hitTest(ev, { include: [parcelsLayer, ...(abLayers ? [abLayers.A, abLayers.B] : [])] });
    const g = h.results[0]?.graphic;
    select(g ? g.attributes.PID : null, "map");
  });
  applyLayerVisibility();
}

function applyLayerVisibility() {
  const v = S.view;
  void v;
  for (const [k, l] of Object.entries(ctxMap)) l.visible = !C("b.layers") ? ["vn", "ku"].includes(k) && S.layersOn[k] : !!S.layersOn[k];
  if (abLayers?.ctx2) for (const [k, l] of Object.entries(abLayers.ctx2)) l.visible = ctxMap[k].visible;
  const bm = C("fmt.basemap");
  orthoLayer.visible = !!S.layersOn.ortho || bm === "ortho";
  ztmLayer.visible = bm === "ztm" || bm === "ztmGray";
  ztmLayer.effect = bm === "ztm" ? "opacity(80%)" : "grayscale(100%) opacity(55%)";
  renderLegend();   // legenda vrstev ukazuje jen zapnuté vrstvy
}

async function updateParcels() {
  const edits = [];
  for (const [pid, g] of graphicsById) {
    const cat = catOf(pid);
    if (g.attributes.CAT !== cat) {
      g.attributes.CAT = cat;
      edits.push(new Graphic({ attributes: { OBJECTID: g.attributes.OBJECTID, CAT: cat } }));
    }
  }
  if (edits.length) await parcelsLayer.applyEdits({ updateFeatures: edits });
}

function centroidOf(pid) { return graphicsById.get(pid).geometry.centroid; }

function updateOverlay() {
  if (AB()) { overlayAB(); favLabels(overlay); return; }
  if (P8()) return overlay8();
  overlay.removeAll();
  favLabels(overlay);
  const top = S.res.ranking.slice(0, S.params.topN);
  const showCmp = C("b.compare") && S.cmp && S.preset !== "BASE";
  const added = new Set(showCmp ? S.cmp.added : []);
  for (const pid of top) {
    const g = graphicsById.get(pid);
    const isNew = added.has(pid);
    overlay.add(new Graphic({ geometry: g.geometry, symbol: { type: "simple-fill", color: [0, 0, 0, 0],
      outline: { type: "simple-line", color: isNew ? [230, 90, 0] : [0, 0, 0], width: isNew ? 3 : 2 } } }));
    if (C("fmt.labels")) overlay.add(new Graphic({ geometry: centroidOf(pid), symbol: { type: "text", text: String(S.res.res.get(pid).rank),
      color: isNew ? [160, 50, 0] : [0, 0, 0], haloColor: "white", haloSize: 1.5, font: { size: 12, weight: "bold" } } }));
  }
  if (showCmp) {
    for (const pid of S.cmp.dropped) {
      const g = graphicsById.get(pid);
      overlay.add(new Graphic({ geometry: g.geometry, symbol: { type: "simple-fill", color: [0, 0, 0, 0],
        outline: { type: "simple-line", color: [80, 80, 80], width: 2, style: "dash" } } }));
      overlay.add(new Graphic({ geometry: centroidOf(pid), symbol: { type: "text", text: `B${S.base.res.get(pid).rank}`,
        color: [90, 90, 90], haloColor: "white", haloSize: 1.5, font: { size: 10 } } }));
    }
  }
}

function updateSelection() {
  selLayer.removeAll();
  if (AB() && S.ab?.cell) {
    for (const pid of DF.cellPids(S.ab.D, ...S.ab.cell)) selLayer.add(new Graphic({ geometry: graphicsById.get(pid).geometry,
      symbol: { type: "simple-fill", color: [255, 230, 0, 0.18], outline: { type: "simple-line", color: [230, 160, 0], width: 1.8 } } }));
  }
  if (!S.selected) return;
  selLayer.add(new Graphic({ geometry: graphicsById.get(S.selected).geometry, symbol: { type: "simple-fill", color: [255, 230, 0, 0.25],
    outline: { type: "simple-line", color: [255, 200, 0], width: 3 } } }));
}

function select(pid, source) {
  S.selected = pid;
  logEv("select", { pid, source });
  updateSelection();
  if (AB()) { renderBottom(); return; }
  if (P8()) { renderAll8(false); return; }
  renderRight();
  renderTopTable();
}

// ------------------------------------------------------------------ výpočet
let ctx, model, attrsById;
let pending = false;
function recompute(reason) {
  if (pending) return;
  pending = true;
  requestAnimationFrame(async () => {
    pending = false;
    S.preset = Object.entries(model.presets).find(([, p]) => JSON.stringify(p) === JSON.stringify(S.params))?.[0] ?? "custom";
    S.res = evaluate(ctx, S.params);
    S.cmp = compare(S.base, S.res, S.params.topN);
    if (reason) logEv("params", { reason, preset: S.preset, params: S.params });
    await updateParcels();
    updateOverlay();
    renderLeft(false);
    renderRight();
    renderBottom();
    hashSet("p", S.preset === "custom" ? btoa(unescape(encodeURIComponent(JSON.stringify(S.params)))) : null);
  });
}

// ------------------------------------------------------------------ texty pravidel
function sameJ(a, b) { return JSON.stringify(a) === JSON.stringify(b); }
function rulesList(p) {
  const B = model.presets.BASE;
  if (p.method === "raster") {
    const H = model.h9Rastr;
    const items = [...T("h9.rules", H.cellM), `C5: ${T("h9.minArea", p.area.minHa)}`,
      `${T("pWeights")}: ${FACTORS.map((f) => `${f} ${fmt(S.res.weights[f], 2)}`).join(", ")}`];
    return `<div class="muted">${esc(T("h9.note"))}</div><ul class="rules">${items.map((t) => `<li class="chg">${esc(t)}</li>`).join("")}</ul>`;
  }
  const codes = p.terrain.excludedCodes.join(", ");
  const items = [
    [sameJ(p.soil, B.soil), p.soil.mode === "exclude"
      ? `C2: ${lang === "cs" ? "vyloučit, když půda tříd" : "exclude if soil of classes"} ${p.soil.classes.join("+")} ≥ ${pct(p.soil.threshold)}`
      : `C2: ${T("soilOpts.penalty")}`],
    [sameJ(p.protected, B.protected), `C3: ${T(`protOpts.${p.protected.variant}`)}; ${T("pOverlap")} ${p.protected.thresholdPct}`],
    [sameJ(p.terrain, B.terrain), `C4: ${T(`terrainOpts.${p.terrain.source}`)}${p.terrain.source === "BPEJ" ? ` – ${lang === "cs" ? "kódy" : "codes"} ${codes}` : ` – ${T("demRule")}`}; ${T("pThreshold")} ${pct(p.terrain.threshold)}`],
    [sameJ(p.area, B.area), `C5: ≥ ${p.area.minHa} ha – ${T(`areaOpts.${p.area.mode}`)}`],
    [p.grid === B.grid, `F1: ${T(`gridOpts.${p.grid}`)}`],
    [p.measure === B.measure, `${T("pMeasure").replace(/ – H2$/, "")}: ${T(`measureOpts.${p.measure}`)}`],
    [p.normalization === B.normalization && sameJ(p.fuzzy, B.fuzzy), `${T("pNorm").replace(/ – H4$/, "")}: ${T(`normOpts.${p.normalization}`)}${p.normalization === "fuzzy" ? " " + Object.entries(p.fuzzy).map(([f, [a, b]]) => `${f} ${a}→1, ${b}→0`).join("; ") : ""}`],
    [sameJ(p.weights, B.weights), `${T("pWeights")}: ${FACTORS.map((f) => `${f} ${fmt(S.res.weights[f], 2)}`).join(", ")}`],
  ];
  return `<ul class="rules">${items.map(([same, t]) => `<li class="${same ? "" : "chg"}">${esc(t)}</li>`).join("")}</ul>`;
}

// ------------------------------------------------------------------ levý panel
function renderLeft(full = true) {
  if (AB()) return renderSideAB("A");
  if (P8()) return renderAll8();
  const el = $("#left");
  const sec = (key, id, inner = "") => (C(key) ? `<div class="sec" id="${id}" data-aoi="${id}">${inner}</div>` : "");
  if (full || !$("#paramsBox") || !C("b.params")) {
    el.innerHTML = `
      ${sec("b.intent", "intentBox", `<h3>${T("intentHead")}</h3><div class="intent">${esc(T("intent"))}</div>`)}
      ${sec("b.howItWorks", "howBox", howItWorks())}
      ${sec("b.top", "topBox")}
      ${C("b.rules") || C("b.exclCounts") ? `<div class="sec" id="rulesBox" data-aoi="rulesBox"></div>` : ""}
      ${sec("b.params", "paramsBox")}
      ${sec("b.saved", "savedBox")}
      ${sec("b.layers", "layersBox")}
      ${sec("b.legend", "legendBox")}
      ${sec("b.glossary", "glossaryBox", glossary())}
      <div class="attr" data-aoi="attribution">${esc(T("attribution"))}</div>`;
    if (C("b.params")) renderParams();
    if (C("b.layers")) renderLayers();
  }
  renderTopTable();
  if ($("#rulesBox")) {
    const c = S.res.counts;
    const layRules = () => `<ul class="rules lay">${LAY.rules(S.params, model.presets.BASE, c).map((x) => `<li class="${x.chg && C("b.params") ? "chg" : ""}">${esc(x.text)}</li>`).join("")}</ul>
      <h3 style="margin-top:.7rem">${T("lay.scoreHead")}</h3>${scoringLay()}`;
    if (lay()) {
      $("#rulesBox").innerHTML = `<h3>${T("lay.rulesHead")}</h3>${layRules()}${C("b.info") ? topicLink("topics:hidden", T("hiddenTopic")) : ""}`;
    } else $("#rulesBox").innerHTML = (C("b.rules") ? `<h3>${T("rulesHead")}</h3>${rulesList(S.params)}${both() ? `<details class="more"><summary>${T("plain")}</summary><div class="more-body">${layRules()}</div></details>` : ""}${C("b.info") ? topicLink("topics:hidden", T("hiddenTopic")) : ""}` : "") +
      (C("b.exclCounts") ? `<h3 style="margin-top:.7rem">${T("exclHead")}</h3>
      <table class="excl">${["C2", "C3", "C4", "C5"].map((k) => `<tr><td>${T(`legend.${k}`)}</td><td class="num">${c[k]}</td></tr>`).join("")}</table>` : "");
  }
  if (C("b.params")) markChanged();
  renderSaved();
  renderLegend();
}

// ------------------------------------------------------------------ uložená nastavení (workspace.js, PLAN 1.5)
const SV_UI = { mode: null, id: null, pending: null, msg: "" };
function persistSaved() { if (store) WS.save(store, S.saved); }
function renderSaved() {
  const box = $("#savedBox");
  if (!box) return;
  const B = model.presets.BASE, data = dataVersion();
  const desc = (e) => {
    const d = lay() ? LAY.changedParams(e.params, B) : WS.describeDiff(e.params, B);
    return d.length ? d.join(" · ") : T("ws.base");
  };
  const curEntry = S.saved.find((e) => WS.sameParams(e.params, S.params));
  const form = SV_UI.mode === "save"
    ? `<div class="ws-form"><input id="wsName" type="text" value="${esc(WS.suggestName(S.params, model.presets))}" aria-label="${esc(T("ws.name"))}">
        <calcite-button id="wsOk" scale="s">${T("ws.ok")}</calcite-button><calcite-button id="wsCancel" scale="s" appearance="transparent">${T("ws.cancel")}</calcite-button></div>`
    : SV_UI.mode === "import"
      ? `<div class="ws-form col"><div>${esc(T("ws.importQ", SV_UI.pending.settings?.length ?? SV_UI.pending.length))}</div>
        <div><calcite-button id="wsMerge" scale="s">${T("ws.merge")}</calcite-button> <calcite-button id="wsReplace" scale="s" appearance="outline">${T("ws.replace")}</calcite-button>
        <calcite-button id="wsCancel" scale="s" appearance="transparent">${T("ws.cancel")}</calcite-button></div></div>`
      : "";
  const item = (e, i) => {
    const isCur = e === curEntry;
    const nameHtml = SV_UI.mode === "rename" && SV_UI.id === e.id
      ? `<input class="ws-ren" type="text" value="${esc(e.name)}" data-id="${e.id}">`
      : `<b>${esc(e.name)}</b>${isCur ? ` <span class="ws-cur">${T("ws.current")}</span>` : ""}`;
    return `<li class="${isCur ? "cur" : ""}" data-id="${e.id}"><div class="ws-name">${nameHtml}</div>
      <div class="ws-desc">${esc(desc(e))}</div>
      ${WS.dataChanged(e, data) ? `<div class="ws-warn">⚠ ${esc(T("ws.dataChanged"))}</div>` : ""}
      <div class="ws-act"><a href="#" data-a="apply">${T("ws.apply")}</a> · <a href="#" data-a="rename">${T("ws.rename")}</a> · <a href="#" data-a="del">${T("ws.del")}</a>
        <a href="#" data-a="up" title="${esc(T("ws.up"))}" class="${i === 0 ? "dis" : ""}">↑</a><a href="#" data-a="down" title="${esc(T("ws.down"))}" class="${i === S.saved.length - 1 ? "dis" : ""}">↓</a></div></li>`;
  };
  box.innerHTML = `<h3>${T("ws.head")}${C("b.info") ? DT.infoBtn("topics:saved") : ""}</h3>
    <div class="ws-top"><calcite-button id="wsSave" scale="s" icon-start="save" ${curEntry ? "disabled" : ""}>${T("ws.save")}</calcite-button>
      ${curEntry ? `<span class="muted">${esc(T("ws.same"))} ${esc(curEntry.name)}</span>` : ""}</div>
    ${form}${SV_UI.msg ? `<div class="ws-msg">${esc(SV_UI.msg)}</div>` : ""}
    ${S.saved.length ? `<ol class="ws-list">${S.saved.map(item).join("")}</ol>` : `<p class="muted">${esc(T("ws.empty"))}</p>`}
    <div class="ws-bottom"><a href="#" id="wsPresets">${T("ws.addPresets")}</a> · <a href="#" id="wsExport">${T("ws.exportAll")}</a> · <a href="#" id="wsImport">${T("ws.importAll")}</a>
      <input type="file" id="wsFile" accept=".json,application/json" hidden></div>
    <div class="muted" style="margin-top:.3rem">${esc(T("ws.note"))}</div>`;

  const on = (sel, fn) => box.querySelector(sel)?.addEventListener("click", (ev) => { ev.preventDefault(); fn(ev); });
  const done = (msg = "") => { SV_UI.mode = null; SV_UI.id = null; SV_UI.pending = null; SV_UI.msg = msg; persistSaved(); renderSaved(); };
  on("#wsSave", () => { SV_UI.mode = "save"; SV_UI.msg = ""; renderSaved(); box.querySelector("#wsName")?.select(); });
  on("#wsCancel", () => done());
  const doSave = () => {
    const r = WS.add(S.saved, { ...WS.makeEntry(box.querySelector("#wsName").value, S.params, dataVersion(), S.preset), fp: WS.fingerprint(S.res, S.fav.map((f) => f.pid)) });
    S.saved = r.list; logEv("saveSettings", { name: r.entry.name, params: S.params }); done();
  };
  on("#wsOk", doSave);
  box.querySelector("#wsName")?.addEventListener("keydown", (e) => { if (e.key === "Enter") doSave(); if (e.key === "Escape") done(); });
  const doImport = (mode) => {
    try {
      const r = WS.importFile(SV_UI.pending, S.saved, mode);
      S.saved = r.list;
      importFavFrom(SV_UI.pending, mode); logEv("importSettings", { mode, added: r.added, skipped: r.skipped }); done(T("ws.imported", r.added, r.skipped));
    } catch { done(T("ws.importFail")); }
  };
  on("#wsMerge", () => doImport("merge"));
  on("#wsReplace", () => doImport("replace"));
  on("#wsPresets", () => { const r = WS.addPresets(S.saved, model.presets, dataVersion()); S.saved = r.list; done(T("ws.added", r.added)); });
  on("#wsExport", () => download(`ihsi2027_nastaveni_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(WS.exportFile(S.saved, dataVersion(), S.fav), null, 1), "application/json"));
  const file = box.querySelector("#wsFile");
  on("#wsImport", () => file.click());
  file.addEventListener("change", async () => { if (file.files[0]) await importFileObj(file.files[0]); });
  box.querySelectorAll(".ws-list li").forEach((li) => {
    const e = S.saved.find((x) => x.id === li.dataset.id);
    li.querySelectorAll("[data-a]").forEach((a) => a.addEventListener("click", (ev) => {
      ev.preventDefault();
      const act = a.dataset.a;
      if (act === "apply") { applySaved(e); return; }
      if (act === "rename") { SV_UI.mode = "rename"; SV_UI.id = e.id; renderSaved(); const inp = box.querySelector(".ws-ren"); inp.focus(); inp.select(); return; }
      if (act === "del") { if (confirm(T("ws.delQ", e.name))) { S.saved = WS.remove(S.saved, e.id); logEv("deleteSettings", { name: e.name }); done(); } return; }
      if (act === "up" || act === "down") { S.saved = WS.move(S.saved, e.id, act === "up" ? -1 : 1); done(); }
    }));
  });
  const ren = box.querySelector(".ws-ren");
  if (ren) {
    const fin = () => { S.saved = WS.rename(S.saved, ren.dataset.id, ren.value); done(); };
    ren.addEventListener("keydown", (e) => { if (e.key === "Enter") fin(); if (e.key === "Escape") done(); });
    ren.addEventListener("blur", fin);
  }
}

function applySaved(e) {
  S.params = clone(e.params);
  S.preset = Object.entries(model.presets).find(([, p]) => WS.sameParams(p, S.params))?.[0] ?? "custom";
  if (ctxMap.regions) { S.layersOn.regions = S.params.method === "raster"; applyLayerVisibility(); }
  logEv("applySettings", { name: e.name });
  renderLeft(true);
  recompute("saved");
}

/** Import souboru (tlačítko nebo přetažení): uložená nastavení, nebo profily rozhraní. */
async function importFileObj(f) {
  let obj;
  try { obj = JSON.parse(await f.text()); } catch { SV_UI.msg = T("ws.importFail"); renderSaved(); return; }
  if (obj && obj.kind === SET.FILE_KIND) {           // profily rozhraní (stránka nastavení)
    Object.assign(S.profiles, SET.importFile(obj)); persist();
    S.cfg = cfgOf(S.view); rerenderAll(); return;
  }
  if (!(Array.isArray(obj) || obj?.kind === WS.FILE_KIND)) { SV_UI.msg = T("ws.importFail"); renderSaved(); return; }
  SV_UI.mode = "import"; SV_UI.pending = obj; SV_UI.msg = "";
  if (!$("#savedBox")) {
    const r = WS.importFile(obj, S.saved, "merge"); S.saved = r.list; persistSaved(); importFavFrom(obj, "merge");
    SV_UI.mode = null; SV_UI.pending = null; refreshFav(); if (P8()) renderAll8(); return;
  }
  renderSaved();
  $("#savedBox").scrollIntoView({ block: "nearest" });
}

function renderTopTable() {
  const box = $("#topBox");
  if (!box) return;
  const n = S.params.topN, top = S.res.ranking.slice(0, n);
  const rows = top.map((pid) => {
    const r = S.res.res.get(pid), a = attrsById.get(pid);
    let delta = "";
    if (C("b.compare") && S.preset !== "BASE") {
      const b = S.base.res.get(pid);
      if (b.excluded || !b.top) delta = `<span class="delta-new" title="${esc(T("added"))}">${lay() ? "★" : b.excluded ? "new" : "B" + b.rank}</span>`;
      else if (b.rank !== r.rank) delta = `<span class="${b.rank > r.rank ? "delta-up" : "delta-down"}">${b.rank > r.rank ? "▲" : "▼"}${Math.abs(b.rank - r.rank)}</span>`;
    }
    const stack = C("b.topStack") ? `<div class="stack">${FACTORS.map((f) => `<span class="${f}" style="width:${(r.contrib[f] * 100).toFixed(1)}%"></span>`).join("")}</div>` : "";
    return `<tr class="row ${pid === S.selected ? "sel" : ""}" data-pid="${pid}"><td><span class="rk">${r.rank}</span>${delta}</td>
      <td>${favStar(pid)}${esc(a.KU_NAZEV)} ${esc(a.PARCELA)}${stack}</td><td class="num">${fmt(a.VYMERA_HA, 2)}</td>${C("b.topScore") ? `<td class="num">${fmt(r.score, SD())}</td>` : ""}</tr>`;
  }).join("");
  box.innerHTML = `<h3>${T("topHead", n)}</h3>
    <table class="top"><tr><th>${T("rank")}</th><th>${T("parcel")}</th><th class="num">${T("area")} (${T("ha")})</th>${C("b.topScore") ? `<th class="num">${T("score")}</th>` : ""}</tr>${rows}</table>
    ${C("b.topStack") ? `<div class="keys">${FACTORS.map((f) => `<span><i class="${f}"></i>${esc(factorName(f))}</span>`).join("")}</div>` : ""}
    <div class="muted" style="margin-top:.4rem">${T("suitableN", S.res.counts.suitable, ctx.parcels.length)}</div>`;
  box.querySelectorAll("tr.row").forEach((tr) => tr.addEventListener("click", () => {
    select(tr.dataset.pid, "list");
    view.goTo({ target: graphicsById.get(tr.dataset.pid).geometry.extent.expand(10) });
  }));
  wireFav(box);
}

function renderLegend() {
  if (!$("#legendBox")) return;
  const keys = C("fmt.excl") === "hide" ? ["S5", "S4", "S3", "S2", "S1"]
    : !C("map.exclReasons") ? ["S5", "S4", "S3", "S2", "S1", "X"] : ["S5", "S4", "S3", "S2", "S1", "C3", "C2", "C4", "C5"];
  const sw = (k) => {
    if (SCORE_COL[k]) return `background:${SCORE_COL[k]}`;
    const [r, g, b, a] = EXCL[k].color;
    const c = `rgba(${r},${g},${b},${a})`;
    const pat = { "backward-diagonal": `repeating-linear-gradient(-45deg, ${c} 0 1.5px, #fff 1.5px 4px)`, "forward-diagonal": `repeating-linear-gradient(45deg, ${c} 0 1.5px, #fff 1.5px 4px)`,
      cross: `repeating-linear-gradient(45deg, ${c} 0 1px, transparent 1px 4px), repeating-linear-gradient(-45deg, ${c} 0 1px, #fff 1px 4px)` }[EXCL[k].style];
    return `background:${pat || c}`;
  };
  const lg = (k) => T(lay() ? `lay.legend.${k}` : `legend.${k}`);
  $("#legendBox").innerHTML = `${C("b.info") ? `<div class="lg-head">${DT.infoBtn("layers:parcels")}</div>` : ""}<div class="legend">${keys.map((k) => `<i style="${sw(k)}"></i><span>${esc(lg(k))}</span>`).join("")}
    <i style="border:2px solid #000;background:none"></i><span>${T("topHead", P8() ? S.p8?.mapTopN ?? S.params.topN : S.params.topN)}</span>
    ${C("b.compare") && !P8() ? `<i style="border:3px solid #e65a00;background:none"></i><span>${T("added")}</span><i style="border:2px dashed #555;background:none"></i><span>${T("dropped")}</span>` : ""}</div>
    <h4 class="lg-sub">${T("mapLeg.head")}</h4><div class="legend">${mapLegendHtml()}</div>`;
}

function renderLayers() {
  const keys = ["vn", "lines", "osm", "roads", "chko", "zones", "evl", "mzchu", "ku", ...(ctxMap.regions ? ["regions"] : []), "ortho"];
  $("#layersBox").innerHTML = `<h3>${T("layersHead")}</h3><div class="layers">${keys.map((k) =>
    `<label><input type="checkbox" data-l="${k}" ${S.layersOn[k] ? "checked" : ""}> ${esc(T(`lyr.${k}`))}${C("b.info") ? DT.infoBtn(`layers:${k}`) : ""}</label>`).join("")}</div>`;
  $("#layersBox").querySelectorAll("input").forEach((i) => i.addEventListener("change", () => {
    S.layersOn[i.dataset.l] = i.checked;
    logEv("layer", { layer: i.dataset.l, on: i.checked });
    applyLayerVisibility();
    if (AB()) renderBottom();
  }));
}

// ------------------------------------------------------------------ parametry (pohled 3)
/** Popisek parametru; bez kódů (H1–H9, C1–C5, F1–F5), když je profil nezobrazuje. */
function PL(key) {
  const t = T(key);
  return C("showCodes") ? t : t.replace(/\s*–\s*H\d.*$/, "").replace(/\s*\((?:[CF]\d(?:,\s*)?)+\)/g, "");
}
/** Hlavička parametru: odborně = název (+ⓘ); laicky = laický název, věta „o co jde“ a „Proč na tom záleží“;
 *  obojí = odborný název + ⓘ + věta. Texty z content/<jazyk>/params.md. */
function head(g, key) {
  const c = CT.get(`params:${g}`);
  if (lay() && c) return `<label class="h">${esc(c.title)}</label><div class="lay-sent">${c.short}</div>${DT.moreBlock(`params:${g}`, T("whyMatters"))}`;
  const lbl = `<label class="h">${esc(PL(key))}${PI(g)}</label>`;
  return both() && c ? lbl + `<div class="lay-sent">${c.short}</div>` : lbl;
}
function OPT(g, expertKey) { return lay() ? T(`lay.opts.${g}`) : T(expertKey); }
function presetName(k) {
  const c = CT.get(`lay:${k}`);
  if (lay() && c) return C("showCodes") ? `${k} – ${c.title}` : c.title;
  return `${k} – ${model.popis[k][lang] || model.popis[k].en}`;
}
function factorName(f) { return lay() ? LAY.factorName(f, S.params) : `${f} ${T(`factor.${f}`)}`; }
function wfmt(w) { return lay() ? `${Math.round(w * 100)} %` : fmt(w, 2); }

/** ⓘ u parametru (profil s vysvětlivkami). */
function PI(key) { return C("b.info") ? DT.infoBtn(`params:${key}`) : ""; }

/** Jak to funguje: 5 kroků, při první návštěvě rozbalené. */
const HOW_SEEN = "ihsi2027.howSeen";
function howItWorks() {
  if (S.howOpen === undefined) { S.howOpen = store?.getItem(HOW_SEEN) !== "1"; store?.setItem(HOW_SEEN, "1"); }
  const intro = CT.get("howitworks:intro");
  const steps = CT.ids("howitworks").filter((id) => id !== "howitworks:intro").map(CT.get);
  return `<details class="how" ${S.howOpen ? "open" : ""} ontoggle="__app.howOpen = this.open"><summary><h3 style="display:inline">${T("howHead")}</h3></summary>
    ${intro ? intro.short : ""}<ol class="how-steps">${steps.map((c) => `<li><b>${esc(c.title.replace(/^\d+\.\s*/, ""))}</b> ${DT.infoBtn(c.id)}<div>${c.short}</div></li>`).join("")}</ol></details>`;
}
function glossary() {
  return `<h3>${T("glossaryHead")}</h3><div class="glossary">${CT.ids("glossary").map(CT.get)
    .map((c) => `<span class="gl-item"><a href="#" data-info="${c.id}">${esc(c.title)}</a></span>`).join("")}</div>`;
}
function topicLink(id, text) { return CT.get(id) ? `<div class="topic-link"><a href="#" class="info-link" data-info="${id}">${esc(text)}</a></div>` : ""; }

/** Zamčené parametry (profil) a skrytá nabídka předvoleb. */
function applyParamLocks(box) {
  if (C("params.locked")) box.querySelectorAll("input, select, calcite-button").forEach((e) => { e.disabled = true; });
  if (!C("params.presets")) box.querySelector("#presetSel")?.closest(".ctl")?.remove();
}

function radios(name, opts, cur) {
  return `<div class="opts">${Object.entries(opts).map(([v, l]) => `<label><input type="radio" name="${name}" value="${v}" ${String(cur) === v ? "checked" : ""}> ${esc(l)}</label>`).join("")}</div>`;
}
function slider(id, min, max, step, val, show = (x) => x) {
  return `<div class="row2"><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${val}" style="flex:1"><span class="val" id="${id}_v">${show(val)}</span></div>`;
}

function renderParams(sd = MAIN) {
  const p = sd.p, K = sd.key;
  const codeRows = model.bpejCtvrtaCislice.map((r) => `<label title="${esc(r.popis_region_0_5)}"><input type="checkbox" name="${K}code" value="${r.kod}" ${p.terrain.excludedCodes.includes(r.kod) ? "checked" : ""} ${p.terrain.source === "DEM" ? "disabled" : ""}> ${r.kod}: ${esc(r.popis_region_0_5)}</label>`).join("");
  const classes = ["1", "2", "3", "4", "5"].map((c) => `<label><input type="checkbox" name="${K}cls" value="${c}" ${p.soil.classes.includes(c) ? "checked" : ""}> ${["I", "II", "III", "IV", "V"][c - 1]}</label>`).join("");
  const og = (label, html) => (sd.saved ? `<optgroup label="${esc(label)}">${html}</optgroup>` : html);
  const presetCtl = `<div class="ctl" data-g="preset">${head("preset", "preset")}
      <select id="${K}presetSel">${og(T("ab.presets"), Object.keys(model.presets).map((k) => `<option value="${k}" ${sd.preset === k ? "selected" : ""}>${esc(presetName(k))}</option>`).join(""))}
      ${sd.saved && S.saved.length ? og(T("ab.saved"), S.saved.map((e) => `<option value="s:${e.id}" ${sd.preset === "s:" + e.id ? "selected" : ""}>${esc(e.name)}</option>`).join("")) : ""}
      <option value="custom" ${sd.preset === "custom" ? "selected" : ""} disabled>${T("custom")}</option></select></div>`;
  if (p.method === "raster") return renderParamsRaster(presetCtl, sd);
  sd.box().innerHTML = `<h3>${T("paramsHead")}</h3>
    ${presetCtl}
    <div class="ctl" data-g="grid">${head("grid", "pGrid")}${radios(K + "grid", OPT("grid", "gridOpts"), p.grid)}</div>
    <div class="ctl" data-g="measure">${head("measure", "pMeasure")}${radios(K + "measure", OPT("measure", "measureOpts"), p.measure)}</div>
    <div class="ctl" data-g="terrain">${head("terrain", "pTerrain")}${radios(K + "tsrc", OPT("terrain", "terrainOpts"), p.terrain.source)}
      ${p.terrain.source === "DEM" ? `<div class="muted">${T("demRule")}</div>` : `<details><summary class="muted">${T("pTerrainCodes")}</summary><div class="opts">${codeRows}</div></details>`}
      <div class="muted">${T("pThreshold")}</div>${slider(K + "tthr", 0.05, 1, 0.05, p.terrain.threshold, pct)}</div>
    <div class="ctl" data-g="soil">${head("soil", "pSoil")}${radios(K + "smode", OPT("soil", "soilOpts"), p.soil.mode)}
      <div class="muted">${T("pSoilClasses")}</div><div class="opts inline">${classes}</div>
      <div class="muted">${T("pThreshold")}</div>${slider(K + "sthr", 0.05, 1, 0.05, p.soil.threshold, pct)}</div>
    <div class="ctl" data-g="protected">${head("protected", "pProt")}${radios(K + "pvar", OPT("protected", "protOpts"), p.protected.variant)}
      <div class="muted">${T("pOverlap")}</div>${slider(K + "pthr", 0, 100, 1, p.protected.thresholdPct, (x) => x + " %")}</div>
    <div class="ctl" data-g="area">${head("area", "pArea")}${radios(K + "amode", OPT("area", "areaOpts"), p.area.mode)}
      <div class="muted">${T("pMinHa")}</div>${slider(K + "amin", 0.1, 5, 0.1, p.area.minHa, (x) => Number(x).toFixed(1) + " ha")}</div>
    <div class="ctl" data-g="norm">${head("norm", "pNorm")}${radios(K + "norm", OPT("norm", "normOpts"), p.normalization)}
      ${p.normalization === "fuzzy" ? `<div class="bounds"><span></span><span class="muted">${T("boundsFull")}</span><span class="muted">${T("boundsZero")}</span>
        ${Object.entries(p.fuzzy).map(([f, [a, b]]) => `<span>${f}</span><input type="number" data-f="${f}" data-i="0" value="${a}"><input type="number" data-f="${f}" data-i="1" value="${b}">`).join("")}</div>` : ""}</div>
    <div class="ctl" data-g="weights">${head("weights", "pWeights")}
      ${FACTORS.map((f) => `<div class="w-row"><span>${esc(factorName(f))}</span><input type="range" min="0" max="1" step="0.05" value="${p.weights[f]}" data-w="${f}"><span class="val" id="${K}w_${f}">${wfmt(sd.res.weights[f])}</span></div>`).join("")}
      <div class="muted">${T("weightsNote")}</div></div>
    <div class="ctl" data-g="topN">${head("topN", "pTopN")}${slider(K + "topn", 5, 20, 1, p.topN)}</div>
    <div class="btns"><calcite-button id="${K}resetBtn" appearance="outline" scale="s" icon-start="reset">${T("reset")}</calcite-button>
      ${K ? "" : `<calcite-button id="linkBtn" appearance="transparent" scale="s" icon-start="link">${T("copyLink")}</calcite-button>`}</div>`;

  const box = sd.box();
  const on = (sel, ev, fn) => box.querySelectorAll(sel).forEach((e) => e.addEventListener(ev, () => fn(e)));
  const rerender = () => { renderParams(sd); sd.recompute("ui"); };
  on(`#${K}presetSel`, "change", (e) => { sd.setPreset(e.value); });
  on(`input[name=${K}grid]`, "change", (e) => { p.grid = e.value; sd.recompute("grid"); });
  on(`input[name=${K}measure]`, "change", (e) => { p.measure = e.value; sd.recompute("measure"); });
  on(`input[name=${K}tsrc]`, "change", (e) => { p.terrain.source = e.value; rerender(); });
  on(`input[name=${K}code]`, "change", () => { p.terrain.excludedCodes = [...box.querySelectorAll(`input[name=${K}code]:checked`)].map((x) => x.value).sort(); sd.recompute("codes"); });
  on(`input[name=${K}smode]`, "change", (e) => { p.soil.mode = e.value; sd.recompute("soil"); });
  on(`input[name=${K}cls]`, "change", () => { p.soil.classes = [...box.querySelectorAll(`input[name=${K}cls]:checked`)].map((x) => x.value).sort(); sd.recompute("classes"); });
  on(`input[name=${K}pvar]`, "change", (e) => { p.protected.variant = e.value; sd.recompute("protected"); });
  on(`input[name=${K}amode]`, "change", (e) => { p.area.mode = e.value; sd.recompute("area"); });
  on(`input[name=${K}norm]`, "change", (e) => { p.normalization = e.value; rerender(); });
  on(".bounds input", "change", (e) => { p.fuzzy[e.dataset.f][+e.dataset.i] = Number(e.value); sd.recompute("bounds"); });
  const sl = (id, fn, show) => on(`#${id}`, "input", (e) => { fn(Number(e.value)); box.querySelector(`#${id}_v`).textContent = show(Number(e.value)); sd.recompute(id); });
  sl(K + "tthr", (x) => { p.terrain.threshold = x; }, pct);
  sl(K + "sthr", (x) => { p.soil.threshold = x; }, pct);
  sl(K + "pthr", (x) => { p.protected.thresholdPct = x; }, (x) => x + " %");
  sl(K + "amin", (x) => { p.area.minHa = Math.round(x * 10) / 10; }, (x) => Number(x).toFixed(1) + " ha");
  sl(K + "topn", (x) => { p.topN = x; }, (x) => x);
  on("input[data-w]", "input", (e) => { p.weights[e.dataset.w] = Number(e.value); sd.recompute("weights"); });
  on(`#${K}resetBtn`, "click", () => { sd.p = clone(model.presets.BASE); sd.preset = "BASE"; rerender(); });
  on("#linkBtn", "click", async () => {
    const u = location.origin + location.pathname + `?view=${S.view}&lang=${lang}` + (S.preset === "custom" ? "" : `&preset=${S.preset}`) + location.hash;
    try { await navigator.clipboard.writeText(u); } catch { /* bez schránky */ }
    box.querySelector("#linkBtn").textContent = T("copied");
  });
  applyParamLocks(box);
  markChanged(sd);
}

/** H9: rastrový postup – živě jen váhy, minimální plocha (nad nemaskovanými buňkami) a top-N. */
function renderParamsRaster(presetCtl, sd = MAIN) {
  const p = sd.p, K = sd.key;
  sd.box().innerHTML = `<h3>${T("paramsHead")}</h3>${presetCtl}
    ${lay() ? `<div class="h9note">${CT.get("params:h9")?.full ?? ""}</div>` : `<div class="h9note"><b>${esc(T("h9.head"))}</b><br>${esc(T("h9.paramsNote", model.h9Rastr.cellM))}</div>`}
    <div class="ctl" data-g="area"><label class="h">${T("h9.pArea")}</label>${slider(K + "amin", 0.1, 5, 0.1, p.area.minHa, (x) => Number(x).toFixed(1) + " ha")}</div>
    <div class="ctl" data-g="weights">${head("weights", "pWeights")}
      ${FACTORS.map((f) => `<div class="w-row"><span>${esc(factorName(f))}</span><input type="range" min="0" max="1" step="0.05" value="${p.weights[f]}" data-w="${f}"><span class="val" id="${K}w_${f}">${wfmt(sd.res.weights[f])}</span></div>`).join("")}
      <div class="muted">${T("weightsNote")}</div></div>
    <div class="ctl" data-g="topN">${head("topN", "pTopN")}${slider(K + "topn", 5, 20, 1, p.topN)}</div>
    <div class="btns"><calcite-button id="${K}resetBtn" appearance="outline" scale="s" icon-start="reset">${T("reset")}</calcite-button></div>`;
  const box = sd.box();
  const on = (sel, ev, fn) => box.querySelectorAll(sel).forEach((e) => e.addEventListener(ev, () => fn(e)));
  on(`#${K}presetSel`, "change", (e) => { sd.setPreset(e.value); });
  const sl = (id, fn, show) => on(`#${id}`, "input", (e) => { fn(Number(e.value)); box.querySelector(`#${id}_v`).textContent = show(Number(e.value)); sd.recompute(id); });
  sl(K + "amin", (x) => { p.area.minHa = Math.round(x * 10) / 10; }, (x) => Number(x).toFixed(1) + " ha");
  sl(K + "topn", (x) => { p.topN = x; }, (x) => x);
  on("input[data-w]", "input", (e) => { p.weights[e.dataset.w] = Number(e.value); sd.recompute("weights"); });
  on(`#${K}resetBtn`, "click", () => sd.setPreset("BASE"));
  applyParamLocks(box);
  markChanged(sd);
}

/** Přepnutí předvolby; u H9 se zapne vrstva oblastí Locate Regions. */
function setPreset(k) {
  S.params = clone(model.presets[k]);
  S.preset = k;
  if (ctxMap.regions) { S.layersOn.regions = S.params.method === "raster"; applyLayerVisibility(); }
  renderLeft(true);
  recompute("preset");
}

function markChanged(sd = MAIN) {
  const p = sd.p, B = sd.ref(), K = sd.key;
  const ch = { grid: p.grid !== B.grid, measure: p.measure !== B.measure, terrain: !sameJ(p.terrain, B.terrain), soil: !sameJ(p.soil, B.soil),
    protected: !sameJ(p.protected, B.protected), area: !sameJ(p.area, B.area), norm: p.normalization !== B.normalization || !sameJ(p.fuzzy, B.fuzzy),
    weights: !sameJ(p.weights, B.weights), topN: p.topN !== B.topN };
  sd.box()?.querySelectorAll(".ctl[data-g]").forEach((c) => c.classList.toggle("changed", !!ch[c.dataset.g]));
  for (const f of FACTORS) { const e = $(`#${K}w_${f}`); if (e) e.textContent = wfmt(sd.res.weights[f]); }
  const sel = $(`#${K}presetSel`);
  if (sel) sel.value = sd.preset;
}

// ------------------------------------------------------------------ pravý panel
function renderRight() {
  if (P8()) return;   // pohled 8: pravý panel kreslí renderAll8
  if (AB()) { $("#rightShell").collapsed = false; return renderSideAB("B"); }
  const el = $("#right");
  $("#rightShell").collapsed = C("panel.rightAuto") && !S.selected;   // pohled 1: panel jen po kliknutí na parcelu
  let html = "";
  if (C("b.compare")) html += lay() ? renderChangesLay() : renderCompare();
  if (C("b.intentCheck")) html += lay() ? renderIntentChecksLay() : renderIntentChecks();
  html += S.selected ? renderCard(S.selected) : `<div class="hint">${T("clickHint")}</div>`;
  el.innerHTML = html;
  wireFav(el);
  el.querySelectorAll("[data-pid]").forEach((e) => e.addEventListener("click", () => {
    select(e.dataset.pid, "chip");
    view.goTo({ target: graphicsById.get(e.dataset.pid).geometry.extent.expand(10) });
  }));
}

function nameOf(pid) { const a = attrsById.get(pid); return `${a.KU_NAZEV} ${a.PARCELA}`; }

function renderCompare() {
  const c = S.cmp;
  const chips = (arr, cls) => arr.map((pid) => `<span class="${cls}" data-pid="${pid}">${esc(nameOf(pid))}</span>`).join("");
  return `<div class="sec cmp" data-aoi="compare"><h3>${T("cmpHead")} <span class="muted">(${S.preset === "custom" ? T("custom") : S.preset})</span></h3>
    <div class="kv"><span>${T("jaccard")}</span><span class="big">${fmt(c.jaccard, 2)}</span></div>
    <div class="kv"><span>${T("tau")}</span><span class="big">${fmt(c.tau, 2)}</span></div>
    ${c.added.length ? `<div class="muted">${T("added")}</div><div class="chips">${chips(c.added, "add")}</div>` : ""}
    ${c.dropped.length ? `<div class="muted">${T("dropped")}</div><div class="chips">${chips(c.dropped, "drop")}</div>` : ""}</div>`;
}

/** Laicky: změny oproti výchozímu výpočtu větami, bez statistik. */
function renderChangesLay() {
  const ch = LAY.changes(S.cmp, S.params, model.presets.BASE, S.res, S.base, nameOf);
  const chips = (arr, cls) => arr.map((pid) => `<span class="${cls}" data-pid="${pid}">${esc(nameOf(pid))}</span>`).join("");
  return `<div class="sec cmp" data-aoi="compare"><h3>${T("lay.chg.head")}</h3>${ch.lines.map((l) => `<p class="lay-p">${esc(l)}</p>`).join("")}
    ${ch.added.length ? `<div class="muted">${T("lay.chg.added")}</div><div class="chips">${chips(ch.added, "add")}</div>` : ""}
    ${ch.dropped.length ? `<div class="muted">${T("lay.chg.dropped")}</div><div class="chips">${ch.dropped.map((d) => `<span class="drop" data-pid="${d.pid}">${esc(d.name)}</span> <span class="muted">${esc(d.why)}</span>`).join("<br>")}</div>` : ""}</div>`;
}
function renderIntentChecksLay() {
  const top = S.res.ranking.slice(0, S.params.topN).map((pid) => attrsById.get(pid));
  return `<div class="sec" data-aoi="intentCheck"><h3>${T("lay.checkHead")}</h3><ul class="checks">${LAY.intentChecks(S.params, top).map(([c, t]) => `<li class="${c}">${esc(t)}</li>`).join("")}</ul></div>`;
}

/** Kontrola záměru: věty záměru jako testy nad nejlepšími parcelami – nezávisle na zvolené konfiguraci. */
function renderIntentChecks() {
  const top = S.res.ranking.slice(0, S.params.topN).map((pid) => attrsById.get(pid));
  const items = [];
  const mvGrid = ["ZABAGED_OSM", "OSM"].includes(S.params.grid);
  items.push(mvGrid ? ["ok", T("checks.grid.ok")] : ["bad", T("checks.grid.bad", T(`gridOpts.${S.params.grid}`))]);
  const dmax = Math.max(...top.map((a) => a.F1_VN_HRANA ?? 0));
  items.push(["info", T("checks.gridDist", fmt(dmax, 0))]);
  const nProt = top.filter((a) => (a.C3_PCT_VSE ?? 0) > 0).length;
  items.push(nProt ? ["bad", T("checks.prot.bad", nProt)] : ["ok", T("checks.prot.ok")]);
  const nSoil = top.filter((a) => (a.PODIL_TR_I_II ?? 0) >= 0.5).length;
  items.push(nSoil ? ["bad", T("checks.soil.bad", nSoil)] : ["ok", T("checks.soil.ok")]);
  const nTer = top.filter((a) => (a.PODIL_C4_VYL ?? 0) >= 0.5 || (a.PODIL_C4_VYL_DEM ?? 0) >= 0.5).length;
  items.push(nTer ? ["bad", T("checks.terrain.bad", nTer)] : ["ok", T("checks.terrain.ok")]);
  const nSmall = top.filter((a) => (a.VYMERA_M2 ?? 0) < 1e4).length;
  items.push(nSmall ? ["bad", T("checks.size.bad", nSmall)] : ["ok", T("checks.size.ok")]);
  return `<div class="sec" data-aoi="intentCheck"><h3>${T("intentCheckHead")}</h3><ul class="checks">${items.map(([c, t]) => `<li class="${c}">${esc(t)}</li>`).join("")}</ul></div>`;
}

function factorLabel(f) {
  const p = S.params;
  if (p.method === "raster") return `${f === "F1" ? `${T("factor.F1")}: ${T(`gridOpts.${p.grid}`)}` : T(`factor.${f}`)} (${T("h9.cellMean")})`;
  if (f === "F1") return `${T("factor.F1")}: ${T(`gridOpts.${p.grid}`)}`;
  if (f === "F3") return `${T("factor.F3")} (${p.terrain.source === "DEM" ? "DMR 5G" : "BPEJ"})`;
  return T(`factor.${f}`);
}

function renderCard(pid) {
  const r = S.res.res.get(pid), a = attrsById.get(pid);
  const head = `<h2>${favBadge(pid)}${esc(a.KU_NAZEV)} ${esc(a.PARCELA)}</h2>${favRow(pid)}<div class="muted">${fmt(a.VYMERA_HA, 2)} ha · ${T("cardHead")} ${esc(pid)}</div>`;
  const status = r.excluded
    ? `<span class="status no">${T("excluded")}</span>`
    : `<span class="status ok">${T("suitable")}</span> ${T("rankOf", r.rank, S.res.counts.suitable)} · ${T("score")} <b>${fmt(r.score, SD())}</b>${r.top ? ` · ${T("inTop")}` : ""}`;
  let layPart = "";
  if (lay() || both()) {
    const L = LAY.card(r, S.res.counts.suitable, S.params);
    let lh = `<p class="lay-p"><span class="status ${r.excluded ? "no" : "ok"}">${r.excluded ? T("excluded") : T("suitable")}</span> ${esc(L.status)}</p>`;
    if (r.excluded && C("card.reasons")) lh += `<ul class="reasons lay">${L.reasons.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>`;
    if (!r.excluded && C("card.factors")) {
      lh += `<h3 style="margin-top:.8rem">${T("lay.card.contribHead")}</h3><div class="laybars">${L.bars.map((b) => `<span>${esc(LAY.factorName(b.f, S.params))}</span><div class="bar"><span class="${b.f}" style="width:${(b.w * 100).toFixed(0)}%"></span></div>`).join("")}</div>
        <p class="lay-p">${esc(L.strengths)}</p>`;
    }
    if (lay()) {
      const nums = C("card.factors") && !r.excluded ? `<details class="more"><summary>${T("lay.card.numbers")}</summary><div class="more-body">${factorTable(r, a)}</div></details>` : "";
      return `<div class="sec card" data-aoi="card">${head}${lh}${nums}</div>`;
    }
    // obojí (pohled 6): jen věty navíc k odborné kartě – důvody nebo silné stránky
    layPart = `<div class="lay-card">${r.excluded ? `<ul class="reasons lay">${L.reasons.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : `<p class="lay-p">${esc(L.strengths)}</p>`}</div>`;
  }
  let html = `<div class="sec card" data-aoi="card">${head}<p>${status}</p>${layPart}`;
  if (r.excluded && C("card.reasons")) html += `<div class="muted">${T("whyExcluded")}</div><ul class="reasons">${r.reasons.map((x) => `<li>${esc(T(`reason.${x.rule}`, x))}</li>`).join("")}</ul>`;
  if (C("card.factors")) html += factorTable(r, a);
  if (C("card.measured")) html += measuredTable(r, a);
  if (C("card.across")) html += acrossTable(r, pid);
  return html + "</div>";
}

function factorTable(r) {
  const unit = (f) => T(`factorUnit.${f}`);
  return `<h3 style="margin-top:.8rem">${T("factorsHead")}</h3><table class="fac"><tr><th></th><th>${T("fRaw")}</th><th>${T("fNorm")}</th><th>${T("fW")}</th><th>${T("fC")}</th></tr>
    ${FACTORS.map((f) => {
      const raw = r.raw[f], n = r.norm?.[f], c = r.contrib?.[f];
      return `<tr><td>${f} ${esc(factorLabel(f))}</td><td>${raw == null ? "–" : unit(f) ? fmt(raw, 0) + " " + unit(f) : fmt(raw, 2)}</td>
        <td>${n == null ? "–" : fmt(n, 2)}</td><td>${fmt(S.res.weights[f], 2)}</td>
        <td><div class="bar"><span class="${f}" style="width:${c == null ? 0 : (c * 100 / Math.max(...FACTORS.map((x) => S.res.weights[x] || 0.0001))).toFixed(0)}%"></span></div></td></tr>`;
    }).join("")}</table>`;
}

function measuredTable(r, a) {
  return `<h3 style="margin-top:.8rem">${T("measuredHead")}</h3><dl class="meas">
    <dt>${T("soilI_II")}</dt><dd>${pct(a.PODIL_TR_I_II)}</dd>
    <dt>${T("terrainBpej")}</dt><dd>${pct(a.PODIL_C4_VYL)}</dd>
    <dt>${T("terrainDem")}</dt><dd>${pct(a.PODIL_C4_VYL_DEM)}</dd>
    <dt>${T("slope")}</dt><dd>${a.SKLON_PRUMER == null ? "–" : fmt(a.SKLON_PRUMER, 1) + "°"}</dd>
    <dt>${T("bpejCodes")}</dt><dd>${esc(a.BPEJ_KODY || "–")}</dd>
    <dt>${T("protectedOv")}</dt><dd>${esc(a.C3_DETAIL || T("none"))}</dd>
    ${r.raster ? `<dt>${T("h9.masked")}</dt><dd>C2 ${pct(r.masks.C2)}, C3 ${pct(r.masks.C3)}, C4 ${pct(r.masks.C4)}</dd>
      <dt>${T("h9.okArea")}</dt><dd>${fmt(r.okHa, 2)} ha</dd>` : ""}</dl>
    ${r.raster && !r.excluded && (r.masks.C2 || r.masks.C3 || r.masks.C4) ? `<div class="h9note">${esc(T("h9.partial", r.masks))}</div>` : ""}`;
}

function acrossTable(r, pid) {
  return `<h3 style="margin-top:.8rem">${T("acrossHead")}</h3><div class="across">
    ${Object.entries(S.presetRes).map(([k, R]) => { const x = R.res.get(pid); return `<span class="${x.excluded ? "x" : ""} ${k === S.preset ? "cur" : ""}" title="${esc(model.popis[k][lang] || "")}">${k} ${x.excluded ? "×" : x.rank}</span>`; }).join("")}
    ${S.preset === "custom" ? `<span class="cur">${T("current")} ${r.excluded ? "×" : r.rank}</span>` : ""}</div>`;
}

/** Laický popis hodnocení: úvod + řádek pro každý faktor (u H9 jen jedna věta). */
function scoringLay() {
  const lines = LAY.factorLines(S.params, model.presets.BASE, S.res);
  if (!lines.length) return `<p class="lay-p">${esc(LAY.scoring(S.params, S.res.weights))}</p>`;
  return `<p class="lay-p">${esc(T("lay.fx.intro", S.res.counts.suitable))}</p><ul class="rules lay fx">${lines.map((x) =>
    `<li class="${x.chg && C("b.params") ? "chg" : ""}"><b>${esc(x.name[0].toUpperCase() + x.name.slice(1))}</b> <span class="fx-w">${Math.round(x.w * 100)} %</span>: ${esc(x.text)}</li>`).join("")}</ul>`;
}

// ------------------------------------------------------------------ strany panelu parametrů (hlavní / A / B)
const MAIN = {
  key: "", saved: false, box: () => $("#paramsBox"),
  get p() { return S.params; }, set p(v) { S.params = v; },
  get preset() { return S.preset; }, set preset(v) { S.preset = v; },
  get res() { return S.res; }, ref: () => model.presets.BASE,
  recompute: (r) => recompute(r), setPreset: (k) => setPreset(k),
};
const SIDES = {};
function side(k) {
  return SIDES[k] ??= {
    key: k, saved: true, box: () => $(`#params${k}`),
    get p() { return S.ab[k].params; }, set p(v) { S.ab[k].params = v; },
    get preset() { return S.ab[k].preset; }, set preset(v) { S.ab[k].preset = v; },
    get res() { return S.ab[`res${k}`]; }, ref: () => S.ab[k === "A" ? "B" : "A"].params,   // zvýraznit, v čem se A a B liší
    recompute: (r) => recomputeAB(r), setPreset: (v) => abSetPreset(k, v),
  };
}

// ------------------------------------------------------------------ pohled 7: porovnání A | B (etapa 2)
const AB_KEY = "ihsi2027.ab.v1";
function initAB() {
  if (S.ab) return;
  let st = null;
  try { st = JSON.parse(store?.getItem(AB_KEY) || "null"); } catch { /* poškozené */ }
  const mk = (k) => ({ params: clone(model.presets[k]), preset: k });
  S.ab = { A: st?.A?.params ? st.A : mk("BASE"), B: st?.B?.params ? st.B : mk(model.presets.H3b ? "H3b" : "BASE"), mode: "diff", layout: "one", cell: null, pop: false };
  computeAB();
}
function presetOf(p) {
  const k = Object.entries(model.presets).find(([, q]) => sameJ(q, p))?.[0];
  if (k) return k;
  const e = S.saved.find((x) => WS.sameParams(x.params, p));
  return e ? `s:${e.id}` : "custom";
}
function abLabel(k) {
  const pr = S.ab[k].preset;
  return pr.startsWith("s:") ? S.saved.find((e) => `s:${e.id}` === pr)?.name ?? pr : pr === "custom" ? T("ab.custom") : presetName(pr);
}
function computeAB() {
  const a = S.ab;
  for (const k of ["A", "B"]) a[k].preset = presetOf(a[k].params);
  a.resA = evaluate(ctx, a.A.params);
  a.resB = evaluate(ctx, a.B.params);
  a.D = DF.diff(a.resA, a.resB, a.A.params.topN, a.B.params.topN);
  a.sum = ST.summary(a.resA, a.resB, a.A.params.topN);
  if (a.cell && !DF.cellPids(a.D, ...a.cell).length) a.cell = null;
  if (store) store.setItem(AB_KEY, JSON.stringify({ A: a.A, B: a.B }));
}
let pendingAB = false;
function recomputeAB(reason) {
  if (pendingAB) return;
  pendingAB = true;
  requestAnimationFrame(async () => {
    pendingAB = false;
    computeAB();
    if (reason) logEv("ab", { reason, A: S.ab.A.preset, B: S.ab.B.preset, changed: S.ab.D.changedState });
    await updateParcels();
    updateOverlay();
    updateSelection();
    await updateAbLayers();
    markChanged(side("A")); markChanged(side("B"));
    renderBottom();
  });
}
function abSetPreset(k, v) {
  if (v.startsWith("s:")) {
    const e = S.saved.find((x) => `s:${x.id}` === v);
    if (!e) return;
    S.ab[k].params = clone(e.params);
  } else S.ab[k].params = clone(model.presets[v]);
  S.ab[k].preset = v;
  renderSideAB(k);
  recomputeAB("preset");
}
/** Panel jedné strany: hlavička (A ← B / B ← A) + parametry; u A navíc vrstvy mapy. */
function renderSideAB(k) {
  const el = $(k === "A" ? "#left" : "#right"), o = k === "A" ? "B" : "A";
  el.innerHTML = `<div class="sec ab-side ab-${k}" data-aoi="ab${k}"><div class="ab-head"><span class="ab-tag">${k}</span><b>${T(`ab.head${k}`)}</b>
      <button type="button" class="lnk" data-copy title="${esc(T(k === "A" ? "ab.copyBAt" : "ab.copyABt"))}">${T(k === "A" ? "ab.copyBA" : "ab.copyAB")}</button></div></div>
    <div class="sec" id="params${k}" data-aoi="params${k}"></div>
    ${k === "A" && C("b.layers") ? `<div class="sec" id="layersBox" data-aoi="layersBox"></div>` : ""}`;
  renderParams(side(k));
  if (k === "A" && C("b.layers")) renderLayers();
  el.querySelector("[data-copy]").addEventListener("click", () => { S.ab[k] = clone(S.ab[o]); renderSideAB(k); recomputeAB(`copy${o}${k}`); });
}
function catOf(pid) {
  if (P8() && S.p8?.mapRes) return category(S.p8.mapRes.res.get(pid));
  if (!AB() || !S.ab) return category(S.res.res.get(pid));
  const m = S.ab.mode;
  if (m === "diff") return S.ab.D.rows.get(pid)?.cat ?? "";
  return category((m === "A" ? S.ab.resA : S.ab.resB).res.get(pid));
}
function currentRenderer() { return AB() && S.ab?.mode === "diff" ? diffRenderer() : parcelRenderer(); }
function diffRenderer() {
  const st = ABV.diffStyle(C("fmt.palette") === "gray");
  const out = { type: "simple-line", color: [110, 110, 110, 0.7], width: 0.4 };
  return { type: "unique-value", field: "CAT",
    uniqueValueInfos: DF.CATS.map((c) => ({ value: c, label: T(`ab.cat.${c}`), symbol: { type: "simple-fill", style: st[c].style, color: st[c].color, outline: out } })),
    defaultSymbol: { type: "simple-fill", color: [0, 0, 0, 0], outline: out } };
}
function overlayAB() {
  overlay.removeAll();
  const a = S.ab, m = a.mode;
  const outline = (pid, width, style = "solid", color = [0, 0, 0]) => overlay.add(new Graphic({ geometry: graphicsById.get(pid).geometry,
    symbol: { type: "simple-fill", color: [0, 0, 0, 0], outline: { type: "simple-line", color, width, style } } }));
  const label = (pid, text, color = [0, 0, 0]) => { if (C("fmt.labels")) overlay.add(new Graphic({ geometry: centroidOf(pid),
    symbol: { type: "text", text, color, haloColor: "white", haloSize: 1.5, font: { size: 11, weight: "bold" } } })); };
  if (m !== "diff") {
    const R = m === "A" ? a.resA : a.resB;
    for (const pid of R.ranking.slice(0, a[m].params.topN)) { outline(pid, 2); label(pid, String(R.res.get(pid).rank)); }
    return;
  }
  for (const r of a.D.rows.values()) {
    if (r.top === "both") { outline(r.pid, 2); label(r.pid, r.rA === r.rB ? String(r.rB) : `${r.rA}→${r.rB}`); }
    else if (r.top === "in") { outline(r.pid, 3.2); label(r.pid, `▲${r.rB}`); }
    else if (r.top === "out") { outline(r.pid, 2, "dash", [70, 70, 70]); label(r.pid, `▼${r.rA}`, [70, 70, 70]); }
  }
}
function setModeAB(m) {
  if (!S.ab || S.ab.mode === m || S.ab.layout !== "one") return;
  S.ab.mode = m;
  parcelsLayer.renderer = currentRenderer();
  updateParcels().then(updateOverlay);
  renderAbBar();
}
/** Lišta nad mapou: Jen A | Rozdíl | Jen B, prohodit. */
function renderAbBar() {
  const bar = $("#abBar");
  bar.hidden = !AB();
  if (!AB() || !S.ab) return;
  const seg = (cls, list, cur, key) => `<div class="ab-seg ${cls}">${list.map((m) => `<button type="button" data-${cls}="${m}" class="${cur === m ? "on" : ""}">${T(`${key}.${m}`)}</button>`).join("")}</div>`;
  const bw = C("fmt.palette") === "gray";
  bar.innerHTML = `${seg("lay", ["one", "swipe", "two"], S.ab.layout, "ab.layout")}
    ${S.ab.layout === "one" ? seg("m", ["A", "diff", "B"], S.ab.mode, "ab.mode") : ""}
    <button type="button" class="ab-swap" title="${esc(T("ab.swap"))}">⇄</button>
    <button type="button" class="ab-btn ${bw ? "on" : ""}" data-bw title="${esc(T("ab.bwT"))}">${T("ab.bw")}</button>
    <button type="button" class="ab-btn" data-png title="${esc(T("ab.pngT"))}">PNG</button>
    <span class="ab-names"><b>A</b> ${esc(abLabel("A"))} · <b>B</b> ${esc(abLabel("B"))}</span>`;
  bar.title = T("ab.holdHint");
  bar.querySelectorAll("[data-m]").forEach((b) => b.addEventListener("click", () => setModeAB(b.dataset.m)));
  bar.querySelectorAll("[data-lay]").forEach((b) => b.addEventListener("click", () => setLayoutAB(b.dataset.lay)));
  bar.querySelector("[data-bw]").addEventListener("click", () => setFmt("fmt.palette", bw ? SET.defaults(S.view)["fmt.palette"] === "gray" ? "ylgnbu" : SET.defaults(S.view)["fmt.palette"] : "gray"));
  bar.querySelector("[data-png]").addEventListener("click", () => abPng().catch((e) => console.error(e)));
  bar.querySelector(".ab-swap").addEventListener("click", () => {
    [S.ab.A, S.ab.B] = [S.ab.B, S.ab.A];
    renderSideAB("A"); renderSideAB("B");
    recomputeAB("swap");
  });
}
function renderBottomAB() {
  const a = S.ab, shell = $("#bottomShell");
  shell.hidden = false;
  renderAbBar();
  const o = {
    el: $("#bottom"), D: a.D, sum: a.sum, A: { params: a.A.params, res: a.resA }, B: { params: a.B.params, res: a.resB },
    selected: S.selected, cell: a.cell, pop: a.pop, bw: C("fmt.palette") === "gray", nameOf, favRow, favBadge, mapLegend: mapLegendItems(),
    factorLabel: (f) => `${f} ${T(`factor.${f}`)}`, reasonText: (x) => T(`reason.${x.rule}`, x),
    on: {
      cell: (c) => { a.cell = c; updateSelection(); renderBottom(); logEv("abCell", { cell: c }); },
      select: (pid) => { select(pid, "ab"); view.goTo({ target: graphicsById.get(pid).geometry.extent.expand(10) }); },
      pop: (v) => { a.pop = v; if (!v) DT.closeWindow(); renderBottom(); },
      csv: () => { const t = DF.toCsvRows(a.D, nameOf); download("ihsi2027_AB_kategorie.csv", ST.toCsv(t[0], t.slice(1)), "text/csv"); },
      json: () => download("ihsi2027_AB_nastaveni.json", JSON.stringify(abExport(), null, 1), "application/json"),
      fav: (pid) => toggleFavUI(pid), saveRes: (pid) => saveResult(pid),
    },
  };
  ABV.render(o);
  if (a.pop) {
    const body = DT.openHtml(esc(T("ab.cardHead")), `<div class="ab-card">${ABV.cardHtml(o)}</div>`, () => { a.pop = false; renderBottom(); });
    ABV.wire(body, o);
  }
}
/** JSON obou nastavení + souhrn – podklad pro 06_figures.py (2.5). */
function abExport() {
  const a = S.ab;
  return DF.exportAB({ name: abLabel("A"), preset: a.A.preset, params: a.A.params, res: a.resA },
    { name: abLabel("B"), preset: a.B.preset, params: a.B.params, res: a.resB }, a.D, a.sum,
    { data: dataVersion(), lang, layout: a.layout, mode: a.mode });
}

// ---- 2.4 režimy zobrazení pohledu 7: jedna mapa | opona A|B | dvě synchronizované mapy (= Obr. B)
let abLayers = null, view2 = null, swipe = null, activeView = null;
function abFeatureLayer(title) {
  const src = [...graphicsById.values()].map((g) => new Graphic({ geometry: g.geometry, attributes: { OBJECTID: g.attributes.OBJECTID, PID: g.attributes.PID, CAT: "" } }));
  return new FeatureLayer({ source: src, objectIdField: "OBJECTID", geometryType: "polygon", spatialReference: SR,
    fields: [{ name: "OBJECTID", type: "oid" }, { name: "PID", type: "string" }, { name: "CAT", type: "string" }],
    renderer: parcelRenderer(), title, listMode: "hide" });
}
function ensureAbLayers() {
  if (abLayers) return abLayers;
  abLayers = { A: abFeatureLayer("A"), B: abFeatureLayer("B"), B2: abFeatureLayer("B2"),
    ovA: new GraphicsLayer(), ovB: new GraphicsLayer(), ovB2: new GraphicsLayer(), cats: { A: new Map(), B: new Map(), B2: new Map() } };
  const i = view.map.layers.indexOf(parcelsLayer) + 1;
  view.map.addMany([abLayers.A, abLayers.B], i);
  view.map.addMany([abLayers.ovA, abLayers.ovB], view.map.layers.indexOf(overlay));
  return abLayers;
}
async function ensureView2() {
  if (view2) return view2;
  const L = ensureAbLayers();
  const bm = new TileLayer({ url: CONFIG.basemaps.ztm, effect: "grayscale(100%) opacity(55%)" });
  // kontext druhé mapy = kopie vrstev první mapy (stejná viditelnost), aby obě mapy byly srovnatelné
  L.ctx2 = Object.fromEntries(Object.entries(ctxMap).map(([k, l]) => [k, ctxLayer(...l.ctxArgs)]));
  view2 = new MapView({ container: "viewDiv2", map: new EsriMap({ basemap: { baseLayers: [bm] }, layers: [L.B2, ...Object.values(L.ctx2), L.ovB2] }),
    spatialReference: SR, constraints: { snapToZoom: false }, popupEnabled: false });
  await view2.when();
  view2.viewpoint = view.viewpoint.clone();
  // synchronizace: řídí ta mapa, se kterou uživatel právě pracuje
  for (const [a, b] of [[view, view2], [view2, view]]) {
    a.on(["pointer-enter", "pointer-down", "mouse-wheel", "key-down"], () => { activeView = a; });
    reactiveUtils.watch(() => a.viewpoint, (vp) => { if (activeView === a && S.ab?.layout === "two") b.viewpoint = vp; });
  }
  view2.on("click", async (ev) => {
    const h = await view2.hitTest(ev, { include: [L.B2] });
    select(h.results[0]?.graphic?.attributes.PID ?? null, "map2");
  });
  return view2;
}
function topOverlay(gl, R, n, special, mark) {
  gl.removeAll();
  for (const pid of R.ranking.slice(0, n)) {
    const sp = special.has(pid);
    gl.add(new Graphic({ geometry: graphicsById.get(pid).geometry, symbol: { type: "simple-fill", color: [0, 0, 0, 0],
      outline: { type: "simple-line", color: [0, 0, 0], width: sp ? 3.2 : 2, style: sp && mark === "▼" ? "dash" : "solid" } } }));
    if (C("fmt.labels")) gl.add(new Graphic({ geometry: centroidOf(pid), symbol: { type: "text", text: (sp ? mark : "") + R.res.get(pid).rank,
      color: [0, 0, 0], haloColor: "white", haloSize: 1.5, font: { size: 11, weight: "bold" } } }));
  }
}
async function updateAbLayers() {
  if (!abLayers || !AB() || S.ab.layout === "one") return;
  for (const [k, R] of [["A", S.ab.resA], ["B", S.ab.resB], ["B2", S.ab.resB]]) {
    if (k === "B2" && !view2) continue;
    const lyr = abLayers[k], cats = abLayers.cats[k], edits = [];
    for (const [pid, g] of graphicsById) {
      const c = category(R.res.get(pid));
      if (cats.get(pid) !== c) { cats.set(pid, c); edits.push(new Graphic({ attributes: { OBJECTID: g.attributes.OBJECTID, CAT: c } })); }
    }
    if (edits.length) await lyr.applyEdits({ updateFeatures: edits });
  }
  const dropped = new Set(S.ab.D.dropped), added = new Set(S.ab.D.added);
  topOverlay(abLayers.ovA, S.ab.resA, S.ab.A.params.topN, dropped, "▼");
  topOverlay(abLayers.ovB, S.ab.resB, S.ab.B.params.topN, added, "▲");
  if (view2) topOverlay(abLayers.ovB2, S.ab.resB, S.ab.B.params.topN, added, "▲");
}
/** Přepne rozvržení mapy podle S.ab.layout (mimo pohled 7 vždy jedna mapa). */
async function applyLayoutAB() {
  const lay = AB() && S.ab ? S.ab.layout : "one";
  document.body.classList.toggle("ab-two", lay === "two");
  $("#viewDiv2").hidden = lay !== "two";
  $("#mapTagA").hidden = $("#mapTagB").hidden = lay !== "two";
  if (lay !== "one") ensureAbLayers();
  if (abLayers) {
    for (const k of ["A", "ovA"]) abLayers[k].visible = lay !== "one";
    for (const k of ["B", "ovB"]) abLayers[k].visible = lay === "swipe";
    if (lay !== "one") for (const k of ["A", "B", "B2"]) abLayers[k].renderer = parcelRenderer();
  }
  parcelsLayer.visible = overlay.visible = lay === "one";
  if (lay === "swipe") {
    swipe ??= new Swipe({ view, leadingLayers: [abLayers.A, abLayers.ovA], trailingLayers: [abLayers.B, abLayers.ovB], position: 50 });
    if (!view.ui.find(swipe.id)) view.ui.add(swipe);
  } else if (swipe && view.ui.find(swipe.id)) view.ui.remove(swipe);
  layoutSplit();
  if (lay === "two") {
    await ensureView2();
    view2.viewpoint = view.viewpoint.clone();
    for (const [k, l] of Object.entries(abLayers.ctx2)) l.visible = ctxMap[k].visible;
  }
  await updateAbLayers();
}
/** Dvě mapy: rozdělit viditelnou plochu mezi panely (mapa je jinak i pod panely – content-behind) na dvě poloviny. */
function layoutSplit() {
  const two = document.body.classList.contains("ab-two");
  const v1 = $("#viewDiv"), v2 = $("#viewDiv2"), tA = $("#mapTagA"), tB = $("#mapTagB");
  if (!two) { v1.style.left = v1.style.right = ""; return; }
  const W = v1.parentElement.getBoundingClientRect().width;
  const L = $("#leftShell").collapsed ? 0 : $("#leftShell").getBoundingClientRect().width;
  const R = $("#rightShell").collapsed ? 0 : $("#rightShell").getBoundingClientRect().width;
  const mid = Math.round(L + (W - L - R) / 2);
  v1.style.left = `${L}px`; v1.style.right = `${W - mid + 2}px`;
  v2.style.left = `${mid + 2}px`; v2.style.right = `${R}px`;
  tA.style.left = `${L + 10}px`; tB.style.left = `${mid + 12}px`;
}
new ResizeObserver(() => layoutSplit()).observe(document.body);
for (const id of ["#leftShell", "#rightShell"]) new ResizeObserver(() => layoutSplit()).observe($(id));

function setLayoutAB(l) {
  if (!S.ab || S.ab.layout === l) return;
  S.ab.layout = l;
  logEv("abLayout", { layout: l });
  applyLayoutAB();
  renderAbBar();
}
/** Úprava jedné volby formátování v profilu aktuálního pohledu (např. černobíle z lišty pohledu 7). */
function setFmt(key, val) {
  const ov = { ...overridesOf(S.view) };
  if (SET.defaults(S.view)[key] === val) delete ov[key]; else ov[key] = val;
  S.profiles[S.view] = ov; persist();
  S.cfg = cfgOf(S.view);
  rerenderAll();
}

// ---- 2.5 export PNG s legendou (snímek mapy / obou map + legenda + souhrn)
const loadImg = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
function fillStyle(ctx2, s) {
  const c = Array.isArray(s.color) ? `rgba(${s.color.join(",")})` : s.color;
  if (!s.style || s.style === "solid") return c;
  const p = document.createElement("canvas"); p.width = p.height = 8;
  const g = p.getContext("2d"); g.strokeStyle = c; g.lineWidth = 1.4;
  const line = (x0, y0, x1, y1) => { g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke(); };
  if (s.style === "forward-diagonal" || s.style === "cross") { line(0, 8, 8, 0); line(-4, 4, 4, -4); line(4, 12, 12, 4); }
  if (s.style === "backward-diagonal" || s.style === "cross") { line(0, 0, 8, 8); line(-4, 4, 4, 12); line(4, -4, 12, 4); }
  if (s.style === "vertical") line(4, 0, 4, 8);
  if (s.style === "horizontal") line(0, 4, 8, 4);
  return ctx2.createPattern(p, "repeat");
}
async function abPng() {
  const a = S.ab, two = a.layout === "two";
  const shots = [await view.takeScreenshot({ format: "png" })];
  if (two && view2) shots.push(await view2.takeScreenshot({ format: "png" }));
  const imgs = await Promise.all(shots.map((s) => loadImg(s.dataUrl)));
  const diffMode = a.layout === "one" && a.mode === "diff";
  const st = ABV.diffStyle(C("fmt.palette") === "gray");
  const items = diffMode
    ? DF.CATS.map((c) => ({ s: st[c], label: `${T(`ab.cat.${c}`)} (${a.D.counts[c]})` }))
    : [...Object.entries(SCORE_COL).map(([k, c]) => ({ s: { color: c }, label: T(`legend.${k}`) })),
       ...Object.entries(EXCL).map(([k, s]) => ({ s, label: T(`legend.${k}`) }))];
  items.push({ ol: "solid", label: diffMode ? T("ab.topBoth") : T("ab.topAny") }, { ol: "thick", label: T("ab.topIn") }, { ol: "dash", label: T("ab.topOut") });
  for (const it of mapLegendItems()) if (it.sym && it.key !== "sel") items.push({ ln: it.sym, label: it.label });
  const W = imgs.reduce((s, i) => s + i.width, 0) + (imgs.length - 1) * 8, Hm = Math.max(...imgs.map((i) => i.height));
  const cols = Math.max(1, Math.floor(W / 300)), rowH = 22, legH = Math.ceil(items.length / cols) * rowH + 70;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = Hm + legH;
  const g = cv.getContext("2d");
  g.fillStyle = "#fff"; g.fillRect(0, 0, cv.width, cv.height);
  let x = 0;
  imgs.forEach((im, i) => {
    g.drawImage(im, x, 0);
    if (two) { g.fillStyle = "#fff"; g.fillRect(x + 8, 8, 34, 30); g.fillStyle = "#000"; g.font = "bold 22px sans-serif"; g.fillText(i ? "B" : "A", x + 16, 31); }
    x += im.width + 8;
  });
  g.fillStyle = "#000"; g.font = "bold 15px sans-serif";
  const mode = a.layout === "one" ? T(`ab.mode.${a.mode}`) : T(`ab.layout.${a.layout}`);
  g.fillText(`A: ${abLabel("A")}   ·   B: ${abLabel("B")}   (${mode})`, 10, Hm + 22);
  g.font = "13px sans-serif";
  g.fillText(`${T("ab.changed", a.D.changedState)} ${T("ab.topLine", a.D.dropped.length, a.D.added.length, a.A.params.topN)}  Jaccard ${fmt(a.sum.jaccard, 3)} · τ-b ${fmt(a.sum.tau, 3)}`, 10, Hm + 42);
  items.forEach((it, k) => {
    const cx = 10 + (k % cols) * Math.floor(W / cols), cy = Hm + 56 + Math.floor(k / cols) * rowH;
    if (it.ln) {
      const s = it.ln, dash = !s.st ? [] : /dot/.test(s.st) && !/dash/.test(s.st) ? [2, 3] : [6, 3];
      if (s.fill) { g.fillStyle = rgba(s.fill); g.fillRect(cx, cy, 28, 16); }
      g.strokeStyle = rgba(s.line); g.lineWidth = Math.max(1, s.w * 1.33); g.setLineDash(dash);
      if (s.fill) g.strokeRect(cx + 1, cy + 1, 26, 14); else { g.beginPath(); g.moveTo(cx, cy + 8); g.lineTo(cx + 28, cy + 8); g.stroke(); }
      g.setLineDash([]);
    } else if (it.ol) { g.strokeStyle = "#000"; g.lineWidth = it.ol === "thick" ? 3 : 2; g.setLineDash(it.ol === "dash" ? [5, 3] : []); g.strokeRect(cx + 2, cy + 2, 24, 12); g.setLineDash([]); }
    else { g.fillStyle = fillStyle(g, it.s); g.fillRect(cx, cy, 28, 16); g.strokeStyle = "#777"; g.lineWidth = 1; g.strokeRect(cx, cy, 28, 16); }
    g.fillStyle = "#000"; g.font = "12px sans-serif"; g.fillText(it.label, cx + 36, cy + 13);
  });
  g.fillStyle = "#555"; g.font = "11px sans-serif"; g.fillText(T("attribution"), 10, cv.height - 6);
  const link = document.createElement("a");
  link.href = cv.toDataURL("image/png");
  link.download = `ihsi2027_AB_${a.layout}_${a.mode}.png`;
  link.click();
  logEv("abPng", { layout: a.layout, mode: a.mode });
}

// ------------------------------------------------------------------ oblíbené parcely (etapa 3)
const P8 = () => SET.VIEWS[S.view]?.level === 8;
function persistFav() { if (store) WS.saveFav(store, S.fav); }
const favOf = (pid) => WS.favOf(S.fav, pid);
function favBadge(pid) { const f = favOf(pid); return f ? `<span class="fav-badge" title="${esc(T("fav.badge"))}">${esc(f.letter)}</span>` : ""; }
function favStar(pid) {
  const f = favOf(pid);
  return `<button type="button" class="fav-star ${f ? "on" : ""}" data-fav="${pid}" title="${esc(T(f ? "fav.remove" : "fav.add"))}">${f ? "★" : "☆"}</button>`;
}
/** Řádek pod názvem parcely v kartě: přidat / odebrat z oblíbených + uložit výsledek (nastavení + oblíbená). */
function favRow(pid, withSave = true) {
  const f = favOf(pid);
  return `<div class="fav-row"><button type="button" class="fav-btn ${f ? "on" : ""}" data-fav="${pid}">${f ? "★ " + esc(T("fav.remove")) : "☆ " + esc(T("fav.add"))}</button>
    ${withSave ? `<button type="button" class="lnk" data-saveres="${pid}" title="${esc(T("fav.saveResT"))}">${T("fav.saveRes")}</button>` : ""}
    ${f && f.note ? `<div class="fav-note">„${esc(f.note)}“</div>` : ""}</div>`;
}
function wireFav(root) {
  root.querySelectorAll("[data-fav]").forEach((b) => b.addEventListener("click", (ev) => { ev.stopPropagation(); toggleFavUI(b.dataset.fav); }));
  root.querySelectorAll("[data-saveres]").forEach((b) => b.addEventListener("click", (ev) => { ev.stopPropagation(); saveResult(b.dataset.saveres); }));
}
function toggleFavUI(pid) {
  const was = !!favOf(pid);
  S.fav = WS.toggleFav(S.fav, pid);
  persistFav();
  logEv("fav", { pid, on: !was });
  refreshFav();
}
/** „Uložit výsledek“: uloží aktuální nastavení (když ještě není) s otiskem výsledku a přidá parcelu do oblíbených. */
function saveResult(pid) {
  S.fav = WS.addFav(S.fav, pid); persistFav();
  const p = AB() ? S.ab.B.params : S.params, res = AB() ? S.ab.resB : S.res;
  const r = WS.add(S.saved, { ...WS.makeEntry(WS.suggestName(p, model.presets), p, dataVersion(), presetOf(p)), fp: WS.fingerprint(res, S.fav.map((f) => f.pid)) });
  S.saved = r.list; persistSaved();
  logEv("saveResult", { pid, name: r.entry.name, duplicate: r.duplicate });
  SV_UI.msg = T(r.duplicate ? "fav.savedDup" : "fav.saved", r.entry.name, favOf(pid).letter);
  refreshFav();
}
/** Překreslit vše, co ukazuje oblíbené (karta, seznam top-N, mapa, pohled 7 a 8). */
function refreshFav() {
  if (AB()) { renderBottom(); updateOverlay(); return; }
  if (P8()) { renderAll8(); return; }
  renderRight(); renderTopTable(); renderSaved(); updateOverlay();
}
function importFavFrom(obj, mode) {
  const r = WS.importFav(obj, S.fav, mode);
  if (r.added || mode === "replace") { S.fav = r.favs; persistFav(); }
}
/** Písmena oblíbených parcel v mapě (nad parcelou, aby nezakryla pořadí). */
function favLabels(gl) {
  for (const f of S.fav) {
    if (!graphicsById.has(f.pid)) continue;
    gl.add(new Graphic({ geometry: centroidOf(f.pid), symbol: { type: "text", text: f.letter, color: [150, 20, 20], haloColor: "white", haloSize: 2,
      yoffset: 13, font: { size: 12, weight: "bold", family: "sans-serif" } } }));
  }
}

// ------------------------------------------------------------------ pohled 8: porovnání parcel (etapa 3)
const P8_KEY = "ihsi2027.p8.v1";
const evalCache = new Map();
function resOf(params) {
  const k = WS.canon(params);
  if (!evalCache.has(k)) { if (evalCache.size > 60) evalCache.clear(); evalCache.set(k, evaluate(ctx, params)); }
  return evalCache.get(k);
}
function init8() {
  if (S.p8) return;
  let st = null;
  try { st = JSON.parse(store?.getItem(P8_KEY) || "null"); } catch { /* poškozené */ }
  S.p8 = { cols: st?.cols ?? null, ref: st?.ref ?? null, mapCol: st?.mapCol ?? null, tab: st?.tab ?? "matrix", sort: st?.sort ?? "mean",
    cmp: st?.cmp ?? [], showCols: false, msg: "", mapRes: null };
}
function save8() {
  const p = S.p8;
  if (store) store.setItem(P8_KEY, JSON.stringify({ cols: p.cols, ref: p.ref, mapCol: p.mapCol, tab: p.tab, sort: p.sort, cmp: p.cmp }));
}
/** Kandidáti na sloupce: aktuální nastavení (pohledy 3/5), uložená nastavení, předvolby. */
function colCandidates() {
  const favIds = S.fav.map((f) => f.pid);
  return [
    { id: "cur", name: T("p8.current"), params: S.params },
    ...S.saved.map((e) => ({ id: `s:${e.id}`, name: e.name, params: e.params,
      stale: (e.fp && WS.fingerprintDiff(Object.fromEntries(Object.entries(e.fp).filter(([p]) => favIds.includes(p))), resOf(e.params)).length > 0) || WS.dataChanged(e, dataVersion()) })),
    ...Object.keys(model.presets).map((k) => ({ id: `p:${k}`, name: k, params: model.presets[k] })),
  ];
}
function colIds8(cand) {
  let ids = (S.p8.cols || []).filter((id) => cand.some((c) => c.id === id));
  if (!ids.length) ids = S.saved.length ? S.saved.map((e) => `s:${e.id}`) : Object.keys(model.presets).map((k) => `p:${k}`);
  return ids;
}
function cols8() {
  const cand = colCandidates(), ids = colIds8(cand);
  return { cand, ids, cols: ids.map((id) => { const c = cand.find((x) => x.id === id); return { ...c, res: resOf(c.params) }; }) };
}
function renderAll8(mapToo = true) {
  init8();
  const { cand, ids, cols } = cols8();
  const p = S.p8;
  if (!ids.includes(p.ref)) p.ref = ids[0];
  if (!ids.includes(p.mapCol)) p.mapCol = ids[0];
  p.cmp = p.cmp.filter((x) => WS.isFav(S.fav, x));
  const mc = cols.find((c) => c.id === p.mapCol);
  const changedMap = p.mapRes !== mc.res;
  p.mapRes = mc.res; p.mapTopN = mc.params.topN;
  const common = { favs: S.fav, cols, nameOf, factorLabel: (f) => `${f} ${T(`factor.${f}`)}`, sel: S.selected, on: on8() };
  $("#left").innerHTML = PV.left({ ...common, cand, colIds: ids, ref: p.ref, mapCol: p.mapCol, cmp: p.cmp, msg: p.msg, showCols: p.showCols });
  PV.wire($("#left"), common);
  if (C("b.legend")) { $("#left").insertAdjacentHTML("beforeend", `<div class="sec" id="legendBox" data-aoi="legendBox"></div>`); renderLegend(); }
  $("#rightShell").collapsed = false;
  $("#right").innerHTML = PV.across({ ...common, pid: S.selected, ref: p.ref, fav: S.selected ? favOf(S.selected) : null, favRow: (pid) => favRow(pid, false),
    area: S.selected ? attrsById.get(S.selected).VYMERA_HA : 0 });
  PV.wire($("#right"), common); wireFav($("#right"));
  $("#bottomShell").hidden = false;
  $("#bottom").innerHTML = PV.bottom({ ...common, tab: p.tab, sort: p.sort, cmp: p.cmp, mapCol: p.mapCol });
  PV.wire($("#bottom"), common);
  if (mapToo || changedMap) updateParcels().then(updateOverlay);
  else updateOverlay();
}
function on8() {
  const p = S.p8, re = (m = false) => { save8(); renderAll8(m); };
  return {
    go: (pid) => { select(pid, "p8"); view.goTo({ target: graphicsById.get(pid).geometry.extent.expand(8) }); },
    unfav: (pid) => { S.fav = WS.removeFav(S.fav, pid); persistFav(); logEv("fav", { pid, on: false }); re(); },
    note: (pid, v) => { S.fav = WS.setNote(S.fav, pid, v); persistFav(); },
    cmp: (pid, on) => { logEv("p8cmp", { pid, on }); p.cmp = on ? [...new Set([...p.cmp, pid])].slice(-4) : p.cmp.filter((x) => x !== pid); if (on) p.tab = "side"; re(); },
    bulk: (kind, q) => {
      let pids = [];
      if (kind === "top") pids = p.mapRes.ranking.slice(0, p.mapTopN);
      else if (kind === "all") { const { cols } = cols8(); pids = [...new Set(cols.flatMap((c) => c.res.ranking.slice(0, c.params.topN)))]; }
      else pids = findParcels(q).slice(0, 1);
      const r = WS.addManyFav(S.fav, pids);
      S.fav = r.favs; persistFav();
      p.msg = kind === "search" && !pids.length ? T("p8.notFound", q || "")
        : kind === "search" && !r.added ? T("p8.already", nameOf(pids[0]), favOf(pids[0])?.letter ?? "") : T("p8.added", r.added);
      if (kind === "search" && pids.length) S.selected = pids[0];
      logEv("favBulk", { kind, added: r.added });
      re();
    },
    search: (q, dl) => { dl.innerHTML = findParcels(q).slice(0, 12).map((pid) => `<option value="${esc(nameOf(pid))}">`).join(""); },
    col: (id, on) => { const { cand } = cols8(); const ids = colIds8(cand); p.cols = on ? [...ids, id] : ids.filter((x) => x !== id); if (!p.cols.length) p.cols = ids; p.showCols = true; re(); },
    showCols: (o) => { p.showCols = o; },
    ref: (id) => { p.ref = id; re(); },
    map: (id) => { p.mapCol = id; logEv("p8map", { col: id }); re(true); },
    io: (k) => {
      if (k === "export") download(`ihsi2027_oblibene_a_nastaveni_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(WS.exportFile(S.saved, dataVersion(), S.fav), null, 1), "application/json");
      else if (k === "import") $("#p8file").click();
      else {
        const l = WS.encodeLink(S.saved, S.fav);
        if (!l) { p.msg = T("p8.linkLong"); re(); return; }
        const u = `${location.origin}${location.pathname}?view=8&lang=${lang}#ws=${l}`;
        navigator.clipboard?.writeText(u).catch(() => {});
        p.msg = T("p8.linkCopied"); re();
      }
    },
    file: async (f) => { await importFileObj(f); p.msg = T("p8.importedFav", S.fav.length); re(); },
    tab: (t) => { p.tab = t; logEv("p8tab", { tab: t }); re(); },
    sort: (k) => { p.sort = k; re(); },
    csv: () => { const { cols } = cols8(); const t = PCalc.matrixCsv(PCalc.matrix(S.fav, cols, p.sort), cols, nameOf); download("ihsi2027_matice_parcel.csv", ST.toCsv(t[0], t.slice(1)), "text/csv"); },
    cell: (pid, col) => { p.mapCol = col; S.selected = pid; logEv("p8cell", { pid, col }); save8(); renderAll8(true); updateSelection(); view.goTo({ target: graphicsById.get(pid).geometry.extent.expand(8) }); },
  };
}
/** Hledání parcely podle čísla („1154“, „Svinaře 1154“, „2296/28“). */
function findParcels(q) {
  const s = String(q || "").trim().toLowerCase();
  if (!s) return [];
  const out = [];
  for (const [pid, a] of attrsById) {
    const name = `${a.KU_NAZEV} ${a.PARCELA}`.toLowerCase();
    if (name === s || String(a.PARCELA).toLowerCase() === s || pid === s) out.unshift(pid);
    else if (name.includes(s)) out.push(pid);
  }
  return out;
}
function overlay8() {
  overlay.removeAll();
  const R = S.p8?.mapRes;
  if (!R) return;
  for (const pid of R.ranking.slice(0, S.p8.mapTopN)) {
    overlay.add(new Graphic({ geometry: graphicsById.get(pid).geometry, symbol: { type: "simple-fill", color: [0, 0, 0, 0], outline: { type: "simple-line", color: [0, 0, 0], width: 1.6 } } }));
    if (C("fmt.labels")) overlay.add(new Graphic({ geometry: centroidOf(pid), symbol: { type: "text", text: String(R.res.get(pid).rank), color: [0, 0, 0], haloColor: "white", haloSize: 1.5, font: { size: 10, weight: "bold" } } }));
  }
  for (const f of S.fav) {
    if (!graphicsById.has(f.pid)) continue;
    overlay.add(new Graphic({ geometry: graphicsById.get(f.pid).geometry, symbol: { type: "simple-fill", color: [150, 20, 20, 0.12], outline: { type: "simple-line", color: [150, 20, 20], width: 2.2 } } }));
  }
  favLabels(overlay);
}

// ------------------------------------------------------------------ hlavička, start
function renderHeader() {
  document.documentElement.lang = lang;
  $("#title").textContent = T("title");
  $("#subtitle").textContent = T("subtitle");
  const V = SET.VIEWS[S.view];
  const vs = $("#viewSwitch");
  vs.replaceChildren(...Object.keys(SET.VIEWS).map((k) => {
    const it = document.createElement("calcite-segmented-control-item");
    it.value = k; it.textContent = T(`view${k}`); it.checked = k === S.view; it.title = T(`viewName.${k}`);
    return it;
  }));
  const tb = document.createElement("calcite-segmented-control-item");   // stránka Tabulky (tables.html)
  tb.value = "tables"; tb.textContent = T("tablesNav"); tb.title = T("ds.tablesLink");
  vs.append(tb);
  vs.hidden = S.lock;
  $("#setBtn").hidden = S.exp;
  $("#setBtn").label = T("set.title"); $("#setBtn").title = T("set.title");
  $("#langBtn").textContent = T("lang");
  $("#logBtn").textContent = T("downloadLog");
  $("#logBtn").hidden = !S.logOn;
}

function setView(v) {
  if (S.linkProfile && S.linkProfile.v !== v) { S.linkProfile = null; hashSet("s", null); }   // sdílené nastavení platí jen pro svůj pohled
  S.view = v;
  S.cfg = cfgOf(v);
  configureDetails();
  logEv("view", { view: v });
  const u = new URL(location.href); u.searchParams.set("view", v); history.replaceState(null, "", u);
  renderHeader();
  applyLayerVisibility();
  rerenderAll();
}

function rerenderAll() {
  if (AB()) initAB(); else if (S.ab?.pop) { S.ab.pop = false; DT.closeWindow(); }
  if (P8()) init8();
  renderAbBar();
  applyLayoutAB();
  configureDetails();
  applyFormat();
  applyLayerVisibility();
  updateParcels().then(updateOverlay);
  renderLeft(true);
  renderRight();
  renderBottom();
}

/** Spodní panel statistik (pohled 6, blok b.stats). */
function renderBottom() {
  if (AB()) return renderBottomAB();
  if (P8()) return;   // pohled 8: dok kreslí renderAll8
  const shell = $("#bottomShell");
  shell.hidden = !C("b.stats");
  if (!C("b.stats")) return;
  SV.render({
    el: $("#bottom"), res: S.res, params: S.params, presetRes: S.presetRes, model, ctx, evaluate, attrsById, nameOf, both: both() || lay(),
    select(pid) { select(pid, "stats"); view.goTo({ target: graphicsById.get(pid).geometry.extent.expand(10) }); },
    log: logEv, download, exportState,
  });
}

function download(name, text, mime) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([text], { type: mime }));
  a.download = name;
  a.click();
  logEv("download", { name });
}

/** Stav pro reprodukovatelnost: parametry modelu, profil rozhraní, verze dat. */
function exportState() {
  return { app: "ihsi2027-web", exported: new Date().toISOString(), lang, view: S.view, preset: S.preset, params: S.params,
    profile: overridesOf(S.view), data: dataVersion() };
}
function dataVersion() { return { source: model.zdroj, area: model.studijniUzemi, parcels: ctx.parcels.length }; }

// ------------------------------------------------------------------ zdroj dat (lokální web/data/ nebo služba)
const DS_KEY = "ihsi2027.dataSource";
function dataSourcePref() {
  const q = url.get("data");
  if (q === "local" || q === "service") return q;
  const v = store?.getItem(DS_KEY);
  if (v === "local" || v === "service") return v;
  return CONFIG.defaultData || "local";
}

/** Stránka nastavení (ozubené kolo). */
function showSettings() {
  logEv("settings", { open: true });
  openSettings({
    view: S.view,
    data: {
      current: S.dataSource, hasService: !!CONFIG.serviceUrl, serviceUrl: CONFIG.serviceUrl, lang,
      set(v) {
        store?.setItem(DS_KEY, v);
        logEv("dataSource", { value: v });
        const u = new URL(location.href); u.searchParams.delete("data");
        location.href = u.toString();
      },
    },
    cfgOf, overridesOf,
    set(v, k, val) {
      const ov = { ...overridesOf(v), [k]: val };
      const clean = SET.overridesOf(v, SET.effective(v, ov));
      if (S.linkProfile?.v === v) S.linkProfile.ov = clean; else { S.profiles[v] = clean; persist(); }
      logEv("setting", { view: v, key: k, value: val });
      if (v === S.view) { S.cfg = cfgOf(v); rerenderAll(); }
    },
    reset(v) {
      if (v === null) { S.profiles = {}; S.linkProfile = null; hashSet("s", null); }
      else if (S.linkProfile?.v === v) { S.linkProfile = null; hashSet("s", null); }
      else delete S.profiles[v];
      persist();
      S.cfg = cfgOf(S.view); rerenderAll();
    },
    exportJson: () => SET.exportFile(Object.fromEntries(Object.keys(SET.VIEWS).map((v) => [v, overridesOf(v)]).filter(([, o]) => Object.keys(o).length))),
    importJson(obj) {
      Object.assign(S.profiles, SET.importFile(obj)); persist();
      S.cfg = cfgOf(S.view); rerenderAll();
    },
    link(v) {
      const u = new URL(location.href); u.searchParams.set("view", v); u.hash = "";
      const h = new URLSearchParams(location.hash.slice(1)); h.delete("s");
      const ov = overridesOf(v);
      if (Object.keys(ov).length) h.set("s", SET.encode({ v, ov }));
      return u.toString() + (h.toString() ? "#" + h.toString() : "");
    },
    close() { logEv("settings", { open: false }); },
  });
}

function configureDetails() {
  DT.configure({ form: C("detailForm"), labels: { more: T("more"), close: T("close") }, onOpen: (id, form) => logEv("detail", { id, form }) });
}

async function main() {
  initProfiles();
  applyFormat();
  S.saved = store ? WS.load(store) : [];
  S.fav = store ? WS.loadFav(store) : [];
  if (hashGet("ws")) {          // sdílený odkaz s uloženými nastaveními a oblíbenými parcelami
    try { const o = WS.decodeLink(hashGet("ws")); S.saved = WS.importFile(o, S.saved, "merge").list; importFavFrom(o, "merge"); persistSaved(); } catch { /* neplatný */ }
    hashSet("ws", null);
  }
  await CT.loadContent(lang);
  configureDetails();
  // zdroj dat: ?data=local|service (jednorázově) > volba v nastavení (localStorage) > CONFIG.defaultData (lokální)
  S.dataSource = CONFIG.serviceUrl && dataSourcePref() === "service" ? "service" : "local";
  const data = S.dataSource === "service" ? await loadService(CONFIG.serviceUrl, CONFIG) : await loadLocal(CONFIG);
  model = data.model;
  attrsById = new Map(data.features.map((f) => [f.attributes.PARCELA_ID, f.attributes]));
  ctx = prepare(data.features.map((f) => f.attributes), data.pairs, model);
  S.base = evaluate(ctx, model.presets.BASE);
  for (const k of Object.keys(model.presets)) S.presetRes[k] = evaluate(ctx, model.presets[k]);

  const pre = url.get("preset");
  S.params = clone(model.presets[pre && model.presets[pre] ? pre : "BASE"]);
  if (hashGet("p")) {
    try { S.params = JSON.parse(decodeURIComponent(escape(atob(hashGet("p"))))); } catch { /* neplatný odkaz */ }
  }
  S.preset = Object.entries(model.presets).find(([, p]) => sameJ(p, S.params))?.[0] ?? "custom";
  S.layersOn.regions = S.params.method === "raster";      // H9: oblasti Locate Regions
  S.res = evaluate(ctx, S.params);
  S.cmp = compare(S.base, S.res, S.params.topN);

  if (AB()) initAB();
  renderHeader();
  await buildMap(data);
  await updateParcels();
  updateOverlay();
  renderLeft(true);
  renderRight();
  renderBottom();
  renderAbBar();
  await applyLayoutAB();
  $("#loading").classList.add("done");

  $("#viewSwitch").addEventListener("calciteSegmentedControlChange", (e) => {
    if (e.target.value === "tables") { location.href = `tables.html?lang=${lang}&from=${S.view}`; return; }
    if (e.target.value !== S.view) setView(e.target.value);
  });
  $("#setBtn").addEventListener("click", showSettings);
  // pohled 7: podržením klávesy A / B chvilkově jen jedno nastavení
  let peek = null;
  document.addEventListener("keydown", (e) => {
    if (!AB() || !S.ab || S.ab.layout !== "one" || e.repeat || e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.("input, select, textarea, [contenteditable]")) return;
    const k = e.key.toUpperCase();
    if (k !== "A" && k !== "B") return;
    if (peek === null) peek = S.ab.mode;
    setModeAB(k);
  });
  document.addEventListener("keyup", (e) => {
    if (peek === null || !["A", "B"].includes(e.key.toUpperCase())) return;
    const m = peek; peek = null;
    if (S.ab) setModeAB(m);
  });
  // přetažení souboru JSON na stránku = import uložených nastavení (nebo profilů rozhraní)
  let dragN = 0;
  document.addEventListener("dragenter", (e) => { if (S.exp || !e.dataTransfer?.types?.includes("Files")) return; dragN++; document.body.classList.add("drop-on"); document.body.dataset.drop = T("ws.drop"); });
  document.addEventListener("dragleave", () => { if (--dragN <= 0) { dragN = 0; document.body.classList.remove("drop-on"); } });
  document.addEventListener("dragover", (e) => { if (!S.exp) e.preventDefault(); });
  document.addEventListener("drop", async (e) => {
    if (S.exp) return;
    e.preventDefault(); dragN = 0; document.body.classList.remove("drop-on");
    const f = e.dataTransfer?.files?.[0];
    if (f) await importFileObj(f);
  });
  // poměr bloků stránky: šířka levého a pravého panelu a výška spodního doku tažením za úchyt (dvojklik = výchozí);
  // pamatuje se pro každý pohled zvlášť (localStorage „ihsi2027.panes.v1“)
  const grip = (el, onMove, key) => {
    el.title = T("paneGrip");
    el.addEventListener("pointerdown", (e) => {
      e.preventDefault(); el.setPointerCapture(e.pointerId); document.body.classList.add("resizing");
      const st = onMove.start(e);
      const move = (ev) => onMove.move(ev, st);
      const up = () => { el.removeEventListener("pointermove", move); el.removeEventListener("pointerup", up);
        document.body.classList.remove("resizing"); savePane(key, onMove.value()); view?.resize?.(); };
      el.addEventListener("pointermove", move); el.addEventListener("pointerup", up);
    });
    el.addEventListener("dblclick", () => { savePane(key, null); applyPanes(); });
  };
  for (const g of document.querySelectorAll(".side-grip")) {
    const shell = g.closest("calcite-shell-panel");
    grip(g, {
      start: (e) => ({ x: e.clientX, w: shell.offsetWidth, end: shell.position === "end" }),
      move: (ev, st) => setPaneWidth(shell, st.w + (st.end ? st.x - ev.clientX : ev.clientX - st.x)),
      value: () => shell.offsetWidth,
    }, g.dataset.pane);
  }
  grip($("#dockGrip"), {
    start: (e) => ({ y: e.clientY, h: $("#bottom").offsetHeight }),
    move: (ev, st) => { $("#bottom").style.height = `${Math.max(60, Math.min(window.innerHeight * 0.8, st.h + st.y - ev.clientY))}px`; },
    value: () => $("#bottom").offsetHeight,
  }, "bottom");
  $("#langBtn").addEventListener("click", async () => {
    setLang(lang === "en" ? "cs" : "en");
    await CT.loadContent(lang);
    configureDetails();
    const u = new URL(location.href); u.searchParams.set("lang", lang); history.replaceState(null, "", u);
    parcelsLayer.renderer = currentRenderer();
    renderHeader(); renderLeft(true); renderRight(); renderBottom(); renderAbBar();
  });
  $("#logBtn").addEventListener("click", () => {
    const blob = new Blob([JSON.stringify(S.log, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `ihsi2027_log_${new Date().toISOString().replace(/[:.]/g, "-")}.json`;
    a.click();
  });
  logEv("start", { preset: S.preset, view: S.view, lang, profile: overridesOf(S.view) });
  window.__app = S;   // ladění
}

main().catch((e) => {
  console.error(e);
  // selhání služby se nenahrazuje potichu lokálními daty – uživatel zvolí sám (odkaz)
  const alt = S.dataSource === "service" ? (() => { const u = new URL(location.href); u.searchParams.set("data", "local"); return u.toString(); })() : null;
  $("#loading").innerHTML = `<div style="color:#b42318;padding:2rem">${esc(e.message)}${alt ? `<p><a href="${esc(alt)}">${esc(T("ds.failService"))}</a></p>` : ""}</div>`;
});
