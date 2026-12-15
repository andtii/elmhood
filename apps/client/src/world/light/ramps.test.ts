// The bridges over the line with their ramps (banks.ts, roads.ts deckMesh; tools/pipeline/src/far-ramps.ts), on the
// real region: clear over the rails, the deck meeting its roads, the ground under it the track's, the banks meeting
// from cell to cell, never within RAIL_ROOM of a rail, and solid.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { decodeMid, type MidBlock } from '../mid/format.ts';
import { cellCorner, cellHeight, LIGHT, LIGHT_N, lightCell, nearestRail, pngIndices, railsNear, RAIL_ROOM, type LightCell } from './lightWork.ts';
import { ROAD_LIFT, SLAB, type FarRoad, railCrossings } from './roads.ts';
import { windowOf } from '../water/farFiles.ts';

const root = resolve(process.cwd(), '../..');
const line = JSON.parse(readFileSync(resolve(root, 'town/line.gen.json'), 'utf8')) as { edges: { pts: [number, number, number][] }[] };
const blocks = new Map<string, { b: MidBlock; classes: Uint8Array; roads: FarRoad[] }>();
async function block(x: number, z: number) {
    const k = `${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`;
    if (!blocks.has(k)) {
        const b = decodeMid(new Uint8Array(readFileSync(resolve(root, `town/far/f${k}.bin`))));
        const rf = resolve(root, `town/far/r${k}.json`);
        blocks.set(k, { b, classes: (await pngIndices(b.png, (d) => new Uint8Array(inflateSync(d)))).px, roads: existsSync(rf) ? (JSON.parse(readFileSync(rf, 'utf8')) as { roads: FarRoad[] }).roads : [] });
    }
    return blocks.get(k)!;
}
const made = new Map<string, LightCell>();
async function cell(tx: number, ty: number, withRoads = true) {
    const k = `${tx}_${ty}_${withRoads}`;
    if (!made.has(k)) {
        const c = cellCorner(tx, ty), bl = await block(c.x + 1, c.z + 1);
        made.set(k, lightCell(bl.b, bl.classes, tx, ty, railsNear(line.edges, tx, ty), {}, {}, await windowOf(tx, ty), withRoads ? bl.roads : []));
    }
    return made.get(k)!;
}
const cellOf = (x: number, z: number) => ({ tx: Math.floor(x / LIGHT), ty: Math.floor(-z / LIGHT) });
const overs: FarRoad[] = [];
for (const k of ['0_0', '0_1']) {
    const f = resolve(root, `town/far/r${k}.json`);
    if (existsSync(f)) overs.push(...(JSON.parse(readFileSync(f, 'utf8')) as { roads: FarRoad[] }).roads.filter((r) => r.b === 'over'));
}
/** The point s m along `pts`. */
function along(pts: [number, number][], s: number): [number, number] {
    for (let i = 0, d = 0; i + 1 < pts.length; i++) {
        const l = Math.hypot(pts[i + 1]![0] - pts[i]![0], pts[i + 1]![1] - pts[i]![1]);
        if (d + l >= s) { const t = (s - d) / (l || 1); return [pts[i]![0] + (pts[i + 1]![0] - pts[i]![0]) * t, pts[i]![1] + (pts[i + 1]![1] - pts[i]![1]) * t]; }
        d += l;
    }
    return pts[pts.length - 1]!;
}
const line2 = (r: FarRoad) => { const o: [number, number][] = []; for (let i = 0; i + 1 < r.p.length; i += 2) o.push([r.p[i]! / 10, r.p[i + 1]! / 10]); return o; };

describe('bridges over the line with ramps', () => {
    it('there are three, each clear of the rails by 6.5 m under its slab', () => {
        expect(overs.length).toBe(3);
        for (const r of overs) {
            const pts = line2(r), rails = railsNear(line.edges, cellOf(pts[0]![0], pts[0]![1]).tx, cellOf(pts[0]![0], pts[0]![1]).ty, 200);
            const cross = railCrossings(pts, rails);
            expect(cross.length).toBeGreaterThan(0);
            // at each crossing, the rail's top under the slab's underside
            for (const cr of cross) {
                const at = along(pts, cr.s), rl = nearestRail(rails, at[0], at[1], 0.5)!;
                expect(r.y! / 100 - SLAB - rl.y).toBeGreaterThanOrEqual(6.5 - 0.01);
            }
        }
    });

    it('its deck meets the road on its banks within 5 cm, and it is solid', async () => {
        for (const r of overs) {
            const pts = line2(r);
            for (const end of [pts[0]!, pts[pts.length - 1]!]) {
                // the bank's top drawn just off the deck's end, on its road (the deck rests on it)
                const { tx, ty } = cellOf(end[0], end[1]), c = await cell(tx, ty);
                expect(Math.abs(cellHeight(c, end[0], end[1]) + ROAD_LIFT - (r.y! / 100 + ROAD_LIFT))).toBeLessThan(0.05);
            }
            const m = pts[Math.floor(pts.length / 2)]!, mc = cellOf(m[0], m[1]);
            const drawn = await Promise.all([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => cell(mc.tx + a!, mc.ty + b!)));
            expect(drawn.some((c) => (c.roads?.solid?.i.length ?? 0) > 0)).toBe(true);
        }
    }, 300_000);

    it('under its deck the ground is the track\'s, and no bank comes within RAIL_ROOM of a rail', async () => {
        for (const r of overs) {
            const pts = line2(r), { tx, ty } = cellOf(pts[0]![0], pts[0]![1]), rails = railsNear(line.edges, tx, ty, 200);
            for (const cr of railCrossings(pts, rails)) {
                const at = along(pts, cr.s);
                const c = cellOf(at[0], at[1]), cl = await cell(c.tx, c.ty), rl = nearestRail(rails, at[0], at[1], 10)!;
                expect(cellHeight(cl, at[0], at[1])).toBeLessThan(rl.y);
            }
        }
        // every vertex near the rails the same with and without the ramps
        for (const r of overs) {
            const [x, z] = line2(r)[0]!, { tx, ty } = cellOf(x, z);
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
                const w = await cell(tx + a, ty + b), wo = await cell(tx + a, ty + b, false), c = cellCorner(tx + a, ty + b), rails = railsNear(line.edges, tx + a, ty + b);
                for (let j = 0; j < LIGHT_N; j++) for (let i = 0; i < LIGHT_N; i++) {
                    const px = c.x + i * 5, pz = c.z + j * 5;
                    if (nearestRail(rails, px, pz, RAIL_ROOM)) expect(w.heights[j * LIGHT_N + i]).toBe(wo.heights[j * LIGHT_N + i]);
                }
            }
        }
    }, 300_000);

    it('the banks meet from cell to cell: the same heights on a shared edge', async () => {
        for (const r of overs) {
            const [x, z] = line2(r)[0]!, { tx, ty } = cellOf(x, z);
            for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
                // the step between the two cells' edges, with the ramps and without: the banks add none
                const [h1, e1, n1, h0, e0, n0] = await Promise.all([cell(tx + a, ty + b), cell(tx + a + 1, ty + b), cell(tx + a, ty + b + 1),
                    cell(tx + a, ty + b, false), cell(tx + a + 1, ty + b, false), cell(tx + a, ty + b + 1, false)]);
                for (let t = 0; t < LIGHT_N; t++) {
                    const east = (h: LightCell, e: LightCell) => h.heights[t * LIGHT_N + LIGHT_N - 1]! - e.heights[t * LIGHT_N]!;
                    const north = (h: LightCell, n: LightCell) => h.heights[t]! - n.heights[(LIGHT_N - 1) * LIGHT_N + t]!;
                    expect(Math.abs(east(h1, e1) - east(h0, e0))).toBeLessThan(1e-3);
                    expect(Math.abs(north(h1, n1) - north(h0, n0))).toBeLessThan(1e-3);
                }
            }
        }
    }, 300_000);

    it('a bridge over a dip gets a deck from one end\'s ground to the other\'s, solid, on piers', async () => {
        // (no bridge of the region's has one now: one that lies on the ground, taken as if it did)
        const { roads } = await block(2500, -2500), r0 = roads.find((r) => r.b === 'ground' && line2(r).length === 2 && Math.hypot(r.p[2]! - r.p[0]!, r.p[3]! - r.p[1]!) > 150)!;
        const ends = line2(r0), hs: number[] = [];
        for (const e of ends) { const { tx, ty } = cellOf(e[0], e[1]); hs.push(Math.round(cellHeight(await cell(tx, ty, false), e[0], e[1]) * 100)); }
        r0.b = 'dip'; r0.d = [hs[0]!, hs[1]!];
        made.clear();
        const dips: FarRoad[] = [r0];
        for (const r of dips) {
            expect(r.d?.length).toBe(2);
            const pts = line2(r);
            for (const [end, h] of [[pts[0]!, r.d![0]!], [pts[pts.length - 1]!, r.d![1]!]] as const) {
                const { tx, ty } = cellOf(end[0], end[1]), c = await cell(tx, ty);
                expect(Math.abs(cellHeight(c, end[0], end[1]) - h / 100)).toBeLessThan(0.05);
            }
            const m = pts[Math.floor(pts.length / 2)]!, mc = cellOf(m[0], m[1]);
            const drawn = await Promise.all([[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]].map(([a, b]) => cell(mc.tx + a!, mc.ty + b!)));
            expect(drawn.some((c) => (c.roads?.solid?.i.length ?? 0) > 0)).toBe(true);
        }
    }, 300_000);
});

