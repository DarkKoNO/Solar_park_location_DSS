<!-- Parameters: first paragraph = "what it is" sentence (always visible in plain view), the rest = "Why it matters". -->

## preset | Prepared variants

Choose one of the prepared variants of the computation. Each changes exactly one hidden decision compared with the default.

The variants correspond to decisions anyone has to make when turning the intention into a computation. None of them is wrong – they are just different readings of the same sentence. Compare how the list of best parcels changes.

## grid | How we measure "cheap grid connection"

We measure the distance from the parcel to a power line. The question is: which line?

Correctly, a medium-voltage line. But when this information is missing, something else is often quietly used instead – for example the **distance to a road** ("power lines run along roads anyway"). The map looks just as convincing, but parcels near roads rise to the top even if they are far from the grid. Another substitute – **any power line** – favours parcels under very high voltage lines that a small plant cannot connect to.

## measure | Where distance is measured from

Distance to power lines, roads and buildings can be measured from the nearest edge of the parcel or from its centre.

For a small parcel the difference is negligible; for a large or elongated one it can be hundreds of metres. Measuring from the edge favours large parcels that touch a line with one corner; measuring from the centre penalises them.

## terrain | Where slope and aspect come from

Suitable terrain is flat or a south-facing slope. This can be taken from the soil map (BPEJ) or computed from a precise elevation model (DMR 5G).

BPEJ is coarser and in this area it **cannot tell a north-facing slope from an east- or west-facing one** – so it also rules out slopes that would be fine. The elevation model can tell north apart, but uses its own slope limits chosen by a person. Below: which terrain categories to rule out and how much of a parcel must be unsuitable to rule out the whole parcel.

## soil | High-quality farmland

The best soil (protection classes I and II) is protected by law. Parcels with such soil can be ruled out or just scored lower.

If high-quality soil is only "penalised", a well-located parcel can end up among the best even though the intention says "no high-quality farmland". The threshold matters too: a parcel is ruled out when high-quality soil covers at least the chosen share of it (half by default).

## protected | Protected nature

Parcels that overlap a protected area are ruled out. The question is what counts as a protected area and how much overlap is enough.

By default even the whole Protected Landscape Area (Český kras PLA) is ruled out. But the law does not ban building in a PLA outright – it depends on the zone. Ruling out only the strictest zones I and II, or ignoring the PLA, brings dozens of parcels back. Second choice: what percentage of the parcel must overlap the protected area (1 % = almost any contact).

## area | Minimum size

A plant needs a certain area (1 ha by default). Smaller parcels are ruled out.

But a **group of adjacent suitable parcels** can also be assessed together – then small parcels that form a large enough block pass too. The number of suitable parcels multiplies and the list of best parcels changes a lot, even though each parcel alone is smaller than 1 ha.

## norm | How properties become points

Distances and categories are converted to a scale from 0 to 1 so they can be added up.

Either relative to the best and worst parcel in the area ("1" means "the best there is here"), or by fixed bounds in metres (e.g. a line right at the parcel = 1, 1,500 m or more = 0). The same measurement can then give different points – and a different ranking.

## weights | Importance of each property

The sliders say how much each property affects the total. They are always rescaled to 100 %.

The default gives all five properties the same weight – that is also a decision, not a "neutral" choice. If you raise the weight of grid connection, parcels near lines rise even if they have worse terrain or are close to houses.

## topN | How many best parcels to show

The intention asks for 5–10 parcels. Here you choose how many the application highlights.

## h9 | A different tool, the same intention

This variant does not work with parcels but with 10 × 10 m squares (the workflow of a standard ArcGIS Pro tool). The result is transferred to parcels only at the end.

So a parcel touched by a protected area is not ruled out as a whole – only the affected squares are, and the rest is still scored. Only importance of properties, minimum area and the number of best parcels can be changed live.
