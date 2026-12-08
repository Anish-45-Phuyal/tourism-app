import { get, run, transaction } from '../db.js';

const entries = [
  ['Swayambhunath Stupa','visit','Kathmandu','Swayambhu',27.7149,85.2904,'Prayer flags, a hilltop stupa, and a wide view over the valley.','stupa',200,4.9,284,'06:00','19:00'],
  ['Patan Durbar Square','visit','Lalitpur','Patan',27.6731,85.3253,'Wander through Newari courtyards, brick pagodas, and the museum.','square',1000,4.8,210,'09:00','17:00'],
  ['Garden of Dreams','nature','Kathmandu','Keshar Mahal',27.7151,85.3131,'Take a break in a quiet garden with shaded benches and pavilions.','trail',400,4.7,180,'09:00','19:00'],
  ['Courtyard Coffee','cafe','Kathmandu','Thamel',27.7141,85.311,'A courtyard café for espresso, fresh pastries, and slow mornings.','cafe',450,4.8,96,'07:00','21:00'],
  ['Morning Loaf','cafe','Kathmandu','Lazimpat',27.7247,85.3201,'A small bakery with sourdough, cinnamon buns, and a sunny terrace.','cafe',350,4.7,76,'07:00','19:00'],
  ['Patan Brew House','cafe','Lalitpur','Jhamsikhel',27.6767,85.3139,'Locally roasted coffee and a relaxed place to catch up with friends.','cafe',500,4.8,61,'08:00','20:00'],
  ['Bhaktapur Clay Cup','cafe','Bhaktapur','Pottery Square',27.6691,85.4280,'Tea and coffee served in locally made pottery.','cafe',370,4.7,54,'08:00','18:00'],
  ['Momo Courtyard','food','Kathmandu','Asan',27.7083,85.312,'Steamed momos and house-made achar near the old market.','food',650,4.8,136,'11:00','22:00'],
  ['Valley House','stay','Kathmandu','Paknajol',27.7177,85.3082,'A small guesthouse within walking distance of Thamel.','square',2900,4.7,83,'00:00','00:00'],
  ['Lantern Terrace','night','Kathmandu','Thamel',27.7155,85.312,'An upstairs terrace for live acoustic music and evening drinks.','market',950,4.5,42,'16:00','01:00'],
  ['Asan Spice Lane','shops','Kathmandu','Asan',27.7089,85.3125,'Explore stalls selling spices, brassware, and everyday essentials.','market',300,4.7,116,'08:00','20:00'],
  ['Valley Provisions','essentials','Kathmandu','Lazimpat',27.725,85.3215,'A grocery stop for fruit, snacks, and water before a day out.','market',250,4.5,47,'08:00','21:00'],
  ['Loom & Thread','fashion','Lalitpur','Kupondole',27.6855,85.3158,'Small-batch textiles and locally made accessories.','market',1400,4.6,57,'10:00','19:00'],
  ['Old Kathmandu Heritage Walk','activities','Kathmandu','Basantapur',27.7045,85.3068,'A guided walking tour of courtyards and hidden lanes in the old city.','square',1500,4.9,130,'08:00','18:00'],
  ['Chobhar Ridge','nature','Kirtipur','Chobhar',27.6606,85.2941,'A ridge walk with valley views on clear mornings.','trail',0,4.6,53,'06:00','18:00']
];
transaction(() => {
  for (const [name,category,city,address,lat,lon,description,photo,price,rating,count,opens,closes] of entries) {
    if (get('SELECT id FROM places WHERE name=? AND demo=1', name)) continue;
    const bookable = category === 'activities' ? 1 : 0;
    const { lastInsertRowid } = run(`INSERT INTO places
      (name,category,city,address,lat,lon,description,photo,price,seed_rating,seed_count,opens,closes,state,demo,bookable)
      VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,'published',1,?)`, name,category,city,address,lat,lon,description,
      '/images/' + photo + '.webp',price,rating,count,opens,closes,bookable);
    if (bookable) {
      for (let day = 1; day <= 14; day++) {
        const starts = new Date();
        starts.setUTCDate(starts.getUTCDate() + day);
        starts.setUTCHours(4,15,0,0);
        run('INSERT INTO slots (place_id,starts,capacity) VALUES (?,?,?)', lastInsertRowid, starts.toISOString(), 4);
      }
    }
  }
});
console.log('Demo listings seeded.');
