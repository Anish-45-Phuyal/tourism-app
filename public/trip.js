import { action, api, button, check, esc, findAction, input, locate, main, placeArtwork, select, state, toast } from './app.js';
import { directionsUrl } from './distance.js';
import { buildSuggestion, buildTimeBudgetPlan, estimateLegs, planLegs, pocketTripCard, travelModes, tripTypes, visitMinutes } from './trip-model.js';

const maxStops = 25;
function readLocal(key,fallback) {
  try { return JSON.parse(localStorage.getItem('roamly:' + key)) ?? fallback; }
  catch { return fallback; }
}
function writeLocal(key,value) {
  try {
    localStorage.setItem('roamly:' + key,JSON.stringify(value));
    return true;
  } catch {
    toast('This browser could not save your trip plan.');
    return false;
  }
}
export function tripStops() {
  const stops = readLocal('tripStops',[]);
  return Array.isArray(stops) ? stops.filter(stop => Number.isSafeInteger(Number(stop?.id)) && Number(stop.id) > 0) : [];
}
export function saveTrip(stops) {
  if (stops.length > maxStops && stops.length > tripStops().length) {
    toast('A trip can have up to ' + maxStops + ' stops.');
    return false;
  }
  return writeLocal('tripStops',stops);
}
const duration = minutes => minutes < 60 ? minutes + ' min' :
  Math.floor(minutes / 60) + ' hr' + (minutes % 60 ? ' ' + (minutes % 60) + ' min' : '');
const distanceLabel = km => km < 1 ? Math.round(km * 1000) + ' m' : km.toFixed(1) + ' km';
const validPoint = point => point && Number.isFinite(point.lat) && Number.isFinite(point.lon);
const timeLabel = minutes => String(Math.floor(minutes / 60) % 24).padStart(2,'0') + ':' +
  String(minutes % 60).padStart(2,'0') + (minutes >= 1440 ? ' (+' + Math.floor(minutes / 1440) + 'd)' : '');

export async function tripPage(current) {
  let stops = tripStops();
  const prefs = {mode:'driving',origin:'first',depart:'09:00',...readLocal('tripSettings',{})};
  if (!travelModes.some(([key]) => key === prefs.mode)) prefs.mode = 'driving';
  let routed = null;
  let routeMessage = '';
  let routeRequest = 0;
  main.innerHTML = '<section class="page-banner"><h1>Trip plan</h1><p>Choose a trip style or build your own itinerary.</p>' +
    '<a class="outline" href="#nepal">Browse Nepal</a></section>' +
    '<section class="panel stack spacer"><h2>Choose a suggested plan</h2><form class="form" id="trip-suggest"><div class="form-grid">' +
    select('Trip style','type',tripTypes.map(([key,label]) => [key,label])) +
    select('District','district',state.session.districts.map(area => [area.district,area.district]).sort(([a],[b]) => a.localeCompare(b)),
      state.area.district || 'Kathmandu') +
    select('Time available','budget',[['','No time limit'],[60,'1 hour'],[120,'2 hours'],[180,'3 hours'],[240,'4 hours']]) +
    select('Suggestion travel mode','suggestMode',travelModes.map(([key,label]) => [key,label]),prefs.mode) +
    '</div><div><button class="primary">Suggest stops</button></div></form>' +
    '<div id="trip-suggestions" class="stack" aria-live="polite"></div></section>' +
    '<section class="panel stack spacer" id="trip-itinerary" aria-label="Itinerary"><p role="status">Loading your trip…</p></section>';
  const suggest = main.querySelector('#trip-suggest');
  const suggestions = main.querySelector('#trip-suggestions');
  const itinerary = main.querySelector('#trip-itinerary');
  let ready = false;
  suggest.onsubmit = async event => {
    event.preventDefault();
    if (!ready) return;
    const submit = event.submitter;
    submit.disabled = true;
    suggestions.textContent = 'Finding stops…';
    const { type,district,budget,suggestMode:mode } = Object.fromEntries(new FormData(suggest));
    try {
      const places = await api('/nepal?' + new URLSearchParams({district}));
      if (!current()) return;
      const template = tripTypes.find(([key]) => key === type);
      const center = state.session.districts.find(area => area.district === district);
      const loop = budget ? buildTimeBudgetPlan(places,template,center,mode,Number(budget)) : null;
      if (budget && !loop) {
        suggestions.textContent = 'No suggested loop fits this time budget. Try more time or a different trip style.';
        return;
      }
      const picks = loop?.stops ?? buildSuggestion(places,template,center);
      const preview = estimateLegs(planLegs(picks,null,false),mode);
      const travel = preview.reduce((sum,leg) => sum + (leg?.minutes ?? 0),0);
      const visits = picks.reduce((sum,stop) => sum + visitMinutes(stop),0);
      const modeLabel = travelModes.find(([key]) => key === mode)[1].toLowerCase();
      suggestions.innerHTML = picks.length ? '<h3>' + esc(template[1] + ' in ' + district) + '</h3>' +
        (loop ? '<p>' + duration(loop.total) + ' estimated for a ' + modeLabel + ' loop from and back to ' +
          esc(center.name || district + ' district center') + ': ' + duration(loop.travel) + ' travel, ' +
          duration(loop.visits) + ' visiting, ' + duration(loop.reserve) + ' buffer.</p>' +
          '<p class="fine">Based on straight-line distances with extra travel time. Check mapped directions and opening hours before leaving.</p>' +
          '<a class="text-link" href="' + esc(directionsUrl(center,center,mode,picks)) +
          '" target="_blank" rel="noopener">Open loop in Google Maps</a>' :
          '<p class="fine">' + (picks.length > 1 ? 'About ' + duration(travel) + ' ' + modeLabel + ' between stops &middot; ' : '') +
          duration(visits) + ' at stops</p>') +
        '<ol class="trip-suggested">' + picks.map(place =>
          '<li><div class="trip-stop-overview">' + placeArtwork(place) + '<span><a class="text-link" href="#place/' + place.id + '">' + esc(place.name) + '</a>' +
          ' &middot; ' + (place.minutes ? duration(place.minutes) + ' visit' : 'Overnight stop') + '</span></div></li>').join('') + '</ol>' +
        (!loop && picks.length < template[2].length ? '<p class="fine">Some categories have no listed stops near this plan.</p>' : '') +
        '<div>' + button('Add suggested stops','use-suggestion') + '</div>' :
        '<p>No listed stops for this trip style in ' + esc(district) + '. Try another style or district.</p>';
      action(findAction(suggestions,'use-suggestion'),() => {
        const added = picks.filter(place => !stops.some(stop => Number(stop.id) === place.id));
        if (!added.length) return toast('These stops are already on your itinerary.');
        if (update([...stops,...added.map(({id,name,city,lat,lon,minutes}) => ({id,name,city,lat,lon,minutes}))])) {
          toast('Suggested stops added.');
          itinerary.querySelector('h2')?.focus();
        }
      });
    } catch {
      if (current()) suggestions.textContent = 'Could not load suggestions. Try again.';
    } finally {
      submit.disabled = false;
    }
  };
  if (stops.length) {
    try {
      const groups = Array.from({length:Math.ceil(stops.length / maxStops)},(_,index) =>
        stops.slice(index * maxStops,(index + 1) * maxStops).map(stop => Number(stop.id)));
      const places = (await Promise.all(groups.map(ids => api('/trip/stops',{ids})))).flat();
      stops = stops.map((stop,index) => places[index] ? {...stop,...places[index],unavailable:false} : {...stop,unavailable:true});
    } catch {
      // Cached coordinates still allow a rough estimate when the server is unavailable.
    }
  }
  if (!current()) return;
  ready = true;
  draw();

  function update(updated) {
    if (!saveTrip(updated)) return false;
    stops = updated;
    clearRoute();
    draw();
    return true;
  }
  function clearRoute() {
    routed = null;
    routeMessage = '';
    routeRequest++;
  }
  function draw() {
    const origin = prefs.origin === 'gps' ? state.position && {...state.position,name:'Your location'} :
      prefs.origin === 'area' ? {...state.area,name:state.area.label} : null;
    const legs = planLegs(stops,origin,prefs.roundTrip);
    const estimates = routed || estimateLegs(legs.map(leg => ({
      from:leg.from?.unavailable ? null : leg.from,to:leg.to.unavailable ? {} : leg.to
    })),prefs.mode);
    const visitTotal = stops.reduce((sum,stop) => sum + visitMinutes(stop),0);
    const totals = estimates.reduce((sum,leg) => ({km:sum.km+(leg?.km ?? 0),minutes:sum.minutes+(leg?.minutes ?? 0)}),{km:0,minutes:0});
    const incomplete = estimates.some((estimate,index) => !estimate && (index !== 0 || prefs.origin !== 'first'));
    const points = stops.length && legs.every(({from,to},index) =>
      (index === 0 && prefs.origin === 'first' && !from || validPoint(from) && !from.unavailable) && validPoint(to) && !to.unavailable)
      ? [...(origin ? [origin] : []),...legs.map(leg => leg.to)] : [];
    const [hours,minutes] = /^\d{2}:\d{2}$/.test(prefs.depart) ? prefs.depart.split(':').map(Number) : [9,0];
    let clock = hours * 60 + minutes;
    const arrivals = stops.map((stop,index) => {
      clock += estimates[index]?.minutes || 0;
      const arrival = incomplete ? null : timeLabel(clock);
      clock += visitMinutes(stop);
      return arrival;
    });
    function legContent(leg,index) {
      const estimate = estimates[index];
      const links = validPoint(leg.from) && validPoint(leg.to) && !leg.from.unavailable && !leg.to.unavailable;
      return estimate ? '<p class="fine">' + esc(leg.from.name) + ' → ' +
        distanceLabel(estimate.km) + ' &middot; ' + duration(estimate.minutes) + ' travel' +
        (links ? ' &middot; <a class="text-link" href="' + esc(directionsUrl(leg.to,leg.from,prefs.mode)) +
          '" target="_blank" rel="noopener">Directions</a>' : '') + '</p>' :
        index === 0 && prefs.origin === 'first' ? '<p class="fine">Start here</p>' : '<p class="fine">Travel distance unavailable</p>';
    }
    itinerary.innerHTML = '<h2 tabindex="-1">Your itinerary</h2>' +
      '<div class="trip-controls form"><div class="form-grid">' +
      select('Travel mode','mode',travelModes.map(([key,label]) => [key,label]),prefs.mode) +
      select('Start from','origin',[['first','First stop'],['area',state.area.label],['gps','My location']],prefs.origin) +
      input('Departure time','depart','time',prefs.depart,'required') +
      '</div><div class="actions">' +
      (prefs.origin === 'gps' ? button(state.position ? 'Refresh location' : 'Use my location','trip-gps') : '') +
      (prefs.origin !== 'first' ? check('Return to start','roundTrip',prefs.roundTrip) : '') +
      (points.length > 1 && points.length <= maxStops + 2 && state.session.routeModes?.includes(prefs.mode) ?
        button('Calculate mapped route','trip-route') : '') +
      (points.length > 1 && points.length <= 5 ? '<a class="outline" href="' +
        esc(directionsUrl(points.at(-1),points[0],prefs.mode,points.slice(1,-1))) +
        '" target="_blank" rel="noopener">Open full route in Maps</a>' : '') +
      '</div></div>' +
      (stops.length ? '<div class="actions">' + button('Download Pocket Trip Card','trip-card') + '</div>' +
        '<p class="fine">Save a text copy of your stops, estimates and coordinates to open without signal.</p><div class="metrics">' +
        [['Distance',distanceLabel(totals.km)],['Travel time',duration(totals.minutes)],
          ['Time at stops',duration(visitTotal)],['Trip time',duration(totals.minutes + visitTotal)]].map(([label,value]) =>
          '<div class="metric"><span>' + label + '</span><strong>' + value + '</strong></div>').join('') + '</div>' +
        '<p class="fine">' + (routed ? 'Mapped route estimate; traffic, closures and access are not included.' :
          'Straight-line distances and rough travel times at typical speeds. Check directions for actual routes.') +
        (incomplete ? ' Totals exclude legs with missing locations.' : '') +
        ' Visit time does not include overnight stays.' + '</p><p class="fine" role="status">' + esc(routeMessage) + '</p>' +
        '<ol class="trip-stops">' + stops.map((stop,index) => {
          const arrival = arrivals[index];
          return '<li><div class="stack"><div class="trip-stop-overview">' + (stop.unavailable ? '' : placeArtwork(stop)) + '<div><h3>' + (stop.unavailable ? esc(stop.name) :
            '<a class="text-link" href="#place/' + Number(stop.id) + '">' + esc(stop.name) + '</a>') +
            '</h3><p class="muted">' + esc(stop.city) + (stop.unavailable ? ' &middot; No longer listed' : '') + '</p></div></div>' +
            legContent(legs[index],index) + (arrival ? '<p class="fine">Arrive about ' + arrival + '</p>' : '') +
            '</div><div class="actions trip-stop-actions">' +
            input('Visit minutes','visit-' + index,'number',visitMinutes(stop),'min="0" max="720" step="1" required') +
            (index > 0 ? button('Move up','up-' + index) : '') +
            (index < stops.length - 1 ? button('Move down','down-' + index) : '') +
            button('Remove','remove-' + index,'ghost') + '</div></li>';
        }).join('') + '</ol>' +
        (legs.length > stops.length ? '<div class="dash-card"><strong>Return to start</strong>' + legContent(legs.at(-1),legs.length-1) + '</div>' : '') :
        '<p class="empty">No stops yet. Try a suggested plan, or open any place and choose Add to trip.</p>');
    itinerary.querySelector('.trip-controls').onchange = event => {
      const field = event.target;
      if (!field.validity.valid) return;
      prefs[field.name] = field.type === 'checkbox' ? field.checked : field.value;
      writeLocal('tripSettings',prefs);
      if (field.name !== 'depart') clearRoute();
      draw();
      itinerary.querySelector('[name="' + field.name + '"]')?.focus();
      if (field.name === 'origin' && prefs.origin === 'gps' && !state.position) locate(false,false);
    };
    action(findAction(itinerary,'trip-gps'),() => locate(false,false));
    action(findAction(itinerary,'trip-card'),() => {
      const mode = travelModes.find(([key]) => key === prefs.mode)[1];
      const returnMinutes = legs.length > stops.length ? estimates.at(-1)?.minutes : null;
      const card = pocketTripCard(stops,arrivals,mode,Boolean(routed),returnMinutes);
      const url = URL.createObjectURL(new Blob([card],{type:'text/plain;charset=utf-8'}));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'roamly-pocket-trip.txt';
      link.click();
      setTimeout(() => URL.revokeObjectURL(url),30_000);
    });
    action(findAction(itinerary,'trip-route'),async () => {
      const request = ++routeRequest;
      const status = itinerary.querySelector('[role="status"]');
      status.textContent = 'Calculating the mapped route…';
      try {
        const response = await api('/trip/route',{ mode:prefs.mode,points:points.map(({lat,lon}) => ({lat,lon})) });
        if (!current() || request !== routeRequest) return;
        routed = response.legs && (prefs.origin === 'first' ? [null,...response.legs] : response.legs);
        routeMessage = routed ? '' : 'Mapped routing is unavailable for this itinerary. Rough estimates are shown.';
      } catch (error) {
        if (!current() || request !== routeRequest) return;
        routeMessage = error.message;
      }
      draw();
      findAction(itinerary,'trip-route')?.focus();
    });
    stops.forEach((stop,index) => {
      const visit = itinerary.querySelector('[name="visit-' + index + '"]');
      visit.onchange = () => {
        if (!visit.validity.valid) return visit.reportValidity();
        const changed = stops.map((item,i) => i === index ? {...item,minutes:Number(visit.value)} : item);
        if (!saveTrip(changed)) return;
        stops = changed;
        draw();
        itinerary.querySelector('[name="visit-' + index + '"]')?.focus();
      };
      const move = offset => {
        const updated = [...stops];
        [updated[index],updated[index+offset]] = [updated[index+offset],updated[index]];
        if (update(updated)) (findAction(itinerary,(offset < 0 ? 'up-' : 'down-') + (index+offset)) ||
          findAction(itinerary,'remove-' + (index+offset)))?.focus();
      };
      action(findAction(itinerary,'up-' + index),() => move(-1));
      action(findAction(itinerary,'down-' + index),() => move(1));
      action(findAction(itinerary,'remove-' + index),() => {
        if (update(stops.filter((_,i) => i !== index))) (findAction(itinerary,'remove-' + Math.min(index,stops.length-1)) ||
          itinerary.querySelector('h2'))?.focus();
      });
    });
  }
}
