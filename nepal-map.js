import { readFileSync } from 'node:fs';
import { districtAreas } from './nepal.js';
import { distance } from './public/distance.js';
import { distinctAttractions } from './discovery.js';

const shapes = JSON.parse(readFileSync(new URL('./public/data/nepal-districts.json',import.meta.url),'utf8'));
const centers = new Map(districtAreas.map(area => [area.district,area]));
const boundaries = shapes.map(shape => {
  const bounds = [Infinity,Infinity,-Infinity,-Infinity];
  for (const polygon of shape.polygons) for (const ring of polygon) for (const [lon,lat] of ring) {
    bounds[0] = Math.min(bounds[0],lon);
    bounds[1] = Math.min(bounds[1],lat);
    bounds[2] = Math.max(bounds[2],lon);
    bounds[3] = Math.max(bounds[3],lat);
  }
  return { ...shape,bounds,area:centers.get(shape.district) };
});
export const nepalDistricts = districtAreas;

function contains(ring,lon,lat) {
  let inside = false;
  for (let i=0,j=ring.length-1;i<ring.length;j=i++) {
    const [x,y] = ring[i];
    const [prevX,prevY] = ring[j];
    if ((y > lat) !== (prevY > lat) && lon < (prevX-x)*(lat-y)/(prevY-y)+x) inside = !inside;
  }
  return inside;
}
export function districtAt(lat,lon) {
  for (const district of boundaries) {
    const [left,bottom,right,top] = district.bounds;
    if (lon<left || lon>right || lat<bottom || lat>top) continue;
    if (district.polygons.some(([outline,...holes]) =>
      contains(outline,lon,lat) && !holes.some(hole => contains(hole,lon,lat)))) return district.area;
  }
  return null;
}
export function nationwidePlaces(places,{ province = '',district = '',category = '',query = '' } = {}) {
  const search = query.trim().toLowerCase();
  const matched = [];
  for (const place of distinctAttractions(places)) {
    const area = centers.get(place.district) || districtAt(place.lat,place.lon);
    const region = area?.province || place.province;
    const districtName = area?.district || place.district || '';
    if (!region || (province && region !== province) || (district && districtName !== district) ||
        (category && place.category !== category) || ![place.name,place.city,region,districtName,place.description]
          .some(content => String(content || '').toLowerCase().includes(search))) continue;
    matched.push({ ...place,province:region,district:districtName });
  }
  // Keep actual places ahead of district orientation entries and labeled demo businesses.
  const tier = place => place.demo ? 4 : place.district_guide ? 3 : place.osm_source ? 2 : place.editorial_rank ? 0 : 1;
  const rating = place => (place.rating * place.review_count + 4.05 * 20) / (place.review_count + 20);
  const centrality = place => {
    const area = place.osm_source && centers.get(place.district);
    return area ? distance(area.lat,area.lon,place) : 0;
  };
  return matched.sort((a,b) => tier(a)-tier(b) || (a.editorial_rank || 0)-(b.editorial_rank || 0) ||
    rating(b)-rating(a) || centrality(a)-centrality(b) || a.name.localeCompare(b.name));
}
