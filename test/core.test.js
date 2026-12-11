import assert from 'node:assert/strict';
import { createHmac } from 'node:crypto';
import { after, test } from 'node:test';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { rank, openNow, areas, distinctAttractions } from '../discovery.js';
import { fashionAddresses } from '../fashion-catalog.js';
import { bankingDirectory, bankingLocalities, withBankingLocalities } from '../banking-catalog.js';
import { directionsUrl, distance } from '../public/distance.js';
import { newTotpSecret, passwordHash, totp, verifyPassword, verifyTotp } from '../auth.js';

const directory = mkdtempSync(join(tmpdir(),'roamly-test-'));
process.env.ROAMLY_DB = join(directory,'test.sqlite');
process.env.ROAMLY_SANDBOX = '1';
const { db, get, run, all } = await import('../db.js');
const { availableSlots,createPayment,receiveSandboxWebhook,simulate } = await import('../payments.js');
await import('../scripts/seed.js');
after(() => {
  db.close();
  rmSync(directory,{recursive:true,force:true});
});

test('banking register has unique office codes and sourced ATM coverage in all districts',async () => {
  const {entries,institutions} = await bankingDirectory();
  const offices = entries.filter(place => place.code);
  const atms = all(`SELECT district,lat,lon,osm_source,website FROM places
    WHERE category='banking' AND state='published' AND description IN
    ('Mapped as ATM in OpenStreetMap.','ATM location published by the bank.')`);
  assert.equal(institutions.filter(([, ,group]) => group.includes('Class A')).length,20);
  assert.equal(new Set(offices.map(place => place.code)).size,offices.length);
  assert.equal(new Set(offices.map(place => place.district)).size,77);
  assert.ok(offices.length > 11000 && atms.length > 1500);
  assert.ok(atms.every(place => place.osm_source || place.website.startsWith('https://')));
  assert.equal(new Set([...atms,...entries.filter(place => place.type === 'atm')].map(place => place.district)).size,77);
  const sunsari = await bankingDirectory('Sunsari');
  assert.ok(sunsari.entries.some(place => place.code === '11001016'));
  assert.ok(sunsari.entries.every(place => place.district === 'Sunsari' && !Object.hasOwn(place,'lat')));
});

test('banking geography covers all local levels and resolves mapped and address-only records in Itahari',async () => {
  const {levels} = await bankingLocalities();
  assert.equal(levels.length,753);
  assert.equal(new Set(levels.map(area => area.district)).size,77);
  const sunsari = await bankingLocalities('Sunsari');
  assert.equal(sunsari.levels.length,12);
  const itahari = sunsari.levels.find(area => area.name.startsWith('Itahari'));
  assert.ok(itahari?.lat && itahari?.lon);
  assert.ok(sunsari.settlements.some(place => place.name === 'Tarahara' && place.localityCode === itahari.code));
  const banks = all("SELECT district,lat,lon FROM places WHERE category='banking' AND state='published' AND description='Bank location mapped in OpenStreetMap.'");
  assert.ok(banks.length > 5800);
  const mapped = await withBankingLocalities(banks.filter(place => place.district === 'Sunsari'));
  assert.ok(mapped.some(place => place.localityCode === itahari.code));
  const {entries} = await bankingDirectory('Sunsari');
  assert.ok(entries.some(place => place.type === 'atm' && place.localityCode === itahari.code && place.institution === 'Prabhu Bank'));
  assert.equal(get("SELECT COUNT(*) count FROM places WHERE name LIKE '%Shivagunj' AND district='Sunsari' AND state='published'").count,0);
});

test('fashion has sourced shops in every district and includes mapped footwear',async () => {
  const addresses = await fashionAddresses();
  const mapped = all("SELECT district,description FROM places WHERE category='fashion' AND osm_source<>''");
  assert.equal(new Set([...addresses,...mapped].map(place => place.district)).size,77);
  const sunsari = await fashionAddresses('Sunsari');
  assert.ok(sunsari.length > 150 && sunsari.some(place => /fancy/i.test(place.name)));
  assert.ok(sunsari.every(place => place.district === 'Sunsari' && place.source.startsWith('https://blog.esewa.com.np/assets/Koshi.pdf#page=')));
  assert.ok(mapped.some(place => place.description === 'Mapped as shoe shop in OpenStreetMap.'));
});

test('nearby duplicate sightseeing and nature pins appear once without hiding distant destinations',() => {
  const nature = {id:1,name:'Garden of Dreams',category:'nature',lat:27.71,lon:85.31,osm_source:'area/1',description:'Mapped as park in OpenStreetMap.'};
  const duplicate = {...nature,id:2,category:'visit',lat:27.7101,osm_source:'point/1',description:'Mapped as attraction in OpenStreetMap.'};
  const distant = {...duplicate,id:3,lat:28};
  assert.deepEqual(distinctAttractions([duplicate,nature,distant]),[nature,distant]);
  assert.deepEqual(distinctAttractions([{...duplicate,description:'Mapped as hindu in OpenStreetMap.'},nature]).map(place => place.category),['visit']);
});
function fail(status,message) {
  throw Object.assign(new Error(message),{status});
}

test('three demo cafés stay inside the requested radius and show a fourth only after expansion', () => {
  const places = all("SELECT *,seed_rating rating,seed_count review_count,0 recent FROM places WHERE state='published' AND demo=1");
  const options = { ...areas[0], radius:5, category:'cafe',query:'',open:false,priorCount:20 };
  assert.equal(rank(places,options).top.length,3);
  assert.equal(rank(places,{...options,radius:20}).top.length,4);
});
test('organic ranking accounts for sample size and excludes sponsorship', () => {
  const place = { ...areas[0], opens:'',closes:'',category:'cafe',name:'Coffee',description:'',city:'Kathmandu',address:'Thamel',recent:0 };
  const options = { ...areas[0],radius:5,category:'cafe',query:'',open:false,priorCount:20 };
  const result = rank([
    {...place,id:1,rating:5,review_count:1},
    {...place,id:2,rating:4.8,review_count:150},
    {...place,id:3,rating:5,review_count:300,sponsored:1}
  ],options);
  assert.deepEqual(result.top.map(item => item.id),[2,1]);
  assert.deepEqual(result.sponsored.map(item => item.id),[3]);
});
test('Nepal opening hours handle midnight and unavailable hours', () => {
  const midnight = new Date('2026-12-08T18:15:00Z');
  assert.equal(openNow({opens:'18:00',closes:'01:00'},midnight),true);
  assert.equal(openNow({opens:'09:00',closes:'18:00'},midnight),false);
  assert.equal(openNow({opens:'',closes:''},midnight),null);
});
test('password hashes preserve spaces and the admin TOTP rejects an incorrect code', () => {
  const password = ' a strong password ';
  const hash = passwordHash(password);
  assert.equal(verifyPassword(password,hash),true);
  assert.equal(verifyPassword(password.trim(),hash),false);
  const secret = newTotpSecret();
  assert.match(secret,/^[A-Z2-7]{32}$/);
  assert.equal(verifyTotp(secret,totp(secret)),true);
  assert.equal(verifyTotp(secret,'abcdef'),false);
});
test('sandbox capacity is atomic and a signed outcome is applied once', () => {
  const first = run("INSERT INTO users (email,name,password) VALUES ('one@example.test','One','unused')").lastInsertRowid;
  const second = run("INSERT INTO users (email,name,password) VALUES ('two@example.test','Two','unused')").lastInsertRowid;
  const slot = get('SELECT * FROM slots ORDER BY id LIMIT 1');
  run('UPDATE slots SET capacity=1 WHERE id=?',slot.id);
  const reservation = createPayment({userId:first,slotId:slot.id},fail);
  assert.deepEqual({...createPayment({userId:first,slotId:slot.id},fail)},reservation);
  assert.throws(() => createPayment({userId:second,slotId:slot.id},fail),{status:409});
  const payment = get('SELECT * FROM payments WHERE id=?',reservation.id);
  assert.deepEqual(simulate(payment,'succeeded',fail),{state:'succeeded'});
  assert.deepEqual(simulate(payment,'failed',fail),{state:'succeeded'});
  assert.equal(get('SELECT state FROM bookings WHERE id=?',payment.booking_id).state,'confirmed');
  assert.equal(get('SELECT count(*) count FROM payment_events WHERE payment_id=?',payment.id).count,1);
  assert.equal(availableSlots(slot.place_id).find(item => item.id === slot.id).remaining,0);
});
test('expired holds release capacity and cannot be confirmed', () => {
  const users = all('SELECT id FROM users ORDER BY id');
  const slot = get('SELECT * FROM slots ORDER BY id LIMIT 1 OFFSET 1');
  run('UPDATE slots SET capacity=1 WHERE id=?',slot.id);
  const first = createPayment({userId:users[0].id,slotId:slot.id},fail);
  const payment = get('SELECT * FROM payments WHERE id=?',first.id);
  run('UPDATE bookings SET expires=0 WHERE id=?',payment.booking_id);
  assert.equal(availableSlots(slot.place_id).find(item => item.id === slot.id).remaining,1);
  assert.deepEqual(simulate(payment,'succeeded',fail),{state:'expired'});
  const replacement = createPayment({userId:users[1].id,slotId:slot.id},fail);
  const next = get('SELECT * FROM payments WHERE id=?',replacement.id);
  assert.deepEqual(simulate(next,'canceled',fail),{state:'canceled'});
  assert.equal(availableSlots(slot.place_id).find(item => item.id === slot.id).remaining,1);
});
test('sandbox payment notifications respect listing and business scopes', () => {
  const createUser = name => run('INSERT INTO users (name,email,password) VALUES (?,?,?)',name,name+'@example.test','unused').lastInsertRowid;
  const [buyer,owner,staff] = ['buyer-scope','owner-scope','staff-scope'].map(createUser);
  const business = run("INSERT INTO businesses (name) VALUES ('Scope test')").lastInsertRowid;
  const place = name => run(`INSERT INTO places (name,category,city,address,lat,lon,state,business_id,bookable)
    VALUES (?,'stay','Kathmandu','Test address',27,85,'published',?,1)`,name,business).lastInsertRowid;
  const first = place('Scope test A');
  const second = place('Scope test B');
  run("INSERT INTO members (business_id,user_id,role) VALUES (?,?,'owner')",business,owner);
  run("INSERT INTO members (business_id,user_id,role,place_id) VALUES (?,?,'staff',?)",business,staff,first);
  for (const id of [first,second]) {
    const slot = run("INSERT INTO slots (place_id,starts,capacity) VALUES (?,'2099-01-01T00:00:00.000Z',1)",id).lastInsertRowid;
    const payment = createPayment({userId:buyer,slotId:slot},fail);
    simulate(get('SELECT * FROM payments WHERE id=?',payment.id),'succeeded',fail);
  }
  const subscription = createPayment({userId:owner,businessId:business,plan:'subscription'},fail);
  simulate(get('SELECT * FROM payments WHERE id=?',subscription.id),'succeeded',fail);
  assert.equal(get('SELECT count(*) AS total FROM notifications WHERE user_id=?',staff).total,1);
  assert.equal(get('SELECT count(*) AS total FROM notifications WHERE user_id=?',owner).total,3);
});
test('sandbox webhook rejects invalid signatures and tolerates verified retries', () => {
  const slot = get('SELECT id FROM slots ORDER BY id LIMIT 1 OFFSET 2');
  const user = get('SELECT id FROM users ORDER BY id LIMIT 1');
  const reference = get('SELECT reference FROM payments WHERE id=?',createPayment({userId:user.id,slotId:slot.id},fail).id).reference;
  const key = 'unit-test-only-signing-key-32-characters';
  process.env.ROAMLY_SANDBOX_KEY = key;
  try {
    assert.throws(() => receiveSandboxWebhook(reference,'succeeded','incorrect',fail),{status:403});
    const signature = createHmac('sha256',key).update(reference + ':failed').digest('hex');
    assert.deepEqual(receiveSandboxWebhook(reference,'failed',signature,fail),{state:'failed'});
    assert.deepEqual(receiveSandboxWebhook(reference,'failed',signature,fail),{state:'failed'});
  } finally {
    delete process.env.ROAMLY_SANDBOX_KEY;
  }
});

test('national catalog covers all districts and seven provinces without fabricated ratings', async () => {
  const { districtAreas, provinces, nepalPicks } = await import('../nepal.js');
  const districts = new Set(districtAreas.map(area => area.district));
  assert.equal(districts.size,77);
  const picks = all("SELECT * FROM places WHERE editorial_rank>0 AND state='published'");
  assert.ok(picks.length >= nepalPicks.length);
  assert.deepEqual([...new Set(picks.map(place => place.province))].sort(),[...provinces].sort());
  assert.ok(picks.every(place => !place.seed_count && !place.seed_rating && !place.opens && !place.closes && !place.bookable));
  const pokhara = get("SELECT lat,lon FROM places WHERE name='Phewa Lake, Lakeside waterfront'");
  const nearby = rank(picks.map(place => ({ ...place,rating:0,review_count:0,recent:0 })),
    { ...pokhara,radius:5,category:'',query:'',open:false,priorCount:20 });
  assert.equal(nearby.top.length,5);
  assert.ok([...nearby.top,...nearby.rest].every(place => place.province === 'Gandaki' && place.km <= 5));
});
test('every district is present on the map and has its own discoverable guide', async () => {
  const { readFileSync } = await import('node:fs');
  const { nepalDistricts, districtAt, nationwidePlaces } = await import('../nepal-map.js');
  const shapes = JSON.parse(readFileSync(new URL('../public/data/nepal-districts.json',import.meta.url)));
  assert.equal(shapes.length,77);
  assert.deepEqual(shapes.map(shape => shape.district).sort(),nepalDistricts.map(area => area.district).sort());
  assert.equal(districtAt(28.209,83.959).district,'Kaski');
  assert.equal(districtAt(26.730,85.925).district,'Dhanusha');
  const places = all("SELECT *,seed_rating rating,seed_count review_count FROM places WHERE state='published'");
  const national = nationwidePlaces(places);
  assert.ok(new Set(national.map(place => place.category)).size >= 10);
  for (const area of nepalDistricts) {
    const list = nationwidePlaces(places,{district:area.district,province:area.province});
    assert.ok(list.some(place => place.district_guide));
    assert.ok(list.some(place => place.osm_source && !place.demo));
    assert.ok(list.every(place => place.district === area.district));
  }
  const cafes = nationwidePlaces(places,{province:'Gandaki',district:'Kaski',category:'cafe'});
  assert.ok(cafes.some(place => place.osm_source));
  assert.ok(cafes.every(place => !place.demo && place.district === 'Kaski' && place.category === 'cafe'));
  const nationalCafes = nationwidePlaces(places,{category:'cafe'}).filter(place => !place.demo);
  assert.ok(nationalCafes.length > 1700);
  assert.ok(new Set(nationalCafes.map(place => place.district)).size >= 50);
  const mapped = national.filter(place => place.osm_source);
  assert.ok(mapped.length > 2000);
  assert.equal(new Set(mapped.map(place => place.category)).size,12);
  const health = national.filter(place => place.category === 'health' && place.osm_source);
  const healthAddresses = JSON.parse(readFileSync(new URL('../public/data/health-addresses.json',import.meta.url),'utf8'));
  assert.ok(health.length > 2800);
  assert.equal(new Set([...health,...healthAddresses].map(place => place.district)).size,77);
  assert.ok(mapped.every(place => !place.review_count && districtAt(place.lat,place.lon)?.district === place.district));
  const nightlife = nationwidePlaces(places,{category:'night'}).filter(place => !place.demo && !place.district_guide);
  assert.ok(nightlife.length > 175);
  assert.equal(new Set(nightlife.filter(place => place.osm_source).map(place => place.osm_source)).size,
    nightlife.filter(place => place.osm_source).length);
  const stays = nationwidePlaces(places,{category:'stay'}).filter(place => !place.demo && !place.district_guide);
  assert.equal(new Set(stays.map(place => place.district)).size,77);
  assert.ok(stays.length > 4500);
  for (const district of ['Terhathum','Rolpa','Salyan']) {
    const stay = stays.find(place => place.district === district && !place.osm_source);
    assert.equal(districtAt(stay.lat,stay.lon)?.district,district);
  }
  const food = nationwidePlaces(places,{category:'food'}).filter(place => !place.demo);
  assert.ok(food.length > 6000);
  assert.equal(new Set(food.map(place => place.district)).size,77);
  for (const name of ['Anita Hotel','Hotel Kusum Palace','Debu Hotel and Restaurant','The Rato Ghar and Restaurant','Bamboo Cottage']) {
    const place = food.find(place => place.name === name);
    assert.equal(districtAt(place.lat,place.lon)?.district,place.district);
  }
  const branches = JSON.parse(readFileSync(new URL('../public/data/bhat-bhateni-branches.json',import.meta.url),'utf8'));
  const shops = JSON.parse(readFileSync(new URL('../public/data/essentials-local.json',import.meta.url),'utf8'));
  const essentials = nationwidePlaces(places,{category:'essentials'}).filter(place => !place.demo);
  assert.ok(essentials.length > 8500);
  assert.equal(new Set([...essentials,...branches,...shops].map(place => place.district)).size,77);
  assert.equal(branches.length,27);
  assert.equal(new Set(branches.map(place => place.source)).size,27);
  assert.ok(branches.every(place => place.address && new URL(place.source).hostname === 'www.bbsm.com.np' &&
    new URL(place.maps).hostname === 'www.google.com'));
});

test('GPS distance stays separate from the requested route', () => {
  const from = { lat:27.712,lon:85.316 };
  const to = { lat:28.209,lon:83.959 };
  assert.equal(distance(from.lat,from.lon,from),0);
  assert.ok(Math.abs(distance(from.lat,from.lon,to)-144) < 2);
  const route = new URL(directionsUrl(to,from,'walking'));
  assert.equal(route.searchParams.get('origin'),'27.712,85.316');
  assert.equal(route.searchParams.get('destination'),'28.209,83.959');
  assert.equal(route.searchParams.get('travelmode'),'walking');
  assert.equal(new URL(directionsUrl(to)).searchParams.has('origin'),false);
});
