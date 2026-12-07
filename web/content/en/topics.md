<!-- Topics for the floating window. -->

## hidden | Why two correct maps give different results

Every map in this application is computed correctly: the data are true and the computation is error-free. Yet the lists of best parcels differ.

The reason is **hidden assumptions** – decisions made by whoever turned the intention into a computation: where the threshold for ruling out lies, which source terrain comes from, how distance is measured, what to do when line voltage is missing. None of them is visible in the final map.

A user who sees only the result cannot tell that the map reflects a different reading of their intention than the one they had in mind. That is why the application shows the rules, explains them and lets you change the assumptions.

## bpej_north | BPEJ cannot tell north from east

The fourth digit of a BPEJ code combines slope and aspect. In warmer areas (climatic regions 0–5, which cover the whole study area) the decree has only two aspect groups: **south** and **"east, west or north"**.

The rule "rule out north-facing slopes steeper than gentle" therefore cannot be expressed exactly with BPEJ – it must either also rule out east and west slopes, or not rule out north ones either. The project chose the first option (codes 5, 7, 8 and 9 are ruled out).

The DMR 5G elevation model does tell north from east. The variant "terrain from the elevation model" shows how the result changes when the same rule is computed from a more precise source.

## parcel_vs_raster | Parcel or map cell?

Professional GIS tools often compute suitability in squares (raster) and only at the end look for contiguous regions. But building decisions are made per parcel.

The difference is not just technical: in a raster a parcel partly inside a protected area is "split" – the protected part drops out, the rest is still scored. When assessing whole parcels, the parcel is ruled out. Both are correct, but they reflect different readings of "no interference with protected nature".

## saved | Saved settings

You can save any parameter settings and return to them with one click. Only the settings are stored – the result (ranking of parcels) is always recomputed from them, identically.

Saved settings stay in this browser even after closing the page. You will not see them in another browser, on another computer or after clearing browser data – so they can be **exported** to a single JSON file and **imported** elsewhere (with the button or by dropping the file on the page). The same settings are never saved twice.

The views for comparing two settings and comparing parcels will also work from this list.
