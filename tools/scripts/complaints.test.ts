// What a round through the town hears: a cause is told once, with its places, the worst first.
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { causeOf, complaint, tell, type Complaints } from './complaints.ts';

test('the same complaint for another tile, file or number is one cause', () => {
  assert.equal(causeOf('HTTP 404', 'http://127.0.0.1:6580/assets/tile-AbC_12-x.js'), causeOf('HTTP 404', 'http://127.0.0.1:6581/assets/tile-ZZZZ9999.js'));
  assert.equal(causeOf('uncaught', 'no ground at -12.5, 7'), causeOf('uncaught', 'no ground at 3, -99.25'));
  assert.notEqual(causeOf('uncaught', 'x is undefined'), causeOf('console error', 'x is undefined'));
  assert.notEqual(causeOf('uncaught', 'x is undefined'), causeOf('uncaught', 'y is undefined'));
});

test('told once with how often and where (eight places at most), the worst first; what is allowed is not told', () => {
  const all: Complaints = new Map();
  for (let i = 0; i < 12; i++) complaint(all, 'console warning', `slow ${i}`, `tile ${i}`);
  complaint(all, 'console warning', 'slow 3', 'tile 0');
  complaint(all, 'uncaught', 'x is undefined', 'tile 5', 'Error: x\n  at a\n  at b');
  complaint(all, 'console warning', 'GL Driver Message: GPU stall due to ReadPixels', 'tile 1');
  const [first, second, ...rest] = tell(all);
  assert.deepEqual(rest, []);
  assert.equal(first, 'uncaught (1): x is undefined\n    Error: x\n      at a\n      at b\n    at tile 5');
  assert.match(second!, /^console warning \(13\): slow 0\n/);
  assert.equal(second!.match(/ {4}at tile/g)!.length, 8);
});
