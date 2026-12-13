import { test } from 'node:test';
import assert from 'node:assert/strict';
import { settleLine, LINE_SETTLE, LINE_DEP_WAIT, type LineKept, type TrainCall } from './trains.ts';

const call = (over: Partial<TrainCall> = {}): TrainCall => ({ id: 'k:1', ident: '8927', kind: 'krosatag', product: 'Krösatåg', operator: '', from: 'Växjö', to: 'Hässleholm C', dir: 'S', track: '1', arr: 1_000_000_000, dep: 1_000_060_000, ...over });

test('the line\'s times follow Älmhult\'s until they settle, and then stay', () => {
  const kept = new Map<string, LineKept>();
  const A = 1_000_000_000;
  // long before: what they are now
  let c = call({ arrEst: A + 60000 });
  settleLine([c], kept, A - LINE_SETTLE - 600000);
  assert.equal(c.lineArr, A + 60000);
  // settled LINE_SETTLE before (by the time it is then)
  c = call({ arrEst: A + 120000 });
  settleLine([c], kept, A + 120000 - LINE_SETTLE + 1000);
  assert.equal(c.lineArr, A + 120000);
  // and after that Älmhult's times may change, the line's don't: GPS, a new estimate
  c = call({ arrEst: A + 240000, arrGps: A + 250000 });
  settleLine([c], kept, A - 300000);
  assert.equal(c.lineArr, A + 120000);
  // the departure settles once it has left: not at its estimate, but on its actual time ...
  c = call({ depEst: A + 300000 });
  settleLine([c], kept, A + 300001);
  assert.equal(c.lineDep, A + 300000);
  c = call({ depEst: A + 300000, depAct: A + 330000 });
  settleLine([c], kept, A + 340000);
  assert.equal(c.lineDep, A + 330000);
  c = call({ depEst: A + 300000, depAct: A + 330000 });
  settleLine([c], kept, A + 900000);
  assert.equal(c.lineDep, A + 330000);
  // ... or a while after the estimate when none comes
  const k2 = new Map<string, LineKept>();
  const e = call({ id: 'k:2', depEst: A + 300000 });
  settleLine([e], k2, A + 300000 + LINE_DEP_WAIT);
  const f = call({ id: 'k:2', depEst: A + 600000 });
  settleLine([f], k2, A + 600000);
  assert.equal(f.lineDep, A + 300000);
  // a run gone for an hour is forgotten
  settleLine([], kept, A + 4 * 3600000);
  assert.equal(kept.size, 0);
});

test('a passing train settles on its passing time, its GPS included', () => {
  const kept = new Map<string, LineKept>(), A = 2_000_000_000;
  const c = call({ id: 'x:1', pass: true, arr: A, dep: A, arrGps: A + 5000, speed: 50 });
  settleLine([c], kept, A + 5000 - LINE_SETTLE);
  assert.equal(c.lineArr, A + 5000);
  assert.equal(c.lineDep, A + 5000);
  assert.equal(c.lineSpeed, 50);
  const d = call({ id: 'x:1', pass: true, arr: A, dep: A, arrGps: A + 9000, speed: 45 });
  settleLine([d], kept, A - 60000);
  assert.equal(d.lineArr, A + 5000);
  assert.equal(d.lineDep, A + 5000);
  assert.equal(d.lineSpeed, 50, 'its speed is settled with its time');
});
