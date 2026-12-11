import { readFileSync, readdirSync } from 'node:fs';
import { districtAreas } from '../nepal.js';

export function migrate({ db }) {
  const directory = new URL('../public/data/health/',import.meta.url);
  const provinces = new Map(districtAreas.map(area => [area.district,area.province]));
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source)
    VALUES (?,'health',?,?,?,?,?,'published',?,?,?)`);
  for (const file of readdirSync(directory).sort()) {
    for (const [name,district,lat,lon,source,type] of JSON.parse(readFileSync(new URL(file,directory),'utf8'))) {
      insert.run(name,district,district,lat,lon,'Mapped as ' + type + ' in OpenStreetMap.',provinces.get(district),district,source);
    }
  }
}
