import { readFileSync, readdirSync } from 'node:fs';
import { districtAreas } from '../nepal.js';

export function migrate({ db }) {
  const directory = new URL('../public/data/food/',import.meta.url);
  const districts = new Map(districtAreas.map(area => [area.district,area]));
  const existing = db.prepare("SELECT name,lat,lon,osm_source FROM places WHERE category='food' AND demo=0").all();
  const sources = new Set(existing.map(place => place.osm_source).filter(Boolean));
  const byName = Map.groupBy(existing,place => place.name.normalize('NFKC').toLowerCase());
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,osm_source,editorial_rank)
    VALUES (?,'food',?,?,?,?,?,'published',?,?,?,?)`);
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
  add('Homestay & Restaurant Gothe Bazar','Bhojpur','Gothe Bazar','Gothe Bazar',27.40533,87.07736,
    'A guesthouse listing that also names a restaurant. Ask the property about meal service.','point/14382586101');
  add('Blue Heaven Guest House & Restaurant','Terhathum','Myanglung','Putali Bazaar',27.1300341,87.534268,
    'Guesthouse and restaurant in Putali Bazaar. Check opening hours before visiting.','',8);
  add('Mama Restaurant and Lodge','Salyan','Khalanga','Khalanga–Dadagaun–Luhaping Road',28.3781929,82.1635053,
    'A restaurant and lodge. Confirm meal service with the property.','',8);
  add('Anita Hotel','Khotang','Halesi','Ward 7, Mahadevsthan',27.227195,86.679135,
    'The hotel advertises restaurant service. Check hours with the property.','',8);
  add('Hotel Kusum Palace','Sarlahi','Malangwa','Ward 8, Indo–Nepal Highway',26.8473125,85.562171875,
    'A hotel with dining in Malangwa. Check service and hours with the property.','',8);
  add('Debu Hotel and Restaurant','Darchula','Gokuleshwor','Gokuleshwor',29.6683758,80.5443796,
    'Listed as a hotel and restaurant. Check service and hours before visiting.','',8);
  add('Mountain View Lodge & Restaurant','Okhaldhunga','Okhaldhunga','Mapped lodge restaurant',27.41062,86.50963,
    'The mapped lodge name includes a restaurant. Ask the property about meal service.','point/13284820801');
  add('Ramaroshan Adventure & Camping Resort','Achham','Ramaroshan','Ramaroshan',29.22630,81.46151,
    'Local reporting describes meals served at the resort. Check hours with the property.','point/13870832401',8);
  add('Gorkha Unique Restaurant & Bar','Rolpa','Liwang','8J3P+6CQ, Liwang',28.3030875,82.636109375,
    'A dining listing in Liwang. Confirm current service before visiting.','',8);
  add('The Rato Ghar and Restaurant','Jajarkot','Khalanga','Khalanga, Jajarkot',28.6986891,82.1964039,
    'A restaurant in Khalanga. Confirm current service before visiting.','',8);
  add('Api Guest House','Baitadi','Gothalapani','Gothalapani, Baitadi',29.5599687,80.4189954,
    'Listed as a restaurant in Gothalapani. Confirm current service before visiting.','',8);
  add('Bamboo Cottage','Bajura','Martadi','Badimalika Municipality 9',29.45857,81.47848,
    'A dining listing in Martadi. Confirm current service before visiting.','',8);
}
