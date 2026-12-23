import { readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applyLooks, refineBuildings, type GenTile, type HouseLooks } from '@elmhood/town-kit';
import { planGardens } from '../world/gardens/plan.ts';
import { distToLine } from '../world/nature/clearings.ts';
import { expect, test } from 'vitest';
import { APART, binOut, binsOf, boardOf, isFishVan, isHouse, isLibrary, type Bins } from './routine.ts';
import type { TownPlace } from '@elmhood/protocol';
import type { Front } from './fronts.ts';

const LOOKS = import.meta.glob<{ looks: HouseLooks }>('../../../../town/tiles/*/looks.ts', { eager: true });

const house = (id: string, x: number, z: number, kind = 'detached') => ({
    id, kind, area: 100, footprint: [[x - 5, z - 5], [x + 5, z - 5], [x + 5, z + 5], [x - 5, z + 5]], obb: { cx: x, cz: z, angle: 0, len: 10, wid: 10 },
});
const tile = (buildings: unknown[]) => ({ buildings, areas: [], roads: [{ edge: 'a:0', kind: 'residential', width: 6, pts: [[-100, 0], [100, 0]] }] }) as never;

test('a house has its bins by its wall, and out by the road on the house side', () => {
    const [b, ...rest] = binsOf(tile([house('w1', 0, 16), house('w2', 40, 90), house('w3', 60, 16, 'shed')]));
    expect(rest).toEqual([]);                       // too far from the road; not a house
    expect(b.road[1]).toBeGreaterThan(3);
    expect(b.road[1]).toBeLessThan(6);
    expect(b.home[1]).toBeCloseTo(10.4, 1);         // just outside the wall at z = 11
    expect(Math.abs(b.yaw)).toBeCloseTo(Math.PI);   // facing the road, -z
});

test('no bins where they would stand in another house', () => {
    const [b] = binsOf(tile([house('w1', 0, 20), house('w2', 0, 6, 'retail')]));
    for (const [x, z] of [b.home, b.road]) expect(Math.abs(x) > 5 || z < 1 || z > 11).toBe(true);      // beside or behind the shop before it
    expect(binsOf(tile([house('w1', 0, 20), { ...house('w2', 0, 6, 'retail'), footprint: [[-40, 1], [40, 1], [40, 11], [-40, 11]] }]))).toEqual([]);
});

test('bins go out the evening before collection and come in the same afternoon, every other week', () => {
    const b: Bins = { id: 'w1', home: [0, 0], homeYaw: 0, road: [0, 0], yaw: 0, day: 2, week: 0, early: 0.5 };   // Wednesdays
    const out = (bin: 0 | 1) => ['2026-06-09T12', '2026-06-09T21', '2026-06-10T08', '2026-06-10T19', '2026-06-17T08', '2026-06-24T08']
        .map((s) => binOut(b, bin, s.slice(0, 10), Number(s.slice(11))));
    const [x, y] = [out(0), out(1)];
    expect(x[0] || y[0] || x[3] || y[3]).toBe(false);
    expect([x[1] !== y[1], x[2] !== y[2], x[4] !== x[2], x[5] === x[2]]).toEqual([true, true, true, true]);
    // Monday's go out on Sunday evening
    const m = { ...b, day: 0 };
    expect(binOut(m, 0, '2026-06-14', 21) || binOut(m, 1, '2026-06-14', 21)).toBe(true);
    expect(binOut(m, 0, '2026-06-13', 21) || binOut(m, 1, '2026-06-13', 21)).toBe(false);
    // no truck comes on a day off: none are out on Christmas Eve, a Thursday, nor on the evening before, but on the evening of Sunday the 27th they are
    const either = (d: number, date: string, hour: number) => binOut({ ...b, day: d }, 0, date, hour) || binOut({ ...b, day: d }, 1, date, hour);
    expect([either(3, '2026-12-23', 21), either(3, '2026-12-24', 8), either(0, '2026-12-27', 21), either(3, '2026-12-17', 8)]).toEqual([false, false, true, true]);
});

test('a board stands outside while the place is open', () => {
    const p = { id: 'n1', name: 'x', kind: 'restaurant', type: 'restaurant', hours: 'Mo-Su 11:00-21:00', x: 0, z: 0, tile: '+0_+0', door: { x: 0, z: 0, nx: 0, nz: 1 } } as Front;
    expect(boardOf(p, { day: 1, min: 12 * 60 })).toBe('lunch');
    expect(boardOf(p, { day: 1, min: 18 * 60 })).toBe('in');
    expect(boardOf(p, { day: 1, min: 9 * 60 })).toBe(null);
    expect(boardOf({ ...p, kind: 'cafe' }, { day: 6, min: 12 * 60 })).toBe('fika');
});

test('a house-sized building with no address and no tag is a house: the towns of the region have few addresses', () => {
    const b = { ...house('w9', 0, 16, 'yes'), levels: 1, height: 5, roof: { shape: 'gabled', height: 2 } } as never;
    expect(isHouse(b)).toBe(true);
    expect(isHouse({ ...house('w8', 0, 16, 'retail'), levels: 1, height: 5, roof: { shape: 'flat', height: 0 } } as never)).toBe(false);
    expect(binsOf(tile([b])).length).toBe(1);
});

test('the fish van and the library go by what they are, in any town, not by an id', () => {
    const p = (o: Partial<TownPlace>) => ({ id: 'n1', name: 'x', kind: 'shop', type: 'seafood', x: 0, z: 0, tile: '+0_+0', hours: 'Fr 11:30-19:00', ...o }) as TownPlace;
    expect(isFishVan(p({}))).toBe(true);                               // a van: in no building
    expect(isFishVan(p({ b: 'w1' }))).toBe(false);                     // a fishmonger's shop
    expect(isFishVan(p({ type: 'bakery' }))).toBe(false);
    const door = { x: 1, z: 2, nx: 1, nz: 0 };
    expect(isLibrary(p({ kind: 'library' as never, type: 'library', b: 'w2', door }))).toBe(true);
    expect(isLibrary(p({ kind: 'library' as never, type: 'library', b: 'w2' }))).toBe(false);  // no door to stand a return at
});

test('on every tile the bins stand clear of drives, paths, doors and garage doors, at home and by the road, and most houses have some', () => {
    const root = resolve(process.cwd(), '../../town/tiles'), bad: string[] = [];
    let homes = 0, some = 0, before = 0;
    for (const id of readdirSync(root)) {
        const gen = JSON.parse(readFileSync(`${root}/${id}/tile.gen.json`, 'utf8')) as GenTile, looks = LOOKS[`../../../../town/tiles/${id}/looks.ts`]?.looks;
        const t = { ...gen, buildings: refineBuildings(applyLooks(gen.buildings, looks, gen.terrain[0])) }, gardens = planGardens(t), bins = binsOf(t, gardens);
        homes += binsOf(t).length; some += bins.length;
        before += bins.filter((b) => Math.cos(b.homeYaw - b.yaw) > 0.5).length;
        const strips = gardens.flatMap((g) => g.strips), doors = gardens.flatMap((g) => g.doors ?? []);
        for (const b of bins) for (const [at, yaw] of [[b.home, b.homeYaw], [b.road, b.yaw]] as const) for (const s of [-APART, APART]) {
            const p: [number, number] = [at[0] + Math.cos(yaw) * s, at[1] - Math.sin(yaw) * s];
            if (strips.some((q) => distToLine(p, [q.a, q.b]) < q.w / 2 + 0.25)) bad.push(`${id} ${b.id} on a drive or path`);
            if (doors.some((q) => Math.hypot(q.x - p[0], q.z - p[1]) < q.r + 0.25)) bad.push(`${id} ${b.id} before a door`);
            const mail = gardens.find((g) => g.id === b.id)?.things.find((q) => q.kind === 'mailbox');
            if (mail && Math.hypot(mail.x + Math.sin(mail.yaw) * 0.7 - p[0], mail.z + Math.cos(mail.yaw) * 0.7 - p[1]) < 0.5) bad.push(`${id} ${b.id} before its mailbox`);
        }
    }
    expect(bad).toEqual([]);
    expect(some / homes).toBeGreaterThan(0.95);
    // few before the house, where the street sees them
    expect(before / some).toBeLessThan(0.4);
    expect(before / some).toBeGreaterThan(0.1);
}, 60_000);
