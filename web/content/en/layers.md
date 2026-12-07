<!-- Map layers: what it is, where from, when, why it matters. -->

## parcels | Parcels (coloured areas)

Plots of arable land and permanent grassland in the study area. The colour shows how well a parcel matches the intention; hatched parcels are ruled out.

**Source:** cadastral map, ČÚZK, as of 7 Dec 2026. **Why:** building decisions are made per plot, so whole parcels are assessed, not points or map cells.

## vn | Medium-voltage (MV) power lines

Power lines of 1–52 kV, to which a small plant is usually connected. The closer, the cheaper the connection.

**Source:** line routes from the ZABAGED® base map (ČÚZK); ZABAGED has no voltage for these lines, so it is taken from OpenStreetMap where the routes match. **Date:** downloaded 7 Dec 2026. **Note:** sections whose voltage could not be taken over reliably are not counted.

## lines | All power lines (ZABAGED)

All power lines regardless of voltage, including very high voltage lines a small plant cannot connect to.

**Source:** ZABAGED® (ČÚZK), 2026. **Why it is here:** it shows what happens if "grid connection" is measured to any line.

## osm | Power lines from OpenStreetMap

Medium-voltage lines as mapped by OpenStreetMap volunteers.

**Source:** © OpenStreetMap contributors (ODbL), Czech extract of 7 Dec 2026. **Why:** another source of the same thing – comparing them shows how the result depends on the choice of data.

## roads | Roads

Roads and motorways; a nearby road makes construction and maintenance easier.

**Source:** ZABAGED® (ČÚZK), 2026. Local and field tracks are not included.

## chko | Protected Landscape Area (PLA)

A large protected area with valuable landscape – here the Český kras PLA. By default, parcels in the PLA are ruled out.

**Source:** Nature Conservation Agency of the Czech Republic (AOPK ČR), 2026. **Note:** the law does not ban building in a PLA outright (it depends on the zone); ruling out the whole PLA is one reading of "no interference with protected nature".

## zones | PLA zones

A PLA is divided into zones I (strictest) to IV. Building is practically impossible in the strictest zones and common in zone IV.

**Source:** AOPK ČR, 2026. The parameters view can rule out zones I and II only.

## evl | Natura 2000 – Sites of Community Importance

Areas protected under EU law for rare species and habitats.

**Source:** AOPK ČR, 2026. Parcels overlapping them are ruled out.

## mzchu | Small-scale protected areas

Nature reserves and monuments (e.g. Karlštejn, Koda) – small but strictly protected.

**Source:** AOPK ČR, 2026.

## ku | Cadastral areas

Boundaries of the cadastral areas: Zadní Třebaň and four neighbours (Hlásná Třebaň, Běleč u Litně, Řevnice, Svinaře).

**Source:** cadastral map, ČÚZK, 2026.

## regions | H9 regions (Locate Regions)

Contiguous areas selected by a standard ArcGIS Pro tool. They ignore parcel boundaries – showing how differently a raster workflow understands a "plot".

**Source:** computed in this project (script 03b_h9_rastr.py) from the same data.

## ortho | Orthophoto

Aerial image – to check what the place actually looks like.

**Source:** ČÚZK orthophoto of the Czech Republic (map service).
