// content.js – texty mimo kód: web/content/<jazyk>/<soubor>.md (laické výklady, vrstvy, slovníček, parametry, témata).
// Formát souboru: oddíly „## klíč | Nadpis“; první odstavec = krátká definice (bublina, laická věta),
// zbytek = delší výklad (sbalitelný blok, plovoucí okno). Id textu = „soubor:klíč“.
// Texty může upravovat i nevývojář – stačí dodržet „## klíč | Nadpis“.

export const FILES = ["howitworks", "layers", "glossary", "params", "topics", "lay"];
const cache = {};
let cur = {};

const escH = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** Velmi malý Markdown: odstavce, odrážky (- ), číslované seznamy (1. ), **tučně**, *kurzíva*, [odkaz](url), [[id|text]] = odkaz na jiný text. */
export function md(src) {
  const inline = (t) => escH(t)
    .replace(/\*\*(.+?)\*\*/g, "<b>$1</b>")
    .replace(/\*(.+?)\*/g, "<i>$1</i>")
    .replace(/\[\[([\w:-]+)\|(.+?)\]\]/g, '<a href="#" class="info-link" data-info="$1">$2</a>')
    .replace(/\[(.+?)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
  const out = [];
  for (const block of src.trim().split(/\n\s*\n/)) {
    const lines = block.split("\n");
    if (lines.every((l) => /^\s*- /.test(l))) out.push(`<ul>${lines.map((l) => `<li>${inline(l.replace(/^\s*- /, ""))}</li>`).join("")}</ul>`);
    else if (lines.every((l) => /^\s*\d+\. /.test(l))) out.push(`<ol>${lines.map((l) => `<li>${inline(l.replace(/^\s*\d+\. /, ""))}</li>`).join("")}</ol>`);
    else if (/^### /.test(lines[0])) out.push(`<h4>${inline(lines[0].slice(4))}</h4>${lines.length > 1 ? `<p>${inline(lines.slice(1).join(" "))}</p>` : ""}`);
    else out.push(`<p>${inline(lines.join(" "))}</p>`);
  }
  return out.join("");
}

/** Rozdělí soubor na oddíly. */
export function parse(file, text) {
  const out = {};
  const parts = text.replace(/\r/g, "").split(/^## /m).slice(1);
  for (const p of parts) {
    const nl = p.indexOf("\n");
    const [key, title = ""] = p.slice(0, nl < 0 ? undefined : nl).split("|").map((x) => x.trim());
    const body = nl < 0 ? "" : p.slice(nl + 1).trim();
    const [first, ...rest] = body.split(/\n\s*\n/);
    out[`${file}:${key}`] = { id: `${file}:${key}`, title, short: md(first || ""), shortText: (first || "").replace(/[*[\]]/g, "").replace(/\(https?:[^)]+\)/g, ""),
      long: rest.length ? md(rest.join("\n\n")) : "", full: md(body) };
  }
  return out;
}

export async function loadContent(lang, base = "content/") {
  if (!cache[lang]) {
    const all = {};
    await Promise.all(FILES.map(async (f) => {
      try {
        const r = await fetch(`${base}${lang}/${f}.md`);
        if (r.ok) Object.assign(all, parse(f, await r.text()));
      } catch { /* chybějící soubor = bez textů */ }
    }));
    cache[lang] = all;
  }
  cur = cache[lang];
  return cur;
}

/** Text podle id („soubor:klíč“), nebo null. */
export function get(id) { return cur[id] || null; }
/** Všechna id jednoho souboru v pořadí souboru. */
export function ids(file) { return Object.keys(cur).filter((k) => k.startsWith(file + ":")); }
