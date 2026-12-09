// settingsPage.js – stránka nastavení generovaná ze schématu (settings.js).
// Edituje profil zvoleného pohledu; změny se hned projeví (host.apply) a uloží do localStorage (host.store).
import { SCHEMA, GROUPS, VIEWS } from "./settings.js";
import { T, lang } from "./i18n.js";

const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const tr = (l) => (l ? l[lang] || l.en : "");

/**
 * host = {
 *   view,                         // pohled, který je právě vidět
 *   cfgOf(v), overridesOf(v),     // efektivní nastavení / úpravy pohledu v
 *   set(v, key, value),           // změna jedné volby
 *   reset(v | null),              // obnovit výchozí (null = všechny pohledy)
 *   exportJson(), importJson(obj, mode), link(v), close()
 * }
 */
export function openSettings(host) {
  let editing = host.view, group = Object.keys(GROUPS)[0];
  const el = document.getElementById("settingsPage");
  el.hidden = false;

  function render() {
    const cfg = host.cfgOf(editing), ov = host.overridesOf(editing);
    const items = SCHEMA.filter((s) => s.group === group);
    const ctl = (s) => {
      const changed = Object.hasOwn(ov, s.key) ? " changed" : "";
      if (s.type === "bool") return `<label class="set-row${changed}"><input type="checkbox" data-k="${s.key}" ${cfg[s.key] ? "checked" : ""}> ${esc(tr(s.label))}</label>`;
      return `<div class="set-row${changed}"><div>${esc(tr(s.label))}</div><select data-k="${s.key}">${Object.entries(s.options)
        .map(([v, l]) => `<option value="${v}" ${cfg[s.key] === v ? "selected" : ""}>${esc(tr(l))}</option>`).join("")}</select></div>`;
    };
    el.innerHTML = `<div class="set-box" role="dialog" aria-label="${esc(T("set.title"))}">
      <div class="set-head"><h2>${esc(T("set.title"))}</h2>
        <label>${esc(T("set.editing"))} <select id="setView">${Object.keys(VIEWS).map((v) => `<option value="${v}" ${v === editing ? "selected" : ""}>${esc(T(`viewName.${v}`))}</option>`).join("")}</select></label>
        <span class="muted">${Object.keys(ov).length ? esc(T("set.nChanged", Object.keys(ov).length)) : esc(T("set.isDefault"))}</span>
        <calcite-button id="setClose" scale="s" icon-start="x" appearance="transparent">${esc(T("set.close"))}</calcite-button></div>
      <div class="set-tabs">${Object.entries(GROUPS).map(([g, l]) => `<button data-g="${g}" class="${g === group ? "on" : ""}">${esc(tr(l))}</button>`).join("")}
        <button data-g="profiles" class="${group === "profiles" ? "on" : ""}">${esc(T("set.profiles"))}</button>
        ${host.data ? `<button data-g="data" class="${group === "data" ? "on" : ""}">${esc(T("ds.tab"))}</button>` : ""}</div>
      <div class="set-body">${group === "profiles" ? profilesTab() : group === "data" ? dataTab() : items.length ? items.map(ctl).join("") : `<div class="muted">${esc(T("set.later"))}</div>`}</div>
    </div>`;
    el.querySelector("#setClose").addEventListener("click", close);
    el.querySelector("#setView").addEventListener("change", (e) => { editing = e.target.value; render(); });
    el.querySelectorAll(".set-tabs button").forEach((b) => b.addEventListener("click", () => { group = b.dataset.g; render(); }));
    el.querySelectorAll("[data-k]").forEach((i) => i.addEventListener("change", () => {
      host.set(editing, i.dataset.k, i.type === "checkbox" ? i.checked : i.value);
      render();
    }));
    if (group === "profiles") wireProfiles();
    if (group === "data") el.querySelectorAll("input[name=ds]").forEach((r) => r.addEventListener("change", () => host.data.set(r.value)));
  }

  /** Záložka Data: zdroj dat aplikace (globální, ne profil pohledu) + odkaz na stránku Tabulky. */
  function dataTab() {
    const d = host.data;
    const opt = (v, note, dis) => `<label class="set-row" style="align-items:flex-start"><input type="radio" name="ds" value="${v}" ${d.current === v ? "checked" : ""} ${dis ? "disabled" : ""}>
      <span><b>${esc(T(`ds.${v}`))}</b><br><span class="muted">${esc(note)}</span></span></label>`;
    return `<h3 style="margin:.2rem 0 .5rem;font-size:.95rem">${esc(T("ds.head"))}</h3>
      ${opt("local", T("ds.localNote"))}
      ${opt("service", T("ds.serviceNote") + (d.serviceUrl ? ` ${d.serviceUrl}` : ""), !d.hasService)}
      <p class="muted">${esc(T("ds.current", T(`ds.${d.current}`)))} ${esc(T("ds.reload"))} ${esc(T("ds.urlNote"))}</p>
      <p><a href="tables.html?lang=${d.lang}&from=${host.view}">${esc(T("ds.tablesLink"))} →</a></p>`;
  }

  function profilesTab() {
    return `<p class="muted">${esc(T("set.storeNote"))}</p>
      <div class="set-btns">
        <calcite-button id="pReset" scale="s" appearance="outline" icon-start="reset">${esc(T("set.resetView", T(`viewName.${editing}`)))}</calcite-button>
        <calcite-button id="pResetAll" scale="s" appearance="outline" icon-start="reset">${esc(T("set.resetAll"))}</calcite-button></div>
      <div class="set-btns">
        <calcite-button id="pExport" scale="s" icon-start="download">${esc(T("set.export"))}</calcite-button>
        <calcite-button id="pImport" scale="s" appearance="outline" icon-start="upload">${esc(T("set.import"))}</calcite-button>
        <input type="file" id="pFile" accept=".json,application/json" hidden></div>
      <div class="set-btns"><calcite-button id="pLink" scale="s" appearance="outline" icon-start="link">${esc(T("set.link", T(`viewName.${editing}`)))}</calcite-button>
        <span id="pMsg" class="muted"></span></div>
      <p class="muted">${esc(T("set.expNote"))}</p>`;
  }

  function wireProfiles() {
    const msg = (t) => { el.querySelector("#pMsg").textContent = t; };
    el.querySelector("#pReset").addEventListener("click", () => { host.reset(editing); render(); });
    el.querySelector("#pResetAll").addEventListener("click", () => { if (confirm(T("set.resetAllQ"))) { host.reset(null); render(); } });
    el.querySelector("#pExport").addEventListener("click", () => {
      const blob = new Blob([JSON.stringify(host.exportJson(), null, 1)], { type: "application/json" });
      const a = document.createElement("a");
      a.href = URL.createObjectURL(blob);
      a.download = `ihsi2027_profiles_${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
    });
    const file = el.querySelector("#pFile");
    el.querySelector("#pImport").addEventListener("click", () => file.click());
    file.addEventListener("change", async () => {
      try { host.importJson(JSON.parse(await file.files[0].text())); render(); msg(T("set.imported")); }
      catch (e) { alert(`${T("set.importFail")}: ${e.message}`); }
    });
    el.querySelector("#pLink").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(host.link(editing)); } catch { /* bez schránky */ }
      msg(T("copied"));
    });
  }

  function onKey(e) { if (e.key === "Escape") close(); }
  function close() {
    el.hidden = true; el.innerHTML = "";
    document.removeEventListener("keydown", onKey);
    host.close?.();
  }
  document.addEventListener("keydown", onKey);
  render();
}
