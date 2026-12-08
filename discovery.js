import { districtAreas, visitorAreas } from './nepal.js';

export const categories = [
  ['visit','Sightseeing','Visit and sightseeing','◎'],
  ['nature','Nature','Viewpoints and nature','△'],
  ['food','Food','Food and restaurants','◌'],
  ['cafe','Cafés','Cafés and bakeries','♨'],
  ['stay','Stays','Hotels, lodges, and homestays','▤'],
  ['night','Nightlife','Pubs and nightlife','◐'],
  ['essentials','Essentials','Groceries and essentials','▦'],
  ['fashion','Fashion','Clothing, shoes, and accessories','◇'],
  ['shops','Markets','Local shops, markets, and souvenirs','▧'],
  ['activities','Activities','Activities and experiences','✦']
];
const valleyAreas = [
  { name: 'Kathmandu', label: 'Kathmandu Valley · Demo', lat: 27.712, lon: 85.316 },
  { name: 'Thamel', label: 'Thamel, Kathmandu', lat: 27.7152, lon: 85.3101 },
  { name: 'Patan', label: 'Patan, Lalitpur', lat: 27.673, lon: 85.325 },
  { name: 'Boudha', label: 'Boudha, Kathmandu', lat: 27.7215, lon: 85.362 },
  { name: 'Bhaktapur', label: 'Bhaktapur', lat: 27.671, lon: 85.429 },
  { name: 'Kirtipur', label: 'Kirtipur', lat: 27.678, lon: 85.277 }
];
export const areas = [
  ...valleyAreas.map(area => ({ ...area, province:'Bagmati' })),
  ...districtAreas.filter(area => !valleyAreas.some(valley => valley.name === area.name)),
  ...visitorAreas
];
export function distance(lat, lon, place) {
  const radians = Math.PI / 180;
  const a = Math.sin((place.lat - lat) * radians / 2) ** 2 +
    Math.cos(lat * radians) * Math.cos(place.lat * radians) * Math.sin((place.lon - lon) * radians / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(Math.min(a, 1)));
}
export function openNow(place, when = new Date()) {
  if (!place.opens || !place.closes) return null;
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kathmandu', hour: '2-digit', minute: '2-digit', hourCycle: 'h23'
  }).format(when);
  if (place.opens === place.closes) return true;
  if (place.opens < place.closes) return time >= place.opens && time < place.closes;
  return time >= place.opens || time < place.closes;
}
export function rank(places, options) {
  const { lat, lon, radius, category, query, open, priorCount } = options;
  const search = query.trim().toLowerCase();
  const matches = places.map(place => {
    const km = distance(lat, lon, place);
    const score = ((place.rating * place.review_count + 4.05 * priorCount) / (place.review_count + priorCount)) +
      Math.min(place.recent, 10) * 0.015 - km * 0.045 - (place.district_guide ? 0.7 : 0);
    return { ...place, km, open: openNow(place), score };
  }).filter(place => place.km <= radius && (!category || place.category === category) &&
    (!open || place.open === true) && [place.name, place.city, place.address, place.description, place.category, place.province || '']
      .some(value => value.toLowerCase().includes(search))
  ).sort((a, b) => b.score - a.score || (a.editorial_rank || Infinity) - (b.editorial_rank || Infinity) || a.km - b.km || a.id - b.id);
  const organic = matches.filter(place => !place.sponsored);
  const top = [];
  const seen = new Set();
  if (!category) {
    for (const place of organic) {
      if (top.length === 5) break;
      if (seen.has(place.category) || place.score < organic[0].score - 0.65) continue;
      top.push(place);
      seen.add(place.category);
    }
  }
  for (const place of organic) {
    if (top.length === 5) break;
    if (!top.includes(place)) top.push(place);
  }
  return { top, rest: organic.filter(place => !top.includes(place)), sponsored: matches.filter(place => place.sponsored) };
}
