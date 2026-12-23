// A garden's paths and drives come to the street (ways.ts): on made-up plots, and in every tile of the town.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { refineBuildings, type GenBuilding, type GenTile, type XZ } from '@elmhood/town-kit';
import { distToLine } from '../nature/clearings.ts';
import { siteOf } from '../site.ts';
import { clearDoors, doorPath } from './doorPath.ts';
import { planGardens, type Garden, type Strip, type Thing } from './plan.ts';
import { cutLine } from '../nature/gaps.ts';
import { openings, REACH, toStreet, waysOut } from './ways.ts';

const bounds = { minX: 0, maxX: 100, minZ: 0, maxZ: 100 };
type Part = Partial<Pick<GenTile, 'roads' | 'areas' | 'barriers' | 'props' | 'rails'>> & { houses?: XZ[][] };
const site = ({ houses = [], ...o }: Part) => siteOf({ bounds, terrain: [], areas: [], roads: [], rails: [], trees: [], props: [], ...o, buildings: houses.map((footprint, i) => ({ id: `w${i}`, footprint })) } as unknown as GenTile);
const street = (z: number): GenTile['roads'][0] => ({ edge: 'e', kind: 'residential', width: 6, pts: [[0, z], [100, z]] });
const box = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
/** A path from a door at z 50 to the plot's edge at z 60. */
const path: Strip = { a: [50, 50], b: [50, 60], w: 1.2, kind: 'path', v: 0 };
const way = (o: Part, s = path, others: XZ[][] = []) => toStreet(s, site(o), bounds, others);
const ends = (w: ReturnType<typeof way>) => (Array.isArray(w) ? w.at(-1)!.b.map(Math.floor) : w);

describe('a way out of a garden', () => {
    it('goes on to the street\'s edge, however far that is, but not for ever', () => {
        expect(ends(way({ roads: [street(66)] }))).toEqual([50, 63]);
        expect(ends(way({ roads: [street(80)] }))).toEqual([50, 77]);
        expect(way({ roads: [street(60 + REACH + 5)] })).toBeNull();
    });
    it('comes to a car park too', () => expect(ends(way({ areas: [{ id: 'a', kind: 'parking', ring: box(40, 70, 60, 90) }] }))).toEqual([50, 70]));
    it('bends to a street beside it, a drive less than a path', () => {
        const aside: GenTile['roads'][0] = { ...street(0), pts: [[60, 0], [60, 65]] }, w = way({ roads: [aside] }) as Strip[] | null;
        expect(w).toBeNull();   // straight aside is no way on
        const aslant = { ...aside, pts: [[70, 60], [50, 80]] as XZ[] }, houses = [box(45, 68, 51, 70)];
        const bent = way({ roads: [aslant], houses }) as Strip[];
        expect(bent.length).toBe(2);
        expect(bent[1]!.a).toEqual(bent[0]!.b);
    });
    it('goes through no house, neighbour\'s garden, water or railway', () => {
        const roads = [street(80)];
        expect(way({ roads, houses: [box(40, 65, 60, 70)] })).toBeNull();
        expect(way({ roads }, path, [box(40, 65, 60, 70)])).toBeNull();
        expect(way({ roads, areas: [{ id: 'a', kind: 'water', ring: box(40, 65, 60, 70) }] })).toBeNull();
        expect(way({ roads, rails: [{ way: 'r', kind: 'main', pts: [[0, 70], [100, 70]] }] })).toBeNull();
        expect(ends(way({ roads, areas: [{ id: 'a', kind: 'commercial', ring: box(0, 0, 100, 100) }] }))).toEqual([50, 77]);
    });
    it('goes through a hedge on the map, which has an opening there', () => {
        const hedge = { id: 'b', kind: 'hedge', h: 1, pts: [[0, 66], [100, 66]] as XZ[] }, strips = way({ roads: [street(80)], barriers: [hedge] }) as Strip[];
        expect(ends(strips)).toEqual([50, 77]);
        const gaps = openings([{ strips }], [hedge, { ...hedge, kind: 'guard_rail' }]);
        expect(gaps).toEqual([{ x: 50, z: 66, r: 0.85 }]);
        expect(cutLine(hedge.pts, gaps).map((l) => l.map((p) => Math.round(p[0] * 100) / 100))).toEqual([[0, 49.15], [50.85, 100]]);
    });
    it('comes round a lamp right before it', () => {
        const strips = way({ roads: [street(72)], props: [{ id: 'l', kind: 'lamp', p: [50, 64] }] }) as Strip[], [x, z] = strips.at(-1)!.b;
        expect(strips.length).toBe(2);
        expect(z).toBeGreaterThan(68);
        expect(Math.abs(x - 50)).toBeGreaterThan(1);
        expect(Math.abs(x - 50)).toBeLessThan(12);
    });
    it('ends at a guard rail, at a hedge along its way, and at the edge of its tile', () => {
        const roads = [street(80)];
        expect(way({ roads, barriers: [{ id: 'b', kind: 'guard_rail', h: 1, pts: [[0, 66], [100, 66]] }] })).toBe('hedge');
        expect(way({ roads, barriers: [{ id: 'b', kind: 'hedge', h: 1, pts: [[50, 62], [50, 75]] }] })).toBe('hedge');
        expect(ends(way({}, { ...path, a: [50, 85], b: [50, 95] }))).toEqual([50, 100]);
    });
    it('leaves its tile only where the street lies right behind the edge, or when there is no better way', () => {
        const near = { ...path, a: [50, 85], b: [50, 95] } as Strip, past = (z: number, more: GenTile['roads'] = []) => way({ roads: [street(z), ...more] }, near) as Strip[];
        expect(past(104)).toEqual([{ ...near, b: [50, 100] }]);                       // its near side is a metre past
        expect(past(112)).toEqual([{ ...near, b: [50, 100], open: true }]);           // 9 m past: open, so plan.ts looks for another
        // a street aslant in the tile itself is better than one nobody reaches
        const own = past(112, [{ ...street(0), pts: [[62, 91], [54, 99]] }]);
        expect(own.some((s) => s.open)).toBe(false);
        expect(ends(own)![1]).toBeLessThan(100);
    });
    it('comes back into its own tile from a door just past the edge, not from one far out', () => {
        const from = (a: number, b: number) => way({ roads: [street(80)] }, { ...path, a: [50, a], b: [50, b] }) as Strip[];
        expect(from(102.5, 101)).toEqual([{ ...path, a: [50, 102.5], b: [50, expect.closeTo(82.6, 0)] }]);
        expect(from(110, 108)[0]!.open).toBe(true);
    });
    it('a wide drive goes by a lamp on its one side, a narrow one ends', () => {
        const props = [{ id: 'l', kind: 'lamp', p: [50.2, 66] as XZ, a: 0 }], out = (w: number) => {
            const g = { id: 'w', plot: box(30, 40, 70, 60), fences: [], things: [], strips: [{ ...path, kind: 'drive', w }] } as Garden;
            waysOut([g], site({ roads: [street(80)], props } as Part), bounds);
            return g.strips;
        };
        expect(out(2.8)).toEqual([]);
        const [s] = out(5.2);
        expect([s!.w, Math.floor(s!.b[1])]).toEqual([2.3, 77]);
        expect(Math.abs(s!.b[0] - 50.2)).toBeGreaterThan(s!.w / 2 + 0.2);
    });
});

describe('a door with no street to come to', () => {
    /** A house north of its door at z 50, and the ground worn before it: how far (m), 0 when it isn't. */
    const worn = (o: Part, ...gardens: Garden[]) => {
        const b = { id: 'w9', footprint: box(40, 40, 60, 49.7) } as GenBuilding, g: Garden = { id: 'w9', plot: box(35, 35, 65, 60), fences: [], strips: [], things: [], doors: [{ x: 50, z: 50, r: 0.5, nx: 0, nz: 1 }] }, t = { bounds, buildings: [b] } as unknown as GenTile;
        doorPath(b, g, t, site(o), [g, ...gardens]);
        return g.strips.length ? g.strips[0]!.b[1] - 50 : 0;
    };
    const next = (z: number): Garden => ({ id: 'w8', plot: box(35, z, 65, 90), fences: [], strips: [], things: [] });
    it('has the grass worn before it, in a wood too, not on a works\' hard yard nor out into water', () => {
        const on = (kind: string, z = 0) => worn({ areas: [{ id: 'a', kind, ring: box(0, z, 100, 100) }] });
        expect([worn({}), on('forest'), on('industrial')]).toEqual([9, 9, 0]);
        expect(on('water', 56)).toBeLessThanOrEqual(6);
    });
    it('is worn a couple of steps where the neighbour\'s plot begins right before it', () => {
        expect([worn({}, next(50.2)), worn({}, next(57))]).toEqual([2, 6]);
        expect(worn({ houses: [box(40, 51.3, 60, 60)] }, next(50.2))).toBe(0);
    });
    it('has no trampoline right before it, the neighbour\'s either; bushes and what stands to the side stay', () => {
        const thing = (kind: Thing['kind'], x: number, z: number): Thing => ({ kind, x, z, yaw: 0, s: 1, v: 0 }), g: Garden = { ...next(35), doors: [{ x: 50, z: 50, r: 0.5, nx: 0, nz: 1 }] };
        const other = { ...next(50.2), things: [thing('trampoline', 51, 52), thing('trampoline', 58, 52), thing('bush', 50, 51), thing('sandbox', 50, 52)] };
        clearDoors([g, other]);
        expect(other.things.map((x) => `${x.kind} ${x.x}`)).toEqual(['trampoline 58', 'bush 50']);
    });
});

it('in town no path or drive ends in the grass, but at a hedge or its tile\'s edge, or worn out where no street lies ahead', () => {
    const T = resolve(process.cwd(), '../../town/tiles');
    let n = 0, cars = 0, worn = 0;
    const loose: string[] = [];
    for (const id of readdirSync(T)) {
        if (!existsSync(`${T}/${id}/tile.gen.json`)) continue;
        const t = JSON.parse(readFileSync(`${T}/${id}/tile.gen.json`, 'utf8')) as GenTile, s = siteOf(t), b = t.bounds;
        for (const g of planGardens({ ...t, buildings: refineBuildings(t.buildings) }, undefined, s)) {
            for (const q of g.strips) {
                n++;
                if (q.worn) {
                    worn++;
                    const L = Math.hypot(q.b[0] - q.a[0], q.b[1] - q.a[1]), ahead = Array.from({ length: 16 }, (_, k): [number, number] => [q.a[0] + ((q.b[0] - q.a[0]) / L) * (k + 0.5), q.a[1] + ((q.b[1] - q.a[1]) / L) * (k + 0.5)]), end = ahead.findIndex((p) => s.onPaving(...p));
                    if (end >= 0 && !ahead.slice(0, end).some((p) => s.inHouse(...p) || s.onArea(...p) || s.atBarrier(...p, 0.6))) loose.push(`${id} ${g.id}: worn out ${end} m before a street`);
                    continue;
                }
                const [x, z] = q.b, l = Math.hypot(x - q.a[0], z - q.a[1]) || 1, on = g.strips.some((o) => o !== q && (o.a[0] === x && o.a[1] === z || o.kind === 'drive' && distToLine([x, z], [o.a, o.b]) < o.w / 2));   // (or to its drive)
                // (it runs a little way in under what it comes to)
                if (!on && !s.onPaving(x, z) && !s.onPaving(x - (x - q.a[0]) / l * 0.41, z - (z - q.a[1]) / l * 0.41) && !s.atBarrier(x, z, REACH + 1) && Math.min(x - b.minX, b.maxX - x, z - b.minZ, b.maxZ - z) > 0.1) loose.push(`${id} ${x.toFixed(0)},${z.toFixed(0)}`);
            }
            const car = g.things.some((q) => q.kind === 'car');
            if (car) cars++;
            if (car && !g.strips.some((q) => q.kind === 'drive')) loose.push(`${id} ${g.id}: a car without a drive`);
        }
    }
    expect(loose).toEqual([]);
    expect(n).toBeGreaterThan(4500);
    expect(worn / n).toBeLessThan(0.02);
    expect(cars).toBeGreaterThan(700);
}, 60_000);
