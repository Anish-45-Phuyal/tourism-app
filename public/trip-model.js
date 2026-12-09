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
