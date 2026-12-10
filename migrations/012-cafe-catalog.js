import { readFileSync } from 'node:fs';
import { districtAreas } from '../nepal.js';

export function migrate({ db }) {
  const records = JSON.parse(readFileSync(new URL('../public/data/nepal-cafes.json',import.meta.url),'utf8'));
  const districts = new Map(districtAreas.map(area => [area.district,area]));
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source)
    SELECT ?,'cafe',?,?,?,?,?,'published',?,?,? WHERE NOT EXISTS (
      SELECT 1 FROM places WHERE osm_source=? OR (category='cafe' AND demo=0 AND
        name=? COLLATE NOCASE AND abs(lat-?)<0.012 AND abs(lon-?)<0.012)
    )`);
  for (const [name,,district,lat,lon,source,feature] of records) {
    const description = 'Mapped as ' + feature + ' in OpenStreetMap.';
    const { province } = districts.get(district);
    insert.run(name,district,district,lat,lon,description,province,district,source,source,name,lat,lon);
  }
}
