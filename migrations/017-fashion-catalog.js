import { readFileSync, readdirSync } from 'node:fs';
import { districtAreas } from '../nepal.js';

export function migrate({ db }) {
  const directory = new URL('../public/data/fashion-mapped/',import.meta.url);
  const provinces = new Map(districtAreas.map(area => [area.district,area.province]));
  const existing = db.prepare("SELECT id,name,category,lat,lon,osm_source FROM places WHERE demo=0 AND category IN ('fashion','shops')").all();
  const fashion = existing.filter(place => place.category === 'fashion');
  const bySource = new Set(fashion.filter(place => place.osm_source).map(place => place.osm_source));
  const key = name => name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{M}\p{N}]/gu,'');
  const byName = Map.groupBy(fashion,place => key(place.name));
  const marketSources = new Map(existing.filter(place => place.category === 'shops' && place.osm_source)
    .map(place => [place.osm_source,place]));
  const move = db.prepare("UPDATE places SET category='fashion' WHERE id=? AND description='Mapped as jeweller in OpenStreetMap.'");
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source)
    VALUES (?,'fashion',?,?,?,?,?,'published',?,?,?)`);
  for (const file of readdirSync(directory).sort()) {
    const rows = JSON.parse(readFileSync(new URL(file,directory),'utf8'));
    for (const [name,,district,lat,lon,source,type] of rows) {
      const normalized = key(name);
      const matches = byName.get(normalized) || [];
      if (bySource.has(source) || matches.some(place => Math.hypot(place.lat-lat,place.lon-lon) < 0.0015)) continue;
      const market = marketSources.get(source);
      const moved = type === 'jeweller' && market && move.run(market.id).changes;
      if (!moved) insert.run(name,district,district,lat,lon,'Mapped as ' + type.replaceAll('_',' ') + ' in OpenStreetMap.',provinces.get(district),district,source);
      bySource.add(source);
      matches.push({lat,lon});
      byName.set(normalized,matches);
    }
  }
}
