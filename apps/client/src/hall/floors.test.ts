// Heights a tile writes down by hand against the ground it stands on now: when a tile's ground is built anew and a
// landmark, a hall's floor, bangolfen's door or a table outdoors keeps its old height, it floats or sinks.
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { BOARDS } from '../games/boards.ts';
import { coursesByTile } from '../minigolf/places.ts';
import type { Landmark } from '../world/landmark.ts';
import { sampleGrid } from '../world/terrain.ts';
import { hallsByTile } from './found.ts';
import { inHall, wayOut } from './geom.ts';

/** How far off a written height may be (m). */
const OFF = 0.3;
/** Halls whose floor isn't level with the ground outside their door: how far above it (m), up steps or a ramp. */
const ABOVE: Record<string, number> = { kommunhuset: 0.95, historiken: 0.8, vanthallen: 1, 'dio-ishall': 0.4 };
/** Halls under another one: their way out is its floor, not the ground. */
const UNDER = new Set(['two-guys-kallaren']);

const TILES = resolve(process.cwd(), '../../town/tiles'), read = new Map<string, GenTile | null>();
const tile = (id: string) => {
    if (!read.has(id)) { const f = `${TILES}/${id}/tile.gen.json`; read.set(id, existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as GenTile : null); }
    return read.get(id)!;
};
const ground = (x: number, z: number) => sampleGrid(tile(tileId(tileOfWorld(x, z).tx, tileOfWorld(x, z).ty))!.terrain[0]!, x, z);
const marks = import.meta.glob<Landmark>('../../../../town/tiles/*/landmark.ts', { import: 'landmark', eager: true });

/** What is farther than OFF from where it should be. */
const wrong = (l: { name: string; y: number; at: number }[]) => l.filter((q) => Math.abs(q.y - q.at) > OFF).map((q) => `${q.name}: at ${q.y.toFixed(2)}, should be about ${q.at.toFixed(2)}`);

describe('heights written by hand', () => {
    it('landmarks stand on their ground', () => {
        const l = Object.entries(marks).map(([p, m]) => ({ name: p.split('/').at(-2)!, y: m.y, at: ground(m.x, m.z) }));
        expect(l.length).toBeGreaterThan(0);
        expect(wrong(l)).toEqual([]);
    });

    it('a hall\'s floor is where one comes in from the ground outside', () => {
        const l = [...hallsByTile].flatMap(([id, halls]) => halls(tile(id)!).flatMap((h) => {
            const o = wayOut(h);
            return o && !UNDER.has(h.id) ? [{ name: `${id} ${h.id}`, y: h.floorY, at: ground(o.x, o.z) + (ABOVE[h.id] ?? 0) }] : [];
        }));
        expect(l.length).toBeGreaterThan(5);
        expect(wrong(l)).toEqual([]);
    });

    it('bangolfen\'s door is on the ground, its course under it', () => {
        const courses = [...coursesByTile].map(([id, f]) => ({ id, c: f(tile(id)!)! })).filter((q) => q.c?.entrance);
        expect(courses.length).toBeGreaterThan(0);
        expect(wrong(courses.map(({ id, c }) => ({ name: `${id} ${c.id}`, y: c.entrance!.y, at: ground(c.passages[0]!.x, c.passages[0]!.z) })))).toEqual([]);
        for (const { c } of courses) for (const h of c.holes) expect(ground(h.x, h.z) - c.room!.ceilingY, `hole ${h.n}`).toBeGreaterThan(OFF);
    });

    it('an indoor court lies on its hall\'s floor', () => {
        const floors = [...hallsByTile].flatMap(([id, halls]) => halls(tile(id)!));
        const l = BOARDS.filter((b) => b.court?.indoor && b.court.y !== undefined).map((b) => ({ name: b.id, y: b.court!.y!, at: floors.find((h) => inHall(h, b.court!.x, h.floorY + 1, b.court!.z))?.floorY ?? NaN }));
        expect(l.length).toBeGreaterThan(0);
        expect(l.filter((q) => !(Math.abs(q.y - q.at) <= OFF))).toEqual([]);
    });

    it('a table that names no hall stands on the ground', () => {
        const l = BOARDS.filter((b) => b.table && !b.table.hall && b.table.y !== undefined).map((b) => ({ name: b.id, y: b.table!.y!, at: ground(b.table!.x, b.table!.z) }));
        expect(l.length).toBeGreaterThan(0);
        expect(wrong(l)).toEqual([]);
    });
});
