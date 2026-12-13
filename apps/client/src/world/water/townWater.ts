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

const within = <T>(p: Promise<T>, ms: number) => Promise.race([p, new Promise<null>((done) => setTimeout(() => done(null), Math.max(0, ms)))]);
const sleep = (ms: number) => new Promise((done) => setTimeout(done, ms));

/** Told a tile's id when its lake field came after the tile was made without it (TileStreamer.tsx makes it anew). */
export const lateLakes = { fn: null as ((id: string) => void) | null };
/** How long a field is waited for after its tile was made without it (ms), and the waits between asking again. */
export const LATE_MS = 60_000;
const AGAIN_MS = [2000, 5000, 10_000, 20_000];

/** The lake field's window over tile (tx, ty) from the light worker: once the far blocks' index is known, asked
 *  again after a failure, null when it hasn't come within LATE_MS. */
async function fieldOf(tx: number, ty: number): Promise<Float32Array | null> {
    const started = performance.now(), late = () => performance.now() - started > LATE_MS;
    // the far blocks' index (its version) comes with the light ground's start
    while (!light.farVersion) { if (late()) return null; await sleep(50); }
    const c = cellCorner(tx, ty), bx = Math.floor((c.x + 1) / 5000), by = Math.floor(-(c.z + 1) / 5000);
    const url = new URL(`${import.meta.env.BASE_URL}far/f${bx}_${by}.bin?v=${light.farVersion}`, globalThis.location?.href ?? 'http://localhost/').href;
    for (let k = 0; ; k++) {
        const win = await lakeField(url, tx, ty).catch(() => null);
        if (win || k >= AGAIN_MS.length || late()) return win;
        await sleep(AGAIN_MS[k]!);
    }
}

/** `t` with its lakes (a copy of its ground), or `t` as it is. `hand`: its hand-made buildings' ids. A tile whose
 *  field doesn't come within WAIT_MS is made as it is, and `lateLakes` is told when the field does come. */
export async function withLakes(t: GenTile, tx: number, ty: number, hand: Set<string> | undefined): Promise<GenTile> {
    const id = tileId(tx, ty), levels = TILES[id];
    // (made anew: what it had before goes, and comes back only with lowered ground)
    waters.delete(id);
    if (!levels) return t;
    const coming = fieldOf(tx, ty), win = await within(coming, WAIT_MS);
    if (!win) {
        void coming.then((w) => { if (w) lateLakes.fn?.(id); });
        return t;
    }
    const began = performance.now(), c = cellCorner(tx, ty), field = lakesOf(null, null, c.x, c.z, win).at;
    const handFeet = t.buildings.filter((b) => hand?.has(b.id)).map((b) => b.footprint);
    const r = lakeGround(t as unknown as LakeTile, levels, field, handFeet);
    // (on the main thread: what it costs shows in a profile, and pnpm perf reads it)
    performance.measure(`lakes ${id}`, { start: began });
    if (!r) return t;
    waters.set(id, lakeAreas(t, levels));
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
/** A tile unloaded: its lakes no longer answer waterAt. */
export const forgetLakes = (id: string) => { waters.delete(id); };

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
