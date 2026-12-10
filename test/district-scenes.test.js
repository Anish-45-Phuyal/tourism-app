import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { districtAreas } from '../nepal.js';

test('every district has a distinct local hero photo with attribution', () => {
  const root = new URL('../public/',import.meta.url);
  const scenes = JSON.parse(readFileSync(new URL('data/district-scenes.json',root),'utf8'));
  assert.deepEqual(Object.keys(scenes).sort(),districtAreas.map(area => area.district).sort());
  assert.equal(new Set(Object.values(scenes).map(scene => scene.image)).size,77);
  for (const [district,scene] of Object.entries(scenes)) {
    assert.ok(scene.landmark && scene.author && scene.license,district);
    assert.equal(new URL(scene.source).hostname,'commons.wikimedia.org',district);
    assert.equal(new URL(scene.licenseUrl).hostname,'creativecommons.org',district);
    assert.match(scene.image,/^\/images\/districts\/[a-z-]+\.webp$/);
    const image = readFileSync(new URL(scene.image.slice(1),root));
    assert.equal(image.toString('ascii',0,4),'RIFF',district);
    assert.equal(image.toString('ascii',8,12),'WEBP',district);
  }
});
