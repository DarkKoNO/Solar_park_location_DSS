# Solar park location DSS – IHSI 2027

Interactive web app for the paper **“When Correct Maps Are Not Enough: Preserving Human Understanding and Control in
Geospatial Decision Support”** (IHSI 2027). It sites a small ground-mounted PV plant on cadastral parcels
(Zadní Třebaň and neighbouring cadastral areas, Czechia) and shows how several *correct* configurations of the same
multi-criteria model give different results. The whole model runs live in the browser.

## Run it in the browser (GitHub Codespaces, nothing to install)

[![Open in GitHub Codespaces](https://github.com/codespaces/badge.svg)](https://codespaces.new/DarkKoNO/Solar_park_location_DSS?quickstart=1)

1. Click the button above (or **Code → Codespaces → Create codespace on main**).
2. Wait about a minute. The web app starts by itself and opens in a new browser tab.
   If the tab does not open (pop-up blocked), open the **PORTS** tab at the bottom, port **8765**,
   and click the globe icon *Open in Browser*; or click the `https://…app.github.dev` link printed in the terminal.
3. If the server is not running (e.g. after you stopped it), type in the terminal:

   ```
   python start_web.py
   ```

   With options: `python start_web.py "?view=3&lang=cs"`.

The codespace stops by itself after a period of inactivity; reopening it starts the app again.

## Run it (Windows)

1. **Code → Download ZIP**, extract it (or `git clone`).
2. Double-click **`start_web.bat`**. The browser opens at `http://localhost:8765/`.
3. Closing the black window stops the server.

Nothing needs to be installed: the bat file starts a tiny local web server in Windows PowerShell (`start_web.ps1`,
listening on 127.0.0.1 only). Opening `web/index.html` directly does not work (browsers block modules and data from
`file://`). An internet connection is needed for the map library (`js.arcgis.com`) and the basemaps (ČÚZK); the data
are part of the download (`web/data/`).

## Run it (Linux, macOS, or Windows with Python)

```
python3 start_web.py
```

Python 3.8+ only, standard library, nothing to install. It serves the `web/` folder at `http://localhost:8765/`
and opens the browser; `Ctrl+C` stops it. Any other static server over `web/` works too.

## URL options

| Option | Meaning |
|---|---|
| `?view=1` … `?view=8` | 1 Result, 2 Explanation, 3 Parameters, 4–5 End-user views, 6 Complete, 7 Compare A \| B, 8 Compare parcels |
| `&lang=cs` | Czech interface |
| `&preset=H3b` | start from a preset configuration (BASE, H1 … H9) |
| `?data=service` | one-off: read the data from the feature service instead of the local copy (`?data=local` = default) |
| `?exp=1` | experiment mode (settings and view switch hidden) |
| `?log=1` | interaction log (downloadable JSON) |

`start_web.bat "?view=3&lang=cs"` opens the app with these options.

## Data

All data are in this repository (`web/data/`, about 13 MB) and the app uses them by default:

| Path | Content |
|---|---|
| `web/data/parcely.json` | 2,820 parcels (arable land, grassland) with geometry (S-JTSK, EPSG:5514) and the measured model inputs |
| `web/data/sousede.json` | parcel adjacency (for merging neighbouring parcels, configuration H6) |
| `web/data/kontext/*.json` | context layers: study area, cadastral areas, power lines (ZABAGED, OSM), roads, protected areas, H9 regions |
| `web/data/model.json` | preset configurations BASE, H1 … H9 and code lists |
| `web/data/tables/*.csv` | result tables of the analysis (semicolon-separated, UTF-8) – shown on the **Tables** page |
| `web/data/figures/` | process diagrams D1–D3 (SVG, PNG 300 dpi, BPMN 2.0) |

The same parcels and layers are also published as the public hosted feature service
[`IHSI2027_FVE_parcely`](https://gis.czu.cz/serverhs/rest/services/Hosted/IHSI2027_FVE_parcely/FeatureServer)
(ArcGIS Enterprise, Czech University of Life Sciences Prague). To read the data from the service instead, open
**Settings (gear) → Data** and choose *Feature service* (remembered in the browser), or add `?data=service` to the address.

## Tables page

The last item of the menu, **Tables** (`web/tables.html`), lists every table produced by the analysis for the paper
(comparison of the 13 configurations, top-10 changes, rank shifts, exclusions by rule, reason card, results for every
parcel in every configuration, H9 regions, verification, data preparation) and the process diagrams. Each table has a
short description of what it contains and what the result means, a column glossary, filters (all columns or per column;
numbers accept `>5`, `<=10`, `=1`), sorting and CSV download.

Data: ČÚZK (cadastre, ZABAGED®, DMR 5G, basemaps), SPÚ (BPEJ), AOPK ČR, 2026; © OpenStreetMap contributors (ODbL).

## Structure

- `web/index.html`, `web/js/` – app (`model.js` = decision model, `intent.js` = intention check, `data.js` = data loading, `app.js` = UI)
- `web/tables.html`, `web/js/tablesPage.js`, `web/js/tablesCatalog.js` – Tables page and the descriptions of the tables
- `web/content/{en,cs}/` – explanatory texts
- `web/test/` – Node tests; `node web/test/service.mjs` checks the feature service against `web/data/`,
  `node web/test/intent.mjs` checks the intention check for all 13 configurations
  (the other tests compare with outputs of the Python/arcpy pipeline, which is not part of this repository)

Authors: Jakub Konopásek, Josef Pavlíček (Czech University of Life Sciences Prague).
