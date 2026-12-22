import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SCENERY_MANIFEST, CLOUD_MANIFEST } from '../src/engine/assets.js';
import { createRoute, LAP, PAGE, HEIGHT } from '../src/engine/route.js';
import { createWeatherEngine } from '../src/engine/weather.js';

test('panorama and clouds ship with their transparent canvas sizes intact', () => {
  function dimensions(src) {
    const data = readFileSync(new URL('../public/' + src, import.meta.url));
    assert.equal(data.toString('ascii',8,16), 'WEBPVP8X');
    assert.ok(data[20] & 16, src + ' requires alpha');
    return [data.readUIntLE(24,3)+1, data.readUIntLE(27,3)+1];
  }
  for (const {src} of SCENERY_MANIFEST) assert.deepEqual(dimensions(src),[PAGE,HEIGHT]);
  for (const src of Object.values(CLOUD_MANIFEST)) assert.deepEqual(dimensions(src),[1600,686]);
});

test('consecutive laps meet on the same bank even after a slow download', () => {
  const route = createRoute();
  const pages = LAP.map(() => true);
  assert.equal(new Set(LAP).size, pages.length);
  pages[LAP[3]] = false;
  for (let n=0; n<3*LAP.length; n++) {
    const tiles = route(n+.9,pages);
    const current = tiles.find(t => t.slot === n);
    if (n !== 3) assert.equal(current.idx, LAP[n % LAP.length]);
    const next = tiles.find(t => t.slot === n+1);
    if (n === 2) pages[LAP[3]] = true;
    assert.equal(route(n+1,pages).find(t => t.slot === n+1), next);
  }
});

test('clouds stay below the raised shutter and fade continuously across weather changes', t => {
  let seed = 243;
  t.mock.method(Math,'random',() => ((seed = Math.imul(1664525,seed)+1013904223 >>> 0) / 2**32));
  const weather = createWeatherEngine(11);
  const keys = Object.keys(CLOUD_MANIFEST);
  let previous = weather.getLayers();
  const seen = new Set();
  for (let i=0; i<8000; i++) {
    weather.update(.02, (11+i*.02)%24);
    const current = weather.getLayers();
    for (const key of keys) {
      const opacity = list => list.find(l=>l.key===key)?.opacity || 0;
      assert.ok(Math.abs(opacity(current)-opacity(previous)) < .04, key);
    }
    for (const layer of current) {
      seen.add(layer.key);
      assert.ok(layer.yFrac > .09 && layer.yFrac + layer.hFrac < .675);
    }
    previous = current;
  }
  assert.equal(seen.size, keys.length);
});
