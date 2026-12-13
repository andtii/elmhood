import { test } from 'node:test';
import assert from 'node:assert/strict';
import { busyAt, freeFor, freightChance, FREIGHT_CLEAR, FREIGHT_GONE, FREIGHT_LEAD, FREIGHT_SPEED, keepPasses, passesAt, settleFreight, yieldFreight, type Busy } from './freight.ts';
import { sampleTrains } from './trainSample.ts';
import type { FreightRun, TrainCall } from './trains.ts';

const MIN = 60000, T = Date.UTC(2026, 5, 10, 9, 0);
const call = (o: Partial<TrainCall>): TrainCall => ({ id: 'x', ident: '1', kind: 'krosatag', product: '', operator: '', from: '', to: '', dir: 'S', track: '1', ...o });

/** A server asked every minute for `hours`, with the timetable as it is then: every freight train there was, and how each was told of. */
function day(start: number, hours: number, busy: (now: number) => Busy[]) {
  let runs: FreightRun[] = [], after = 0;
  const all = new Map<string, { run: FreightRun; seen: number; gone: number }>();
  for (let now = start; now < start + hours * 60 * MIN; now += MIN) {
    runs = settleFreight(runs, busy(now), after, now);
    after = now + FREIGHT_LEAD;
    for (const r of runs) {
      const a = all.get(r.id);
      if (!a) all.set(r.id, { run: r, seen: now, gone: now });
      else { assert.deepEqual(r, a.run, 'a settled train never changes'); a.gone = now; }
    }
  }
  return [...all.values()];
}

test('some run each way, more at night, and each is told of before it can be on the line and until it has left it', () => {
  const got = day(T, 24, () => []);
  const n = got.filter((g) => g.run.dir === 'N').length, s = got.length - n;
  assert.ok(n >= 15 && n <= 42 && s >= 15 && s <= 42, `${n} north, ${s} south`);
  const onLine = (26000 / FREIGHT_SPEED) * 1000;
  for (const g of got) {
    if (g.run.at > T + FREIGHT_LEAD) assert.ok(g.run.at - g.seen > onLine + 2 * MIN, `${g.run.id} told ${(g.run.at - g.seen) / MIN} min ahead`);
    if (g.run.at < T + 23 * 60 * MIN) assert.ok(g.gone - g.run.at > onLine, `${g.run.id} kept ${(g.gone - g.run.at) / MIN} min after`);
    assert.ok(g.run.wagons >= 14 && g.run.wagons <= 22 && ['coil', 'box', 'timber'].includes(g.run.load));
  }
  assert.equal(new Set(got.map((g) => g.run.load)).size, 3);
});

test('never with a real train of its direction on the line anywhere near, whatever the timetable', () => {
  const trains = sampleTrains(T);
  const busy = busyAt(trains);
  const got = day(T, 3, () => busy);
  const reach = 26000;
  for (const { run } of got) for (const c of trains) {
    if (c.dir !== run.dir || c.canceled) continue;
    const a = c.arr ?? c.dep!, d = c.dep ?? c.arr!;
    // the fastest train, all along the line: never nearer than two minutes
    for (let s = -reach; s <= reach; s += 1000) {
      const f = run.at + (s / FREIGHT_SPEED) * 1000, t = (s < 0 ? a : d) + (s / 55) * 1000;
      assert.ok(Math.abs(f - t) > 2 * MIN, `${run.id} and ${c.ident} at ${s} m: ${((f - t) / MIN).toFixed(1)} min`);
    }
  }
});

test('two of one direction keep apart', () => {
  const got = day(T, 48, () => []);
  for (const a of got) for (const b of got) if (a !== b && a.run.dir === b.run.dir) assert.ok(Math.abs(a.run.at - b.run.at) >= 5 * MIN);
});

test('a train that stands on its track keeps it away as long as it stands; one on another track only its own way', () => {
  // ends here at 10.00 on track 2 coming from the south, and goes back south at 11.00
  const busy = busyAt([call({ id: 'a', dir: 'N', track: '2', arr: T }), call({ id: 'b', dir: 'S', track: '2', dep: T + 60 * MIN })]);
  for (const m of [0, 20, 40, 60]) assert.equal(freeFor('N', T + m * MIN, busy), false, `north at ${m}`);
  assert.equal(freeFor('N', T + 60 * MIN + FREIGHT_CLEAR + 1, busy), true);
  assert.equal(freeFor('S', T + 25 * MIN, busy), true, 'south on track 1 while it stands on 2');
  assert.equal(freeFor('S', T + 60 * MIN, busy), false, 'south as it leaves south');
  assert.equal(freeFor('S', T, busyAt([call({ canceled: true, arr: T, dep: T })])), true, 'a cancelled one is nothing');
  assert.equal(freeFor('N', T, [{ dir: '', track: '', from: T, to: T }]), false, 'a direction nobody knows is both');
});

test('a late train counts by when it comes', () => {
  const b = busyAt([call({ arr: T, arrEst: T + 30 * MIN, dep: T + MIN, depEst: T + 31 * MIN })]);
  assert.deepEqual([b[0]!.from, b[0]!.to], [T + 30 * MIN, T + 31 * MIN]);
});

test('a train that does not stop passes between Alvesta and Hässleholm, nearly half way', () => {
  assert.equal(Math.round((passesAt('S', T, T + 98 * MIN, 0) - T) / MIN), 48);
  assert.equal(Math.round((passesAt('N', T, T + 98 * MIN, 5 * MIN) - T) / MIN), 55);
});

test('a server that starts anew settles the same trains while the timetable is the same', () => {
  const kept = day(T, 2, () => []).map((g) => g.run), now = T + 2 * 60 * MIN - MIN;
  const anew = settleFreight([], [], 0, now);
  const then = kept.filter((r) => r.at > now - FREIGHT_GONE && r.at <= now + FREIGHT_LEAD);
  assert.ok(then.length > 0);
  for (const r of then) if (r.at < now + FREIGHT_LEAD - 5 * MIN && r.at > now - FREIGHT_GONE + 5 * MIN) assert.ok(anew.some((a) => a.id === r.id), r.id);
});

test('the seed is steady and spread', () => {
  const xs = Array.from({ length: 2000 }, (_, i) => freightChance(987000 + i));
  assert.equal(freightChance(987654), freightChance(987654));
  assert.ok(xs.every((x) => x >= 0 && x < 1));
  for (let k = 0; k < 10; k++) { const n = xs.filter((x) => Math.floor(x * 10) === k).length; assert.ok(n > 130 && n < 280, `${k}: ${n}`); }
});

test('a settled one gives way to a real train that comes in its way: left out before it is on the line, later where nobody sees it', () => {
  const run = (): FreightRun => ({ id: 'g', dir: 'N', at: T, load: 'box', wagons: 18 });
  const late = busyAt([call({ dir: 'N', track: '2', arr: T - 30 * MIN, arrEst: T - 2 * MIN, dep: T - 29 * MIN, depEst: T - MIN })]);
  const none = busyAt([call({ dir: 'N', track: '2', arr: T - 30 * MIN, dep: T - 29 * MIN })]);
  assert.deepEqual(yieldFreight([run()], none, T - 10 * MIN), [run()], 'nothing in its way');
  assert.deepEqual(yieldFreight([run()], late, T - 19 * MIN), [], 'not on the line yet');
  const at = (s: number) => T + (s / FREIGHT_SPEED) * 1000;
  assert.deepEqual(yieldFreight([run()], late, T - 15 * MIN).map((r) => r.off), [at(-14000)]);
  assert.deepEqual(yieldFreight([run()], late, at(-14000)).map((r) => r.off), [at(-4700)], 'a client has to hear of it first');
  assert.deepEqual(yieldFreight([run()], late, at(-4700)).map((r) => r.off), [at(6900)]);
  assert.deepEqual(yieldFreight([run()], late, at(6900)), [run()], 'nowhere left: it runs on');
  assert.deepEqual(yieldFreight([{ ...run(), dir: 'S' }], busyAt([call({ arr: T, dep: T })]), T - 10 * MIN).map((r) => r.off), [T - (6900 / FREIGHT_SPEED) * 1000], 'the other way round southbound');
  // settled once, whatever comes after; and told of until a little after it is gone
  const r = { ...run(), off: at(-4700) };
  assert.deepEqual(yieldFreight([r], none, T - 4 * MIN), [r]);
  assert.equal(settleFreight([r], [], T + 60 * MIN, at(-4700) + 30000).length, 1);
  assert.equal(settleFreight([r], [], T + 60 * MIN, at(-4700) + 61000).length, 0);
});

test('the ones that pass without stopping are found on the boards north and south of here', () => {
  const on = (id: string, t: number, o: Partial<TrainCall> = {}) => call({ id, track: '3', arr: t - MIN, dep: t, ...o });
  const passes = new Map<string, Busy>();
  const south = on('s', T + 98 * MIN), north = on('s', T, { depAct: T + 6 * MIN });
  keepPasses(passes, [north, on('here', T), on('only', T), on('n', T + 98 * MIN), on('off', T)], [south, on('here', T + 98 * MIN), on('n', T), on('off', T + 98 * MIN, { canceled: true })], [on('here', T + 48 * MIN)], T);
  assert.deepEqual([...passes.keys()].sort(), ['n', 's']);
  const s = passes.get('s')!, n = passes.get('n')!;
  assert.deepEqual([s.dir, s.track, Math.round((s.from - T) / MIN)], ['S', '1', 54], 'six minutes late');
  assert.deepEqual([n.dir, n.track, Math.round((n.from - T) / MIN)], ['N', '2', 50]);
  keepPasses(passes, [], [south], [], T + 60 * MIN);
  assert.equal(passes.size, 2, 'gone from the first board: still known');
  keepPasses(passes, [], [], [], T + 120 * MIN);
  assert.equal(passes.size, 0);
});

test('after a long silence none comes out of nowhere', () => {
  for (let k = 0; k < 40; k++) {
    const now = T + k * 17 * MIN;
    for (const r of settleFreight([], [], now - 50 * MIN, now)) assert.ok(r.at - now >= 26000 / FREIGHT_SPEED * 1000);
  }
});
