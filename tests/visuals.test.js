import test from 'node:test';
import assert from 'node:assert/strict';
import { vergePatches } from '../src/engine/landscape.js';
import { SCENERY_MANIFEST } from '../src/engine/assets.js';

test('the first village has a visible passing clump just after departure', () => {
  for (let seed = 0; seed < 100; seed++) {
    const patches = vergePatches(0, SCENERY_MANIFEST[0], seed);
    assert.ok(patches.length >= 2);
    const first = patches[0];
    assert.ok(first.center > .18 && first.center < .40);
    assert.ok(first.height >= .17);
    assert.ok(patches.some(p => p.center > first.center + .10));
  }
});
