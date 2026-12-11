import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { test } from 'node:test';
import { categories } from '../discovery.js';
import { showcaseFor } from '../public/showcase.js';

const photos = JSON.parse(readFileSync(new URL('../public/data/showcase-photos.json',import.meta.url),'utf8'));
const scenes = JSON.parse(readFileSync(new URL('../public/data/district-scenes.json',import.meta.url),'utf8'));

test('every listing category has a local example and licensed showcase photos are available',() => {
  const images = new Set(categories.map(([category]) => {
    const item = showcaseFor({name:'Unpictured listing',category},photos,scenes);
    assert.equal(item.kind,'example');
    assert.ok(existsSync(new URL('../public' + item.image,import.meta.url)));
    return item.image;
  }));
  assert.equal(images.size,categories.length);
  for (const image of Object.values(photos)) {
    assert.ok(image.author && image.license && image.source.startsWith('https://commons.wikimedia.org/'));
    assert.ok(existsSync(new URL('../public' + image.image,import.meta.url)));
  }
});

test('clock towers are matched to the correct district and ATMs use their own example',() => {
  const surkhet = showcaseFor({name:'Ghantaghar',district:'Surkhet',category:'visit'},photos,scenes);
  const kathmandu = showcaseFor({name:'Ghanta Ghar',district:'Kathmandu',category:'visit'},photos,scenes);
  assert.equal(surkhet.image,photos['surkhet-clock'].image);
  assert.equal(kathmandu.image,photos['kathmandu-clock'].image);
  assert.equal(showcaseFor({name:'Ghanta Ghar',district:'Kaski',category:'visit'},photos,scenes).kind,'example');
  assert.equal(showcaseFor({name:'Nepal Bank',type:'atm',category:'banking'},photos,scenes).image,photos.atm.image);
});
