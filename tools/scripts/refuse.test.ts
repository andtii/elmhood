// The refuse truck's committed ways (town/refuse/, `pnpm refuse`) in the town as it is now: past the bins that are out, home before the
// afternoon, and through nothing. A house, a garden or a parked car that is moved may come in its way, or a new home be missed: a few are let be,
// so that nobody who mends a garden has to run it. When this fails, or now and then: `pnpm refuse`, and commit what it wrote.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { lineOf, prepare, schedOf, tailFirst } from '../../packages/buses/src/plan.ts';
import { TRUCK, refuseTimetable, type RefuseWay } from '../../packages/protocol/src/refuse.ts';
import { binsIn } from './refuse.ts';
import { HALF, Room } from './refuseRoom.ts';
import { aside } from './refuseWay.ts';

const ROOT = resolve(import.meta.dirname, '../..'), DIR = join(ROOT, 'town/refuse');
const FILES = readdirSync(DIR).filter((f) => f.endsWith('.json')).map((f) => ({ name: f, town: f.replace(/-\d\.json$/, ''), day: Number(f.at(-6)), tt: refuseTimetable(JSON.parse(readFileSync(join(DIR, f), 'utf8')) as RefuseWay, f, '20260105') }));
/** So many places may have come in its way, in all towns; and so large a part of the homes, or two, be missed. */
const COME = 8, MISSED = 0.06;

test('it drives through nothing: no wall, fence or parked car where it backs, nor anywhere else', () => {
    const room = new Room(ROOT), hit: string[] = [], all: string[] = [];
    let backed = 0;
    for (const { name, tt } of FILES) {
        const l = lineOf(tt.shapes[0]!);
        for (let s = 5, last = -99; s < l.len; s += 2) {
            const tail = tailFirst(l, s, TRUCK);
            if (tail) backed += 2;
            const t = room.touched(l, s);
            if (!t.size || s - last < 15) continue;
            last = s;
            (tail ? hit : all).push(`${name} ${Math.round(s)} m: ${[...t.keys()].join(', ')}`);
        }
    }
    assert.ok(backed > 5000, `${backed}`);
    assert.ok(hit.length <= COME, `pnpm refuse: it backs into\n${hit.join('\n')}`);
    assert.ok(all.length <= COME * 2, `pnpm refuse: it drives into\n${all.join('\n')}`);
});

test('past the homes whose bins are out that day, and done by two', () => {
    const towns = new Map<string, ReturnType<typeof binsIn>>();
    for (const { name, town, day, tt } of FILES) {
        const bins = towns.get(town) ?? towns.set(town, binsIn(ROOT, town === 'almhult' ? '' : town)).get(town)!, homes = bins.filter((b) => b.day === day), l = lineOf(tt.shapes[0]!);
        // (the way in 20 m squares: is any of it by the bins?)
        const by = new Map<string, number[]>();
        for (let i = 0; i + 1 < l.xs.length; i++) for (let u = 0, n = Math.max(1, Math.ceil((l.s[i + 1]! - l.s[i]!) / 4)); u < n; u++) { const x = l.xs[i]! + (l.xs[i + 1]! - l.xs[i]!) * u / n, z = l.zs[i]! + (l.zs[i + 1]! - l.zs[i]!) * u / n, k = `${Math.floor(x / 20)},${Math.floor(z / 20)}`; (by.get(k) ?? by.set(k, []).get(k)!).push(x, z); }
        const missed = homes.filter(({ road: [x, z] }) => {
            for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) { const p = by.get(`${Math.floor(x / 20) + a},${Math.floor(z / 20) + c}`) ?? []; for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i]! - x, p[i + 1]! - z) < 14) return false; }
            return true;
        });
        assert.ok(missed.length <= Math.max(6, homes.length * MISSED), `pnpm refuse: ${name} misses ${missed.length} of ${homes.length}: ${missed.slice(0, 5).map((b) => b.id).join(', ')}`);
        const sc = schedOf(prepare(tt), 0);
        assert.ok(sc.to < 14 * 3600, `${name} is done at ${(sc.to / 3600).toFixed(2)}`);
    }
    assert.ok(towns.size >= 10);
});

test('led aside at a place it is there so far off, nowhere else, and folds where it did', () => {
    const way = { pts: [[0, 0], [100, 0], [60, 0], [160, 0]] as [number, number][], back: [100, 140], homes: [{ id: 'a', s: 50 }], missed: [], does: [{ s: 0, what: 'road a' }] };
    const w = aside(way, [{ s: 50, by: [0, 0.4] }]);
    const at = (x: number) => w.pts.find((p) => Math.abs(p[0] - x) < 1.1)!;
    assert.ok(Math.abs(at(50)[1] - 0.4) < 0.02);
    assert.ok(w.pts.every(([x, z]) => z === 0 || Math.abs(x - 50) < 14.1));
    assert.deepEqual(w.pts.slice(-3), [[100, 0], [60, 0], [160, 0]]);
    assert.ok(Math.abs(w.back[1]! - w.back[0]! - 40) < 0.01 && w.back[0]! > 100);
    assert.ok(HALF < 2);
});
