import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GO_AFTER, GO_TOLD, settleGo, type GoKept } from './trainGo.ts';
import { leaves, settleLine, type LineKept, type TrainCall } from './trains.ts';

const A = 1_000_000_000, MIN = 60_000;
const call = (over: Partial<TrainCall> = {}): TrainCall => ({ id: 'o:1', ident: '1033', kind: 'oresund', product: 'Öresundståg', operator: '', from: 'Växjö', to: 'Malmö C', dir: 'S', track: '1', arr: A - 2 * MIN, dep: A, ...over });
/** The server at `now`, with these trains as Trafikverket has them then. */
const server = () => {
  const kept = new Map<string, GoKept>();
  const ask = (now: number, ...l: Partial<TrainCall>[]) => { const calls = l.map(call); settleGo(calls, kept, now); return calls.map((c) => c.go); };
  return { kept, ask };
};
const GO = A + GO_AFTER;

test('it leaves half a minute past its time, or a minute and a half after a late arrival', () => {
  const s = server();
  assert.deepEqual(s.ask(A - 10 * MIN, {}), [GO]);
  assert.deepEqual(s.ask(A - 9 * MIN, { depEst: A + 5 * MIN }), [GO + 5 * MIN]);
  assert.deepEqual(s.ask(A - 8 * MIN, { arrEst: A + 7 * MIN, depEst: A + 5 * MIN }), [A + 8 * MIN + GO_AFTER]);
  assert.deepEqual(s.ask(A - 7 * MIN, {}), [GO], 'and back, while there is time');
});

test('told in time it stands, whatever is reported before or after it has left', () => {
  const s = server();
  s.ask(A - 10 * MIN, {});
  const told = GO - GO_TOLD;
  assert.deepEqual(s.ask(told, {}), [GO]);
  assert.deepEqual(s.ask(told + 1000, { depEst: A + 3 * MIN }), [GO], 'a new estimate between go being told and go passing');
  assert.deepEqual(s.ask(GO - 10_000, { depAct: A }), [GO], 'the real one has left before ours');
  assert.deepEqual(s.ask(GO + 1000, { depAct: A }), [GO]);
  assert.deepEqual(s.ask(GO + 2 * MIN, { arrAct: A - 2 * MIN, depAct: A + 2 * MIN }), [GO], 'the report that made it jump back');
  assert.deepEqual(s.ask(GO + 3 * MIN, { arrAct: A + 3 * MIN }), [GO], 'nor an arrival reported late');
});

test('a go that moves is never sooner than every page can have heard', () => {
  const s = server();
  s.ask(A - 5 * MIN, { depEst: A + 10 * MIN });
  // reported gone, long before the last estimate
  const now = A + MIN;
  assert.deepEqual(s.ask(now, { depEst: A + 10 * MIN, depAct: A }), [now + GO_TOLD]);
  assert.deepEqual(s.ask(now + 10_000, { depEst: A + 10 * MIN, depAct: A }), [now + GO_TOLD], 'and then that stands');
});

test('a train that hasn\'t come when it should leave gets a new go', () => {
  const s = server();
  s.ask(A - 5 * MIN, {});
  const now = GO - 60_000;
  assert.deepEqual(s.ask(now, { arrEst: A + 4 * MIN }), [A + 5 * MIN + GO_AFTER]);
});

test('cancelled: gone from the board before go is told, after that it leaves as told', () => {
  const s = server();
  s.ask(A - 10 * MIN, {});
  assert.deepEqual(s.ask(A - 9 * MIN, { canceled: true }), [undefined]);
  assert.deepEqual(s.ask(A - 8 * MIN, {}), [GO], 'it runs after all');
  assert.deepEqual(s.ask(GO - GO_TOLD + 1, { canceled: true }), [GO]);
  assert.deepEqual(s.ask(GO + MIN, { canceled: true }), [GO]);
  assert.deepEqual(server().ask(A - MIN, { canceled: true }), [undefined], 'never heard of but as cancelled');
});

test('it is gone before the next train on its track, but not before its own time', () => {
  const next = (arr: number, over: Partial<TrainCall> = {}) => ({ id: 'n:2', arr, dep: arr + 2 * MIN, ...over });
  const go = (o: Partial<TrainCall>) => server().ask(A - 10 * MIN, {}, o)[0];
  assert.equal(go(next(A + 10 * MIN)), GO);
  assert.equal(go(next(A + 2 * MIN + 10_000)), A + 10_000);
  assert.equal(go(next(A + MIN)), A);
  assert.equal(go(next(A + MIN, { track: '3' })), GO);
  assert.equal(go(next(A + MIN, { canceled: true })), GO);
  assert.equal(go({ ...next(A + 2 * MIN), track: '', pass: true }), A, 'one that runs through on the main track');
});

test('one that ends here or runs through has none; a run gone for an hour is forgotten', () => {
  const s = server();
  assert.deepEqual(s.ask(A - MIN, { dep: undefined }, { id: 'p', pass: true }), [undefined, undefined]);
  s.ask(A, {});
  assert.equal(s.kept.size, 1);
  s.ask(A + 2 * 60 * MIN);
  assert.equal(s.kept.size, 0);
});

test('the line after Älmhult goes by go too, and stands from then', () => {
  const kept = new Map<string, LineKept>(), c = call({ go: GO, depAct: A });
  settleLine([c], kept, GO - 1000);
  assert.equal(c.lineDep, GO);
  assert.equal(leaves(c), GO);
  settleLine([c], kept, GO);
  assert.equal([...kept.values()][0]!.dep, GO);
});
