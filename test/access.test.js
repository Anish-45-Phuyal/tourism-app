import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { test } from 'node:test';
import { newTotpSecret, passwordHash, totp } from '../auth.js';

test('owner provisions place admin access without exposing user administration', async t => {
  const directory = mkdtempSync(join(tmpdir(),'roamly-access-'));
  process.env.ROAMLY_DB = join(directory,'test.sqlite');
  const { db, run } = await import('../db.js');
  const password = 'test credentials only';
  const secret = newTotpSecret();
  run("INSERT INTO users (email,name,password,role,totp) VALUES (?,?,?,'admin',?)",
    'owner@example.test','Owner',passwordHash(password),secret);
  const place = run("INSERT INTO places (name,category,city,address,lat,lon,state) VALUES ('Test Place','visit','Test City','Test Address',27,83,'published')").lastInsertRowid;
  const publicOrigin = 'https://roamly.example.test';
  const server = spawn(process.execPath,['server.js'],{
    env:{ ...process.env,HOST:'127.0.0.1',PORT:'0',NODE_ENV:'production',
      ROAMLY_ORIGIN:publicOrigin,ROAMLY_SECURE_COOKIES:'0' },
    stdio:['ignore','pipe','inherit']
  });
  const closed = once(server,'close');
  t.after(async () => {
    server.kill();
    await closed;
    db.close();
    rmSync(directory,{recursive:true,force:true});
  });
  const lines = createInterface({input:server.stdout});
  const [line] = await Promise.race([
    once(lines,'line'),
    closed.then(() => { throw new Error('Test server stopped before startup.'); })
  ]);
  const port = line.match(/port (\d+)/)[1];
  const origin = 'http://127.0.0.1:' + port;
  async function request(path,status,body,cookie,method = body === undefined ? 'GET' : 'POST',headers = {}) {
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch(origin + '/api' + path,{
      method,headers,body:JSON.stringify(body)
    });
    const result = await response.json();
    assert.equal(response.status,status,JSON.stringify(result));
    return { result,cookie:response.headers.get('set-cookie')?.split(';')[0],headers:response.headers };
  }
  const email = 'staff@example.test';
  const registration = await request('/register',200,{name:'Staff',email,password,role:'admin'});
  const traveler = registration.cookie;
  assert.match(registration.headers.get('set-cookie'),/^__Host-roamly=[a-f0-9]{64}; Path=\/; HttpOnly; SameSite=Lax; Max-Age=21600; Secure$/);
  assert.equal(registration.headers.get('strict-transport-security'),'max-age=31536000');
  assert.equal(registration.headers.get('x-frame-options'),'DENY');
  assert.equal(registration.headers.get('cache-control'),'no-store');
  await request('/profile',401,undefined,traveler.replace('__Host-roamly=','roamly='));
  const account = (await request('/session',200,undefined,traveler)).result.user;
  assert.equal(account.role,'traveler');
  await request('/profile',401);
  await request('/profile/pan',403,{last4:'0000'},traveler,'PUT',{Origin:'https://example.test','Sec-Fetch-Site':'cross-site'});
  await request('/profile/pan',403,{last4:'0000'},traveler,'PUT',{Origin:'null'});
  await request('/profile/pan',403,{last4:'0000'},traveler,'PUT',{Origin:origin,'Sec-Fetch-Site':'same-origin'});
  await request('/profile/pan',403,{last4:'0000'},traveler,'PUT',{'Sec-Fetch-Site':'same-site'});
  await request('/profile/pan',200,{last4:''},traveler,'PUT',{Origin:publicOrigin,'Sec-Fetch-Site':'same-origin'});
  const oversized = await fetch(origin + '/api/profile',{method:'PUT',
    headers:{Cookie:traveler,'Content-Type':'application/json'},body:JSON.stringify({bio:'x'.repeat(25000)})});
  assert.equal(oversized.status,413);
  assert.equal((await fetch(origin + '/bad%')).status,400);
  await request('/places/' + place + '/review',400,{stars:[4],body:'Test review'},traveler);
  await request('/places/' + place + '/review',400,{stars:true,body:'Test review'},traveler);
  const business = run("INSERT INTO businesses (name) VALUES ('Regression test business')").lastInsertRowid;
  const otherPlace = run("INSERT INTO places (name,category,city,address,lat,lon,state,business_id) VALUES ('Other test place','food','Test City','Test Address',27,83,'published',?)",business).lastInsertRowid;
  const corridor = await request('/trails/corridor',200,{path:[{lat:26.99,lon:83},{lat:27.01,lon:83}],category:'food'});
  assert.ok(corridor.result.places.some(item => item.id === otherPlace && item.km < 0.01));
  const slot = run("INSERT INTO slots (place_id,starts,capacity) VALUES (?,'2099-01-01T00:00:00.000Z',1)",otherPlace).lastInsertRowid;
  const customer = run("INSERT INTO users (email,name,password) VALUES ('customer@example.test','Test customer',?)",passwordHash(password)).lastInsertRowid;
  const booking = run("INSERT INTO bookings (slot_id,user_id,amount,expires,state) VALUES (?,?,0,?,'confirmed')",slot,customer,Date.now()+60000).lastInsertRowid;
  run("UPDATE places SET business_id=? WHERE id=?",business,place);
  run("INSERT INTO members (business_id,user_id,role,place_id) VALUES (?,?,'staff',?)",business,account.id,place);
  await request('/bookings/' + booking + '/status',404,{state:'canceled'},traveler);
  await request('/places/' + otherPlace + '/review',200,{stars:4,body:'A regression-test review'},traveler);
  assert.equal((await request('/profile',200,undefined,traveler)).result.notifications.length,0);
  await request('/profile',200,{ name:'Test Traveler',phone:'+977 9800000000',hometown:'Pokhara',
    bio:'Likes lakes',favoriteCategory:'nature',role:'admin',email:'different@example.test' },traveler,'PUT');
  await request('/profile/pan',400,{last4:'123456789'},traveler,'PUT');
  await request('/profile/pan',200,{last4:'0024'},traveler,'PUT');
  const profile = (await request('/profile',200,undefined,traveler)).result.details;
  assert.equal(profile.panLast4,'0024');
  assert.equal(profile.hometown,'Pokhara');
  assert.equal(profile.email,email);
  assert.equal(profile.role,'traveler');
  const session = (await request('/session',200,undefined,traveler)).result.user;
  assert.equal(session.name,'Test Traveler');
  assert.equal(Object.hasOwn(session,'phone'),false);
  assert.equal(Object.hasOwn(session,'panLast4'),false);
  await request('/profile/pan',200,{last4:''},traveler,'PUT');
  assert.equal((await request('/profile',200,undefined,traveler)).result.details.panLast4,'');
  const userPath = '/admin/users/' + account.id;
  const placePath = '/admin/listings/' + place + '/verification';
  const verify = {verified:true,reason:'Checked supporting records'};
  await request(placePath,401,verify);
  await request(placePath,403,verify,traveler);
  await request('/login',401,{email:'owner@example.test',password});
  await request('/login',401,{email:'owner@example.test',password,code:totp(secret)+'0'});
  const owner = (await request('/login',200,{email:'owner@example.test',password,code:totp(secret)})).cookie;
  const matchingUsers = (await request('/admin?accountQuery=' + account.id + '&accountStatus=active&accountRole=traveler',
    200,undefined,owner)).result.users;
  assert.deepEqual(matchingUsers.map(user => user.id),[account.id]);
  assert.deepEqual((await request('/admin?accountQuery=staff&accountStatus=suspended',200,undefined,owner)).result.users,[]);
  const stale = run("INSERT INTO queue (kind,user_id,target,detail) VALUES ('listing',?,?,?)",account.id,place,'Stale listing review').lastInsertRowid;
  await request('/admin/queue/' + stale,409,{decision:'approved',reason:verify.reason},owner);
  await request('/admin/queue/' + stale,200,{decision:'dismissed',reason:verify.reason},owner);
  await request('/places/' + place,200);
  const claim = run("INSERT INTO queue (kind,user_id,target,detail) VALUES ('claim',?,?,?)",
    customer,otherPlace,JSON.stringify({businessId:business,evidence:'Test claim'})).lastInsertRowid;
  await request('/admin/queue/' + claim,409,{decision:'approved',reason:verify.reason},owner);
  await request(userPath,403,{role:'moderator',status:'active',reason:verify.reason},owner);
  await request(userPath,200,{role:'moderator',status:'active',reason:verify.reason,code:totp(secret)},owner);
  await request('/admin',401,undefined,traveler);
  const staff = (await request('/login',200,{email,password})).cookie;
  const dashboard = (await request('/admin?q=' + place,200,undefined,staff)).result;
  assert.equal(dashboard.listings[0].id,place);
  assert.deepEqual(dashboard.users,[]);
  assert.deepEqual((await request('/admin?accountQuery=owner',200,undefined,staff)).result.users,[]);
  await request(userPath + '/verification',403,verify,staff);
  await request(userPath + '/verification',200,{...verify,code:totp(secret)},owner);
  assert.ok((await request('/session',200,undefined,staff)).result.user.verified_at);
  await request(placePath,200,verify,staff);
  assert.ok((await request('/places/' + place,200)).result.verified_at);
  const adminFilters = await request('/admin?listingVerified=1&listingState=published&accountVerified=1&caseId=' + claim,
    200,undefined,owner);
  assert.ok(adminFilters.result.listings.some(item => item.id === place));
  assert.deepEqual(adminFilters.result.users.map(item => item.id),[account.id]);
  assert.deepEqual(adminFilters.result.queue.map(item => item.id),[claim]);
  assert.ok(adminFilters.result.migrations.includes('013-food-catalog.js'));
  const paymentId = run(`INSERT INTO payments (user_id,kind,amount,state,provider,reference)
    VALUES (?,'promotion',100,'failed','sandbox','test-admin-filter')`,customer).lastInsertRowid;
  const paymentFilter = (await request('/admin?paymentId=' + paymentId + '&paymentKind=promotion&paymentState=failed',
    200,undefined,owner)).result;
  assert.deepEqual(paymentFilter.transactions.map(item => item.id),[paymentId]);
  assert.equal(paymentFilter.failedPayments,1);
  const mismatchedPayment = (await request('/admin?paymentId=' + paymentId + '&paymentState=succeeded',
    200,undefined,owner)).result;
  assert.deepEqual(mismatchedPayment.transactions,[]);
  assert.equal(mismatchedPayment.failedPayments,1);
  const searchedAudit = await request('/admin?auditQuery=Checked%20supporting%20records',200,undefined,owner);
  assert.ok(searchedAudit.result.audit.length > 0);
  assert.ok(searchedAudit.result.audit.every(item => item.reason === 'Checked supporting records'));
  const restricted = await request('/admin?caseId=' + claim + '&auditQuery=Checked',200,undefined,staff);
  assert.deepEqual(restricted.result.audit,[]);
  assert.deepEqual(restricted.result.migrations,[]);
  run("UPDATE places SET address='New address' WHERE id=?",place);
  assert.equal((await request('/places/' + place,200)).result.verified_at,null);
  const logout = await request('/logout',200,{},staff);
  assert.match(logout.headers.get('set-cookie'),/^__Host-roamly=;.*Max-Age=0; Secure$/);
  await request('/profile',401,undefined,staff);
});
