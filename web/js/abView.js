// abView.js – pruh porovnání pohledu 7 (A | B): souhrn a legenda mapy rozdílů, tabulka přechodů 3 × 3,
// karta parcely A vs. B (rozklad rozdílu skóre po faktorech, pravidla uplatněná jinak). Kartu jde vytrhnout do
// plovoucího okna. Vykresluje jen HTML; výpočty jsou v diff.js a stats.js, stav drží app.js.
import { T, fmt } from "./i18n.js";
import * as DF from "./diff.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** Symbolika kategorií mapy rozdílů: barevně a černobíle (POROVNANI_NAVRH.md část 4). */
export function diffStyle(bw) {
  if (bw) return {
    NS: { color: [40, 40, 40, 0.9], style: "forward-diagonal" },
    NX: { color: [20, 20, 20, 0.95], style: "cross" },
    XX: { color: [235, 235, 235, 0.6], style: "solid" },
    EQ: { color: [255, 255, 255, 0.95], style: "solid" },
    U1: { color: [170, 170, 170, 0.95], style: "solid" }, U2: { color: [115, 115, 115, 0.95], style: "solid" }, U3: { color: [50, 50, 50, 0.95], style: "solid" },
    D1: { color: [60, 60, 60, 0.6], style: "vertical" }, D2: { color: [40, 40, 40, 0.8], style: "horizontal" }, D3: { color: [20, 20, 20, 0.95], style: "backward-diagonal" },
  };
  return {
    NS: { color: [26, 152, 80, 0.95], style: "forward-diagonal" },
    NX: { color: [215, 48, 39, 0.95], style: "backward-diagonal" },
    XX: { color: [215, 215, 215, 0.5], style: "solid" },
    EQ: { color: [255, 255, 255, 0.9], style: "solid" },
    U1: { color: [198, 219, 239, 0.95], style: "solid" }, U2: { color: [107, 174, 214, 0.95], style: "solid" }, U3: { color: [33, 113, 181, 0.95], style: "solid" },
    D1: { color: [253, 208, 162, 0.95], style: "solid" }, D2: { color: [253, 141, 60, 0.95], style: "solid" }, D3: { color: [217, 72, 1, 0.95], style: "solid" },
  };
}

/** Malý vzorek symbolu do legendy (CSS: výplň nebo šrafa). */
function swatch(s) {
  const c = `rgba(${s.color.join(",")})`;
  const pat = { "forward-diagonal": "45deg", "backward-diagonal": "-45deg", vertical: "90deg", horizontal: "0deg" }[s.style];
  let bg = `background:${c}`;
  if (s.style === "cross") bg = `background:repeating-linear-gradient(45deg,${c} 0 1.5px,transparent 1.5px 5px),repeating-linear-gradient(-45deg,${c} 0 1.5px,transparent 1.5px 5px)`;
  else if (pat) bg = `background:repeating-linear-gradient(${pat},${c} 0 1.5px,transparent 1.5px 5px)`;
  return `<span class="sw" style="${bg}"></span>`;
}

const stName = (s, r) => (s === "top" ? `${T("ab.st.top")} (${r})` : s === "suit" ? `${T("ab.st.suit")} (${r})` : T("ab.st.excl"));
const num = (v, d = 3) => (v == null ? "–" : fmt(v, d));
const signed = (v, d = 3) => (v == null ? "–" : (v > 0 ? "+" : v < 0 ? "−" : "±") + fmt(Math.abs(v), d));

/** Souhrn A → B a legenda s počty. */
function summaryHtml(o) {
  const { D, sum, A, B, bw } = o;
  const st = diffStyle(bw);
  const nA = A.params.topN;
  return `<div class="ab-col"><h3>${T("ab.sumHead")}</h3>
    <div class="ab-big">${esc(T("ab.changed", D.changedState))}<br>${esc(T("ab.topLine", D.dropped.length, D.added.length, nA))}</div>
    <table class="ab-sum">
      <tr><td>${T("ab.suitable")}</td><td class="num">${A.res.counts.suitable} → ${B.res.counts.suitable}</td></tr>
      <tr><td>${T("ab.jaccard")}</td><td class="num">${num(sum.jaccard)}</td></tr>
      <tr><td>${T("ab.tau")}</td><td class="num">${num(sum.tau)}</td></tr>
      <tr><td>${T("ab.rho")}</td><td class="num">${num(sum.rho)}</td></tr>
    </table>
    <h3>${T("ab.legendHead")}</h3>
    <table class="ab-leg">${DF.CATS.map((c) => `<tr data-cat="${c}"><td>${swatch(st[c])}</td><td>${esc(T(`ab.cat.${c}`))}</td><td class="num">${D.counts[c]}</td></tr>`).join("")}
      <tr><td><span class="sw ol"></span></td><td>${esc(T("ab.topBoth"))}</td><td class="num"></td></tr>
      <tr><td><span class="sw ol"></span></td><td>${esc(T("ab.topIn"))}</td><td class="num">${D.added.length}</td></tr>
      <tr><td><span class="sw ol dash"></span></td><td>${esc(T("ab.topOut"))}</td><td class="num">${D.dropped.length}</td></tr>
    </table>
    ${o.mapLegend ? `<h3>${T("mapLeg.head")}</h3><table class="ab-leg">${o.mapLegend.map((it) => `<tr><td><span class="sw${it.text ? " txt" : ""}" style="${it.css}">${it.text || ""}</span></td><td>${esc(it.label)}</td><td class="num"></td></tr>`).join("")}</table>` : ""}
    <div class="ab-btns"><button type="button" class="lnk" data-act="csv">${T("ab.csv")}</button> · <button type="button" class="lnk" data-act="json">${T("ab.json")}</button></div></div>`;
}

/** Tabulka přechodů 3 × 3 (řádky A, sloupce B) + seznamy přibyla / vypadla. */
function matrixHtml(o) {
  const { D, cell, nameOf, A, B } = o;
  const S = DF.STATES;
  const chips = (list, R, mark) => list.map((p) => `<button type="button" class="chip" data-pid="${p}">${mark}${R.res.get(p).rank} ${esc(nameOf(p))}</button>`).join("") || "–";
  return `<div class="ab-col"><h3>${T("ab.matrixHead")}</h3>
    <table class="ab-mx"><tr><th>A \\ B</th>${S.map((b) => `<th>${T(`ab.st.${b}`)}</th>`).join("")}<th>Σ</th></tr>
      ${S.map((a) => `<tr><th>${T(`ab.st.${a}`)}</th>${S.map((b) => {
        const n = D.matrix[a][b], on = cell && cell[0] === a && cell[1] === b;
        return `<td class="${a === b ? "diag" : "off"} ${on ? "on" : ""} ${n ? "clk" : ""}" ${n ? `data-cell="${a},${b}"` : ""}>${n}</td>`;
      }).join("")}<td class="sum">${S.reduce((s, b) => s + D.matrix[a][b], 0)}</td></tr>`).join("")}
      <tr><th>Σ</th>${S.map((b) => `<td class="sum">${S.reduce((s, a) => s + D.matrix[a][b], 0)}</td>`).join("")}<td class="sum">${D.rows.size}</td></tr>
    </table>
    <div class="muted">${T("ab.cellHint")}${cell ? ` <button type="button" class="lnk" data-act="clearCell">${T("ab.clearCell")}</button>` : ""}</div>
    <h3>${T("ab.added")}</h3><div class="chips">${chips(D.added, B.res, "▲")}</div>
    <h3>${T("ab.dropped")}</h3><div class="chips">${chips(D.dropped, A.res, "▼")}</div></div>`;
}

/** Karta parcely A vs. B (HTML; používá se v pruhu i v plovoucím okně). */
export function cardHtml(o) {
  const { D, A, B, selected: pid, nameOf, factorLabel, reasonText, pop } = o;
  const popBtn = `<button type="button" class="lnk ab-pop" data-act="${pop ? "dock" : "pop"}" title="${esc(T(pop ? "ab.dock" : "ab.popout"))}">${pop ? "⤓" : "↗"}</button>`;
  if (!pid || !D.rows.get(pid)) return `<h3>${T("ab.cardHead")} ${popBtn}</h3><div class="hint">${T("ab.pickHint")}</div>`;
  const r = D.rows.get(pid), ra = A.res.res.get(pid), rb = B.res.res.get(pid);
  const rules = r.rules.length
    ? `<ul class="rules">${r.rules.map((x) => `<li><b>${x.rule}</b> ${esc(T(`ab.rule.${x.rule}`))}: A ${T(x.a ? "ab.yes" : "ab.no")} → B ${T(x.b ? "ab.yes" : "ab.no")}</li>`).join("")}</ul>`
    : `<div class="muted">${T("ab.noRuleChg")}</div>`;
  const why = (res, side) => res.excluded && res.reasons.length ? `<div class="muted">${side}: ${res.reasons.map((x) => esc(reasonText(x))).join("; ")}</div>` : "";
  const dc = DF.decompose(A.res, B.res, pid);
  let dec = `<div class="muted">${T("ab.noDec")}</div>`;
  if (dc) {
    const mx = Math.max(...dc.rows.map((x) => Math.abs(x.d)), 1e-9);
    dec = `<table class="ab-dec"><tr><th>${T("ab.fac")}</th><th>${T("ab.w")}</th><th>${T("ab.n")}</th><th>${T("ab.d")}</th><th></th></tr>
      ${dc.rows.map((x) => `<tr><td>${esc(factorLabel(x.f))}</td><td class="num">${fmt(x.wA, 2)}→${fmt(x.wB, 2)}</td><td class="num">${fmt(x.nA, 3)}→${fmt(x.nB, 3)}</td>
        <td class="num ${x.d > 1e-9 ? "pos" : x.d < -1e-9 ? "neg" : ""}" title="${esc(T("ab.dW"))} ${signed(x.dW)} · ${esc(T("ab.dN"))} ${signed(x.dN)}">${signed(x.d)}</td>
        <td class="bar2"><span class="${x.d >= 0 ? "pos" : "neg"}" style="width:${Math.round((Math.abs(x.d) / mx) * 100)}%"></span></td></tr>`).join("")}
      <tr class="tot"><td>${T("ab.total")}</td><td></td><td></td><td class="num">${signed(dc.dScore)}</td><td></td></tr></table>`;
  }
  return `<h3>${T("ab.cardHead")}: ${o.favBadge ? o.favBadge(pid) : ""}${esc(nameOf(pid))} ${popBtn}</h3>${o.favRow ? o.favRow(pid) : ""}
    <table class="ab-sum">
      <tr><td>${T("ab.state")}</td><td>A: ${esc(stName(r.sA, r.rA))}<br>B: ${esc(stName(r.sB, r.rB))}</td></tr>
      <tr><td>${T("ab.score")}</td><td class="num">${num(r.scoreA)} → ${num(r.scoreB)}</td></tr>
      <tr><td>${T("ab.pctShift")}</td><td class="num">${r.dPct == null ? "–" : signed(r.dPct * 100, 0) + " p."} · ${esc(T(`ab.cat.${r.cat}`))}</td></tr>
    </table>
    <h3>${T("ab.ruleChg")}</h3>${rules}${why(ra, "A")}${why(rb, "B")}
    <h3>${T("ab.decHead")}</h3>${dec}`;
}

/** Celý pruh. o = { el, D, sum, A, B, selected, cell, pop, bw, nameOf, factorLabel, reasonText, on: {cell, select, pop, csv, json} } */
export function render(o) {
  o.el.innerHTML = `<div class="ab-strip">${summaryHtml(o)}${matrixHtml(o)}<div class="ab-col ab-card">${o.pop ? `<div class="muted">${T("ab.inWindow")}</div>` : cardHtml(o)}</div></div>`;
  wire(o.el, o);
}

/** Obsluha kliknutí v pruhu i v okně. */
export function wire(root, o) {
  root.querySelectorAll("[data-cell]").forEach((e) => e.addEventListener("click", () => o.on.cell(e.dataset.cell.split(","))));
  root.querySelectorAll("[data-pid]").forEach((e) => e.addEventListener("click", () => o.on.select(e.dataset.pid)));
  root.querySelectorAll("[data-fav]").forEach((e) => e.addEventListener("click", () => o.on.fav?.(e.dataset.fav)));
  root.querySelectorAll("[data-saveres]").forEach((e) => e.addEventListener("click", () => o.on.saveRes?.(e.dataset.saveres)));
  root.querySelectorAll("[data-act]").forEach((e) => e.addEventListener("click", () => {
    const a = e.dataset.act;
    if (a === "clearCell") o.on.cell(null);
    else if (a === "pop") o.on.pop(true);
    else if (a === "dock") o.on.pop(false);
    else o.on[a]?.();
  }));
}

