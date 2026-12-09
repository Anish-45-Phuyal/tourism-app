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
  const server = spawn(process.execPath,['server.js'],{
    env:{ ...process.env,HOST:'127.0.0.1',PORT:'0',ROAMLY_SECURE_COOKIES:'0' },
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
  async function request(path,status,body,cookie) {
    const headers = {};
    if (cookie) headers.Cookie = cookie;
    if (body !== undefined) headers['Content-Type'] = 'application/json';
    const response = await fetch('http://127.0.0.1:' + port + '/api' + path,{
      method:body === undefined ? 'GET' : 'POST',headers,body:JSON.stringify(body)
    });
    const result = await response.json();
    assert.equal(response.status,status,JSON.stringify(result));
    return { result,cookie:response.headers.get('set-cookie')?.split(';')[0] };
  }
  const email = 'staff@example.test';
  const traveler = (await request('/register',200,{name:'Staff',email,password,role:'admin'})).cookie;
  const account = (await request('/session',200,undefined,traveler)).result.user;
  assert.equal(account.role,'traveler');
  const userPath = '/admin/users/' + account.id;
  const placePath = '/admin/listings/' + place + '/verification';
  const verify = {verified:true,reason:'Checked supporting records'};
  await request(placePath,401,verify);
  await request(placePath,403,verify,traveler);
  await request('/login',401,{email:'owner@example.test',password});
  const owner = (await request('/login',200,{email:'owner@example.test',password,code:totp(secret)})).cookie;
  await request(userPath,403,{role:'moderator',status:'active',reason:verify.reason},owner);
  await request(userPath,200,{role:'moderator',status:'active',reason:verify.reason,code:totp(secret)},owner);
  await request('/admin',401,undefined,traveler);
  const staff = (await request('/login',200,{email,password})).cookie;
  const dashboard = (await request('/admin?q=Test%20Place',200,undefined,staff)).result;
  assert.equal(dashboard.listings[0].id,place);
  assert.deepEqual(dashboard.users,[]);
  await request(userPath + '/verification',403,verify,staff);
  await request(userPath + '/verification',200,{...verify,code:totp(secret)},owner);
  assert.ok((await request('/session',200,undefined,staff)).result.user.verified_at);
  await request(placePath,200,verify,staff);
  assert.ok((await request('/places/' + place,200)).result.verified_at);
  run("UPDATE places SET address='New address' WHERE id=?",place);
  assert.equal((await request('/places/' + place,200)).result.verified_at,null);
});
