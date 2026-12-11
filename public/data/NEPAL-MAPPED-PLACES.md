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

`nepal-cafes.json` uses the same snapshot, ODbL license and row format. It
adds named cafés and bakeries from the POI layers without the original
five-per-district cap, excluding existing source records and obvious
non-food results such as internet cafés.

## Stays

The seven JSON files under `stays/` use the same snapshot, ODbL license and
row format. They add named accommodation mapped as hotels, guesthouses,
hostels, campsites, alpine huts, motels, chalets or resorts, without a
five-per-district cap. Duplicate source records already in the general
catalog were excluded. Mapped stay types and names are not proof of
availability, licensing, classification or star rating.

The stay migration separately adds three sourced properties in districts
with no named stays in the selected mapped layers:

- Terhathum: [Blue Heaven Guest House & Restaurant](https://np.near-place.com/blue-heaven-guest-house-restaurant-putali-bazar-myanglung).
- Rolpa: [Rolpa Heritage Hotel](https://searchnepal.biz/listing/liwang/hotels/rolpa-heritage-hotel/),
  also named in a [Government of Nepal project report](https://www.uwssp.gov.np/medias/SamiannualreportJulytoDec_2022_08_18_08_28_09.pdf).
- Salyan: [Mama Restaurant and Lodge](https://www.nearif.com/business/mama-resturent-and-lodge).

Roamly counts its published listings rather than estimating the number of
operating properties. The official [Nepal Tourism Statistics 2025](https://tourism.gov.np/content/711/nepal-tourism-statistics-2025/)
and [National Hotel and Restaurant Survey](https://microdata.nsonepal.gov.np/index.php/catalog/150)
use different scopes; neither is a live directory of individual properties.

## Food & Dining

The files under `food/` use the same snapshot, ODbL license and row format.
They extend the map catalog with named restaurants, fast-food outlets and
food courts, including hotels when mapped as eateries. Obvious placeholders,
nearby duplicate names and duplicate source records were not added.
Gothe Bazar's mapped guesthouse names a restaurant; the Myanglung and Salyan
properties linked above also list restaurant service. A hotel listed only
for accommodation does not count as a dining venue.

Additional dining listings were sourced from [Anita Hotel](https://anitahotel.com.np/en/FAQs)
in Khotang, [Hotel Kusum Palace](https://kusumpalace.com/) and its
[published location code](https://restaurantguru.com/Hotel-Kusum-Palace-Malangawa)
in Sarlahi, and [Debu Hotel and Restaurant](https://searchnepal.biz/listing/gokuleshwor/restaurant/debu-hotel-and-restaurant/)
in Darchula.
Mountain View Lodge & Restaurant in Okhaldhunga is named in the mapped
accommodation catalog. The [Kathmandu Post reports dining service](https://kathmandupost.com/sudurpaschim-province/2026/10/19/dashain-homecomings-bring-a-new-wave-of-visitors-to-ramaroshan)
at Ramaroshan Adventure & Camping Resort in Achham.
Four more location gaps were filled with public listings: [Gorkha Unique
Restaurant & Bar](https://evendo.com/locations/nepal/rapti-zone/attraction/gothmare-khumel-rolpa/best-restaurants)
in Rolpa, [The Rato Ghar and Restaurant](https://www.nearif.com/business/the-rato-ghar-and-resturant-jajarkot)
in Jajarkot, [Api Guest House](https://www.top-rated.online/cities/Gothalapani/place/p/1491862/Api%2BGuest%2BHouse,%2BBaitadi)
in Baitadi, and [Bamboo Cottage](https://nepal.worldplaces.me/view-place/82811188-bamboo-cottage-martadi-bajura.html)
in Bajura. No ratings, prices or opening hours were copied from the sources.

## Essentials

The `essentials/` files use the same OpenStreetMap snapshot, ODbL
license, and row format. The import includes named supermarkets, groceries,
convenience shops, greengrocers, butchers, pharmacies and chemists, plus
mapped hardware, mobile phone, stationery, beverage, and laundry businesses.
Mapped entries do not have verified opening hours, stock, or prices.

The separate `bhat-bhateni-branches.json` file contains branch names, addresses,
map links, and public branch-page URLs from the retailer’s [official stores
directory](https://www.bbsm.com.np/stores), checked 2026-12-10. It records
the 27 branches listed as open; the three announced branches are not
treated as open. The branch cards use the retailer’s map links rather than
guessing coordinates.

`essentials-local.json` lists one additional shop in each of six districts
not covered by the selected OpenStreetMap shop layers. Each entry links to
its source. These are address-based listings rather than verified pins.

## Supplemental nightlife

`nightlife-addresses.json` supplements the mapped Clubs & Pubs directory
with sourced addresses across Nepal, including venues missed by the mapped
POI layers. Each row has its own source, with operator websites preferred
where available. Cards show Google Maps search links rather than unverified
pins or distances. This is not a licensing or operating-status registry.

## Sunsari district

`sunsari-mapped.json` adds named public attractions and sports facilities
from the same Geofabrik point and area POI layers, excluding records already
in the catalog, private addresses, and non-destinations. Pins are approximate
feature locations; check access to school and campus facilities locally.

`sunsari-addresses.json` adds sourced district listings from tourism and
government publications, operators, and local business directories. These
have individual source and map-search links instead of assumed coordinates.

## Fashion

`fashion-mapped/` adds named clothes shops, footwear stores and jewellers
from the same Geofabrik Nepal POI layers (ODbL), without a per-district cap.
Same-name nearby map records are deduplicated without collapsing branches
in different locations. Existing mapped jewellers are shown under Fashion
rather than duplicated under Markets.

`fashion-addresses/` supplements those points with business names and
localities from eSewa's region-wise merchant lists, including [Koshi](https://blog.esewa.com.np/assets/Koshi.pdf),
[Madhesh](https://blog.esewa.com.np/assets/Madhesh.pdf), and
[Karnali](https://blog.esewa.com.np/assets/Karnali.pdf). Each listing links
to the source page and has no inferred coordinate or distance. Shop types
are inferred from explicit terms in the business name; merchant records are
not a complete fashion census or proof the shop is currently open.

## Banking

`banking/institutions.json` and `banking/offices-*.json` are a snapshot of
the [Nepal Rastra Bank BFI branch register](https://www.nrb.org.np/bank-list/).
They include each listed class A–D institution and the infrastructure
development bank, with all office codes from their CSV exports. District
spellings were normalized to the atlas. Payment providers and other
non-bank categories from the register are not included. Office records
have no inferred coordinates or operating status.

`banking/mapped-atms-*.json` combines mapped ATM point/area features from
the same OpenStreetMap extract (ODbL) with locations from the published
Nabil, NMB, Nepal Bank and Rastriya Banijya Bank locators. Each bank-sourced
point retains its source URL. ATM records with no usable pin are kept in
`banking/atm-addresses.json` and are excluded from distance calculations.
The list is not a live network inventory, nor does a listing confirm cash,
opening hours, or public access.

`banking/mapped-banks-*.json` imports named `bank` features from the same
OpenStreetMap POI layers. These are independently mapped locations, not
guessed coordinates for the regulator's branch addresses. Both sources
remain searchable, so some branches occur as both a pin and a register entry.

`banking/local-levels.json` takes the 753 local-level codes and names from
the [government Nepal Administrative Location code system](https://fhir.digitalhealth.gov.np/core/en/CodeSystem-nepal-administrative-location.html).
`banking/settlements-*.json` contains named city, town, village, hamlet and
suburb POIs from the Geofabrik OpenStreetMap places layer (ODbL). It is not
an exhaustive settlement register. Municipality assignments for mapped pins
and settlements use matched local-level boundaries from
[YoungInnovations/Open Knowledge Nepal](https://github.com/younginnovations/nepal-locallevel-map)
and [Nepal Admin Geospatial](https://github.com/Kapildev2019/Nepal-Admin-Geospatial);
unmatched or ambiguous points are left without a municipality assignment.
Address-only records are matched by locality name, not geocoded.
Tarahara's search center uses the published coordinates of the
[regional agricultural research station](https://rarstarahara.gov.np/sites/default/files/2020-02/RS4943_RARS_Tarhara_073_74.pdf#page=17),
not a bank or ATM pin.

Sunsari ATM addresses supplement the mapped catalog using the official
[Prabhu](https://www.prabhubank.com/atms), [Sanima](https://www.sanimabank.com/know-us/atms),
and [Global IME](https://www.globalimebank.com/atm/) directories. The old
Shivagunj pin was removed because it disagreed with the operator's Jhapa
address; the ATM remains listed by address in Jhapa.

Google Maps search and directions URLs open the user's map. No Google place
results or coordinates are harvested or stored in this catalog.

## Mountains

`nepal-peaks.json` contains named peaks from the natural point layer of
the same OpenStreetMap extract (ODbL). The map omits near-duplicate pins for
the featured peaks. Names and coordinates are orientation aids, not a
list of permitted expeditions or instructions for climbing. The mountain
workspace links to the Department of Tourism and Nepal Mountaineering
Association for authoritative permit and peak information.

## Healthcare

The `health/` files contain named hospital, pharmacy and chemist features
from the point and polygon POI layers of the same Geofabrik OpenStreetMap
extract (ODbL). Polygon features use representative map coordinates; these
are not surveyed entrances. The directory does not assert licensing,
emergency capability, operating hours or stock.

`health-addresses.json` supplements the map in Darchula using the district
hospital's official website and the provincial report published by the Nick
Simons Institute. These records are address-only and
are not plotted on routes.
