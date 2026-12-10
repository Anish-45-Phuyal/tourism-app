import { action, api, button, cards, districtBanner, districtScenes, esc, findAction, locate, main, mapView, select, state } from './app.js';
import { directionsUrl, distance } from './distance.js';
import { estimateLegs, travelModes } from './trip-model.js';
import { climbApproaches, featuredPeaks, treks } from './trail-catalog.js';

const tourism = 'https://ntb.gov.np/en/plan-your-trip/before-you-come/tims-card';
const climbing = 'https://nepalmountaineering.org/nma-peaks';
const permits = 'https://mountain.dot.gov.np/';
const length = km => km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km';
const duration = minutes => minutes < 60 ? minutes + ' min' :
  Math.floor(minutes/60) + ' hr' + (minutes % 60 ? ' ' + minutes % 60 + ' min' : '');
const external = (label,url,style = 'outline') => '<a class="' + style + '" href="' + esc(url) +
  '" target="_blank" rel="noopener">' + esc(label) + '</a>';
const mapPin = point => 'https://www.openstreetmap.org/?' + new URLSearchParams({mlat:point.lat,mlon:point.lon}) +
  '#map=13/' + point.lat + '/' + point.lon;
let journeyMode = 'driving';
let journeyOrigin = 'area';
let journeyId;

function travelControls() {
  return select('Travel mode','journey-mode',travelModes.map(([key,label]) => [key,label]),journeyMode) +
    select('Start from','journey-origin',[['area',state.area.label],['gps','My GPS location']],journeyOrigin);
}

function bindTravel(host,destination,current,onPath) {
  const results = host.querySelector('.journey-result');
  const mode = host.querySelector('[name="journey-mode"]');
  const origin = host.querySelector('[name="journey-origin"]');
  let request = 0;
  function draw() {
    request++;
    journeyMode = mode.value;
    journeyOrigin = origin.value;
    const start = journeyOrigin === 'gps' ? state.position : state.area;
    const point = destination();
    const line = start && point ? [start,point] : [];
    onPath?.(line,false);
    if (!point) { results.innerHTML = '<p class="fine">Choose a destination to see travel information.</p>'; return; }
    if (!start) {
      results.innerHTML = '<p class="fine">Share your location to calculate a distance from where you are.</p>' +
        '<div class="actions">' + button('Use my location','journey-gps') +
        external('Open destination in Maps',directionsUrl(point,null,journeyMode)) + '</div>';
      action(findAction(results,'journey-gps'),() => locate(false,false));
      return;
    }
    const estimate = estimateLegs([{from:start,to:point}],journeyMode)[0];
    results.innerHTML = '<div class="journey-metrics"><strong>' + length(estimate.km) + ' <small>straight-line</small></strong><strong>' +
      (estimate.km > 0 && !estimate.minutes ? 'Under 1 min' : duration(estimate.minutes)) + ' <small>rough travel estimate</small></strong></div>' +
      '<p class="fine">Roads, terrain and delays can make travel longer. The dashed line is not a route.</p>' +
      '<div class="actions">' + external('Directions in Google Maps',directionsUrl(point,start,journeyMode),'primary') +
      (state.session.routeModes?.includes(journeyMode) ? button('Calculate mapped route','journey-route') : '') +
      (journeyOrigin === 'gps' ? button('Refresh my location','journey-gps') : '') + '</div>' +
      '<div class="journey-status fine" role="status"></div>';
    action(findAction(results,'journey-gps'),() => locate(false,false));
    action(findAction(results,'journey-route'),async () => {
      const active = ++request;
      const status = results.querySelector('.journey-status');
      status.textContent = 'Calculating mapped route…';
      const points = line.map(({lat,lon}) => ({lat,lon}));
      const response = await api('/trip/route',{mode:journeyMode,points,geometry:true});
      if (!current() || active !== request) return;
      if (!response.legs?.length) { status.textContent = 'No mapped route found. Rough estimates are still shown.'; return; }
      status.textContent = 'Mapped route: ' + length(response.legs[0].km) + ' · ' + duration(response.legs[0].minutes) + '. No live traffic included.';
      if (response.path?.length > 1) onPath?.(response.path,true);
    });
  }
  mode.onchange = draw;
  origin.onchange = draw;
  return draw;
}

export function mapJourney(host,places,current) {
  if (!places.some(place => place.id === journeyId)) journeyId = undefined;
  host.innerHTML = '<div class="map-journey-layout"><div class="stack"><div class="section-head"><h3>Nearby map</h3>' +
    '<a class="outline" href="#nepal">District atlas</a></div><div class="journey-map"></div></div>' +
    '<section class="panel stack"><h3>Directions &amp; travel time</h3><div class="form">' +
    select('Destination','journey-destination',[['','Choose a place'],...places.map(place => [place.id,place.name])],journeyId) + travelControls() +
    '</div><div class="journey-result stack"></div><a class="text-link" href="#mountains">Explore Mountains &amp; Treks</a></section></div>';
  const map = host.querySelector('.journey-map');
  const picker = host.querySelector('[name="journey-destination"]');
  const update = bindTravel(host,() => places.find(place => place.id === journeyId),current,(path,mapped) => {
    const pins = path.length > 1 ? [path[0],places.find(place => place.id === journeyId)].map((point,index) =>
      ({...point,name:index ? point.name : 'Start'})) : places;
    mapView(map,state.area,pins,{radius:state.radius,path,mapped,onSelect:place => {
      if (!place.id) return;
      journeyId = place.id;
      picker.value = String(place.id);
      update();
      picker.focus();
    }});
  });
  picker.onchange = () => { journeyId = Number(picker.value) || undefined; update(); };
  update();
}

const pointFor = ([name,lat,lon]) => ({name,lat,lon});
const activeStage = {};
let peaksRequest;
function loadPeaks() {
  peaksRequest ??= fetch('/data/nepal-peaks.json').then(response => {
    if (!response.ok) throw new Error('Peak catalog unavailable.');
    return response.json();
  }).then(rows => [...featuredPeaks,...rows.map(([name,district,lat,lon,source]) => ({name,district,lat,lon,source}))])
    .catch(() => { peaksRequest = undefined; return featuredPeaks; });
  return peaksRequest;
}

function peakExplorer(host,peaks) {
  host.innerHTML = '<div class="section-head"><div><h2>Mountain catalog</h2><p>' + peaks.length +
    ' named peaks. A summit pin is not a climbing route.</p></div>' +
    external('Climbing peak profiles',climbing) + '</div><div class="form form-grid"><label>Find a mountain' +
    '<input id="peak-search" type="search" placeholder="Name or district"></label>' +
    select('District','peak-district',[['','All districts'],...[...new Set(peaks.map(peak => peak.district))].sort().map(district => [district,district])]) +
    '</div><div class="peak-results"></div>';
  const search = host.querySelector('#peak-search');
  const district = host.querySelector('[name="peak-district"]');
  const results = host.querySelector('.peak-results');
  const visible = {size:16};
  function draw() {
    const query = search.value.trim().toLowerCase();
    const matches = peaks.filter(peak => (!district.value || district.value === peak.district) &&
      (peak.name.toLowerCase().includes(query) || peak.district.toLowerCase().includes(query)));
    results.innerHTML = '<p class="fine" role="status">' + matches.length + ' matching peaks</p>' +
      '<ul class="peak-list">' + matches.slice(0,visible.size).map(peak => {
        return '<li><div><strong>' + esc(peak.name) + '</strong><p class="fine">' + esc(peak.district) +
          (peak.height ? ' · ' + peak.height.toLocaleString('en-NP') + ' m' : '') + '</p></div><div class="actions">' +
          external('Summit pin',mapPin(peak)) + (peak.trek ? '<a class="text-link" href="#mountains/' + peak.trek + '">Related trek</a>' : '') +
          '</div></li>';
      }).join('') + '</ul>' + (matches.length > visible.size ? button('Show more peaks','more-peaks') : '');
    action(findAction(results,'more-peaks'),() => { visible.size += 16; draw(); });
  }
  search.oninput = district.onchange = () => { visible.size = 16; draw(); };
  draw();
}
function approachExplorer(host) {
  const options = climbApproaches.map(([name],index) => [index,name]);
  host.innerHTML = '<div class="section-head"><div><h2>Mountaineering approaches</h2><p>' + climbApproaches.length +
    ' approach references from the Nepal Mountaineering Association.</p></div>' + external('Official approach table',climbing) +
    '</div><div class="form">' + select('Climbing peak','approach-peak',options,4) + '</div><div class="dash-card approach-stages"></div>' +
    '<p class="fine">These are published approach waypoints, not an ascent plan. Verify the route, camps, current conditions, and permits with a qualified guide.</p>';
  const picker = host.querySelector('select');
  const stages = host.querySelector('.approach-stages');
  function draw() {
    const [name,district,route] = climbApproaches[Number(picker.value)];
    stages.innerHTML = '<h3>' + esc(name) + '</h3><p class="fine">' + esc(district) + '</p><p>' + esc(route) + '</p>';
  }
  picker.onchange = draw;
  draw();
}

export async function mountainPage(id,current) {
  const route = treks.find(trek => trek.id === id) || treks[0];
  const [scenes,peaks] = await Promise.all([districtScenes(),loadPeaks()]);
  if (!current()) return;
  const stages = route.stages.map(pointFor);
  let index = activeStage[route.id] ?? 0;
  main.innerHTML = districtBanner(scenes[route.district],'Mountains & Treks','Plan your approach, browse trekking stages and find supplies.',
    '<div class="actions spacer"><a class="outline" href="#map">Nearby map</a><a class="outline" href="#nepal">District atlas</a></div>') +
    '<div class="trail-layout spacer"><aside class="panel stack"><h2>Choose a trek</h2><nav class="trail-list" aria-label="Trekking routes">' +
    treks.map(item => '<a href="#mountains/' + item.id + '"' + (item === route ? ' aria-current="page"' : '') + '><strong>' +
      esc(item.name) + '</strong><span>' + esc(item.region + ' · ' + item.days) + '</span></a>').join('') +
    '</nav></aside><div class="stack"><section class="panel stack"><div class="section-head"><div><h2>' + esc(route.name) + '</h2>' +
    '<p>' + esc(route.region) + '</p></div>' + external('Tourism Board guide',route.source) + '</div>' +
    '<div class="journey-metrics"><strong>' + esc(route.days) + '<small>Typical trekking itinerary</small></strong><strong>' +
    route.highPoint.toLocaleString('en-NP') + ' m<small>High point</small></strong><strong>' + esc(route.terrain) + '<small>Terrain</small></strong></div>' +
    '<p>' + esc(route.note) + '</p><div id="trek-map"></div><p class="fine">Dashed lines connect approximate stages, not a navigable track. ' +
    'The range is for the whole trek, including typical rest days; route variants and local conditions can change it.</p>' +
    '<details><summary>View all ' + stages.length + ' stages</summary><ol class="trek-stage-list">' + stages.map((stage,i) => {
      const from = stages[i-1];
      return '<li>' + button(stage.name,'trek-stage-' + i,'ghost') + (from ? '<span class="fine">' +
        length(distance(from.lat,from.lon,stage)) + ' straight-line from previous stage</span>' : '') + '</li>';
    }).join('') + '</ol></details></section>' +
    '<section class="panel stack" id="trek-arrival"><h2>Get to the trailhead</h2><p>' + esc(stages[0].name) +
    (route.id === 'everest-base-camp' ? ' · Confirm flight or overland access with your operator; a driving route is not provided for this variant.</p>' +
      external('View Lukla on the map',mapPin(stages[0])) :
      ' · Check whether road access is available before following driving directions.</p><div class="form form-grid">' +
      travelControls() + '</div><div class="journey-result stack"></div>') + '</section>' +
    '<section class="panel stack" id="trek-supplies"><h2>Near a trekking stage</h2><div class="form form-grid">' +
    select('Stage','trek-spot',stages.map((stage,i) => [i,(i+1) + '. ' + stage.name]),index) +
    select('Category','trek-category',[['','All places'],...state.session.categories.map(([key,label]) => [key,label])]) +
    select('Within','trek-radius',[[2,'2 km'],[5,'5 km'],[10,'10 km'],[25,'25 km']],5) +
    '</div><div id="trek-stage-pin"></div><p class="fine" id="trek-nearby-status" role="status"></p><div id="trek-nearby-results"></div></section></div></div>' +
    '<section class="panel stack spacer" id="mountain-approaches"></section><section class="panel stack spacer" id="mountain-peaks"></section>' +
    '<section class="panel stack spacer"><h2>Mountaineering &amp; permits</h2>' +
    '<p>Trekking to a base camp is not a summit ascent. Use an expedition-specific route plan for climbing; this map does not provide climbing tracks.</p>' +
    '<div class="actions">' + external('Official expedition permits',permits) + external('Nepal Mountaineering Association',climbing) +
    external('Trekking and guide requirements',tourism) + '</div></section>';
  const arrival = main.querySelector('#trek-arrival');
  if (route.id !== 'everest-base-camp') bindTravel(arrival,() => stages[0],current)();
  const map = main.querySelector('#trek-map');
  const spot = main.querySelector('[name="trek-spot"]');
  const filter = main.querySelector('[name="trek-category"]');
  const radius = main.querySelector('[name="trek-radius"]');
  const status = main.querySelector('#trek-nearby-status');
  const results = main.querySelector('#trek-nearby-results');
  const stagePin = main.querySelector('#trek-stage-pin');
  let request = 0;
  async function loadNearby() {
    const query = ++request;
    const stage = stages[index];
    stagePin.innerHTML = external('Open ' + stage.name + ' map pin',mapPin(stage),'text-link');
    status.textContent = 'Finding listed places near ' + stage.name + '…';
    results.replaceChildren();
    try {
      const data = await api('/trails/nearby?' + new URLSearchParams({lat:stage.lat,lon:stage.lon,radius:radius.value,category:filter.value}));
      if (!current() || query !== request) return;
      status.textContent = (data.total > data.places.length ? 'Showing ' + data.places.length + ' of ' : '') +
        data.total + ' listed near ' + stage.name + ' · straight-line distances; confirm availability locally.';
      results.innerHTML = data.places.length ? cards(data.places.map(place => ({...place,stageDistance:length(place.km)}))) :
        '<p class="empty">No listings match here. Try another stage, category or radius.</p>';
    } catch {
      if (current() && query === request) status.textContent = 'Nearby places could not be loaded.';
    }
  }
  function choose(i,focus = false) {
    index = i;
    activeStage[route.id] = i;
    spot.value = String(i);
    if (focus) spot.focus();
    void loadNearby();
  }
  mapView(map,stages[0],stages,{path:stages,onSelect:(_,i) => choose(i,true)});
  spot.onchange = () => choose(Number(spot.value));
  filter.onchange = radius.onchange = loadNearby;
  stages.forEach((_,i) => action(findAction(main,'trek-stage-' + i),() => choose(i,true)));
  void loadNearby();
  approachExplorer(main.querySelector('#mountain-approaches'));
  peakExplorer(main.querySelector('#mountain-peaks'),peaks);
}
