<!-- How it works – 5 steps. Section „## key | Title“; the first paragraph is the short summary. -->

## intro | How it works

The application looks for plots of land (cadastral parcels) where a small ground-mounted solar plant could be built. It works in five steps – just like a professional mapping tool (GIS).

## s1 | 1. Intention

It starts with a sentence saying what we want: cheap grid connection, no interference with protected nature, no high-quality farmland, suitable terrain.

A computer does not understand this sentence. Each part has to be turned into a concrete rule with numbers – and that is exactly where decisions are made that the final map does not show.

## s2 | 2. Data

For every parcel we measure what public maps say about it: the soil, whether it lies in a protected area, how steep it is and which way the slope faces, and how far it is to a power line, a road and buildings.

The data come from the Czech cadastre and base map (ČÚZK), the soil map BPEJ (State Land Office), the database of protected areas (Nature Conservation Agency) and OpenStreetMap. See the map layers (the i icon) for details.

## s3 | 3. Ruling out

Parcels that clearly contradict the intention are ruled out: high-quality soil, protected nature, steep or north-facing slopes, too small an area.

Every rule has a threshold – for example "rule out if at least half of the parcel is high-quality soil". Where exactly the threshold lies is a human choice, not a property of the data.

## s4 | 4. Scoring

The remaining parcels get points for five properties: closeness to a power line, closeness to a road, terrain, poorer (cheaper) soil and distance from buildings.

Each property is converted to a scale from 0 to 1 and the points are added up using weights – how much each property counts. By default all five weigh the same.

## s5 | 5. Ranking

Parcels are sorted by their total and the best ones are shown in the list and numbered in the map.

The map looks unambiguous, but changing a single hidden decision from steps 1–4 can change the ranking – and the new map is just as "correct". That is what this application is about: try it in the parameters view.
