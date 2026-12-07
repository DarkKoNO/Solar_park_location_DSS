// parcelsView.js – pohled 8 „Porovnání parcel“ (POROVNANI_NAVRH.md část 3): levý panel (oblíbené parcely, nastavení
// v porovnání), pravý panel (a – parcela napříč nastaveními), spodní dok (b – matice, c – vedle sebe, d – graf pořadí).
// Jen HTML a obsluha kliknutí; výpočty v parcels.js, stav v app.js (S.p8, S.fav). Události přes o.on.*.
import { T, fmt } from "./i18n.js";
import { FACTORS } from "./model.js";
import * as PC from "./parcels.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const badge = (l) => `<span class="fav-badge">${esc(l)}</span>`;
const signed3 = (v) => (v > 1e-9 ? "+" : v < -1e-9 ? "−" : "±") + fmt(Math.abs(v), 3);
/** Barva buňky podle percentilu (0 nejhorší … 1 nejlepší), šedá stupnice čitelná i černobíle. */
const shade = (p) => `hsl(205, 45%, ${Math.round(96 - p * 58)}%)`;
const ink = (p) => (p > 0.55 ? "#fff" : "#1f2a33");

// ---------------------------------------------------------------- levý panel
export function left(o) {
  const { favs, cand, colIds, ref, mapCol, nameOf, sel, cmp, msg, showCols } = o;
  const favList = favs.length
    ? `<ol class="p8-favs">${favs.map((f) => `<li class="${f.pid === sel ? "sel" : ""}" data-pid="${f.pid}">
        <label title="${esc(T("p8.cmpT"))}"><input type="checkbox" data-cmp="${f.pid}" ${cmp.includes(f.pid) ? "checked" : ""}></label>
        ${badge(f.letter)}<a href="#" data-go="${f.pid}">${esc(nameOf(f.pid))}</a>
        <input class="p8-note" data-note="${f.pid}" value="${esc(f.note)}" placeholder="${esc(T("p8.note"))}">
        <button type="button" class="p8-x" data-unfav="${f.pid}" title="${esc(T("fav.remove"))}">×</button></li>`).join("")}</ol>`
    : `<p class="muted">${esc(T("p8.noFav"))}</p>`;
  const group = (title, list) => list.length ? `<div class="p8-grp"><b>${esc(title)}</b>${list.map((c) => `<label class="p8-col">
      <input type="checkbox" data-col="${c.id}" ${colIds.includes(c.id) ? "checked" : ""}> ${esc(c.name)}${c.stale ? ` <span class="ws-warn" title="${esc(T("p8.staleT"))}">⚠</span>` : ""}</label>`).join("")}</div>` : "";
  const used = cand.filter((c) => colIds.includes(c.id));
  const opt = (cur) => used.map((c) => `<option value="${c.id}" ${c.id === cur ? "selected" : ""}>${esc(c.name)}</option>`).join("");
  return `<div class="sec" data-aoi="p8favs"><h3>${T("p8.favHead", favs.length)}</h3>${favList}
      <div class="p8-add">
        <button type="button" class="lnk" data-bulk="top">${T("p8.addTop")}</button> ·
        <button type="button" class="lnk" data-bulk="all">${T("p8.addAll")}</button>
        <div class="p8-search"><input id="p8q" type="search" placeholder="${esc(T("p8.searchPh"))}" list="p8hits"><datalist id="p8hits"></datalist>
          <button type="button" class="lnk" data-bulk="search">${T("p8.addFound")}</button></div>
      </div>${msg ? `<div class="ws-msg">${esc(msg)}</div>` : ""}</div>
    <div class="sec" data-aoi="p8cols"><h3>${T("p8.colsHead", used.length)}</h3>
      <div class="p8-sel"><label>${T("p8.ref")} <select id="p8ref">${opt(ref)}</select></label>
        <label>${T("p8.map")} <select id="p8map">${opt(mapCol)}</select></label></div>
      <details ${showCols ? "open" : ""} id="p8colsBox"><summary>${T("p8.pickCols")}</summary>
        ${group(T("p8.grpCur"), cand.filter((c) => c.id === "cur"))}${group(T("ab.saved"), cand.filter((c) => c.id.startsWith("s:")))}${group(T("ab.presets"), cand.filter((c) => c.id.startsWith("p:")))}
      </details></div>
    <div class="sec"><h3>${T("p8.shareHead")}</h3>
      <button type="button" class="lnk" data-io="export">${T("p8.export")}</button> ·
      <button type="button" class="lnk" data-io="import">${T("p8.import")}</button> ·
      <button type="button" class="lnk" data-io="link">${T("p8.link")}</button>
      <input type="file" id="p8file" accept=".json,application/json" hidden>
      <div class="muted">${T("p8.shareNote")}</div></div>`;
}

// ---------------------------------------------------------------- pravý panel: a) parcela napříč nastaveními
export function across(o) {
  const { pid, cols, ref, nameOf, fav, favRow, factorLabel, area } = o;
  if (!pid) return `<div class="sec"><h3>${T("p8.acrossHead")}</h3><div class="hint">${T("p8.pick")}</div></div>`;
  const A = PC.across(pid, cols, ref), s = A.summary;
  const reasons = Object.entries(s.reasons).map(([k, n]) => `${n}× ${k}`).join(", ");
  const sumLines = [
    T("p8.sumTop", s.topCount, s.total),
    s.best ? T("p8.sumRange", s.best.rank, s.best.name, s.worst.rank, s.worst.name) : T("p8.sumNever"),
    s.excluded ? T("p8.sumExcl", s.excluded, reasons) : "",
    s.moved ? T("p8.sumMoved", s.moved.name, s.moved.dRank) : "",
  ].filter(Boolean);
  const stack = (c) => (c ? `<div class="stack">${FACTORS.map((f) => `<span class="${f}" style="width:${(c[f] * 100).toFixed(1)}%" title="${esc(factorLabel(f))} ${fmt(c[f], 3)}"></span>`).join("")}</div>` : "");
  const rows = A.rows.map((r) => `<tr class="${r.isRef ? "ref" : ""}" data-col="${r.id}">
      <td>${esc(r.name)}${r.stale ? " ⚠" : ""}</td>
      <td>${r.excluded ? `<span class="status no">× ${esc(r.reason)}</span>` : `<b>${r.rank}</b>/${r.n}${r.top ? " ★" : ""}`}</td>
      <td class="num">${r.excluded ? "" : Math.round(r.pct * 100)}</td>
      <td class="num">${r.excluded ? "" : fmt(r.score, 3)}</td>
      <td class="num ${r.dRank < 0 ? "pos" : r.dRank > 0 ? "neg" : ""}">${r.dRank == null || r.isRef ? "" : r.dRank === 0 ? "=" : (r.dRank < 0 ? "▲" : "▼") + Math.abs(r.dRank)}</td>
      <td style="min-width:90px">${stack(r.contrib)}</td></tr>`).join("");
  return `<div class="sec card" data-aoi="p8across"><h2>${fav ? badge(fav.letter) : ""}${esc(nameOf(pid))}</h2>${favRow(pid)}
      <div class="muted">${fmt(area, 2)} ha · ${esc(pid)}</div>
      <h3>${T("p8.acrossHead")}</h3><ul class="p8-sum">${sumLines.map((l) => `<li>${esc(l)}</li>`).join("")}</ul>
      <table class="p8-across"><tr><th>${T("p8.setting")}</th><th>${T("rank")}</th><th class="num">${T("p8.pct")}</th><th class="num">${T("score")}</th><th class="num">${T("p8.vsRef")}</th><th>F1–F5</th></tr>${rows}</table>
      <div class="muted">${T("p8.acrossNote")}</div></div>`;
}

// ---------------------------------------------------------------- spodní dok: b) matice, c) vedle sebe, d) graf pořadí
export function bottom(o) {
  const tabs = ["matrix", "side", "bump"].map((k) => `<button type="button" data-tab="${k}" class="${o.tab === k ? "on" : ""}">${T(`p8.tab.${k}`)}</button>`).join("");
  let body = "";
  if (!o.favs.length) body = `<div class="hint">${T("p8.noFav")}</div>`;
  else if (o.tab === "matrix") body = matrixHtml(o);
  else if (o.tab === "side") body = sideHtml(o);
  else body = bumpHtml(o);
  return `<div class="st-head">${tabs}</div><div class="st-body">${body}</div>`;
}

function matrixHtml(o) {
  const { favs, cols, sort, sel, nameOf, mapCol } = o;
  const M = PC.matrix(favs, cols, sort);
  const sorts = ["mean", "robust", "letter"].map((k) => `<button type="button" class="lnk ${sort === k ? "b" : ""}" data-sort="${k}">${T(`p8.sort.${k}`)}</button>`).join(" · ");
  const head = cols.map((c) => `<th class="${c.id === mapCol ? "map" : ""}" title="${esc(c.name)}">${esc(c.name.length > 14 ? c.name.slice(0, 13) + "…" : c.name)}</th>`).join("");
  const body = M.map((r) => `<tr class="${r.pid === sel ? "sel" : ""}"><th>${badge(r.letter)}<a href="#" data-go="${r.pid}">${esc(nameOf(r.pid))}</a></th>
      ${r.cells.map((x, i) => {
        if (!x) return "<td></td>";
        const t = esc(`${cols[i].name}: ${x.excluded ? T("excluded") + " " + x.reason : `${x.rank}. / ${x.n} (${Math.round(x.pct * 100)} %)`}`);
        return x.excluded
          ? `<td class="x" data-cell="${r.pid}|${cols[i].id}" title="${t}">× ${esc(x.reason)}</td>`
          : `<td data-cell="${r.pid}|${cols[i].id}" title="${t}" style="background:${shade(x.pct)};color:${ink(x.pct)}">${x.rank}${x.top ? "★" : ""}</td>`;
      }).join("")}
      <td class="num">${Math.round(r.rob.topShare * 100)} %</td><td class="num">${r.rob.rankMin == null ? "–" : `${r.rob.rankMin}–${r.rob.rankMax}`}</td>
      <td class="num">${r.rob.meanRank == null ? "–" : fmt(r.rob.meanRank, 1)}</td></tr>`).join("");
  return `<div class="p8-mx-head">${T("p8.sortBy")} ${sorts} · <button type="button" class="lnk" data-csv>${T("p8.csv")}</button>
      <span class="muted">${T("p8.mxNote")}</span></div>
    <div class="p8-mx-wrap"><table class="p8-mx"><tr><th></th>${head}<th>${T("p8.topShare")}</th><th>${T("p8.range")}</th><th>${T("p8.mean")}</th></tr>${body}</table></div>`;
}

function sideHtml(o) {
  const { favs, cmp, cols, mapCol, nameOf, factorLabel } = o;
  const col = cols.find((c) => c.id === mapCol) || cols[0];
  const pids = (cmp.length ? cmp : favs.slice(0, 3).map((f) => f.pid)).slice(0, 4);
  const L = (p) => favs.find((f) => f.pid === p)?.letter ?? "?";
  const S = PC.sideBySide(pids, col);
  const val = (x, f, k, d) => (x[k] ? fmt(x[k][f], d) : "–");
  const rows = FACTORS.map((f) => `<tr><th>${esc(factorLabel(f))}</th>${S.map((x) => `<td class="num">${val(x, f, "raw", f === "F3" || f === "F4" ? 2 : 0)}</td><td class="num">${val(x, f, "norm", 3)}</td><td class="num"><b>${val(x, f, "contrib", 3)}</b></td>`).join("")}</tr>`).join("");
  let why = "";
  if (S.length >= 2) {
    const [p, q] = [...S].filter((x) => !x.excluded).sort((a, b) => a.rank - b.rank);
    const w = p && q ? PC.why(col, p.pid, q.pid) : null;
    if (w) why = `<h3>${T("p8.why", L(p.pid), L(q.pid))}</h3><table class="ab-dec">${w.rows.map((r) => `<tr><td>${esc(factorLabel(r.f))}</td><td class="num ${r.d > 1e-9 ? "pos" : r.d < -1e-9 ? "neg" : ""}">${signed3(r.d)}</td></tr>`).join("")}
      <tr class="tot"><td>${T("ab.total")}</td><td class="num">${fmt(w.dScore, 3)}</td></tr></table>`;
  }
  return `<div class="muted">${T("p8.sideNote", esc(col.name))}</div>
    <table class="p8-side"><tr><th></th>${S.map((x) => `<th colspan="3">${badge(L(x.pid))}${esc(nameOf(x.pid))}<br><span class="muted">${x.excluded ? T("excluded") + " " + x.reason : `${x.rank}. · ${fmt(x.score, 3)}`}</span></th>`).join("")}</tr>
      <tr><th></th>${S.map(() => `<th class="num">${T("p8.raw")}</th><th class="num">${T("p8.norm")}</th><th class="num">${T("p8.contrib")}</th>`).join("")}</tr>${rows}</table>${why}`;
}

function bumpHtml(o) {
  const { favs, cols, sel } = o;
  const series = PC.bump(favs, cols);
  const maxRank = Math.max(10, ...series.flatMap((s) => s.points.map((p) => p.rank ?? 0)));
  const yMax = Math.min(maxRank, 40);
  const W = Math.max(520, cols.length * 80), H = Math.max(260, yMax * 9 + 70), L = 40, R = 60, Tp = 24, B = 34;
  const x = (i) => L + (cols.length <= 1 ? 0 : (i * (W - L - R)) / (cols.length - 1));
  const y = (r) => Tp + ((Math.min(r, yMax) - 1) * (H - Tp - B)) / (yMax - 1);
  const yEx = H - B + 14;
  let svg = "";
  const ticks = yMax <= 12 ? Array.from({ length: yMax }, (_, i) => i + 1) : [1, ...Array.from({ length: Math.floor(yMax / 5) }, (_, i) => (i + 1) * 5)];
  for (const r of ticks) svg += `<line x1="${L}" x2="${W - R}" y1="${y(r)}" y2="${y(r)}" class="grid"/><text x="${L - 6}" y="${y(r) + 3}" class="ax" text-anchor="end">${r}</text>`;
  cols.forEach((c, i) => { svg += `<text x="${x(i)}" y="${H - 4}" class="ax" text-anchor="middle">${esc(c.name.length > 10 ? c.name.slice(0, 9) + "…" : c.name)}</text>`; });
  svg += `<text x="${L - 6}" y="${yEx + 3}" class="ax" text-anchor="end">×</text>`;
  series.forEach((s, k) => {
    const on = s.pid === sel;
    const dash = ["", "4 2", "1 2", "6 2 1 2"][k % 4];
    let d = "", pen = false;
    s.points.forEach((p) => { if (p.rank == null) { pen = false; return; } d += `${pen ? "L" : "M"}${x(p.i)},${y(p.rank)} `; pen = true; });
    svg += `<path d="${d}" class="ln ${on ? "on" : ""}" stroke-dasharray="${dash}" data-go="${s.pid}"/>`;
    s.points.forEach((p) => {
      svg += p.rank == null
        ? `<text x="${x(p.i)}" y="${yEx + 3}" class="ex" text-anchor="middle">${esc(p.reason)}</text>`
        : `<circle cx="${x(p.i)}" cy="${y(p.rank)}" r="${on ? 4.5 : 3.2}" class="pt ${p.top ? "top" : ""}"><title>${esc(s.letter)}: ${p.rank}.</title></circle>`;
    });
    const last = [...s.points].reverse().find((p) => p.rank != null);
    if (last) svg += `<text x="${x(last.i) + 8}" y="${y(last.rank) + 4}" class="lab ${on ? "on" : ""}" data-go="${s.pid}">${esc(s.letter)}</text>`;
  });
  return `<div class="muted">${T("p8.bumpNote", yMax)}</div><svg class="p8-bump" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}">${svg}</svg>`;
}

/** Obsluha kliknutí (levý panel, pravý panel i dok). */
export function wire(root, o) {
  const q = (sel, ev, fn) => root.querySelectorAll(sel).forEach((e) => e.addEventListener(ev, (x) => fn(e, x)));
  q("[data-go]", "click", (e, x) => { x.preventDefault(); o.on.go(e.dataset.go); });
  q("[data-unfav]", "click", (e) => o.on.unfav(e.dataset.unfav));
  q("[data-note]", "change", (e) => o.on.note(e.dataset.note, e.value));
  q("[data-cmp]", "change", (e) => o.on.cmp(e.dataset.cmp, e.checked));
  q("[data-bulk]", "click", (e) => o.on.bulk(e.dataset.bulk, root.querySelector("#p8q")?.value));
  q("#p8q", "input", (e) => o.on.search?.(e.value, root.querySelector("#p8hits")));
  q("#p8q", "keydown", (e, x) => { if (x.key === "Enter") o.on.bulk("search", e.value); });
  q("[data-col]", "change", (e) => o.on.col(e.dataset.col, e.checked));
  q("#p8ref", "change", (e) => o.on.ref(e.value));
  q("#p8map", "change", (e) => o.on.map(e.value));
  q("#p8colsBox", "toggle", (e) => o.on.showCols?.(e.open));
  q("[data-io]", "click", (e) => o.on.io(e.dataset.io));
  q("#p8file", "change", (e) => e.files[0] && o.on.file(e.files[0]));
  q("[data-tab]", "click", (e) => o.on.tab(e.dataset.tab));
  q("[data-sort]", "click", (e) => o.on.sort(e.dataset.sort));
  q("[data-csv]", "click", () => o.on.csv());
  q("[data-cell]", "click", (e) => { const [pid, col] = e.dataset.cell.split("|"); o.on.cell(pid, col); });
  q("tr[data-col]", "click", (e) => o.on.map(e.dataset.col));
}
