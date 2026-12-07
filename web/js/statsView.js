// statsView.js – spodní panel pohledu 6: Statistiky | Citlivost | Všechny parcely | Export a vzorce.
// Čísla z stats.js; vykreslení prostým HTML a SVG (bez knihovny). Host dodá stav aplikace (viz render()).
import * as ST from "./stats.js";
import { FACTORS } from "./model.js";
import { T, fmt, lang } from "./i18n.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const V = { tab: "stats", ref: "BASE", sort: { key: "rank", dir: 1 }, filter: "", status: "all", wsens: null, wsensKey: "" };

/**
 * host = { el, res, params, presetRes, model, ctx, evaluate, attrsById, nameOf, select(pid), both, log(type, detail),
 *          download(name, text, mime), exportState() }
 */
export function render(host) {
  const ref = host.presetRes[V.ref] || host.presetRes.BASE;
  const tabs = ["stats", "sens", "table", "export"];
  host.el.innerHTML = `<div class="st-head" data-aoi="stats-tabs">
      ${tabs.map((t) => `<button data-tab="${t}" class="${V.tab === t ? "on" : ""}">${esc(T(`st.tab.${t}`))}</button>`).join("")}
      <label class="st-ref">${esc(T("st.ref"))} <select id="stRef">${Object.keys(host.presetRes).map((k) => `<option value="${k}" ${k === V.ref ? "selected" : ""}>${k}</option>`).join("")}</select></label>
    </div><div class="st-body" data-aoi="stats-${V.tab}">${{ stats: statsTab, sens: sensTab, table: tableTab, export: exportTab }[V.tab](host, ref)}</div>`;
  host.el.querySelectorAll(".st-head button").forEach((b) => b.addEventListener("click", () => { V.tab = b.dataset.tab; host.log("statsTab", { tab: V.tab }); render(host); }));
  host.el.querySelector("#stRef").addEventListener("change", (e) => { V.ref = e.target.value; render(host); });
  host.el.querySelectorAll("[data-pid]").forEach((e) => e.addEventListener("click", () => host.select(e.dataset.pid)));
  wire[V.tab]?.(host, ref);
}

// ------------------------------------------------------------------ Statistiky
function statsTab(host, ref) {
  const cur = host.res, n = host.params.topN;
  const s = ST.summary(ref, cur, n), sh = ST.rankShifts(ref, cur);
  const row = (k, v, expl = true) => `<tr><td>${esc(T(`st.m.${k}`))}</td><td class="num">${v}</td>${host.both ? `<td class="st-expl">${expl ? esc(T(`st.e.${k}`)) : ""}</td>` : ""}</tr>`;
  const f2 = (x) => fmt(x, 3);
  const scores = cur.ranking.map((p) => cur.res.get(p).score), rscores = ref.ranking.map((p) => ref.res.get(p).score);
  const d = ST.describe(scores), dr = ST.describe(rscores);
  return `<div class="st-grid">
    <div><h4>${esc(T("st.cmpHead", V.ref, n))}</h4><table class="st">
      ${row("suitable", `${s.suitableA} → ${s.suitableB} (${s.diff >= 0 ? "+" : ""}${s.diff})`)}
      ${row("common", s.common)}
      ${row("jaccard", f2(s.jaccard))}
      ${row("tau", f2(s.tau))}
      ${row("rho", f2(s.rho))}
      ${row("added", `${s.added.length} / ${s.dropped.length}`)}
      ${row("topExcl", s.topExcluded)}
      ${row("maxShift", s.maxShiftTop ?? "–")}
      ${row("unchanged", `${sh.unchanged} / ${sh.rows.length}`)}
      ${row("shift", `${fmt(sh.meanAbs, 1)} / ${sh.medianAbs ?? "–"} / ${sh.p90Abs ?? "–"} / ${sh.maxAbs ?? "–"}`)}
    </table>
    ${s.added.length ? `<div class="chips"><span class="muted">${esc(T("added"))}:</span> ${s.added.map((p) => `<span class="add" data-pid="${p}">${esc(host.nameOf(p))}</span>`).join("")}</div>` : ""}
    ${s.dropped.length ? `<div class="chips"><span class="muted">${esc(T("dropped"))}:</span> ${s.dropped.map((p) => `<span class="drop" data-pid="${p}">${esc(host.nameOf(p))}</span>`).join("")}</div>` : ""}</div>
    <div><h4>${esc(T("st.scoreHead"))}</h4>${svgHist(ST.histogram(scores, 0, 1, 20), ST.histogram(rscores, 0, 1, 20))}
      <div class="st-leg"><i class="cur"></i>${esc(T("current"))} <i class="ref"></i>${esc(V.ref)}</div>
      <table class="st small"><tr><th></th>${["n", "min", "q1", "median", "q3", "max", "mean", "sd"].map((k) => `<th>${T(`st.d.${k}`)}</th>`).join("")}</tr>
      ${[[T("current"), d], [V.ref, dr]].map(([l, x]) => `<tr><td>${esc(l)}</td>${x ? ["n", "min", "q1", "median", "q3", "max", "mean", "sd"].map((k) => `<td class="num">${k === "n" ? x[k] : fmt(x[k], 3)}</td>`).join("") : ""}</tr>`).join("")}</table>
      ${host.both ? `<p class="st-expl">${esc(T("st.e.hist"))}</p>` : ""}</div>
    <div><h4>${esc(T("st.rankHead"))}</h4>${svgScoreRank(cur, ref, n)}
      <div class="st-leg"><i class="cur"></i>${esc(T("current"))} <i class="ref"></i>${esc(V.ref)}</div>
      <h4 style="margin-top:.6rem">${esc(T("st.shiftHead"))}</h4>${svgShift(sh.rows)}
      ${host.both ? `<p class="st-expl">${esc(T("st.e.shiftHist"))}</p>` : ""}</div>
  </div>`;
}

function svgHist(h, href) {
  const W = 300, H = 110, pad = 18, max = Math.max(1, ...h.map((b) => b.n), ...href.map((b) => b.n)), bw = (W - pad) / h.length;
  const y = (n) => H - pad - (n / max) * (H - pad - 6);
  return `<svg class="st-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T("st.scoreHead"))}">
    ${h.map((b, i) => `<rect x="${pad + i * bw + 1}" y="${y(b.n)}" width="${bw - 2}" height="${H - pad - y(b.n)}" class="bar-cur"><title>${fmt(b.from, 2)}–${fmt(b.to, 2)}: ${b.n}</title></rect>`).join("")}
    <polyline class="line-ref" points="${href.map((b, i) => `${pad + i * bw},${y(b.n)} ${pad + (i + 1) * bw},${y(b.n)}`).join(" ")}"/>
    <line x1="${pad}" y1="${H - pad}" x2="${W}" y2="${H - pad}" class="axis"/>
    ${[0, 0.5, 1].map((v) => `<text x="${pad + v * (W - pad)}" y="${H - 4}" class="tick" text-anchor="middle">${fmt(v, 1)}</text>`).join("")}
    <text x="2" y="10" class="tick">${max}</text></svg>`;
}

function svgScoreRank(cur, ref, n) {
  const W = 300, H = 110, pad = 22, N = Math.max(cur.ranking.length, ref.ranking.length, 1);
  const pts = (R) => R.ranking.map((p, i) => `${pad + (i / N) * (W - pad - 4)},${H - pad - R.res.get(p).score * (H - pad - 6)}`).join(" ");
  const xn = pad + (n / N) * (W - pad - 4);
  return `<svg class="st-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T("st.rankHead"))}">
    <line x1="${xn}" y1="4" x2="${xn}" y2="${H - pad}" class="topn"/><text x="${xn + 2}" y="12" class="tick">top ${n}</text>
    <polyline class="line-ref" points="${pts(ref)}"/><polyline class="line-cur" points="${pts(cur)}"/>
    <line x1="${pad}" y1="${H - pad}" x2="${W}" y2="${H - pad}" class="axis"/><line x1="${pad}" y1="4" x2="${pad}" y2="${H - pad}" class="axis"/>
    <text x="${pad}" y="${H - 6}" class="tick">1</text><text x="${W - 4}" y="${H - 6}" class="tick" text-anchor="end">${N}</text>
    <text x="2" y="10" class="tick">1</text><text x="2" y="${H - pad}" class="tick">0</text></svg>`;
}

function svgShift(rows) {
  if (!rows.length) return "";
  const ds = rows.map((r) => r.d), m = Math.max(1, ...ds.map(Math.abs));
  const bins = 21, h = ST.histogram(ds, -m - 0.5, m + 0.5, bins);
  const W = 300, H = 80, pad = 18, max = Math.max(1, ...h.map((b) => b.n)), bw = (W - pad) / bins;
  return `<svg class="st-svg" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(T("st.shiftHead"))}">
    ${h.map((b, i) => { const y = H - pad - (b.n / max) * (H - pad - 4); return `<rect x="${pad + i * bw + 1}" y="${y}" width="${bw - 2}" height="${H - pad - y}" class="${b.to <= 0 ? "bar-up" : b.from >= 0 ? "bar-down" : "bar-cur"}"><title>${Math.round(b.from + 0.5)}…${Math.round(b.to - 0.5)}: ${b.n}</title></rect>`; }).join("")}
    <line x1="${pad}" y1="${H - pad}" x2="${W}" y2="${H - pad}" class="axis"/>
    <text x="${pad}" y="${H - 4}" class="tick">−${m}</text><text x="${pad + (W - pad) / 2}" y="${H - 4}" class="tick" text-anchor="middle">0</text><text x="${W - 2}" y="${H - 4}" class="tick" text-anchor="end">+${m}</text></svg>`;
}

// ------------------------------------------------------------------ Citlivost
function sensTab(host) {
  const n = host.params.topN;
  const results = { [V.ref]: host.presetRes[V.ref], ...Object.fromEntries(Object.entries(host.presetRes).filter(([k]) => k !== V.ref)), [T("current")]: host.res };
  const M = ST.presetMatrix(results, n);
  const cell = (c) => c.excl ? `<td class="hm x" title="${esc(c.rule)}">×${c.rule === "X" ? "" : `<sub>${esc(c.rule)}</sub>`}</td>`
    : `<td class="hm" style="background:${heat(c.rank, n)};color:${c.rank <= n * 0.4 ? "#fff" : "#222"}">${c.rank}</td>`;
  const key = `${JSON.stringify(host.params)}`;
  return `<div class="st-grid two">
    <div><h4>${esc(T("st.matrixHead", n))}</h4>${host.both ? `<p class="st-expl">${esc(T("st.e.matrix"))}</p>` : ""}
      <div class="hm-wrap"><table class="hm"><tr><th>${esc(T("parcel"))}</th>${M.names.map((k) => `<th title="${esc(host.model.popis[k]?.[lang] || "")}">${esc(k)}</th>`).join("")}<th>${esc(T("st.robust", M.names.length))}</th><th>${esc(T("st.range"))}</th></tr>
      ${M.rows.map((r) => `<tr><td class="pn" data-pid="${r.pid}">${esc(host.nameOf(r.pid))}</td>${r.cells.map(cell).join("")}<td class="num">${r.inTop}</td><td class="num">${r.best ?? "–"}–${r.worst ?? "–"}${r.nExcl ? ` (×${r.nExcl})` : ""}</td></tr>`).join("")}</table></div></div>
    <div><h4>${esc(T("st.wsHead"))}</h4>${host.both ? `<p class="st-expl">${esc(T("st.e.ws"))}</p>` : ""}
      ${host.params.method === "raster" || V.wsensKey === key ? wsTable(host) : `<calcite-button id="wsBtn" scale="s" appearance="outline">${esc(T("st.wsRun"))}</calcite-button>`}</div>
  </div>`;
}
function heat(rank, n) {
  const t = Math.min(1, (rank - 1) / Math.max(1, 3 * n));   // 1 → tmavá, ≥ 3N → světlá
  const c = [[37, 52, 148], [44, 127, 184], [65, 182, 196], [161, 218, 180], [237, 248, 177], [250, 250, 245]];
  const i = Math.min(c.length - 2, Math.floor(t * (c.length - 1))), f = t * (c.length - 1) - i;
  const m = c[i].map((v, k) => Math.round(v + (c[i + 1][k] - v) * f));
  return `rgb(${m.join(",")})`;
}
function wsTable(host) {
  if (!V.wsens) return "";
  const by = (f, s) => V.wsens.find((w) => w.f === f && w.sgn === s);
  const c = (w) => (!w || w.skip ? "<td>–</td><td>–</td>" : `<td class="num">${fmt(w.jaccard, 2)}</td><td class="num">${fmt(w.tau, 2)}</td>`);
  return `<table class="st"><tr><th></th><th colspan="2">${esc(T("st.wsMinus"))}</th><th colspan="2">${esc(T("st.wsPlus"))}</th></tr>
    <tr><th></th><th>J</th><th>τ-b</th><th>J</th><th>τ-b</th></tr>
    ${FACTORS.map((f) => `<tr><td>${f} ${esc(T(`factor.${f}`))}</td>${c(by(f, -1))}${c(by(f, +1))}</tr>`).join("")}</table>
    <p class="muted">${esc(T("st.wsNote"))}</p>`;
}

// ------------------------------------------------------------------ Všechny parcely
function allRows(host, ref) {
  return [...host.res.res.entries()].map(([pid, r]) => {
    const a = host.attrsById.get(pid), b = ref.res.get(pid);
    return { pid, ku: a.KU_NAZEV, parc: a.PARCELA, ha: a.VYMERA_HA, excl: r.excluded, rules: r.reasons.map((x) => x.rule === "C5r" ? "C5" : x.rule).join(" "),
      raw: r.raw, norm: r.norm, score: r.excluded ? null : r.score, rank: r.excluded ? null : r.rank, top: !!r.top,
      dRank: !r.excluded && b && !b.excluded ? b.rank - r.rank : null };
  });
}
function filtered(host, ref) {
  const q = V.filter.trim().toLowerCase();
  let rows = allRows(host, ref).filter((r) => (V.status === "all" || (V.status === "ok" && !r.excl) || (V.status === "excl" && r.excl) || (V.status === "top" && r.top))
    && (!q || `${r.ku} ${r.parc} ${r.pid} ${r.rules}`.toLowerCase().includes(q)));
  const k = V.sort.key, d = V.sort.dir;
  const val = (r) => (k.startsWith("raw.") ? r.raw[k.slice(4)] : k.startsWith("norm.") ? r.norm?.[k.slice(5)] : r[k]);
  rows = rows.sort((x, y) => {
    const a = val(x), b = val(y);
    if (a == null && b == null) return 0;
    if (a == null) return 1;
    if (b == null) return -1;
    return (typeof a === "string" ? a.localeCompare(b, "cs") : a - b) * d;
  });
  return rows;
}
const COLS = () => [["ku", T("st.c.ku")], ["parc", T("parcel")], ["ha", "ha"], ["rules", T("st.c.rules")], ["rank", T("rank")], ["score", T("score")], ["dRank", T("st.c.dRank")],
  ...FACTORS.map((f) => [`raw.${f}`, `${f}`]), ...FACTORS.map((f) => [`norm.${f}`, `${f}n`])];
const LIMIT = 400;
function tableTab(host, ref) {
  const rows = filtered(host, ref), cols = COLS();
  const cellv = (r, k) => {
    const v = k.startsWith("raw.") ? r.raw[k.slice(4)] : k.startsWith("norm.") ? r.norm?.[k.slice(5)] : r[k];
    if (v == null) return "–";
    if (k === "ha") return fmt(v, 2);
    if (k === "score" || k.startsWith("norm.")) return fmt(v, 3);
    if (k.startsWith("raw.")) return Math.abs(v) >= 10 ? fmt(v, 0) : fmt(v, 2);
    if (k === "dRank") return v > 0 ? `▲${v}` : v < 0 ? `▼${-v}` : "0";
    return esc(v);
  };
  return `<div class="st-tools"><input id="stQ" type="search" placeholder="${esc(T("st.search"))}" value="${esc(V.filter)}">
      <select id="stStatus">${["all", "ok", "top", "excl"].map((s) => `<option value="${s}" ${V.status === s ? "selected" : ""}>${esc(T(`st.status.${s}`))}</option>`).join("")}</select>
      <span class="muted">${esc(T("st.shown", Math.min(rows.length, LIMIT), rows.length))}</span>
      <calcite-button id="stCsv" scale="s" appearance="outline" icon-start="download">CSV</calcite-button></div>
    <div class="tbl-wrap"><table class="st all"><tr>${cols.map(([k, l]) => `<th data-sort="${k}" class="${V.sort.key === k ? (V.sort.dir > 0 ? "asc" : "desc") : ""}">${esc(l)}</th>`).join("")}</tr>
    ${rows.slice(0, LIMIT).map((r) => `<tr data-pid="${r.pid}" class="${r.excl ? "x" : r.top ? "top" : ""}">${cols.map(([k]) => `<td class="${["ku", "parc", "rules"].includes(k) ? "" : "num"}">${cellv(r, k)}</td>`).join("")}</tr>`).join("")}</table></div>`;
}

// ------------------------------------------------------------------ Export a vzorce
function exportTab(host) {
  return `<div class="st-grid two"><div><h4>${esc(T("st.exportHead"))}</h4>
      <div class="set-btns"><calcite-button id="exJson" scale="s" icon-start="download">${esc(T("st.exJson"))}</calcite-button>
      <calcite-button id="exCsv" scale="s" appearance="outline" icon-start="download">${esc(T("st.exCsv"))}</calcite-button>
      <calcite-button id="exMatrix" scale="s" appearance="outline" icon-start="download">${esc(T("st.exMatrix"))}</calcite-button></div>
      <p class="muted">${esc(T("st.exNote"))}</p></div>
    <div><h4>${esc(T("st.formHead"))}</h4><div class="formulas">${T("st.formulas", host.params).map((f) => `<p>${f}</p>`).join("")}</div></div></div>`;
}

// ------------------------------------------------------------------ obsluha
function csvAll(host, ref) {
  const cols = COLS(), rows = filtered(host, ref);
  return ST.toCsv(["PARCELA_ID", ...cols.map(([k]) => k)], rows.map((r) => [r.pid, ...cols.map(([k]) => {
    const v = k.startsWith("raw.") ? r.raw[k.slice(4)] : k.startsWith("norm.") ? r.norm?.[k.slice(5)] : r[k];
    return typeof v === "number" ? String(v).replace(".", lang === "cs" ? "," : ".") : v;
  })]));
}
const wire = {
  sens(host) {
    host.el.querySelector("#wsBtn")?.addEventListener("click", () => {
      V.wsens = ST.weightSensitivity(host.ctx, host.params, host.evaluate, host.res, 0.1);
      V.wsensKey = JSON.stringify(host.params);
      host.log("weightSensitivity", {});
      render(host);
    });
  },
  table(host, ref) {
    const el = host.el;
    el.querySelector("#stQ").addEventListener("input", (e) => { V.filter = e.target.value; const pos = e.target.selectionStart; render(host); const q = host.el.querySelector("#stQ"); q.focus(); q.setSelectionRange(pos, pos); });
    el.querySelector("#stStatus").addEventListener("change", (e) => { V.status = e.target.value; render(host); });
    el.querySelectorAll("th[data-sort]").forEach((th) => th.addEventListener("click", () => {
      V.sort = { key: th.dataset.sort, dir: V.sort.key === th.dataset.sort ? -V.sort.dir : 1 }; render(host);
    }));
    el.querySelector("#stCsv").addEventListener("click", () => host.download(`ihsi2027_parcely_${new Date().toISOString().slice(0, 10)}.csv`, csvAll(host, ref), "text/csv"));
  },
  export(host, ref) {
    const el = host.el;
    el.querySelector("#exJson").addEventListener("click", () => {
      const s = ST.summary(ref, host.res, host.params.topN);
      const out = { ...host.exportState(), reference: V.ref, summary: { ...s }, top: host.res.ranking.slice(0, host.params.topN).map((p) => ({ pid: p, name: host.nameOf(p), rank: host.res.res.get(p).rank, score: host.res.res.get(p).score })) };
      host.download(`ihsi2027_vysledek_${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(out, null, 1), "application/json");
    });
    el.querySelector("#exCsv").addEventListener("click", () => { V.status = "all"; V.filter = ""; host.download(`ihsi2027_parcely_${new Date().toISOString().slice(0, 10)}.csv`, csvAll(host, ref), "text/csv"); });
    el.querySelector("#exMatrix").addEventListener("click", () => {
      const results = { [V.ref]: host.presetRes[V.ref], ...Object.fromEntries(Object.entries(host.presetRes).filter(([k]) => k !== V.ref)), current: host.res };
      const M = ST.presetMatrix(results, host.params.topN);
      host.download("ihsi2027_citlivost_predvolby.csv", ST.toCsv(["PARCELA_ID", "parcela", ...M.names, "v_topN", "nejlepsi", "nejhorsi", "vylouceno"],
        M.rows.map((r) => [r.pid, host.nameOf(r.pid), ...r.cells.map((c) => (c.excl ? `x ${c.rule}` : c.rank)), r.inTop, r.best, r.worst, r.nExcl])), "text/csv");
    });
  },
};
