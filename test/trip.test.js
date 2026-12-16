import assert from 'node:assert/strict';
import { once } from 'node:events';
import { createServer } from 'node:http';
import { test } from 'node:test';
import { buildSuggestion, buildTimeBudgetPlan, estimateLegs, planLegs, pocketTripCard, tripTypes, visitMinutes } from '../public/trip-model.js';
import { routedJourney, routedLegs } from '../trip-routing.js';

test('suggestions use distinct categories and omit guides and demo entries', () => {
  const places = [
    { id:1,category:'visit',district_guide:1 },
    { id:2,category:'visit' },
    { id:3,category:'food',demo:1 },
    { id:4,category:'shops' }
  ];
  const culture = tripTypes[0];
  assert.deepEqual(buildSuggestion(places,culture).map(stop => [stop.id,stop.minutes]),[[2,60],[4,40]]);
  assert.equal(visitMinutes({}),45);
  assert.equal(visitMinutes({minutes:0}),0);
});

test('day suggestions prefer a local cluster over a distant top result', () => {
  const center = {lat:28.209,lon:83.959};
  const places = [
    {id:1,category:'nature',lat:28.53,lon:83.87},
    {id:2,category:'nature',...center},
    {id:3,category:'activities',lat:28.53,lon:83.87},
    {id:4,category:'activities',lat:28.22,lon:83.97}
  ];
  assert.deepEqual(buildSuggestion(places,tripTypes[1],center).map(stop => stop.id),[2,4]);
});

test('time budget includes the trip back, a buffer, and excludes demo stops', () => {
  const center = {lat:27,lon:85};
  const places = [
    {id:1,category:'visit',demo:true,...center},
    {id:2,category:'visit',lat:27.001,lon:85},
    {id:3,category:'food',lat:27.002,lon:85}
  ];
  assert.equal(buildTimeBudgetPlan(places,tripTypes[0],center,'walking',60),null);
  const plan = buildTimeBudgetPlan(places,tripTypes[0],center,'walking',180);
  assert.deepEqual(plan.stops.map(stop => stop.id).sort(),[2,3]);
  assert.equal(plan.reserve,36);
  assert.equal(plan.travel,11);
  assert.equal(plan.total,167);
});

test('preserves itinerary order, estimates by mode, and supports a return leg', () => {
  const origin = {lat:27.710,lon:85.311};
  const stops = [{lat:27.712,lon:85.316},{lat:27.718,lon:85.325}];
  const legs = planLegs(stops,origin,true);
  assert.deepEqual(legs,[{from:origin,to:stops[0]},{from:stops[0],to:stops[1]},{from:stops[1],to:origin}]);
  assert.ok(estimateLegs(legs,'walking')[1].minutes > estimateLegs(legs,'driving')[1].minutes);
  assert.equal(estimateLegs(planLegs(stops,null,true),'bicycling')[0],null);
});

test('pocket card preserves stop order and omits misleading times and stale coordinates', () => {
  const card = pocketTripCard([
    {name:'Patan\nMuseum',city:'Lalitpur',lat:27.673,lon:85.325,minutes:60},
    {name:'Hill lodge',minutes:0},
    {name:'Old café',unavailable:true,lat:27.7,lon:85.3}
  ],['09:00','14:00','15:00'],'Walking',false,25);
  assert.match(card,/Walking · Rough straight-line estimates/);
  assert.match(card,/1\. Patan Museum — Lalitpur\n   Arrive about 09:00\n   Visit: 60 min\n   Coordinates: 27\.67300, 85\.32500/);
  assert.match(card,/2\. Hill lodge\n   Arrive about 14:00\n   Overnight stop/);
  assert.match(card,/3\. Old café\n   No longer listed/);
  assert.doesNotMatch(card,/15:00|27\.70000/);
  assert.match(card,/Return leg: about 25 min/);
});

test('mapped routing returns per-leg metrics and rejects missing or malformed routes', async t => {
  const step = {name:'Main Road',distance:250,duration:60,maneuver:{type:'turn',modifier:'left',location:[85,27.001]}};
  let response = {code:'Ok',routes:[{legs:[{distance:1320,duration:360,steps:[step,null]},{distance:800,duration:121}],
    geometry:{coordinates:[[85,27],[85,27.001],[85.002,27.002]]}}]};
  let path;
  const server = createServer((req,res) => {
    path = req.url;
    res.end(JSON.stringify(response));
  }).listen(0,'127.0.0.1');
  t.after(() => server.close());
  await once(server,'listening');
  const base = 'http://127.0.0.1:' + server.address().port;
  const points = [{lat:27,lon:85},{lat:27.001,lon:85},{lat:27.002,lon:85.002}];
  assert.deepEqual(await routedLegs(base,points),[{km:1.32,minutes:6},{km:0.8,minutes:2}]);
  assert.match(path,/\/route\/v1\/driving\/85\.000000,27\.000000;/);
  const mapped = await routedJourney(base,points,true);
  assert.deepEqual(mapped.path,points);
  assert.deepEqual(mapped.steps,[{lat:27.001,lon:85,type:'turn',modifier:'left',exit:undefined,road:'Main Road',km:0.25,minutes:1}]);
  assert.match(path,/steps=true/);
  assert.match(path,/geometries=geojson/);
  for (const coordinates of [[],[[85,27]],[[85,27],[85,100]]]) {
    response.routes[0].geometry.coordinates = coordinates;
    const fallback = await routedJourney(base,points,true);
    assert.equal(fallback.path,null);
    assert.deepEqual(fallback.legs,mapped.legs);
  }
  const alternate = {
    legs:[{distance:1800,duration:420,steps:[{...step,name:'Alternate Road'}]}],
    geometry:{coordinates:[[85,27],[85.001,27.002],[85.002,27.002]]}
  };
  response.routes = [
    {...response.routes[0],legs:[response.routes[0].legs[0]],geometry:alternate.geometry},
    {...alternate,geometry:{coordinates:[]}},
    alternate
  ];
  const compared = await routedJourney(base,[points[0],points[2]],true,true);
  assert.match(path,/alternatives=2/);
  assert.equal(compared.alternatives.length,1);
  assert.deepEqual(compared.alternatives[0].legs,[{km:1.8,minutes:7}]);
  assert.equal(compared.alternatives[0].steps[0].road,'Alternate Road');
  response.routes = response.routes.slice(0,1);
  assert.deepEqual((await routedJourney(base,[points[0],points[2]],true,true)).alternatives,[]);
  response = {code:'NoRoute'};
  assert.equal(await routedLegs(base,points),null);
});
