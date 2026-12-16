import { distance } from './distance.js';

export const travelModes = [
  ['driving','Driving',35], ['walking','Walking',4], ['bicycling','Cycling',14]
];
export const tripTypes = [
  ['heritage','Culture & heritage',[['visit',60],['food',60],['shops',40]]],
  ['outdoors','Nature & adventure',[['nature',90],['activities',90],['food',60]]],
  ['food','Food & markets',[['cafe',40],['shops',50],['food',75]]],
  ['weekend','Weekend getaway',[['visit',60],['nature',90],['food',60],['stay',0]]]
];
export const visitMinutes = stop => Number.isInteger(stop.minutes) && stop.minutes >= 0 && stop.minutes <= 720 ? stop.minutes : 45;

export function pocketTripCard(stops, arrivals, mode, mapped, returnMinutes) {
  // Keep each place on one line in the portable plain-text format.
  const clean = value => String(value ?? '').replace(/\s+/g,' ').trim();
  const lines = ['Roamly | Pocket Trip Card', mode + ' · ' + (mapped ? 'Mapped route estimates' : 'Rough straight-line estimates'), ''];
  let overnight = false;
  stops.forEach((stop,index) => {
    const minutes = visitMinutes(stop);
    lines.push((index + 1) + '. ' + clean(stop.name) + (stop.city ? ' — ' + clean(stop.city) : ''));
    if (stop.unavailable) lines.push('   No longer listed; verify before visiting.');
    if (!overnight && arrivals[index]) lines.push('   Arrive about ' + arrivals[index]);
    lines.push(minutes ? '   Visit: ' + minutes + ' min' : '   Overnight stop');
    if (!stop.unavailable && Number.isFinite(stop.lat) && Number.isFinite(stop.lon)) {
      lines.push('   Coordinates: ' + stop.lat.toFixed(5) + ', ' + stop.lon.toFixed(5));
    }
    lines.push('');
    overnight ||= minutes === 0;
  });
  if (Number.isFinite(returnMinutes)) lines.push('Return leg: about ' + returnMinutes + ' min', '');
  if (overnight) lines.push('Arrival times after overnight stops are not estimated.');
  lines.push('Saved snapshot. Check access and conditions locally; coordinates are not turn-by-turn directions.');
  return lines.join('\n') + '\n';
}

export function buildSuggestion(places, type, center) {
  const radius = type[0] === 'weekend' ? 20 : 8;
  let anchor;
  return type[2].flatMap(([category,minutes]) => {
    const candidates = places.filter(item => item.category === category && !item.district_guide && !item.demo &&
      !(category === 'activities' && /\b(bar|grill|restaurant|pub)\b/i.test(item.name)));
    const place = anchor ? candidates.find(item => distance(anchor.lat,anchor.lon,item) <= radius) :
      (center && candidates.find(item => distance(center.lat,center.lon,item) <= radius)) || candidates[0];
    if (!place) return [];
    if (Number.isFinite(place.lat) && Number.isFinite(place.lon)) anchor ??= place;
    return [{ ...place,minutes }];
  });
}

export function buildTimeBudgetPlan(places, type, center, mode, budget) {
  const reserve = Math.ceil(budget * 0.2);
  const candidates = type[2].filter(([,minutes]) => minutes > 0).flatMap(([category,minutes]) =>
    places.filter(place => place.category === category && !place.demo && !place.district_guide &&
      Number.isFinite(place.lat) && Number.isFinite(place.lon) &&
      !(category === 'activities' && /\b(bar|grill|restaurant|pub)\b/i.test(place.name)))
      .map(place => ({...place,minutes,fromCenter:distance(center.lat,center.lon,place)}))
      .sort((a,b) => a.fromCenter - b.fromCenter).slice(0,8));
  let best = null;
  for (const first of candidates) {
    const options = [[first],...candidates.filter(second => second.category !== first.category).map(second => [first,second])];
    for (const stops of options) {
      const legs = estimateLegs(planLegs(stops,center,true),mode);
      const travel = Math.ceil(legs.reduce((sum,leg) => sum + leg.minutes,0) * 1.5);
      const visits = stops.reduce((sum,stop) => sum + stop.minutes,0);
      const total = travel + visits + reserve;
      if (total <= budget && (!best || stops.length > best.stops.length ||
          (stops.length === best.stops.length && total < best.total))) {
        best = {stops,travel,visits,reserve,total};
      }
    }
  }
  return best;
}

export function planLegs(stops, origin, roundTrip) {
  if (!stops.length) return [];
  const legs = stops.map((stop,index) => ({ from:index ? stops[index-1] : origin,to:stop }));
  if (roundTrip && origin) legs.push({from:stops.at(-1),to:origin});
  return legs;
}

export function estimateLegs(legs, mode) {
  const speed = travelModes.find(([key]) => key === mode)[2];
  return legs.map(({from,to}) => {
    if (!from || ![from.lat,from.lon,to.lat,to.lon].every(Number.isFinite)) return null;
    const km = distance(from.lat,from.lon,to);
    return { km,minutes:Math.round(km * 60 / speed) };
  });
}
