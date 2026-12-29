// What the client's own features put on the ground (not a tile's things, which its worker stands on the drawn street, nor what is made by hand,
// which pnpm audit:town looks at), on the ground as it is drawn: the terrain with the pavements and paving over it. Something put on the terrain
// alone (heightAt) where there is paving lies up to 18 cm under it, and something level on a slope has a corner in the air.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tileId, tileOfWorld, type XZ } from '@elmhood/protocol';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import * as adventure from '../adventure/places.ts';
import { twistSpots } from '../adventure/twists.ts';
import { DOG_BATH } from '../swim/dogBath.ts';
import { BATHS } from '../swim/places.ts';
import { signSpot } from '../boat/riding.ts';
import { SPOT } from '../events/place.ts';
import { GAME_SPOTS, entranceAt } from '../games/spots.ts';
import { SIGN as CONCERT } from '../konsert/place.ts';
import { BIKE_HOOPS, LIFT, LIFTS, onLine } from '../paradis/lift.ts';
import { slabPlane, underRack } from '../skateboard/Park.tsx';
import { PARKS, PLACES } from '../skateboard/parks.ts';
import { stance, wheels, FRONT, REAR } from '../bikes/pose.ts';
import { SIGN as MOOSE } from '../wildlife/park.ts';
import { sampleGrid } from './terrain.ts';
import { surfaceTops } from './ground/tops.ts';
import { allPlay } from './playgrounds.ts';
import { workTile } from './tileWork.ts';

const ROOT = resolve(process.cwd(), '../..'), tiles = new Map<string, { terrain: (x: number, z: number) => number; drawn: (x: number, z: number) => number } | null>();
function groundAt(x: number, z: number) {
    const w = tileOfWorld(x, z), id = tileId(w.tx, w.ty);
    let g = tiles.get(id);
    if (g === undefined) {
        const l = loadedTile(ROOT, id);
        if (!l) g = null;
        else {
            const made = workTile({ tile: l.t, streets: l.streets, hand: [...l.hand], shops: [], gardens: true }), grid = l.t.terrain[0]!;
            const tops = [made.surface, made.structures].map((s) => s && { position: s.attributes.position!.array, index: s.index! });
            g = { terrain: (a, b) => sampleGrid(grid, a, b), drawn: (a, b) => surfaceTops([a], [b], grid, tops)[0]! };
        }
        tiles.set(id, g);
    }
    return g;
}

/** One of them: `by`: the file that finds its height; half as wide and deep (m); `deep`: its feet go down so far under it. */
type Stood = { what: string; by: string; x: number; z: number; yaw?: number; w?: number; d?: number; deep?: number };
const put = (what: string, by: string, l: readonly (XZ | { x: number; z: number })[], o: Partial<Stood> = {}): Stood[] => l.map((p, i) => ({ what: `${what} ${i}`, by, ...('x' in p ? { x: p.x, z: p.z } : { x: p[0], z: p[1] }), ...o }));
const STOOD: Stood[] = [
    ...GAME_SPOTS.flatMap((s): Stood[] => { const e = entranceAt(s), by = 'games/Entrances.tsx'; return [{ what: `mark ${s.id}`, by, x: e.x, z: e.z }, { what: `sign ${s.id}`, by, x: e.x + Math.cos(e.yaw) * 2.4, z: e.z - Math.sin(e.yaw) * 2.4, w: 0.15, d: 0.15, deep: 0.5 }]; }),
    ...put('hydrant', 'adventure/World.tsx', adventure.HYDRANTS), ...put('door', 'adventure/World.tsx', adventure.DOORS), ...put('book', 'adventure/World.tsx', adventure.BOOKS),
    ...put('teddy', 'adventure/World.tsx', adventure.TEDDIES), ...put('litter', 'adventure/World.tsx', adventure.LITTER), ...put('somebody', 'adventure/World.tsx', adventure.NPCS), ...put('snag', 'adventure/Snags.tsx', twistSpots().map(([, p]) => p)),
    ...BATHS.filter((b) => b.decks.length).map((b): Stood => { const [x, z] = signSpot(b.decks[0]!); return { what: `boat sign ${b.id}`, by: 'world/timeSign.ts', x, z, yaw: b.decks[0]!.yaw, w: 0.87, d: 0.05, deep: 0.3 }; }),
    ...put('dog bath sign', 'swim/DogBath.tsx', DOG_BATH.signs.map(({ at: [x, z] }) => ({ x, z })), { w: 0.03, d: 0.03, deep: 0.4 }), ...put('dog bath bin', 'swim/DogBath.tsx', [{ x: DOG_BATH.bin.at[0], z: DOG_BATH.bin.at[1] }], { w: 0.03, d: 0.03, deep: 0.4 }),
    { what: 'concert sign', by: 'world/timeSign.ts', ...CONCERT, w: 0.87, d: 0.05, deep: 0.3 },
    { what: 'billboard', by: 'events/Billboard.tsx', ...SPOT }, { what: 'moose sign', by: 'wildlife/MoosePark.tsx', ...MOOSE, w: 0.75, d: 0.05, deep: 0.3 },
    ...LIFTS.flatMap((l): Stood[] => { const s = onLine(l, -4, LIFT.gauge / 2 + 3), h = onLine(l, -2.5, -LIFT.gauge / 2 - 3), by = 'paradis/Linbana.tsx'; return [{ what: 'lift sign', by, x: s.x, z: s.z, yaw: l.yaw, w: 0.75, d: 0.05, deep: 0.3 }, { what: 'lift hut', by, x: h.x, z: h.z, yaw: l.yaw, w: 1.2, d: 1.2, deep: 0.3 }]; }),
    ...put('hoops', 'paradis/Linbana.tsx', BIKE_HOOPS),
    // (a playground's things are the kit's, dug in 0.2 to 0.3; what moves of them hangs at the same height)
    ...allPlay.filter(([k]) => k === 'swings' || k === 'tower').map(([k, x, z, angle], i): Stood => ({ what: `${k} ${i}`, by: 'swings/Swings.tsx', x, z, yaw: -angle, w: 1.3, d: k === 'swings' ? 1 : 0.6, deep: 0.3 })),
];

describe('what the features put on the ground', () => {
    it('stands on what is drawn there: by standOn wherever paving lies over the terrain', () => {
        const wrong: string[] = [], src = new Map<string, boolean>();
        for (const s of STOOD) {
            const g = groundAt(s.x, s.z);
            if (!g) continue;
            const under = g.drawn(s.x, s.z) - g.terrain(s.x, s.z);
            if (!src.has(s.by)) src.set(s.by, /\b(standOn|settled)\(/.test(readFileSync(`${process.cwd()}/src/${s.by}`, 'utf8')));
            if (under > 0.05 && !src.get(s.by)) wrong.push(`${s.what} at ${s.x.toFixed(1)}, ${s.z.toFixed(1)}: ${(under * 100).toFixed(0)} cm under the paving (${s.by})`);
        }
        expect(STOOD.length).toBeGreaterThan(150);
        expect(wrong).toEqual([]);
    }, 120_000);   // (it makes every tile something stands in, for the other tests here too: 17 to 32 s on CI)
    it('has no foot in the air on a slope', () => {
        const wrong: string[] = [];
        for (const s of STOOD) {
            const g = groundAt(s.x, s.z);
            if (!g || !s.w) continue;
            const c = Math.cos(s.yaw ?? 0), n = Math.sin(s.yaw ?? 0), y = g.drawn(s.x, s.z);
            for (const [u, v] of [[-1, -1], [-1, 1], [1, -1], [1, 1]] as const) {
                const x = s.x + c * u * s.w + n * v * s.d!, z = s.z - n * u * s.w + c * v * s.d!, at = groundAt(x, z), air = at ? y - s.deep! - at.drawn(x, z) : 0;
                if (air > 0.03) wrong.push(`${s.what} at ${x.toFixed(1)}, ${z.toFixed(1)}: ${(air * 100).toFixed(0)} cm up`);
            }
        }
        expect(wrong).toEqual([]);
    });
    it('the boards to borrow stand on their pad, their wheels on it, though it lies over the ground', () => {
        const ground = (x: number, z: number) => groundAt(x, z)?.terrain(x, z) ?? null;
        for (const p of PARKS) {
            const plane = slabPlane(p.slab, ground)!, floor = underRack(p, plane, ground);
            for (const b of [...PLACES.values()].filter((q) => q.park === p.id)) {
                const x = b.x - Math.sin(b.yaw) * 0.45, z = b.z - Math.cos(b.yaw) * 0.45, yaw = b.yaw + Math.PI, s = stance((a, _y, c) => floor(a, c), x, 0, z, yaw, { y: 0, pitch: 0 });
                expect(floor(b.x, b.z) - ground(b.x, b.z)!).toBeGreaterThan(p.id === 'bmx-paradisbacken' ? 0.1 : -0.001);
                if (b.kind === 'bmx') for (const [i, at] of [FRONT, REAR].entries()) expect(wheels(s)[i]!).toBeCloseTo(floor(x + Math.sin(yaw) * at, z + Math.cos(yaw) * at), 2);
            }
        }
    });
});
