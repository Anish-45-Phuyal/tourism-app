# Roamly

Roamly is a Nepal-first local discovery app with a mobile traveler experience,
a business workspace, and a private Command Center. The frontend uses native
HTML, CSS, and JavaScript. Node.js serves the app and API, and SQLite stores the
data. There are no npm dependencies.

## Run on Windows

1. Install [Node.js 24 LTS](https://nodejs.org/) and [Git](https://git-scm.com/).
2. Open PowerShell and run:

   ```powershell
   git clone https://github.com/Anish-45-Phuyal/tourism-app.git
   cd tourism-app
   Copy-Item .env.example .env
   npm.cmd run seed
   npm.cmd run admin
   npm.cmd start
   ```

3. Run owner setup on the host against the same database used by the app.
   Enter your own email and a password of at least 12 characters. If your
   email already belongs to a Roamly account, setup asks before upgrading it
   and replacing its password. Add the displayed key to an authenticator app
   as a time-based account and keep a private backup. The command provisions
   one Super Admin and refuses to overwrite an existing one.
4. Open http://127.0.0.1:3000 (or the port your server reports). On the first
   page, enter your email and password, then expand **Super Admin verification**
   and enter the current authenticator code. This opens **Command Center**.

On macOS/Linux, use `cp .env.example .env` and replace `npm.cmd` with `npm`.
The seed command is optional and safe to repeat. The database lives at
`data/roamly.sqlite` by default. Each startup applies pending SQL migrations
from `migrations/` before accessing data. Back up the database before replacing
it or running upgrades. Listing cards and details show a sourced place photo
where available, or a labeled category image. Venue photos can also be entered
as links. The in-app **Photo credits** page lists the photographers and
licenses for the sourced images. Demo photography remains illustrative.

## Try the main journeys

- **Map directions and Mountains & Treks:** Select a destination on the
  nearby map to see straight-line distance, a rough travel-time estimate,
  and directions from your area, GPS location, or another listed place.
  Choose two listed places to reverse the route in one step. Open
  directions in Google Maps or let a configured router draw the mapped
  path and provide an estimated route time. When the router returns alternatives,
  compare their time and distance and switch the map, turns, and nearby stops.
  **Mountains & Treks** has
  district imagery, a searchable peak catalog, 27 NMA climbing-approach
  references, and eight example trekking
  itineraries. Choose a stage to find nearby lodges, cafés, groceries and
  other mapped services. Dashed trekking lines connect approximate stages;
  they are not GPS tracks or summit-navigation instructions.

- **Essentials:** Browse groceries, marts, pharmacies and everyday shops by
  district, or select **All Bhat-Bhateni branches** for the official store
  directory. Branch cards link to the outlet’s own page and map search.
  The catalog does not assume a store exists in every district or include
  announced stores before they are listed as open.

- **Food & Dining:** Open the Food category and its national directory to
  search eateries across the 77 districts and filter to hotels listed for
  dining. **Hotels for overnight stays** opens the accommodation directory,
  keeping lodging listings separate from venues known for food.

- **Cafés & Bakeries:** Open the Cafés category and its national directory to
  search by name or browse the catalog by district. Browse all 77 districts,
  including districts with no mapped listings yet. Signed-in travelers can
  suggest missing cafés and bakeries for moderation.

- **Stays:** Open the Stays category and its district directory to view
  accommodation in all 77 districts. Filter by lodge, resort, hotel,
  guesthouse or homestay, or search by name. Counts represent Roamly's catalog
  rather than all licensed or operating properties. See the [stay data sources](public/data/NEPAL-MAPPED-PLACES.md#stays).

- **Clubs & Pubs:** Select the category in Explore, then open its national
  directory to browse all 77 districts or find a venue by name. Districts
  without catalog entries are labeled, and signed-in travelers can suggest
  missing venues for moderation.

- **Profile:** After sign-in, edit your display name, phone, hometown, bio and
  travel interest. View your account status, bookings, reviews and requests,
  or jump to your saved places and itinerary. The optional PAN reference
  stores only the last four digits; it is private to your account, can be
  removed, and does not verify your PAN.

- **Traveler and Place Admin sign-in:** Public registration creates traveler
  accounts only. To delegate moderation, ask the person to create their own
  account. As Super Admin, open **Command Center → Users & access → Change
  access**, select **Place Admin**, and confirm with your authenticator. They
  sign in again with their own password. Place Admins can moderate listings
  and reviews and verify places, but cannot manage users, roles, finances,
  or platform settings.
- **Verification:** In **Command Center → Listings**, search by place name
  or ID and inspect the record before choosing **Verify place**. A published,
  non-demo place gets a badge on its discovery cards and detail page. Verification
  does not change search rank or the top-place order. Core listing edits or
  unpublishing clear it. In **Users & access**, only the Super Admin can verify
  an active account after reviewing it, or revoke that verification. That
  status appears on the user's own profile and does not grant permissions.

- **Trip planning:** Start with a district-specific suggestion for Culture &
  heritage, Nature & adventure, Food & markets, or a Weekend getaway, or add
  any place from its detail page. Choose a starting point and travel mode,
  set a departure time and visit durations, and reorder or remove stops.
  The planner shows travel distance, time by leg, approximate arrivals,
  visit time and total trip time. Add a return leg when starting from your
  location or selected area. The plan works without an account and stays
  in the current browser; it does not sync across devices.
- **Workspace tools:** Owners and staff can see reservations across the listings
  they manage in **Business Dashboard → Reservations**. In **Command Center →
  Attention**, filter your role's case queue by type and decision status.

- **Nepal map:** Select any of the 77 district boundaries or search the
  directory. Switch to **Places** to show matching pins. Top places are
  grouped by category and follow the province, district and search filters.
  Every district has named places and a separate guide marking an approximate
  town centre. Categories without mapped venues are shown as empty, not
  filled with demo records. Mapped entries are not endorsements or confirmed
  opening hours. See the [catalog source and license](public/data/NEPAL-MAPPED-PLACES.md).
  The map uses a simplified [GeoJSON Nepal dataset](https://github.com/mesaugat/geoJSON-Nepal).
  The [MIT license](public/data/NEPAL-BOUNDARIES-LICENSE.txt) is included.
- **District photography:** Changing the Explore area swaps the hero for a
  photo from that district. Selected districts in the Nepal map and venue
  directories use the same photography. See the [image credits](public/data/district-scenes.json)
  for landmarks, photographers, source files and licenses.
- **Distance and directions:** Select **Use my location** on the Nepal map
  or a place detail page to see straight-line distance from your GPS fix.
  Pick a travel mode on the detail page and open **Directions** for the route,
  route distance and travel time in Google Maps where available. If location
  is unavailable, directions still open with the destination prefilled.

- **Traveler:** Open Explore, choose Cafés, then open a result. The results
  follow the selected area's radius. Expansion is explicit.
  Change the area from the top bar if device location is unavailable.
- **Owner:** Register a traveler account, open Profile, and apply for business
  access. In a separate browser profile, sign in as the Super Admin, open
  Command Center, and approve the application. The owner can then open the
  Business Dashboard, set a pin, save a draft, and submit it. Approve the
  listing in Command Center and look it up from Explore.
- **Reviews:** From a traveler account, post a rating and review on an approved
  listing. The listing owner can reply or flag abuse from the dashboard.
  In Command Center, open the report, inspect its evidence, and record a
  decision. Upholding a review report removes its rating from discovery.
- **Reservations:** Open Old Kathmandu Heritage Walk with the sandbox enabled.
  Book an available time, then choose an outcome in the checkout. A successful
  payment appears in **Profile → Bookings** and **Command Center → Transactions**.

## Test sandbox payments

Set `ROAMLY_SANDBOX=1` in `.env`, restart the server, and leave the sandbox
checkbox enabled in Command Center. Use the booking walkthrough above, or
choose a subscription or promotion payment in the Business Dashboard. The
local provider simulates success, failure, cancellation, expiry, and audited
refunds. Refunds require the Super Admin's current authenticator code. Sandbox
payments never move money or activate live subscriptions.

The server signs demo events, transitions a payment once, and holds each
reservation in an atomic SQLite transaction. A second customer cannot buy
an occupied slot. Pending holds expire after ten minutes.

In **Command Center → Settings**, you can adjust sandbox prices, booking
commission, and a booking coupon. These values are recorded with each
transaction. For external sandbox webhook testing, set `ROAMLY_SANDBOX_KEY` to
a private value of at least 32 characters. Send a JSON object containing
`reference` and `outcome` to `POST /api/payments/webhooks/local-sandbox`
with `X-Roamly-Signature` set to the hexadecimal HMAC-SHA256 of
`reference:outcome`. The built-in checkout works without a webhook key.

## Development and deployment

```sh
npm test
```

The project requires a Node host with a persistent SQLite volume. For public
deployment, use an HTTPS reverse proxy, set `NODE_ENV=production`, and set
`ROAMLY_ORIGIN` to the exact public HTTPS origin without a trailing slash.
Production requires that origin and automatically enables host-only Secure
session cookies and HSTS. Keep sandbox mode off and exclude the demo database.
Existing HTTPS users must sign in again after the switch to the host-prefixed
cookie. Local HTTP development can leave these settings unset.
HTTPS is also needed for device geolocation and browser installation away from
localhost. OpenStreetMap supplies online map tiles. Pins and the external
directions link remain usable when tiles are unavailable.

Trip plans work without a routing service: they show straight-line distances
and rough time estimates, with Google Maps directions per leg. To offer
in-app mapped distance and travel time, set the relevant
`ROAMLY_ROUTER_DRIVING`, `ROAMLY_ROUTER_WALKING`, or `ROAMLY_ROUTER_CYCLING`
value to the base URL of an OSRM instance serving that mode. The planner
requests that service only when the traveler selects **Calculate mapped
route**. If no route is available, the planner keeps its rough estimates.

The nearby map uses the same providers for **Show step-by-step route** and
shows categorized listings near the mapped route. Without a provider, it
shows places near the destination and links to directions in Google Maps.
Trek maps are stage guides, not turn-by-turn hiking tracks. Select a stage
to see a categorized map of nearby places. The Healthcare directory
includes hospital and pharmacy filters across all 77 district pages;
coverage varies and links to the official registries are provided.

Live provider checkout is intentionally disabled. A Nepal launch needs current
merchant terms and sandbox credentials from a provider such as eSewa or Khalti,
plus confirmation of NPR settlement, refunds, merchant onboarding, and any
marketplace payout terms. Configure no live credentials until an authorized
provider integration and webhook verification have been implemented and tested.
The sandbox implementation requires no external account.

The editable logo and three concepts are in `public/brand/`, alongside
monochrome assets and 192 px and 512 px app icons. A small silhouette, consistent
pin shape, and open trail make the selected concept recognizable at favicon size.
DM Sans is distributed under the included SIL Open Font License.
