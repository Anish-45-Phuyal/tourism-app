import { readdirSync, readFileSync } from 'node:fs';
import { districtAt } from '../nepal-map.js';

export function migrate({ db }) {
  const directory = new URL('../public/data/banking/',import.meta.url);
  const files = readdirSync(directory).filter(name => /^mapped-atms-\d+\.json$/.test(name)).sort();
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source,website,editorial_rank)
    VALUES (?,'banking',?,?,?,?,?,'published',?,?,?,?,?)`);
  for (const file of files) {
    for (const [name,address,district,lat,lon,osm,website] of JSON.parse(readFileSync(new URL(file,directory),'utf8'))) {
      const area = districtAt(lat,lon);
      if (area?.district !== district) throw new Error('ATM district mismatch: ' + name);
      insert.run(name,district,address,lat,lon,osm ? 'Mapped as ATM in OpenStreetMap.' : 'ATM location published by the bank.',
        area.province,district,osm,website,osm ? 0 : 50);
    }
  }
}
