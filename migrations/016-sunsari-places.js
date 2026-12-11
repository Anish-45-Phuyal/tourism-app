import { readFileSync } from 'node:fs';
import { districtAt } from '../nepal-map.js';

export function migrate({ db }) {
  const rows = JSON.parse(readFileSync(new URL('../public/data/sunsari-mapped.json',import.meta.url),'utf8'));
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source)
    SELECT ?,?,?,?,?,?,?,'published',?,?,? WHERE NOT EXISTS (
      SELECT 1 FROM places WHERE category=? AND
        (osm_source=? OR (demo=0 AND name=? COLLATE NOCASE AND abs(lat-?)<0.003 AND abs(lon-?)<0.003))
    )`);
  for (const [name,category,city,lat,lon,source,feature] of rows) {
    const district = districtAt(lat,lon);
    if (district?.district !== 'Sunsari') throw new Error('Sunsari place is outside the district: ' + name);
    insert.run(name,category,city,city,lat,lon,'Mapped as ' + feature.replaceAll('_',' ') + ' in OpenStreetMap.',
      district.province,district.district,source,category,source,name,lat,lon);
  }
}
