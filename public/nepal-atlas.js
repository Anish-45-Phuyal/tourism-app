const ns = 'http://www.w3.org/2000/svg';
const colors = {
  Koshi:'#b9d7c4', Madhesh:'#efd0a5', Bagmati:'#d9d2ef', Gandaki:'#b9dbe5',
  Lumbini:'#edc4bb', Karnali:'#d9ddb5', Sudurpashchim:'#f0d599'
};
let geometry;
export function districtGeometry() {
  geometry ??= fetch('/data/nepal-districts.json').then(response => {
    if (!response.ok) throw new Error('District boundaries unavailable');
    return response.json();
  }).catch(error => {
    geometry = undefined;
    throw error;
  });
  return geometry;
}
function svgNode(tag,attrs = {}) {
  const element = document.createElementNS(ns,tag);
  for (const [key,value] of Object.entries(attrs)) element.setAttribute(key,value);
  return element;
}
function title(text) {
  const element = svgNode('title');
  element.textContent = text;
  return element;
}
function mapProjection(shapes) {
  const bounds = [Infinity,Infinity,-Infinity,-Infinity];
  for (const shape of shapes) for (const polygon of shape.polygons) for (const ring of polygon) {
    for (const [lon,lat] of ring) {
      bounds[0] = Math.min(bounds[0],lon);
      bounds[1] = Math.min(bounds[1],lat);
      bounds[2] = Math.max(bounds[2],lon);
      bounds[3] = Math.max(bounds[3],lat);
    }
  }
  const scale = Math.min(960 / ((bounds[2] - bounds[0]) * 0.88),510 / (bounds[3] - bounds[1]));
  const midLon = (bounds[0]+bounds[2])/2;
  const midLat = (bounds[1]+bounds[3])/2;
  return ([lon,lat]) => [500+(lon-midLon)*scale*0.88,280-(lat-midLat)*scale];
}
export function drawNepalAtlas(host, shapes, districts, places, options) {
  const { district,province,showPlaces,choose } = options;
  const records = new Map(districts.map(area => [area.district,area]));
  const zone = shapes.filter(shape => district ? shape.district === district :
    !province || records.get(shape.district)?.province === province);
  const project = mapProjection(zone.length ? zone : shapes);
  const svg = svgNode('svg',{ viewBox:'0 0 1000 560',role:'group','aria-label':'Interactive Nepal district map' });
  const areaLayer = svgNode('g',{ class:'atlas-boundaries' });
  for (const shape of shapes) {
    const area = records.get(shape.district);
    if (!area) continue;
    const path = shape.polygons.flatMap(polygon => polygon.map(ring =>
      'M' + ring.map(point => project(point).map(value => value.toFixed(1)).join(',')).join('L') + 'Z')).join('');
    const inScope = !province || area.province === province;
    const region = svgNode('path',{ d:path,fill:colors[area.province] || '#d5ded6','fill-rule':'evenodd',
      class:'atlas-district' + (district === area.district ? ' selected' : !inScope ? ' dim' : ''),
      role:'button',tabindex:(!district || district === area.district) && inScope ? '0' : '-1',
      'aria-pressed':String(district === area.district),'aria-label':area.district + ' district' });
    region.append(title(area.district + ' · ' + area.province));
    region.addEventListener('click',() => choose(area));
    region.addEventListener('keydown',event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        choose(area);
      }
    });
    areaLayer.append(region);
  }
  svg.append(areaLayer);
  if (showPlaces) {
    const layer = svgNode('g',{ 'aria-label':'Place pins' });
    for (const place of [...places].reverse()) {
      const [x,y] = project([place.lon,place.lat]);
      if (x < 0 || x > 1000 || y < 0 || y > 560) continue;
      const link = svgNode('a',{href:'#place/' + place.id,'aria-label':place.name + ' map pin',tabindex:'0'});
      link.append(title(place.name),svgNode('circle',{cx:x,cy:y,r:15,class:'atlas-hit'}),
        svgNode('circle',{cx:x,cy:y,r:place.district_guide ? 3.5 : 5.5,class:'atlas-pin' +
          (place.demo ? ' demo' : '') + (place.district_guide ? ' guide' : '')}));
      layer.append(link);
    }
    svg.append(layer);
  }
  host.replaceChildren(svg);
}
