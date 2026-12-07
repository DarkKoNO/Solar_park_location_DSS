// Načtení dat aplikace: lokální kopie web/data/ (10_web_data.py) nebo hostovaná služba (config.js serviceUrl).
// Bez závislosti na ArcGIS SDK – používá ho i test web/test/service.mjs (Node).

export async function fetchJson(u) {
  const r = await fetch(u);
  if (!r.ok) throw new Error(`${u}: ${r.status}`);
  return r.json();
}

export async function loadLocal(CONFIG, get = fetchJson) {
  const d = CONFIG.localData;
  const [model, parc, pairs] = await Promise.all([get(d + "model.json"), get(d + "parcely.json"), get(d + "sousede.json")]);
  const ctxLayers = {};
  for (const k of ["uzemi", "ku", "vedeni", "osm_vedeni", "silnice", "chko", "chko_zony", "evl", "mzchu", "h9_regiony"]) {
    try { ctxLayers[k] = { local: await get(`${d}kontext/${k}.json`) }; }
    catch (e) { if (k !== "h9_regiony") throw e; }   // H9 Locate Regions je volitelná (03b_h9_rastr.py)
  }
  return { model, features: parc.features, pairs, ctxLayers };
}

// Data ze služby (ArcGIS Enterprise ČZU, hostovaná vrstva): stejné hodnoty jako web/data/ (ověřeno 7. 12.),
// ale relační úložiště portálu převedlo názvy polí na malá písmena → při čtení se vrací názvy z model.fields_inputs.
// model.json (předvolby a číselníky z 00_config.py) zůstává lokální: ve službě není.
async function queryAll(get, url, params, page) {
  const out = [];
  for (let off = 0; ; off += page) {
    const q = await get(`${url}/query?${new URLSearchParams({ where: "1=1", resultOffset: off, resultRecordCount: page, f: "json", ...params })}`);
    if (q.error) throw new Error(`${url}: ${q.error.message}`);
    out.push(...q.features);
    if (!q.exceededTransferLimit && q.features.length < page) break;
  }
  return out;
}

export async function loadService(base, CONFIG, get = fetchJson) {
  const model = await get(CONFIG.localData + "model.json");
  const info = await get(`${base}?f=json`);
  if (info.error) throw new Error(`${base}: ${info.error.message}`);
  const all = [...(info.layers || []), ...(info.tables || [])];
  const id = (name) => all.find((l) => l.name === name)?.id;
  const need = (name) => { const i = id(name); if (i === undefined) throw new Error(`${base}: chybí vrstva „${name}“`); return i; };
  const fields = model.fields_inputs;            // názvy polí parcel (velkými písmeny, jako v GDB a web/data/)
  if (!fields?.length) throw new Error("model.json: chybí fields_inputs (spusťte 10_web_data.py)");
  const purl = `${base}/${need(CONFIG.serviceLayers.parcels)}`;
  const pinfo = await get(`${purl}?f=json`);
  const byLower = new Map(pinfo.fields.map((f) => [f.name.toLowerCase(), f.name]));
  const missing = fields.filter((f) => !byLower.has(f.toLowerCase()));
  if (missing.length) throw new Error(`${purl}: chybí pole ${missing.join(", ")}`);
  const svc = fields.map((f) => byLower.get(f.toLowerCase()));
  const page = Math.min(2000, pinfo.maxRecordCount || 1000);
  const raw = await queryAll(get, purl, { outFields: svc.join(","), returnGeometry: true, outSR: 5514, orderByFields: pinfo.objectIdField || "objectid" }, page);
  const features = raw.map((f) => ({ attributes: Object.fromEntries(fields.map((n, i) => [n, f.attributes[svc[i]] ?? null])), geometry: f.geometry }));

  const nurl = `${base}/${need(CONFIG.serviceLayers.neighbors)}`;
  const ninfo = await get(`${nurl}?f=json`);
  const nf = (n) => ninfo.fields.find((f) => f.name.toLowerCase() === n.toLowerCase())?.name;
  const [a, b] = [nf("PARCELA_ID"), nf("SOUSED_ID")];
  const rows = await queryAll(get, nurl, { outFields: `${a},${b}`, returnGeometry: false, orderByFields: ninfo.objectIdField || "objectid" },
    Math.min(5000, ninfo.maxRecordCount || 1000));
  const seen = new Set(), pairs = [];      // ve službě oba směry (a–b i b–a), v web/data/sousede.json jen jeden
  for (const f of rows) {
    const [x, y] = [f.attributes[a], f.attributes[b]].sort(), k = `${x}|${y}`;
    if (!seen.has(k)) { seen.add(k); pairs.push([f.attributes[a], f.attributes[b]]); }
  }

  const ctxLayers = {};
  for (const [k, name] of Object.entries(CONFIG.serviceLayers)) {
    const lid = id(name);
    if (lid !== undefined && !["parcels", "neighbors"].includes(k)) ctxLayers[k] = { url: `${base}/${lid}` };
  }
  return { model, features, pairs, ctxLayers };
}

