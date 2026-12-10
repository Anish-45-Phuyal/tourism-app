import { readFileSync, readdirSync } from 'node:fs';
import { districtAreas } from '../nepal.js';

export function migrate({ db }) {
  const directory = new URL('../public/data/essentials/',import.meta.url);
  const districts = new Map(districtAreas.map(area => [area.district,area]));
  const existing = db.prepare("SELECT name,lat,lon,osm_source FROM places WHERE category='essentials' AND demo=0").all();
  const sources = new Set(existing.map(place => place.osm_source).filter(Boolean));
  const byName = Map.groupBy(existing,place => place.name.normalize('NFKC').toLowerCase());
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source,editorial_rank)
    VALUES (?,'essentials',?,?,?,?,?,'published',?,?,?,?)`);
  function add(name,district,city,address,lat,lon,description,source = '',rank = 0) {
    const key = name.normalize('NFKC').toLowerCase();
    const matches = byName.get(key) || [];
    if (sources.has(source) || matches.some(place => Math.abs(place.lat-lat)<0.012 && Math.abs(place.lon-lon)<0.012)) return;
    insert.run(name,city,address,lat,lon,description,districts.get(district).province,district,source,rank);
    if (source) sources.add(source);
    matches.push({lat,lon});
    byName.set(key,matches);
  }
  for (const file of readdirSync(directory).sort()) {
    for (const [name,,district,lat,lon,source,feature] of JSON.parse(readFileSync(new URL(file,directory),'utf8'))) {
      add(name,district,district,district,lat,lon,'Mapped as ' + feature.replaceAll('_',' ') + ' in OpenStreetMap.',source);
    }
  }
}
