import { action, api, button, cards, districtBanner, districtScenes, esc, findAction, icon, locate, main, mapView, placeTypeLabel, select, state } from './app.js';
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

const categoryChoices = [['','All categories']];
const routeCategories = () => [...categoryChoices,...state.session.categories.map(([key,label]) => [key,label])];
function markerLegend(places) {
  return '<ul class="route-legend" aria-label="Map marker legend">' +
    [...new Map(places.map(place => [placeTypeLabel(place),place.category]))].map(([label,key]) =>
      '<li data-category="' + esc(key) + '">' + icon(key) + esc(label) + '</li>').join('') + '</ul>';
}

function roadInstruction(step) {
  const road = step.road ? ' onto ' + step.road : '';
  const turn = ['left','right','slight left','slight right','sharp left','sharp right'].includes(step.modifier) ?
    'Turn ' + step.modifier : 'Continue';
  if (step.type === 'depart') return 'Start' + (step.road ? ' on ' + step.road : '');
  if (step.type === 'arrive') return 'Arrive at your destination';
  if (['roundabout','rotary','roundabout turn'].includes(step.type)) {
    return (step.exit ? 'At the roundabout, take exit ' + step.exit : 'Enter the roundabout') + road;
  }
  if (step.type === 'fork') return 'Keep ' + (step.modifier?.includes('left') ? 'left' : 'right') + ' at the fork' + road;
  if (step.type === 'merge') return 'Merge' + road;
  if (step.type === 'on ramp' || step.type === 'off ramp') return 'Take the ramp' + road;
  if (step.modifier === 'uturn') return 'Make a U-turn' + road;
  if (['notification','new name','continue'].includes(step.type) && turn === 'Continue') {
    return 'Continue' + (step.road ? ' on ' + step.road : '');
  }
  return turn + road;
}

function travelControls(places = []) {
  return select('Travel mode','journey-mode',travelModes.map(([key,label]) => [key,label]),journeyMode) +
    select('Start from','journey-origin',[
      ['area',state.area.label],['gps','My GPS location'],...places.map(place => ['place-' + place.id,place.name])
    ],journeyOrigin);
}

function bindTravel(host,destination,current,onPath,placeOrigins = new Map()) {
  const results = host.querySelector('.journey-result');
  const mode = host.querySelector('[name="journey-mode"]');
  const origin = host.querySelector('[name="journey-origin"]');
  let request = 0;
  function draw() {
    request++;
    journeyMode = mode.value;
    const originKey = origin.value;
    if (originKey === 'area' || originKey === 'gps') journeyOrigin = originKey;
    const start = originKey === 'gps' ? state.position : originKey === 'area' ? state.area : placeOrigins.get(originKey);
    const point = destination();
    const samePoint = start && point && start.lat === point.lat && start.lon === point.lon;
    const line = start && point && !samePoint ? [start,point] : [];
    onPath?.(line,false,start);
    if (!point) { results.innerHTML = '<p class="fine">Choose a destination to see travel information.</p>'; return; }
    if (samePoint) { results.innerHTML = '<p class="fine">Start and destination have the same map pin. Choose a different place.</p>'; return; }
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
      (state.session.routeModes?.includes(journeyMode) ? button(onPath ? 'Find mapped routes' : 'Show step-by-step route','journey-route') : '') +
      (originKey === 'gps' ? button('Refresh my location','journey-gps') : '') + '</div>' +
      '<div class="journey-status fine" role="status"></div><div class="journey-choices form"></div><div class="journey-steps"></div>';
    action(findAction(results,'journey-gps'),() => locate(false,false));
    action(findAction(results,'journey-route'),async () => {
      const active = ++request;
      const status = results.querySelector('.journey-status');
      status.textContent = 'Calculating mapped route…';
      const points = line.map(({lat,lon}) => ({lat,lon}));
      let response;
      try {
        response = await api('/trip/route',{mode:journeyMode,points,geometry:true,alternatives:Boolean(onPath)});
      } catch {
        if (current() && active === request) status.textContent = 'Route unavailable. Open Google Maps for directions.';
        return;
      }
      if (!current() || active !== request) return;
      if (!response.legs?.length) { status.textContent = 'No mapped route found. Rough estimates are still shown.'; return; }
      const options = [response,...(response.alternatives || [])];
      const choices = results.querySelector('.journey-choices');
      const summary = route => duration(route.legs[0].minutes) + ' · ' + length(route.legs[0].km);
      choices.innerHTML = options.length > 1 ? select('Compare routes','journey-choice',options.map((route,index) =>
        [index,(index ? 'Alternative ' + index : 'Suggested route') + ' · ' + summary(route)]),0) : '';
      const picker = choices.querySelector('select');
      if (picker) picker.onchange = () => showRoute(options[Number(picker.value)]);
      showRoute(response);

      function showRoute(route) {
        const hasPath = route.path?.length > 1;
        status.textContent = 'Route estimate: ' + summary(route) + '. No live traffic included.' +
          (onPath && !hasPath ? ' The provider did not return a map path.' : '');
        results.querySelector('.journey-steps').innerHTML = route.steps?.length ?
          '<h4>Step-by-step directions</h4><ol class="route-steps">' + route.steps.map(step =>
            '<li>' + esc(roadInstruction(step)) + (step.km > 0 ? '<small>' + length(step.km) +
              ' · ' + (step.minutes ? duration(step.minutes) : 'Under 1 min') + '</small>' : '') + '</li>').join('') + '</ol>' :
          '<p class="fine">The route provider did not return turn instructions. Open Google Maps for turn-by-turn guidance.</p>';
        onPath?.(hasPath ? route.path : line,hasPath,start);
      }
    });
  }
  mode.onchange = draw;
  origin.onchange = draw;
  return draw;
}

export function mapJourney(host,places,current) {
  const placeOrigins = new Map(places.map(place => ['place-' + place.id,place]));
  if (!places.some(place => place.id === journeyId)) journeyId = undefined;
  host.innerHTML = '<div class="map-journey-layout"><div class="stack"><div class="section-head"><h3>Nearby map</h3>' +
    '<a class="outline" href="#nepal">District atlas</a></div><div class="journey-map"></div>' +
    '<div class="route-places stack" hidden><div class="form">' + select('Show places','route-category',routeCategories()) +
    '</div><div class="route-legend-host"></div><p class="fine" role="status"></p><ul class="route-place-list"></ul></div></div>' +
    '<section class="panel stack"><h3>Directions &amp; travel time</h3><div class="form">' +
    select('Destination','journey-destination',[['','Choose a place'],...places.map(place => [place.id,place.name])],journeyId) + travelControls(places) +
    '</div><div class="actions" hidden id="journey-swap">' + button('Reverse route','journey-reverse') +
    '</div><div class="journey-result stack"></div><a class="text-link" href="#mountains">Explore Mountains &amp; Treks</a></section></div>';
  const map = host.querySelector('.journey-map');
  const picker = host.querySelector('[name="journey-destination"]');
  const origin = host.querySelector('[name="journey-origin"]');
  const swap = host.querySelector('#journey-swap');
  const routePlaces = host.querySelector('.route-places');
  const filter = routePlaces.querySelector('select');
  let routeRequest = 0;
  let refreshMarkers;
  const update = bindTravel(host,() => places.find(place => place.id === journeyId),current,(path,mapped,start) => {
    const destination = places.find(place => place.id === journeyId);
    swap.hidden = !destination || !placeOrigins.has(origin.value) || start.id === destination.id;
    const endpoints = path.length > 1 ? [{...start,id:undefined,name:'Start: ' + (start.label || start.name || 'My GPS location')},destination] : [];
    const pins = endpoints.length ? endpoints : places;
    const drawMap = nearby => mapView(map,destination && path.length < 2 ? destination : state.area,
      path.length || !destination ? pins : [destination],{radius:state.radius,path,mapped,nearby,fit:endpoints,onSelect:place => {
      if (!place.id) return;
      journeyId = place.id;
      picker.value = String(place.id);
      update();
      picker.focus();
    }});
    drawMap([]);
    routePlaces.hidden = !destination;
    const status = routePlaces.querySelector('[role="status"]');
    const list = routePlaces.querySelector('.route-place-list');
    const legend = routePlaces.querySelector('.route-legend-host');
    refreshMarkers = async () => {
      const active = ++routeRequest;
      list.replaceChildren();
      legend.replaceChildren();
      if (!destination) return;
      const category = filter.value;
      status.textContent = 'Finding places…';
      try {
        const data = mapped ? await api('/trails/corridor',{path,category}) :
          await api('/trails/nearby?' + new URLSearchParams({lat:destination.lat,lon:destination.lon,radius:2,category}));
        if (!current() || routeRequest !== active) return;
        const basis = mapped ? 'of the mapped route' : 'of the destination; no mapped route is loaded';
        status.textContent = 'Showing ' + data.places.length + ' of ' + data.total + ' listings within roughly 2 km ' + basis + '.';
        legend.innerHTML = markerLegend(data.places);
        list.innerHTML = data.places.map(place => '<li><a href="#place/' + place.id + '">' + esc(place.name) +
          '</a><small>' + esc(placeTypeLabel(place)) + ' · ' + length(place.km) + '</small></li>').join('');
        drawMap(data.places.filter(place => place.id !== destination.id));
      } catch {
        if (current() && routeRequest === active) status.textContent = 'Route places could not be loaded.';
      }
    };
    void refreshMarkers();
  },placeOrigins);
  action(findAction(swap,'journey-reverse'),() => {
    const start = placeOrigins.get(origin.value);
    if (!start || !journeyId) return;
    origin.value = 'place-' + journeyId;
    journeyId = start.id;
    picker.value = String(journeyId);
    update();
  });
  filter.onchange = () => void refreshMarkers?.();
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
    '<div class="actions spacer">' + button('Browse mountain peaks','browse-peaks','primary') +
    '<a class="outline" href="#explore">Back to Explore</a><a class="outline" href="#map">Nearby map</a><a class="outline" href="#nepal">District atlas</a></div>') +
    '<div class="trail-layout spacer"><aside class="panel stack"><h2>Choose a trek</h2>' +
    '<label class="stack">Search treks<input class="standalone-input" id="trek-search" type="search" placeholder="Trek name or region"></label>' +
    '<p class="fine" id="trek-search-status" role="status"></p><nav class="trail-list" aria-label="Trekking routes">' +
    treks.map(item => '<a href="#mountains/' + item.id + '"' + (item === route ? ' aria-current="page"' : '') + '><strong>' +
      esc(item.name) + '</strong><span>' + esc(item.region + ' · ' + item.days) + '</span></a>').join('') +
    '</nav></aside><div class="stack"><section class="panel stack"><div class="section-head"><div><h2>' + esc(route.name) + '</h2>' +
    '<p>' + esc(route.region) + '</p></div>' + external('Tourism Board guide',route.source) + '</div>' +
    '<div class="journey-metrics"><strong>' + esc(route.days) + '<small>Typical trekking itinerary</small></strong><strong>' +
    route.highPoint.toLocaleString('en-NP') + ' m<small>High point</small></strong><strong>' + esc(route.terrain) + '<small>Terrain</small></strong></div>' +
    '<p>' + esc(route.note) + '</p><div id="trek-map"></div><p class="fine">Dashed lines connect approximate stages, not a navigable track. ' +
    'The range is for the whole trek, including typical rest days; route variants and local conditions can change it.</p>' +
    '<h3>Step-by-step trek</h3><ol class="trek-stage-list">' + stages.map((stage,i) => {
      const from = stages[i-1];
      return '<li>' + button(stage.name,'trek-stage-' + i,'ghost') + '<span class="fine">' +
        (from ? length(distance(from.lat,from.lon,stage)) + ' straight-line from ' + esc(from.name) : 'Start here') + '</span></li>';
    }).join('') + '</ol></section>' +
    '<section class="panel stack" id="trek-arrival"><h2>Get to the trailhead</h2><p>' + esc(stages[0].name) +
    (route.id === 'everest-base-camp' ? ' · Confirm flight or overland access with your operator; a driving route is not provided for this variant.</p>' +
      external('View Lukla on the map',mapPin(stages[0])) :
      ' · Check whether road access is available before following driving directions.</p><div class="form form-grid">' +
      travelControls() + '</div><div class="journey-result stack"></div>') + '</section>' +
    '<section class="panel stack" id="trek-supplies"><h2>Explore a trekking stage</h2><p id="trek-step" class="trek-current" aria-live="polite"></p>' +
    '<div class="actions">' + button('Previous stage','previous-stage') + button('Next stage','next-stage') + '</div><div class="form form-grid">' +
    select('Stage','trek-spot',stages.map((stage,i) => [i,(i+1) + '. ' + stage.name]),index) +
    select('Category','trek-category',routeCategories()) +
    select('Within','trek-radius',[[2,'2 km'],[5,'5 km'],[10,'10 km'],[25,'25 km']],5) +
    '</div><div id="trek-stage-pin"></div><div id="trek-stage-map"></div><div id="trek-stage-legend"></div>' +
    '<p class="fine" id="trek-nearby-status" role="status"></p><div id="trek-nearby-results"></div></section></div></div>' +
    '<section class="panel stack spacer" id="mountain-approaches"></section><section class="panel stack spacer" id="mountain-peaks" tabindex="-1"></section>' +
    '<section class="panel stack spacer"><h2>Mountaineering &amp; permits</h2>' +
    '<p>Trekking to a base camp is not a summit ascent. Use an expedition-specific route plan for climbing; this map does not provide climbing tracks.</p>' +
    '<div class="actions">' + external('Official expedition permits',permits) + external('Nepal Mountaineering Association',climbing) +
    external('Trekking and guide requirements',tourism) + '</div></section>';
  const trekSearch = main.querySelector('#trek-search');
  const trekLinks = [...main.querySelectorAll('.trail-list a')];
  const trekStatus = main.querySelector('#trek-search-status');
  trekSearch.oninput = () => {
    const query = trekSearch.value.trim().toLowerCase();
    for (const [index,link] of trekLinks.entries()) {
      const trek = treks[index];
      link.hidden = ![trek.name,trek.region,trek.district].some(value => value.toLowerCase().includes(query));
    }
    const count = trekLinks.filter(link => !link.hidden).length;
    trekStatus.textContent = count ? count + ' of ' + treks.length + ' routes' : 'No treks match your search.';
  };
  trekSearch.oninput();
  action(findAction(main,'browse-peaks'),() => main.querySelector('#mountain-peaks').focus());
  const arrival = main.querySelector('#trek-arrival');
  if (route.id !== 'everest-base-camp') bindTravel(arrival,() => stages[0],current)();
  const map = main.querySelector('#trek-map');
  const spot = main.querySelector('[name="trek-spot"]');
  const filter = main.querySelector('[name="trek-category"]');
  const radius = main.querySelector('[name="trek-radius"]');
  const status = main.querySelector('#trek-nearby-status');
  const results = main.querySelector('#trek-nearby-results');
  const stagePin = main.querySelector('#trek-stage-pin');
  const stageMap = main.querySelector('#trek-stage-map');
  const legend = main.querySelector('#trek-stage-legend');
  const step = main.querySelector('#trek-step');
  const previous = findAction(main,'previous-stage');
  const next = findAction(main,'next-stage');
  let request = 0;
  async function loadNearby() {
    const query = ++request;
    const stage = stages[index];
    stagePin.innerHTML = external('Open ' + stage.name + ' map pin',mapPin(stage),'text-link');
    status.textContent = 'Finding listed places near ' + stage.name + '…';
    results.replaceChildren();
    stageMap.replaceChildren();
    legend.replaceChildren();
    try {
      const data = await api('/trails/nearby?' + new URLSearchParams({lat:stage.lat,lon:stage.lon,radius:radius.value,category:filter.value}));
      if (!current() || query !== request) return;
      status.textContent = (data.total > data.places.length ? 'Showing ' + data.places.length + ' of ' : '') +
        data.total + ' listed near ' + stage.name + ' · straight-line distances; confirm availability locally.';
      mapView(stageMap,stage,[],{radius:Number(radius.value),nearby:data.places,fit:[stage,...data.places]});
      legend.innerHTML = markerLegend(data.places);
      results.innerHTML = data.places.length ? cards(data.places.map(place => ({...place,routeLabel:placeTypeLabel(place),stageDistance:length(place.km) + ' from stage'}))) :
        '<p class="empty">No listings match here. Try another stage, category or radius.</p>';
    } catch {
      if (current() && query === request) status.textContent = 'Nearby places could not be loaded.';
    }
  }
  function choose(i,focus = false) {
    index = i;
    activeStage[route.id] = i;
    spot.value = String(i);
    const from = stages[i-1];
    step.textContent = 'Stage ' + (i+1) + ' of ' + stages.length + ' · ' +
      (from ? 'From ' + from.name + ' to ' + stages[i].name : 'Start at ' + stages[i].name);
    previous.disabled = i === 0;
    next.disabled = i === stages.length - 1;
    stages.forEach((_,position) => {
      const control = findAction(main,'trek-stage-' + position);
      if (position === i) control.setAttribute('aria-current','step');
      else control.removeAttribute('aria-current');
    });
    mapView(map,stages[0],stages,{path:stages,active:i,onSelect:(_,position) => choose(position,true)});
    if (focus) spot.focus();
    void loadNearby();
  }
  spot.onchange = () => choose(Number(spot.value));
  filter.onchange = radius.onchange = loadNearby;
  stages.forEach((_,i) => action(findAction(main,'trek-stage-' + i),() => choose(i,true)));
  action(previous,() => choose(index-1));
  action(next,() => choose(index+1));
  choose(index);
  approachExplorer(main.querySelector('#mountain-approaches'));
  peakExplorer(main.querySelector('#mountain-peaks'),peaks);
}
