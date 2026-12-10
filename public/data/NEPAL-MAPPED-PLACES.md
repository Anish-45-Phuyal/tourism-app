# Nepal mapped places

The companion `nepal-mapped-places.json` is derived from **© OpenStreetMap
contributors**, under the [Open Database License 1.0](https://opendatacommons.org/licenses/odbl/1-0/).
See [OpenStreetMap copyright and attribution](https://www.openstreetmap.org/copyright).

Source: [Geofabrik Nepal shapefile snapshot, 2026-12-08](https://download.geofabrik.de/asia/nepal/nepal-261208-free.shp.zip).
The snapshot uses named point and area records from the POI, natural, and
place-of-worship layers. Feature classes are grouped into Roamly categories,
assigned to districts by geographic containment, and deduplicated by name
within each category and district. Up to five entries per category and
district were selected by proximity to the district's town-centre pin.
Area pins are approximate bounding-box centres, not entrances.

Each row contains name, category, district, latitude, longitude, layer
geometry type and source ID, and feature class. No opening hours, prices, or
ratings are inferred. The data is available separately at
`/data/nepal-mapped-places.json` when Roamly is hosted.

`nepal-nightlife.json` uses the same source, license, format and district
assignment. It supplements nightlife with named bars, pubs, nightclubs and
beer gardens from the same POI layers, without the five-per-district cap.
It excludes source records already present in the general catalog and
obvious non-nightlife names.
