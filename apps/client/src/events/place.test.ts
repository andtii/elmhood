// The billboard stands clear of everything on Stortorget: buildings, roads and paths (with room to
// walk past), trees, lamps, benches, fences, and the browser check's runs; and the button shows only
// in front of the screen, facing it.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { SOLIDS, SPOT, canOpen, footprint, toLocal, toWorld, viewpoint, SCREEN_FOOT, SCREEN_NORMAL, type XZ } from './place.ts';
import { pickRuns, type TileLike } from '../../../../tools/scripts/browser-targets.ts';
import { spawnsFor } from '../physics/props/spawn.ts';
import type { GenTile } from '@elmhood/town-kit';
/** Where new players start (state.ts HOME; importing it here would start the game's state). */
const HOME = { x: 74, z: -60 };

type Gen = TileLike & {
    roads: { kind: string; width: number; pts: XZ[] }[];
    areas: { kind: string; ring: XZ[] }[];
    props: { kind: string; p: XZ }[];
};
const tile = JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../../town/tiles/+0_+0/tile.gen.json'), 'utf8')) as Gen;

const segDist = (p: XZ, a: XZ, b: XZ) => {
    const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz;
    const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0;
    return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
};
const inside = (ring: XZ[], [x, z]: XZ) => {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        if ((ring[i][1] > z) !== (ring[j][1] > z) && x < ((ring[j][0] - ring[i][0]) * (z - ring[i][1])) / (ring[j][1] - ring[i][1]) + ring[i][0]) c = !c;
    }
    return c;
};
/** Shortest distance between two closed polygons (0 when they overlap). */
const polyDist = (a: XZ[], b: XZ[]) => {
    if (a.some((p) => inside(b, p)) || b.some((p) => inside(a, p))) return 0;
    let d = Infinity;
    for (const [p, q] of [[a, b], [b, a]]) for (const v of p) for (let i = 0; i < q.length; i++) d = Math.min(d, segDist(v, q[i], q[(i + 1) % q.length]));
    return d;
};
/** Shortest distance from a polyline to a polygon. */
const lineDist = (pts: XZ[], ring: XZ[]) => {
    let d = Infinity;
    for (let i = 0; i + 1 < pts.length; i++) d = Math.min(d, polyDist([pts[i], pts[i + 1], pts[i + 1]], ring));
    return pts.length === 1 ? polyDist([pts[0], pts[0], pts[0]], ring) : d;
};
const xz = (p: number[]): XZ => (p.length === 3 ? [p[0], p[2]] : [p[0], p[1]]);
const feet = SOLIDS.map((b) => footprint(b));

describe('the billboard on Stortorget', () => {
    it('stands clear of buildings, roads, paths, trees, street furniture and fences', () => {
        for (const f of feet) {
            for (const b of tile.buildings) expect(polyDist(f, b.footprint), `building ${b.id}`).toBeGreaterThan(2);
            for (const r of tile.roads) {
                // footpaths: 1 m to walk past beside them; roads: 2 m from the kerb
                const room = r.width / 2 + (r.kind === 'footway' || r.kind === 'path' || r.kind === 'steps' ? 1 : 2);
                expect(lineDist(r.pts.map(xz), f), `${r.kind} road`).toBeGreaterThan(room);
            }
            for (const t of tile.trees) expect(polyDist(f, [[t[0], t[1]], [t[0], t[1]], [t[0], t[1]]]), `tree at ${t[0]}, ${t[1]}`).toBeGreaterThan(2);
            for (const p of tile.props) expect(polyDist(f, [p.p, p.p, p.p]), `${p.kind} at ${p.p}`).toBeGreaterThan(1.5);
            for (const b of tile.barriers ?? []) expect(lineDist(b.pts.map(xz), f), 'fence').toBeGreaterThan(1.5);
            // on the square's paving, not a lawn or a pitch
            for (const a of tile.areas) if (a.kind !== 'residential' && a.kind !== 'paved') expect(polyDist(f, a.ring.map(xz)), `${a.kind} area`).toBeGreaterThan(0.5);
        }
    });

    it('is out of the way of the spawn point and the browser check\'s runs', () => {
        const runs = pickRuns(tile, [HOME.x, HOME.z]);
        for (const f of feet) {
            expect(polyDist(f, [[HOME.x, HOME.z], [HOME.x, HOME.z], [HOME.x, HOME.z]])).toBeGreaterThan(10);
            for (const r of Object.values(runs)) if (r) expect(lineDist([r.from, r.at], f), r.what).toBeGreaterThan(2);
        }
        // loose props (balls, bins, crates, cones) start clear of it, and away from where you stand
        // to read it (on a touch screen the pick-up button takes the prompt's place)
        const v = viewpoint();
        for (const s of spawnsFor(tile as unknown as GenTile)) {
            for (const f of feet) expect(polyDist(f, [[s.x, s.z], [s.x, s.z], [s.x, s.z]]), `${s.kind} at ${s.x}, ${s.z}`).toBeGreaterThan(1.5);
            expect(Math.hypot(s.x - v.x, s.z - v.z)).toBeGreaterThan(4);
        }
    });

    it('has a clear spot in front of the screen to stand and look at it', () => {
        const v = viewpoint();
        for (const f of feet) expect(polyDist(f, [[v.x, v.z], [v.x, v.z], [v.x, v.z]])).toBeGreaterThan(1.5);
        for (const r of tile.roads) expect(lineDist(r.pts.map(xz), [[v.x, v.z], [v.x, v.z], [v.x, v.z]])).toBeGreaterThan(r.width / 2);
        // the screen faces north-east over the square
        expect(SCREEN_NORMAL[1]).toBeLessThan(-0.9);
        expect(SCREEN_NORMAL[0]).toBeGreaterThan(0);
    });

    it('local and world agree', () => {
        for (const [x, z] of [[0, 0], [3, -1], [-5.6, 0.25]] as XZ[]) {
            const [wx, wz] = toWorld(x, z);
            const [lx, lz] = toLocal(wx, wz);
            expect(lx).toBeCloseTo(x, 9); expect(lz).toBeCloseTo(z, 9);
        }
        expect(toWorld(0, 0)).toEqual([SPOT.x, SPOT.z]);
    });

    it('offers the button only in front of the screen, near, facing it', () => {
        const v = viewpoint(5);
        expect(canOpen(v.x, v.z, v.yaw)).toBe(true);
        expect(canOpen(v.x, v.z, v.yaw + 0.9)).toBe(true);             // a little to the side
        expect(canOpen(v.x, v.z, v.yaw + Math.PI)).toBe(false);        // back to the screen
        const far = viewpoint(12);
        expect(canOpen(far.x, far.z, far.yaw)).toBe(false);
        // behind the trailer, looking at it
        const bx = SCREEN_FOOT[0] - SCREEN_NORMAL[0] * 4, bz = SCREEN_FOOT[1] - SCREEN_NORMAL[1] * 4;
        expect(canOpen(bx, bz, v.yaw + Math.PI)).toBe(false);
    });
});
