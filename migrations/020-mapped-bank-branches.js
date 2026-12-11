import { readdirSync, readFileSync } from 'node:fs';
import { districtAt } from '../nepal-map.js';

export function migrate({ db }) {
  // The operator's old coordinates disagree with its published Jhapa address.
  db.prepare(`UPDATE places SET state='archived'
    WHERE category='banking' AND state='published' AND district='Sunsari'
      AND name='Rastriya Banijya Bank ATM — Branch Office Shivagunj'
      AND address='SHIVASATAKSHI NA PA 6' AND lat=26.439 AND lon=87.1154
      AND website='https://www.rbb.com.np/public/atm' AND osm_source=''`).run();
  const directory = new URL('../public/data/banking/',import.meta.url);
  const imported = new Set(db.prepare("SELECT osm_source FROM places WHERE category='banking' AND osm_source<>''")
    .all().map(place => place.osm_source));
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source)
    VALUES (?,'banking',?,?,?,?,?,'published',?,?,?)`);
  for (const file of readdirSync(directory).filter(name => /^mapped-banks-\d+\.json$/.test(name)).sort()) {
    for (const [name,,district,lat,lon,source] of JSON.parse(readFileSync(new URL(file,directory),'utf8'))) {
      if (imported.has(source)) continue;
      const area = districtAt(lat,lon);
      if (area?.district !== district) throw new Error('Bank pin is outside its district: ' + name);
      insert.run(name,district,district,lat,lon,'Bank location mapped in OpenStreetMap.',
        area.province,district,source);
      imported.add(source);
    }
  }
}
