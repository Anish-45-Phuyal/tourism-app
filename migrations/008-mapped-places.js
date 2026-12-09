import { readFileSync } from 'node:fs';
import { districtAreas } from '../nepal.js';

export function migrate({ db }) {
  db.exec("ALTER TABLE places ADD COLUMN osm_source TEXT NOT NULL DEFAULT ''");
  const records = JSON.parse(readFileSync(new URL('../public/data/nepal-mapped-places.json',import.meta.url),'utf8'));
  const areas = new Map(districtAreas.map(area => [area.district,area]));
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source)
    SELECT ?,?,?,?,?,?,?,'published',?,?,? WHERE NOT EXISTS (
      SELECT 1 FROM places WHERE name=? COLLATE NOCASE AND category=?
        AND abs(lat-?)<0.012 AND abs(lon-?)<0.012 AND demo=0
    )`);
  for (const [name,category,district,lat,lon,source,feature] of records) {
    const { province } = areas.get(district);
    const description = 'Mapped as ' + feature.replaceAll('_',' ') + ' in OpenStreetMap.';
    insert.run(name,category,district,district,lat,lon,description,province,district,source,name,category,lat,lon);
  }
}
