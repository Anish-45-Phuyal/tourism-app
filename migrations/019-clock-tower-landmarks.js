import { districtAt } from '../nepal-map.js';

export function migrate({ db }) {
  const towers = [
    ['Ghanta Ghar','Kathmandu','Kathmandu','Tri-Chandra College, near Rani Pokhari',27.707475,85.314714,
      'https://commons.wikimedia.org/wiki/Category:Ghanta_Ghar,_Kathmandu'],
    ['Dharan Clock Tower','Sunsari','Dharan','Bhanu Chowk',26.81139,87.28528,
      'https://www.dharan.gov.np/sites/dharan.gov.np/files/Dharan-Booklet-spread-1.pdf#page=9'],
    ['Birgunj Clock Tower','Parsa','Birgunj','Ghanta Ghar Chowk',27.01482,84.87879,
      'https://commons.wikimedia.org/wiki/Category:Ghanta_Ghar,_Birgunj']
  ];
  const existing = db.prepare(`SELECT name FROM places WHERE district=? AND demo=0
    AND abs(lat-?)<0.001 AND abs(lon-?)<0.001`);
  const insert = db.prepare(`INSERT INTO places
    (name,category,city,address,lat,lon,description,state,province,district,website,editorial_rank)
    VALUES (?,'visit',?,?,?,?,?,'published',?,?,?,12)`);
  for (const [name,district,city,address,lat,lon,source] of towers) {
    const area = districtAt(lat,lon);
    if (area?.district !== district) throw new Error('Clock tower district mismatch: ' + name);
    if (existing.all(district,lat,lon).some(place => /ghanta\s*ghar|clock\s*tower|घण्टा\s*घर|घन्टा\s*घर/iu.test(place.name))) continue;
    insert.run(name,city,address,lat,lon,'Ghanta Ghar, a city clock tower and local landmark.',area.province,district,source);
  }
}
