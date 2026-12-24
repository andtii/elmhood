// The place to stand at a stop between the towns (stopPlace.ts): its shape on made-up ground, and on the committed
// lines and roads that no strip lies on another road or in a house.
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { tileId, tileOfWorld, type BusTimetable } from '@elmhood/protocol';
import { prepare, type Line } from '@elmhood/buses';
import { withLine } from './line.ts';
import { AHEAD, BEHIND, INNER, OUTER, placeTop, RAMP, room, stopPlace, stopsIn, stopsOut } from './stopPlace.ts';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { sampleGrid } from '../world/terrain.ts';
import type { GenTile } from '@elmhood/town-kit';
import { TREE_ROOM } from '../world/light/roads.ts';

/** A way due north along x = 0, 200 m long. */
const north: Line = { xs: [0, 0], zs: [0, -200], s: [0, 200], len: 200, slow: [0, 200], back: [] };
const pole = { line: north, x: 3.2, z: -100, behind: BEHIND }, flat = () => 100;

describe('a place to stand at a stop between the towns', () => {
    const p = stopPlace(pole, flat)!;
    it('lies to the right of the way, from behind the pole to ahead of it', () => {
        for (const s of p) { expect(s.in[0]).toBeCloseTo(INNER, 9); expect(s.out[0]).toBeCloseTo(OUTER, 9); }
        expect(p[0]!.in[1]).toBeCloseTo(-100 + BEHIND + RAMP, 9);
        expect(p.at(-1)!.in[1]).toBeCloseTo(-100 - AHEAD - RAMP, 9);
    });
    it('is a kerb over the road, level by the pole, with a ramp down at each end', () => {
        expect(placeTop(p, 3.2, -100)).toBeCloseTo(100.19, 6);
        expect(placeTop(p, 2.4, -94)).toBeCloseTo(100.19, 6);       // by the rear door
        expect(placeTop(p, 3, -100 + BEHIND + RAMP - 0.05)!).toBeLessThan(100.05);
        expect(placeTop(p, 3, -100 - AHEAD - RAMP + 0.05)!).toBeLessThan(100.05);
    });
    it('ends where it ends', () => {
        for (const [x, z] of [[1.5, -100], [4.3, -100], [3, -85], [3, -110], [-3, -100]] as const) expect(placeTop(p, x, z), `${x}, ${z}`).toBeNull();
    });
    it('follows a hill, and is never under the verge beside it', () => {
        const hill = (x: number, z: number) => 100 - z * 0.05 + Math.max(0, x - 2) * 0.3;
        const h = stopPlace(pole, hill)!;
        for (let a = -8; a <= 2; a += 0.5) for (const x of [1.8, 3, 4]) expect(placeTop(h, x, -100 - a)! - hill(x, -100 - a), `${x} at ${a}`).toBeGreaterThan(0.02);
    });
    it('lies over ground that folds up under its middle', () => {
        const fold = (x: number, z: number) => 100 + 0.5 * Math.max(0, 1 - Math.abs(x - 2.9) / 2.5) * Math.max(0, 1 - Math.abs(z + 96) / 2.5), h = stopPlace(pole, fold)!;
        for (let a = -BEHIND; a <= AHEAD; a += 0.25) for (let x = INNER + 0.1; x < OUTER; x += 0.2) expect(placeTop(h, x, -100 - a)! - fold(x, -100 - a), `${x.toFixed(1)} at ${a}`).toBeGreaterThan(0);
    });
    it('leans up with a verge that rises, its kerb as high as any', () => {
        const h = stopPlace(pole, (x) => 100 + Math.max(0, x - INNER) * 0.09)!.slice(1, -1);
        for (const c of h) { expect(c.yIn).toBeCloseTo(100.19, 2); expect(c.yOut).toBeCloseTo(100.265, 2); }
        // (up a steep one it doesn't lean more than one can stand on)
        for (const c of stopPlace(pole, (x) => 100 + Math.max(0, x - INNER) * 0.4)!.slice(1, -1)) expect(c.yOut - c.yIn).toBeLessThan(0.2501);
    });
    it('waits for the ground', () => expect(stopPlace(pole, (_x, z) => (z < -100 ? null : 100))).toBeNull());
    it('has no tree standing in it', () => expect(INNER + TREE_ROOM).toBeGreaterThan(OUTER + 0.2));
});

describe('the stops of the lines there are', () => {
    const root = join(import.meta.dirname, '../../../../town'), read = (f: string) => JSON.parse(readFileSync(join(root, f), 'utf8'));
    const roads = readdirSync(join(root, 'far')).filter((f) => /^r-?\d+_-?\d+\.json$/.test(f))
        .flatMap((f) => (read(`far/${f}`).roads as { w: number; p: number[] }[]))
        .map((r) => { const x = r.p.filter((_, i) => !(i % 2)).map((v) => v / 10), z = r.p.filter((_, i) => i % 2).map((v) => v / 10); return { ...r, x0: Math.min(...x), x1: Math.max(...x), z0: Math.min(...z), z1: Math.max(...z) }; });
    /** how far (x, z) is past the edge of the nearest road (negative: on it) */
    const pastEdge = (x: number, z: number) => {
        let best = Infinity;
        // (one whose box is farther off than the best so far isn't nearer)
        for (const r of roads) if (Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1)) - r.w / 2 < best) for (let k = 0; k + 3 < r.p.length; k += 2) {
            const ax = r.p[k]! / 10, az = r.p[k + 1]! / 10, dx = r.p[k + 2]! / 10 - ax, dz = r.p[k + 3]! / 10 - az;
            const u = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
            best = Math.min(best, Math.hypot(ax + u * dx - x, az + u * dz - z) - r.w / 2);
        }
        return best;
    };
    // a line is laid over the timetable of a town it calls in
    const towns = ['buses.json', ...readdirSync(join(root, 'areas')).map((a) => `areas/${a}/buses.json`)].filter((f) => existsSync(join(root, f))).map((f) => read(f) as BusTimetable);
    // (a line that drives out of the kommun has no stops out there)
    for (const f of readdirSync(join(root, 'bus-lines')).filter((l) => (read(`bus-lines/${l}`) as BusTimetable).between?.length)) it(`${f}: every stop has its place, beside the road and on no other`, () => {
        const line = read(`bus-lines/${f}`) as BusTimetable, p = towns.map((t) => prepare(withLine(t, line))).find((q) => q.between.size)!, stops = stopsOut(p);
        expect(stops.length).toBe(p.between.size);
        expect(stops.length).toBeGreaterThan(0);
        for (const s of stops) {
            const name = `${s.key} at ${s.x}, ${s.z}`, place = stopPlace(s, flat)!;
            expect(placeTop(place, s.x, s.z), name).not.toBeNull();           // the pole stands on it
            for (const c of place) for (const u of [0.15, 0.5, 1]) {
                const x = c.in[0] + (c.out[0] - c.in[0]) * u, z = c.in[1] + (c.out[1] - c.in[1]) * u;
                expect(pastEdge(x, z), `${name}, ${c.a} m along, ${u} across`).toBeGreaterThan(-0.15);
            }
        }
    });
    it('and so have a village\'s own stops that lie outside its tiles', () => {
        let n = 0;
        for (const a of readdirSync(join(root, 'areas')).filter((a) => existsSync(join(root, `areas/${a}/buses.json`)))) for (const s of stopsIn(prepare(read(`areas/${a}/buses.json`) as BusTimetable))) {
            const c = tileOfWorld(s.x, s.z);
            if (existsSync(join(root, 'tiles', tileId(c.tx, c.ty)))) continue;
            n++;
            const place = stopPlace(s, flat)!;
            expect(placeTop(place, s.x, s.z), s.key).not.toBeNull();
            for (const c of place) for (const u of [0.15, 0.5, 1]) expect(pastEdge(c.in[0] + (c.out[0] - c.in[0]) * u, c.in[1] + (c.out[1] - c.in[1]) * u), `${s.key} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}, ${c.a} m along, ${u} across`).toBeGreaterThan(-0.15);
        }
        expect(n).toBeGreaterThan(2);
    });
});

describe('the stops in the villages', () => {
    it('have no grass come up through their strips', () => {
        const root = join(import.meta.dirname, '../../../..'), tiles = new Map<string, GenTile | undefined>(), bad: string[] = [];
        const tileAt = (x: number, z: number) => { const c = tileOfWorld(x, z), id = tileId(c.tx, c.ty); if (!tiles.has(id)) tiles.set(id, loadedTile(root, id)?.t); return tiles.get(id); };
        const ground = (x: number, z: number) => { const t = tileAt(x, z); return t ? sampleGrid(t.terrain[0]!, x, z) : null; };
        let strips = 0;
        for (const a of readdirSync(join(root, 'town/areas'))) {
            const f = join(root, 'town/areas', a, 'buses.json');
            if (!existsSync(f)) continue;
            for (const s of stopsIn(prepare(JSON.parse(readFileSync(f, 'utf8')) as BusTimetable))) {
                const p = stopPlace(s, ground), t = tileAt(s.x, s.z);
                if (!p || !t || !room(s, p, t)) continue;
                strips++;
                let up = 0;
                for (let i = 1; i + 2 < p.length; i++) for (let u = 0.05; u < 1; u += 0.1) for (let v = 0.05; v < 1; v += 0.1) {
                    const at = (k: 0 | 1) => { const [c, d] = [p[i]!, p[i + 1]!], q = c.in[k] + (d.in[k] - c.in[k]) * u; return q + (c.out[k] + (d.out[k] - c.out[k]) * u - q) * v; }, x = at(0), z = at(1);
                    up = Math.max(up, ground(x, z)! - (placeTop(p, x, z) ?? Infinity));
                }
                if (up > 0) bad.push(`${a} ${s.key} at ${s.x.toFixed(0)}, ${s.z.toFixed(0)}: ${up.toFixed(2)} m`);
            }
        }
        expect(strips).toBeGreaterThan(5);
        expect(bad).toEqual([]);
    });
});
