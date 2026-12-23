// The railway's own bridges on the committed town: what passes under each lies at its own height with room over it,
// the rails lie where they lay, and the decks, masts and roads fit.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { DECK_DEEP, RAIL_BRIDGES, inOpening, tileId, tileOfWorld, underLine } from '@elmhood/protocol';
import { SurfaceBuilder } from '../ground/builder.ts';
import { decodeMid } from '../mid/format.ts';
import { lightCell, pngIndices, railsNear, roadsNear, blockHeight, cellCorner } from '../light/lightWork.ts';
import type { FarRoad } from '../light/roads.ts';
import { sampleGrid } from '../terrain.ts';
import type { Samples } from '../ground/cut.ts';
import { buildRailBridges, decksOf, overBridge, trackFloor } from './bridges.ts';
import type { RailData } from './railData.ts';
import { getCatenary } from './catenary.ts';

const root = resolve(process.cwd(), '../..'), read = (f: string) => JSON.parse(readFileSync(resolve(root, f), 'utf8'));
const tileFile = (id: string) => resolve(root, 'town/tiles', id, 'tile.gen.json');
const line = read('town/line.gen.json') as RailData;
const dio = read('town/areas/dio/rail.gen.json') as RailData;
/** The tracks drawn at a bridge: Diö's, or the line's between the towns. */
const tracks = (b: (typeof RAIL_BRIDGES)[0]): RailData => (decksOf(b, dio).length ? dio : line);
const farFile = (kind: 'f' | 'r', x: number, z: number, ext: string) => resolve(root, `town/far/${kind}${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}.${ext}`);

/** The ground drawn at a place: a town tile's, or the light ground's. */
const grids = new Map<string, Parameters<typeof sampleGrid>[0]>();
async function ground(x: number, z: number): Promise<number> {
    const { tx, ty } = tileOfWorld(x, z), id = tileId(tx, ty);
    if (!grids.has(id)) {
        if (existsSync(tileFile(id))) grids.set(id, JSON.parse(readFileSync(tileFile(id), 'utf8')).terrain[0]);
        else {
            const b = decodeMid(new Uint8Array(readFileSync(farFile('f', x, z, 'bin')))), { px } = await pngIndices(b.png, (d) => new Uint8Array(inflateSync(d)));
            const c = cellCorner(tx, ty), cell = lightCell(b, px, tx, ty, railsNear(line.edges, tx, ty));
            grids.set(id, { origin: [c.x, c.z], step: 5, n: 51, heights: cell.heights } as unknown as Parameters<typeof sampleGrid>[0]);
        }
    }
    return sampleGrid(grids.get(id)!, x, z);
}

/** The top of the rail on each bridge before any of them was opened (m). */
const TOPS: Record<string, number> = { linnevagen: 143.61, 'helge-a': 143.95, 'liatorp-eneryda': 160.5, 'skogsvag-eneryda': 162.8 };

describe('the railway\'s own bridges', () => {
    for (const b of RAIL_BRIDGES) describe(b.name, () => {
        const data = tracks(b), decks = decksOf(b, data);

        it('has its decks, with the rails where they were', () => {
            expect(decks.reduce((n, d) => n + d.tracks, 0)).toBe(2);
            for (const d of decks) expect(Math.abs(d.top(d.o) - TOPS[b.id]!)).toBeLessThan(0.1);
            // every point of the track on the deck within a few centimetres of the straight deck's top
            const ways = new Set(b.ways);
            for (const e of data.edges) if (ways.has(e.way)) for (const [x, y, z] of e.pts) for (const d of decks) {
                if (underLine(b, x, z).d < d.end && Math.hypot(x - d.o[0], z - d.o[1]) < d.half + d.end * 2 && decks.length === 1) expect(Math.abs(d.top([x, z]) - y)).toBeLessThan(0.06);
            }
        });

        it('has what passes under it at its own height, as much room as it needs', async () => {
            // (the 5 m ground's slope up to an abutment begins before its face)
            const way = Math.min(3.25, b.open - 1.5);
            let worst = 0, room = Infinity, wet = true;
            for (const d of decks) for (let q = -way; q <= way; q += 0.5) for (let u = -d.half; u <= d.half; u += 0.2) {
                const p = d.at(q, u), g = await ground(...p), l = underLine(b, ...p);
                if (b.water !== undefined && g > b.water - 0.4) wet = false;
                worst = Math.max(worst, Math.abs(g - l.h));
                room = Math.min(room, d.top(p) - DECK_DEEP - Math.max(g, b.water ?? g));
            }
            if (b.water === undefined) expect(worst).toBeLessThan(0.5); else expect(wet).toBe(true);
            expect(room).toBeGreaterThanOrEqual(b.clear);
        });

        it('meets the ground at its ends, and no mast stands in it', async () => {
            for (const d of decks) for (const s of [-1, 1]) {
                const p = d.at(s * (d.end + 1), 0), out = d.at(s * (d.end + 3), 0);
                expect(Math.abs(await ground(...p) - (d.top(p) - 0.25)), `${p}`).toBeLessThan(0.4);
                // the ballast's foot: on the deck in its trough, beyond it on the ground
                expect(trackFloor(...d.o, d.top(d.o), 0)).toBeGreaterThan(d.top(d.o) - 0.6);
                expect(trackFloor(...out, d.top(out), 7)).toBe(7);
            }
            for (const m of getCatenary(data).masts) for (const d of decks) expect(underLine(b, m.x, m.z).d < d.end && Math.hypot(m.x - d.o[0], m.z - d.o[1]) < 40, `mast at ${m.x}, ${m.z}`).toBe(false);
        });

        it('is drawn once, light, and solid', () => {
            const s = new SurfaceBuilder();
            buildRailBridges(s, data, (x, z) => decks.some((d) => d.o[0] === x && d.o[1] === z));
            const g = s.geometry()!, tris = g.index!.count / 3;
            expect(tris / decks.length).toBeLessThan(450);
            expect(s.trimesh()).not.toBeNull();
        });

        it('has no gravel over the gap between its decks, and a floor under them that lies on the ground', async () => {
            const row = decks[0]!, { tx, ty } = tileOfWorld(...row.o);
            await ground(...row.o);
            const g = grids.get(tileId(tx, ty)) as unknown as Samples, bare = new SurfaceBuilder(), s = new SurfaceBuilder();
            const here = (x: number, z: number) => decks.some((d) => d.o[0] === x && d.o[1] === z);
            buildRailBridges(bare, data, here); buildRailBridges(s, data, here, g);
            if (b.under === 'river') expect(s.triangles).toBe(bare.triangles);
            else {
                expect(s.triangles).toBeGreaterThan(bare.triangles);
                for (let k = bare.pos.length; k < s.pos.length; k += 3) {
                    const [x, y, z] = [s.pos[k]!, s.pos[k + 1]!, s.pos[k + 2]!];
                    expect(y - sampleGrid(g, x, z)).toBeCloseTo(0.045, 2);
                    if (b.under === 'road') expect(underLine(b, x, z).d).toBeGreaterThan(3);
                }
            }
            for (const [i, d] of decks.entries()) {
                expect(overBridge(...d.at(0, d.half + 1), d.top(d.o))).toBe(true);
                expect(overBridge(...d.at(d.end + 4, 0), d.top(d.o))).toBe(false);
                // between two decks a wall stands in the abutments' line, up to the decks
                const e = decks[i + 1];
                if (!e) continue;
                const p = d.at(b.open + 0.02, d.half - 0.08), q = e.at(b.open + 0.02, 0.08 - e.half);
                for (const [x, z] of [p, q]) expect(bare.pos.some((_, k) => k % 3 === 0 && Math.hypot(bare.pos[k]! - x, bare.pos[k + 2]! - z) < 0.01 && bare.pos[k + 1]! > d.top(d.o) - 0.3)).toBe(true);
            }
        });
    });

    it('lets the road between the towns go on under the line', () => {
        const b = RAIL_BRIDGES.find((o) => o.id === 'liatorp-eneryda')!, d = decksOf(b, line)[0]!, [x, z] = d.o, { tx, ty } = tileOfWorld(x, z), c = cellCorner(tx, ty);
        const far = decodeMid(new Uint8Array(readFileSync(farFile('f', x, z, 'bin')))), roads = (JSON.parse(readFileSync(farFile('r', x, z, 'json'), 'utf8')) as { roads: FarRoad[] }).roads;
        const { parts } = roadsNear(roads, c.x, c.z, railsNear(line.edges, tx, ty), (px, pz) => blockHeight(far, px, pz));
        const off = Math.min(...parts.flatMap(({ pts }) => pts.slice(1).map((q, i) => {
            const a = pts[i]!, dx = q[0] - a[0], dz = q[1] - a[1], u = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (dx * dx + dz * dz)));
            return Math.hypot(x - a[0] - dx * u, z - a[1] - dz * u);
        })));
        expect(off).toBeLessThan(2.5);
    });

    it('every one is a way the tracks have, and no level crossing is by one', () => {
        const ways = new Set([...line.edges, ...dio.edges].map((e) => e.way));
        for (const b of RAIL_BRIDGES) for (const w of b.ways) expect(ways.has(w), w).toBe(true);
        for (const c of (read('town/crossings.json') as { crossings: { id: string; x: number; z: number }[] }).crossings) expect(inOpening(c.x, c.z, 20), c.id).toBe(false);
    });
});
