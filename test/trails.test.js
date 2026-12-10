import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { districtAt } from '../nepal-map.js';
import { climbApproaches, featuredPeaks, treks } from '../public/trail-catalog.js';

test('trek stages and mapped peaks support geographic browsing without summit tracks', () => {
  const routes = new Set(treks.map(trek => trek.id));
  assert.equal(routes.size,treks.length);
  for (const trek of treks) {
    assert.ok(trek.stages.length >= 3 && trek.highPoint > 2000);
    assert.ok(new URL(trek.source).hostname.endsWith('ntb.gov.np'));
    for (const [name,lat,lon] of trek.stages) {
      assert.ok(name && Number.isFinite(lat) && Number.isFinite(lon));
      assert.ok(lat > 26 && lat < 31 && lon > 80 && lon < 89, name);
    }
  }
  assert.ok(featuredPeaks.every(peak => !peak.trek || routes.has(peak.trek)));
  assert.equal(new Set(climbApproaches.map(([name]) => name)).size,27);
  const peaks = JSON.parse(readFileSync(new URL('../public/data/nepal-peaks.json',import.meta.url),'utf8'));
  assert.ok(peaks.length > 500);
  assert.ok(peaks.every(([name,district,lat,lon]) => name && districtAt(lat,lon)?.district === district));
});
