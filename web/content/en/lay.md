<!-- Plain-language descriptions of the prepared variants (presets). Key = preset code. -->

## BASE | Default computation

All decisions follow the default reading of the intention.

## H1 | Looser limit for protected nature

A parcel is ruled out only if at least half of it lies in a protected area.

## H2 | Distances from the parcel centre

Distance to lines, roads and buildings is measured from the centre of the parcel instead of its edge.

## H3a | Connection to any power line

Distance to all power lines counts, including those a small plant cannot connect to.

## H3b | Road instead of power line

Distance to a road is used instead of distance to a power line – a typical silent substitute for missing data.

## H3c | Power lines from OpenStreetMap

Power lines are taken from OpenStreetMap only instead of the state map.

## H4 | Points by fixed bounds

Distances are converted to points by fixed bounds in metres, not relative to the best and worst parcel.

## H5 | High-quality soil only penalised

Parcels with high-quality soil are not ruled out, they just get fewer points.

## H6 | Adjacent parcels together

Minimum area is assessed for a group of adjacent suitable parcels, not for each parcel alone.

## H7 | Terrain from the elevation model

Slope and aspect are computed from the precise DMR 5G elevation model instead of the soil map.

## H8a | Only the strictest PLA zones

Only zones I and II of the Protected Landscape Area are ruled out.

## H8b | PLA not ruled out

Only Natura 2000 and small protected areas are ruled out, not the Protected Landscape Area.

## H9 | Standard ArcGIS Pro tool

Same intention and data, but computed in 10 × 10 m squares by the workflow of a standard tool.
