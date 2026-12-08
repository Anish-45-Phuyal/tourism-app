import { districtAreas } from '../nepal.js';

// Recognizable venues and shopping areas. Hours, pricing, and reviews are left unknown.
const venues = [
  ['Himalayan Java, Lakeside','cafe','Pokhara','Kaski',28.212,83.958,'A coffee stop on Pokhara’s Lakeside strip. Search for the Lakeside branch to confirm the location.',1],
  ['The Juicery Café','cafe','Pokhara','Kaski',28.219,83.954,'A Lakeside café known for juices and meals near the northern waterfront.',2],
  ['Moondance Restaurant','food','Pokhara','Kaski',28.210,83.958,'A long-running restaurant along Pokhara’s Lakeside strip with a mixed menu.',1],
  ['OR2K, Pokhara','food','Pokhara','Kaski',28.215,83.957,'Vegetarian food near the Lakeside waterfront. Confirm the current location and menu before you go.',2],
  ['Club Catwalk','night','Pokhara','Kaski',28.213,83.957,'A nightlife venue in Pokhara’s Lakeside area. Check event listings and current entry rules.',1],
  ['Gokarna Forest Resort','stay','Kathmandu','Kathmandu',27.740,85.401,'A resort near the Gokarna forest on the northeastern edge of the Kathmandu Valley.',2],
  ['Hotel Shanker','stay','Kathmandu','Kathmandu',27.721,85.321,'A hotel in the Lazimpat neighborhood of Kathmandu, near the former royal palace grounds.',3],
  ['The Pavilions Himalayas','stay','Pokhara','Kaski',28.185,83.904,'A resort in the hills southwest of Pokhara. Check the driving route and booking details directly.',1],
  ['Bhat-Bhateni Supermarket, Naxal','essentials','Kathmandu','Kathmandu',27.719,85.331,'A large supermarket in Naxal for groceries and everyday supplies.',1],
  ['Bhat-Bhateni Supermarket, Pokhara','essentials','Pokhara','Kaski',28.216,83.988,'A department store and supermarket in Pokhara’s New Road area.',2],
  ['New Road shopping district','fashion','Kathmandu','Kathmandu',27.704,85.311,'A central shopping district with clothing, footwear and accessories stores in the surrounding lanes.',1],
  ['Durbar Marg shopping district','fashion','Kathmandu','Kathmandu',27.712,85.320,'A central commercial avenue with clothing, accessories and other retail shops.',2],
  ['Mahendrapul market','shops','Pokhara','Kaski',28.221,83.987,'A busy Pokhara market area for everyday shopping and local shops.',2],
  ['Patan Industrial Estate','shops','Patan','Lalitpur',27.667,85.323,'A cluster of workshops and shops in Lalitpur known for handicrafts and metalwork.',1],
  ['Thamel live music district','night','Kathmandu','Kathmandu',27.715,85.311,'Use the Thamel pin as a starting point for live music and evening venues, and check individual schedules.',2]
];

export function migrate({ db, run }) {
  db.exec("ALTER TABLE places ADD COLUMN district TEXT NOT NULL DEFAULT ''; ALTER TABLE places ADD COLUMN district_guide INTEGER NOT NULL DEFAULT 0;");
  for (const area of districtAreas) {
    const name = area.district + ' district guide';
    const description = 'Start in ' + area.name + ' to explore ' + area.district +
      '. The pin marks an approximate town centre. Ask locally about cultural sites, markets, routes and current conditions.';
    run(`INSERT INTO places (name,category,city,address,lat,lon,description,state,province,district,editorial_rank,district_guide)
      VALUES (?,'visit',?,?,?,?,?,'published',?,?,100,1)`,
    name,area.name,area.district,area.lat,area.lon,description,area.province,area.district);
  }
  const areas = new Map(districtAreas.map(area => [area.district,area]));
  for (const [name,category,city,district,lat,lon,description,rank] of venues) {
    run(`INSERT INTO places (name,category,city,address,lat,lon,description,state,province,district,editorial_rank)
      SELECT ?,?,?,?,?,?,?,'published',?,?,? WHERE NOT EXISTS (SELECT 1 FROM places WHERE name=? COLLATE NOCASE)`,
    name,category,city,district,lat,lon,description,areas.get(district).province,district,rank,name);
  }
}
