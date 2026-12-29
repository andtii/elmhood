import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BRANCH_LEAD, BRANCH_SPEED, settleBranch, yieldBranch } from './branchFreight.ts';
import { busyAt, FREIGHT_LEAD, settleFreight, type Busy } from './freight.ts';
import { arrives, leaves, runs as goes } from './trains.ts';
import { sampleTrains } from './trainSample.ts';
import { toSwedish } from './events.ts';
import type { FreightRun } from './trains.ts';

const MIN = 60000, T = Date.UTC(2026, 11, 8, 9, 0);

/** A server asked every minute for `hours`: every branch train there was, and the main line's freight trains. */
function days(start: number, hours: number, busy: (now: number) => Busy[]) {
  let main: FreightRun[] = [], runs: FreightRun[] = [], a = 0, b = 0;
  const all = new Map<string, { run: FreightRun; seen: number; gone: number }>(), others = new Map<string, FreightRun>();
  for (let now = start; now < start + hours * 60 * MIN; now += MIN) {
    const q = busy(now);
    main = settleFreight(main, q, a, now); a = now + FREIGHT_LEAD;
    runs = settleBranch(runs, q, main, b, now); b = now + BRANCH_LEAD;
    for (const r of main) others.set(r.id, r);
    for (const r of runs) {
      const had = all.get(r.id);
      if (!had) all.set(r.id, { run: { ...r }, seen: now, gone: now });
      else { assert.deepEqual(r, had.run, 'a settled train never changes'); had.gone = now; }
    }
  }
  return { runs: [...all.values()], main: [...others.values()] };
}
/** The day of the week in Älmhult: 0 Monday … 6 Sunday. */
const dayOf = (t: number) => (Math.floor(toSwedish(t) / 86400000) + 3) % 7;
const week = days(T, 7 * 24, (now) => busyAt(sampleTrains(now)));

test('some 13 on a working day, most of them by day and in the evening, both ways alike', () => {
  const five = week.runs.filter(({ run }) => dayOf(run.at) < 5), per = five.length / 5, night = five.filter(({ run }) => { const h = new Date(toSwedish(run.at)).getUTCHours(); return h >= 22 || h < 5; }).length / 5;
  assert.ok(per > 11 && per < 15, `${per} a day`);
  assert.ok(night > 1 && night < per / 2, `${night} a night`);
  const n = five.filter((g) => g.run.dir === 'N').length;
  assert.ok(Math.abs(n / five.length - 0.5) < 0.12, `${n} of ${five.length} north`);
  for (const { run } of week.runs) assert.ok(run.branch && ['coil', 'box'].includes(run.load) && run.wagons >= 14 && run.wagons <= 20);
});

test('only a few at weekends and in July, by the clock of Älmhult', () => {
  // four weeks each, from midnight in Älmhult, in winter and in summer time
  const four = (start: number) => { const n = [0, 0, 0, 0, 0, 0, 0]; for (const { run } of days(start, 28 * 24, (now) => busyAt(sampleTrains(now))).runs) n[dayOf(run.at)]! += 1 / 4; return n; };
  const winter = four(Date.UTC(2026, 10, 1, 23)), july = four(Date.UTC(2026, 5, 30, 22));
  for (const d of [0, 1, 2, 3, 4]) assert.ok(winter[d]! > 9, `day ${d}: ${winter[d]}`);
  for (const d of [5, 6]) assert.ok(winter[d]! > 0.5 && winter[d]! < 5, `day ${d}: ${winter[d]}`);
  const all = july.reduce((s, x) => s + x, 0) / 7;
  assert.ok(all > 1 && all < 5, `${all} a day in July`);
});

test('each is told of before it can be on the line, and until it has left it', () => {
  for (const g of week.runs) {
    const before = ((g.run.dir === 'S' ? 6900 : 12000) / BRANCH_SPEED) * 1000, after = ((g.run.dir === 'S' ? 12000 : 6900) / BRANCH_SPEED) * 1000;
    if (g.run.at > T + BRANCH_LEAD) assert.ok(g.run.at - g.seen > before + MIN / 2, `${g.run.id} told ${(g.run.at - g.seen) / MIN} min ahead`);
    if (g.run.at < T + 6.9 * 24 * 60 * MIN) assert.ok(g.gone + MIN - g.run.at > after, `${g.run.id} kept ${(g.gone - g.run.at) / MIN} min after`);
  }
});

test('the branch is one track: never two that meet on it, nor one that runs into another', () => {
  const at = (r: FreightRun, t: number) => ((t - r.at) / 1000) * BRANCH_SPEED * (r.dir === 'S' ? 1 : -1);   // m down the branch
  const list = week.runs.map((g) => g.run).sort((a, b) => a.at - b.at);
  for (let i = 0; i + 1 < list.length; i++) for (let t = list[i]!.at - 12 * MIN; t < list[i + 1]!.at + 12 * MIN; t += 10000) {
    const a = at(list[i]!, t), b = at(list[i + 1]!, t);
    if (a > 0 && b > 0 && a < 12000 && b < 12000) assert.ok(Math.abs(a - b) > 500, `${list[i]!.id} and ${list[i + 1]!.id}`);
  }
});

test('a real train never catches one up on the way they share, nor meets one that crosses its track', () => {
  let pairs = 0;
  for (const { run } of week.runs) for (const c of sampleTrains(run.at)) {
    if (!goes(c)) continue;
    const came = arrives(c) || leaves(c), gone = leaves(c) || arrives(c);
    if (c.dir === run.dir) {
      pairs++;
      // the fastest there is, from the platform on (or to it); one that ends or starts here goes no farther
      for (let m = 0; m <= 6900; m += 300) {
        if (run.dir === 'N' ? !leaves(c) : !arrives(c)) continue;
        const own = run.at + (run.dir === 'N' ? 1 : -1) * (m / BRANCH_SPEED) * 1000, real = run.dir === 'N' ? gone + (m / 55) * 1000 : came - (m / 55) * 1000;
        assert.ok(Math.abs(own - real) > MIN, `${run.id} and ${c.ident} ${m} m north: ${((own - real) / MIN).toFixed(1)} min`);
      }
    }
    if (c.dir === run.dir || run.dir === 'N') assert.ok(run.at < came - MIN || run.at > gone + MIN, `${run.id} and ${c.ident} at Älmhult`);
  }
  assert.ok(pairs > 50);
});

test('clear of the main line\'s freight trains: none on the same track, none over it as one comes', () => {
  for (const { run } of week.runs) for (const r of week.main) {
    if (r.dir === run.dir) for (let m = 0; m <= 6900; m += 300) {
      const s = run.dir === 'S' ? -1 : 1;
      assert.ok(Math.abs(run.at + s * (m / BRANCH_SPEED) * 1000 - r.at - s * (m / 25) * 1000) > MIN, `${run.id} and ${r.id}, ${m} m north`);
    } else if (run.dir === 'N') assert.ok(Math.abs(run.at - r.at) >= 2 * MIN, `${run.id} over ${r.id}`);
  }
});

test('gives way to a real train that is late while it is out of sight, and runs on once it is there', () => {
  const now = T, run = (dir: string, inMin: number): FreightRun => ({ id: 'a', dir, at: now + inMin * MIN, load: 'coil', wagons: 16, branch: true });
  const late = (dir: string, inMin: number): Busy => ({ dir, track: dir === 'N' ? '2' : '1', from: now + inMin * MIN, to: now + inMin * MIN });
  assert.equal(yieldBranch([run('S', 10)], [late('S', 11)], now).length, 0);
  assert.equal(yieldBranch([run('S', 5)], [late('S', 6)], now).length, 1);
  assert.equal(yieldBranch([run('S', 10)], [late('N', 10)], now).length, 1);       // on the other track
  assert.equal(yieldBranch([run('N', 13)], [late('S', 13)], now).length, 0);       // it crosses the southbound one
  assert.equal(yieldBranch([run('N', 13)], [late('S', 15)], now).length, 1);
});

test('the Velt server settles the same (server/tests/trains.test.velt compares the same numbers)', () => {
  let n = 0, at = 0, wagons = 0;
  for (let h = 0; h < 48; h++) {
    const now = T + h * 3 * 3600000;
    for (const r of yieldBranch(settleBranch([], busyAt(sampleTrains(now)), [], 0, now), [], now)) { n++; at += (r.at - now) / 1000; wagons += r.wagons; }
  }
  assert.deepEqual([n, at, wagons], [11, 1669, 191]);
});
