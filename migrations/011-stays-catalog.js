import { readFileSync } from 'node:fs';
import { districtAreas, provinces } from '../nepal.js';

export function migrate({ db }) {
  const districts = new Map(districtAreas.map(area => [area.district,area]));
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source,editorial_rank)
    SELECT ?,'stay',?,?,?,?,?,'published',?,?,?,? WHERE NOT EXISTS (
      SELECT 1 FROM places WHERE (?<>'' AND osm_source=?) OR (category='stay' AND demo=0 AND
        name=? COLLATE NOCASE AND abs(lat-?)<0.012 AND abs(lon-?)<0.012)
    )`);
  for (const province of provinces) {
    const file = new URL('../public/data/stays/' + province.toLowerCase() + '.json',import.meta.url);
    const places = JSON.parse(readFileSync(file,'utf8'));
    for (const [name,,district,lat,lon,source,feature] of places) {
      if (districts.get(district)?.province !== province) throw new Error('Unexpected stay district: ' + district);
      const description = 'Mapped as ' + feature.replaceAll('_',' ') + ' in OpenStreetMap.';
      insert.run(name,district,district,lat,lon,description,province,district,source,0,source,source,name,lat,lon);
    }
  }
  // Properties in the three districts missing from the mapped accommodation layers.
  const supplemental = [
    ['Blue Heaven Guest House & Restaurant','Terhathum','Myanglung','Putali Bazaar',27.1300341,87.534268],
    ['Rolpa Heritage Hotel','Rolpa','Liwang','Nepal Telecom Road',28.3050537,82.6368446],
    ['Mama Restaurant and Lodge','Salyan','Khalanga','Khalanga–Dadagaun–Luhaping Road',28.3781929,82.1635053]
  ];
  for (const [name,district,city,address,lat,lon] of supplemental) {
    const { province } = districts.get(district);
    insert.run(name,city,address,lat,lon,'Listed accommodation. Contact the property to confirm rooms and rates.',
      province,district,'',8,'','',name,lat,lon);
  }
}
