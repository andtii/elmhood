// A town tile's lakes as it loads (tileIndex.ts loadTile): only a tile whose water has a level
// (town/lakes.gen.json) asks the light worker for the lake field (the far blocks are there), waits for it at
// most WAIT_MS, and then has its ground lowered (townLakes.ts) before anything reads it; without the field in
// time it is made as today. Its water's polygons and levels go to waterAt (light/state.ts).
import lakesFile from '../../../../../town/lakes.gen.json';
import { tileId } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { cellCorner, lakesOf } from '../light/lightWork.ts';
import { lakeField } from '../light/lightWorker.ts';
import { light, townWater } from '../light/state.ts';
import { lakeGround, type LakeTile } from './townLakes.ts';

const TILES = (lakesFile as { tiles: Record<string, (number | null)[]> }).tiles;
/** The longest a tile waits for its lake field (ms). */
export const WAIT_MS = 1500;

/** Its water areas' levels (null: none), or undefined: no lake with a level in this tile. */
export const tileLevels = (id: string) => TILES[id];

const within = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((done) => setTimeout(() => done(null), ms))]);

/** `t` with its lakes (a copy of its ground), or `t` as it is. `hand`: its hand-made buildings' ids. */
export async function withLakes(t: GenTile, tx: number, ty: number, hand: Set<string> | undefined): Promise<GenTile> {
    const levels = TILES[tileId(tx, ty)];
    if (!levels) return t;
    const started = performance.now();
    // the far blocks' index (its version) comes with the light ground's start
    while (!light.farVersion && performance.now() - started < WAIT_MS) await new Promise((r) => setTimeout(r, 50));
    if (!light.farVersion) return t;
    const c = cellCorner(tx, ty), bx = Math.floor((c.x + 1) / 5000), by = Math.floor(-(c.z + 1) / 5000);
    const url = new URL(`${import.meta.env.BASE_URL}far/f${bx}_${by}.bin?v=${light.farVersion}`, location.href).href;
    const win = await within(lakeField(url, tx, ty).catch(() => null), WAIT_MS - (performance.now() - started));
    if (!win) return t;
    const field = lakesOf(null, null, c.x, c.z, win).at;
    const handFeet = t.buildings.filter((b) => hand?.has(b.id)).map((b) => b.footprint);
    const r = lakeGround(t as unknown as LakeTile, levels, field, handFeet);
    if (!r) return t;
    waters.set(tileId(tx, ty), lakeAreas(t, levels));
    return { ...t, terrain: [{ ...t.terrain[0]!, heights: [...r.heights] }, ...t.terrain.slice(1)] };
}

type Lake = { ring: [number, number][]; holes: [number, number][][]; level: number };
/** The lakes of the tiles that have them, by tile id: their polygons and levels (for waterAt and the drawing). */
const waters = new Map<string, Lake[]>();

/** A tile's water areas that have a level. */
export function lakeAreas(t: GenTile, levels: (number | null)[]): Lake[] {
    return t.areas.filter((a) => a.kind === 'water').map((a, k) => ({ ring: a.ring as [number, number][], holes: (a.holes ?? []) as [number, number][][], level: levels[k] ?? NaN })).filter((l) => !Number.isNaN(l.level));
}
export const lakesOfTile = (id: string) => waters.get(id);

function inRing(ring: [number, number][], x: number, z: number): boolean {
    let c = false;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
        const a = ring[i]!, b = ring[j]!;
        if ((a[1] > z) !== (b[1] > z) && x < ((b[0] - a[0]) * (z - a[1])) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
}
townWater.at = (x, z) => {
    const ls = waters.get(tileId(Math.floor(x / 250), Math.floor(-z / 250)));
    if (!ls) return null;
    for (const l of ls) if (inRing(l.ring, x, z) && !l.holes.some((h) => inRing(h, x, z))) return l.level;
    return null;
};
