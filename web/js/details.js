// details.js – podrobnosti k textům (ROZVOJ_WEB.md, otázka 2): ⓘ otevře podle nastavení
//   popover – bublinu s celým textem,  collapse – sbalitelný blok pod prvkem,  window – plovoucí okno,
//   auto    – bublinu s krátkou definicí a odkazem „Více…“ do plovoucího okna (u delších textů).
// Texty z content.js (id „soubor:klíč“). Jeden posluchač na dokumentu, takže stačí vložit HTML z infoBtn().
import { get } from "./content.js";

let form = "auto", labels = { more: "More…", close: "Close" }, onOpen = () => {};
const escA = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export function configure(opts) {
  if (opts.form) form = opts.form;
  if (opts.labels) labels = { ...labels, ...opts.labels };
  if (opts.onOpen) onOpen = opts.onOpen;
}

/** Tlačítko ⓘ (prázdný řetězec, když text neexistuje). */
export function infoBtn(id, label = "") {
  const c = get(id);
  if (!c) return "";
  return `<button type="button" class="info" data-info="${id}" aria-label="${escA(c.title || label)}" title="${escA(c.title || label)}">i</button>`;
}

/** Sbalitelný blok s delším výkladem (vždy jako blok – např. „Proč na tom záleží“ u parametru). */
export function moreBlock(id, summary, { open = false, part = "long" } = {}) {
  const c = get(id);
  if (!c || !c[part]) return "";
  return `<details class="more" data-aoi="more-${id.replace(":", "-")}" ${open ? "open" : ""}><summary>${escA(summary || c.title)}</summary><div class="more-body">${c[part]}</div></details>`;
}

// ------------------------------------------------------------------ bublina
let pop = null;
function closePop() { pop?.remove(); pop = null; }
function showPop(btn, c, withMore) {
  closePop();
  pop = document.createElement("div");
  pop.className = "popover";
  pop.setAttribute("role", "tooltip");
  pop.dataset.aoi = "popover";
  pop.innerHTML = `<b>${escA(c.title)}</b>${withMore ? c.short : c.full}
    ${withMore && c.long ? `<a href="#" class="info-more">${escA(labels.more)}</a>` : ""}`;
  document.body.appendChild(pop);
  const r = btn.getBoundingClientRect(), w = pop.offsetWidth, h = pop.offsetHeight;
  let x = Math.min(window.innerWidth - w - 8, Math.max(8, r.left - 20)), y = r.bottom + 6;
  if (y + h > window.innerHeight - 8) y = Math.max(8, r.top - h - 6);
  pop.style.left = `${x}px`; pop.style.top = `${y}px`;
  pop.querySelector(".info-more")?.addEventListener("click", (e) => { e.preventDefault(); closePop(); openWindow(c.id); });
}

// ------------------------------------------------------------------ plovoucí okno (přetahovatelné)
let win = null, winClose = null;
export function openWindow(id) {
  const c = get(id);
  if (!c) return;
  onOpen(id, "window");
  openHtml(escA(c.title), c.full);
}

/** Plovoucí okno s libovolným HTML (např. karta parcely A vs. B v pohledu 7). onClose se zavolá po zavření. */
export function openHtml(titleHtml, bodyHtml, onClose) {
  if (!win) {
    win = document.createElement("div");
    win.className = "float-win";
    win.dataset.aoi = "window";
    document.body.appendChild(win);
    win.addEventListener("pointerdown", (e) => {
      if (!e.target.closest(".fw-head") || e.target.closest("button")) return;
      const r = win.getBoundingClientRect(), dx = e.clientX - r.left, dy = e.clientY - r.top;
      const move = (ev) => { win.style.left = `${Math.max(0, ev.clientX - dx)}px`; win.style.top = `${Math.max(0, ev.clientY - dy)}px`; win.style.right = "auto"; };
      const up = () => { document.removeEventListener("pointermove", move); document.removeEventListener("pointerup", up); };
      document.addEventListener("pointermove", move);
      document.addEventListener("pointerup", up);
    });
  }
  win.innerHTML = `<div class="fw-head"><b>${titleHtml}</b><button type="button" class="fw-x" aria-label="${escA(labels.close)}">×</button></div><div class="fw-body">${bodyHtml}</div>`;
  win.hidden = false;
  winClose = onClose || null;
  win.querySelector(".fw-x").addEventListener("click", hideWin);
  return win.querySelector(".fw-body");
}
function hideWin() { if (!win || win.hidden) return; win.hidden = true; const f = winClose; winClose = null; f?.(); }
export function closeWindow() { winClose = null; if (win) win.hidden = true; }
export function windowOpen() { return !!win && !win.hidden; }

// ------------------------------------------------------------------ sbalitelný blok pod prvkem
function toggleInline(btn, c) {
  const host = btn.closest("label, li, .ctl, .gl-item, h3, div") || btn.parentElement;
  const next = host.nextElementSibling;
  if (next?.classList.contains("info-block") && next.dataset.for === c.id) { next.remove(); return; }
  const div = document.createElement("div");
  div.className = "info-block";
  div.dataset.for = c.id;
  div.dataset.aoi = "info-block";
  div.innerHTML = c.full;
  host.after(div);
}

document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-info]");
  if (b) {
    e.preventDefault(); e.stopPropagation();
    const c = get(b.dataset.info);
    if (!c) return;
    if (b.classList.contains("info-link")) { closePop(); openWindow(c.id); return; }   // odkaz v textu → okno
    onOpen(c.id, form);
    if (form === "window") openWindow(c.id);
    else if (form === "collapse") toggleInline(b, c);
    else showPop(b, c, form === "auto");
    return;
  }
  if (pop && !e.target.closest(".popover")) closePop();
}, true);
document.addEventListener("keydown", (e) => { if (e.key === "Escape") { closePop(); hideWin(); } });
