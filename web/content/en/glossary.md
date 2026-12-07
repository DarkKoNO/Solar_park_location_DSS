<!-- Glossary. -->

## parcela | Parcel

A plot of land registered in the cadastre, with its own number and boundaries. The application assesses whole parcels.

## bpej | BPEJ

Evaluated soil-ecological unit: a five-digit code describing the soil at a place – climate, soil type, slope and its orientation, depth and stoniness.

The BPEJ code sets the price of farmland and its protection class. The fourth digit describes terrain: a combination of slope and aspect. See the topic [[topics:bpej_north|BPEJ cannot tell north from east]].

## zpf | Farmland protection class

Five classes (I to V) by soil quality. By law, class I and II soil may be taken out of farming only exceptionally.

The State Land Office assigns the class to each BPEJ. The application takes it over directly, without recalculation.

## chko | PLA

Protected Landscape Area: a large area of valuable landscape, divided into zones I–IV by strictness of protection.

## natura | Natura 2000

Network of areas protected under EU law: Sites of Community Importance (SCI) and Special Protection Areas for birds (SPA).

## mzchu | Small-scale protected area

National nature reserves and monuments, nature reserves and monuments.

## vn | Medium voltage (MV)

Power lines of 1–52 kV (typically 22 kV). A small solar plant connects to these, not to very high voltage.

## dmr5g | DMR 5G

Digital terrain model of the Czech Republic, 5th generation (ČÚZK): ground height measured by airborne laser scanning. Slope and aspect can be computed from it more precisely than from BPEJ.

## zabaged | ZABAGED®

Fundamental Base of Geographic Data of the Czech Republic (ČÚZK): a detailed state map of roads, power lines, buildings, water and more.

## osm | OpenStreetMap

An open map of the world made by volunteers. For power lines it also records voltage, which ZABAGED lacks.

## normalizace | Conversion to a 0–1 scale

Properties have different units (metres, classes, categories). To add them up, each is converted to a scale from 0 (worst) to 1 (best).

How exactly – relative to the best and worst parcel in the area, or by fixed bounds in metres – is itself a decision that changes the result.

## vahy | Weights

How much each property (connection, road, terrain, soil, distance from buildings) contributes to the total. The weights always sum to 1.

## wlc | Weighted sum

Total score of a parcel = sum of (weight × property value on the 0–1 scale). Technically a "weighted linear combination" (WLC).

## skryty | Hidden assumption

A decision made while turning the intention into a computation that the final map does not show – a threshold, a data source, a way of measuring or converting. Different reasonable choices give different but equally "correct" maps.
