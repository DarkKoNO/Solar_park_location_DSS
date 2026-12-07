# Solar park location DSS – IHSI 2027

Interactive web app for the paper **“When Correct Maps Are Not Enough: Preserving Human Understanding and Control in
Geospatial Decision Support”** (IHSI 2027). It sites a small ground-mounted PV plant on cadastral parcels
(Zadní Třebaň and neighbouring cadastral areas, Czechia) and shows how several *correct* configurations of the same
multi-criteria model give different results. The whole model runs live in the browser.

## Run it (Windows)

1. **Code → Download ZIP**, extract it (or `git clone`).
2. Double-click **`start_web.bat`**. The browser opens at `http://localhost:8765/`.
3. Closing the black window stops the server.

Nothing needs to be installed: the bat file starts a tiny local web server in Windows PowerShell (`start_web.ps1`,
listening on 127.0.0.1 only). Opening `web/index.html` directly does not work (browsers block modules and data from
`file://`). An internet connection is needed: the map library comes from `js.arcgis.com`, basemaps from ČÚZK and
the data from the hosted feature service below.

Other systems: serve the `web/` folder with any static server, e.g. `python -m http.server 8765 --directory web`.

## URL options

| Option | Meaning |
|---|---|
| `?view=1` … `?view=8` | 1 Result, 2 Explanation, 3 Parameters, 4–5 End-user views, 6 Complete, 7 Compare A \| B, 8 Compare parcels |
| `&lang=cs` | Czech interface |
| `&preset=H3b` | start from a preset configuration (BASE, H1 … H9) |
| `?data=local` | use the local data copy in `web/data/` instead of the feature service |
| `?exp=1` | experiment mode (settings and view switch hidden) |
| `?log=1` | interaction log (downloadable JSON) |

`start_web.bat "?view=3&lang=cs"` opens the app with these options.

## Data

Parcels with measured model inputs, parcel adjacency and context layers are read on the fly from the public hosted
feature service
[`IHSI2027_FVE_parcely`](https://gis.czu.cz/serverhs/rest/services/Hosted/IHSI2027_FVE_parcely/FeatureServer)
(ArcGIS Enterprise, Czech University of Life Sciences Prague). `web/data/model.json` holds the preset configurations
and code lists; the rest of `web/data/` is an offline copy of the same data (`?data=local`).

Data: ČÚZK (cadastre, ZABAGED®, DMR 5G, basemaps), SPÚ (BPEJ), AOPK ČR, 2026; © OpenStreetMap contributors (ODbL).

## Structure

- `web/index.html`, `web/js/` – app (`model.js` = decision model, `data.js` = data loading, `app.js` = UI)
- `web/content/{en,cs}/` – explanatory texts
- `web/test/` – Node tests; `node web/test/service.mjs` checks the feature service against `web/data/`
  (the other tests compare with outputs of the Python/arcpy pipeline, which is not part of this repository)

Authors: Jakub Konopásek, Josef Pavlíček (Czech University of Life Sciences Prague).
