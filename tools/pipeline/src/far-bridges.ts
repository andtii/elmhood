// What each road bridge out there is on the light ground, judged once here and written in town/far/r*.json in place
// of its `b: 1` (build-far-roads.ts): every cell then lays its own part of the bridge as it says, and no two cells can
// see one bridge differently. The rules are the light ground's (apps/client/src/world/light/lightWork.ts bridgeOf),
// against the ground as each cell draws it at each point (its far block, its rails, its lakes).
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { decodeMid, type MidBlock } from '../../../apps/client/src/world/mid/format.ts';
import { blockHeight, bridgeOf, cellCorner, groundAt, lakesOf, LIGHT, railsNear, type RailSegs } from '../../../apps/client/src/world/light/lightWork.ts';
import { windowOf } from '../../../apps/client/src/world/water/farFiles.ts';
import type { Bridge, FarRoad } from './far-roads.ts';
import { rampsOf, SLAB, type Ramps } from './far-ramps.ts';
import { BEAM } from '../../../apps/client/src/world/light/roads.ts';
import { CLASS, classAt, nearestRail, pngIndices } from '../../../apps/client/src/world/light/lightWork.ts';
import { inflateSync } from 'node:zlib';

// a verdict as the file has it: its road lies on the ground (`ground`), or it keeps its gap because it is low over
// the railway (`rail`: ramps), over a dip (`dip`: a deck), its ends differ (`ramp`) or it is `long`
const CODE = { 'on the ground': 'ground', 'low over the line': 'rail', dip: 'dip', ramp: 'ramp', long: 'long' } as const;
/** What happened to each bridge over the line: its ramps, or why it keeps its gap (for the log and the tests). */
export const overpasses: { at: [number, number]; ramps: Ramps }[] = [];

/** The line's edges (town/line.gen.json), as it is in the file (the client rounds its corners: no bridge crosses one). */
type Line = { edges: { pts: [number, number, number][] }[] };

/** Judges every bridge in `blocks` (far block key -> its roads) and writes its verdict into its `b`; returns how many of each. */
export async function judgeBridges(blocks: Map<string, FarRoad[]>, root: string): Promise<Record<Bridge | 'over', number>> {
    const line = JSON.parse(readFileSync(join(root, 'town/line.gen.json'), 'utf8')) as Line;
    const far = new Map<string, MidBlock | null>(), cells = new Map<string, { b: MidBlock; rails: RailSegs; lakes: ReturnType<typeof lakesOf> } | null>();
    const blockAt = (x: number, z: number) => {
        const k = `${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`;
        if (!far.has(k)) { const f = join(root, `town/far/f${k}.bin`); far.set(k, existsSync(f) ? decodeMid(new Uint8Array(readFileSync(f))) : null); }
        return far.get(k)!;
    };
    // the cell at a point, as the light ground makes it: its block, its rails and its lakes
    const cellAt = async (x: number, z: number) => {
        const tx = Math.floor(x / LIGHT), ty = Math.floor(-z / LIGHT), k = `${tx}_${ty}`;
        if (!cells.has(k)) {
            const c = cellCorner(tx, ty), b = blockAt(c.x + 1, c.z + 1);
            cells.set(k, b ? { b, rails: railsNear(line.edges, tx, ty), lakes: lakesOf(null, null, c.x, c.z, await windowOf(tx, ty)) } : null);
        }
        return cells.get(k)!;
    };
    const count: Record<Bridge | 'over', number> = { ground: 0, rail: 0, dip: 0, ramp: 0, long: 0, over: 0 };
    const overLine: FarRoad[] = [];
    for (const [, roads] of [...blocks].sort((a, b) => a[0].localeCompare(b[0]))) for (const r of roads) {
        if (!r.b) continue;
        const pts: [number, number][] = [];
        for (let i = 0; i + 1 < r.p.length; i += 2) pts.push([r.p[i]! / 10, r.p[i + 1]! / 10]);
        // every point the rules look at, every 2 m along it: their cells made first (the rules themselves aren't async)
        const rails: number[] = [];
        for (let i = 0; i + 1 < pts.length; i++) {
            const [ax, az] = pts[i]!, [bx, bz] = pts[i + 1]!, l = Math.hypot(bx - ax, bz - az);
            for (let t = 0; t <= l + 2; t += 2) { const c = await cellAt(ax + ((bx - ax) * Math.min(t, l)) / (l || 1), az + ((bz - az) * Math.min(t, l)) / (l || 1)); if (c) rails.push(...c.rails); }
        }
        const sync = (x: number, z: number) => cells.get(`${Math.floor(x / LIGHT)}_${Math.floor(-z / LIGHT)}`) ?? null;
        const natural = (x: number, z: number) => { const b = blockAt(x, z); return b ? blockHeight(b, x, z) : 0; };
        const ground = (x: number, z: number) => { const c = sync(x, z); return c ? groundAt(c.b, c.rails, x, z, c.lakes) : natural(x, z); };
        const v = CODE[bridgeOf(pts, dedupe(rails), natural, ground)];
        r.b = v;
        delete r.d;
        // over a dip: a deck from the one end's ground drawn to the other's, so it meets the roads laid up to it
        if (v === 'dip') r.d = [Math.round(ground(pts[0]![0], pts[0]![1]) * 100), Math.round(ground(pts[pts.length - 1]![0], pts[pts.length - 1]![1]) * 100)];
        if (v === 'rail') overLine.push(r); else count[v]++;
    }
    // the bridges over the line: ramps up to them where they work out (far-ramps.ts)
    const tiles = new Set(readdirSync(join(root, 'town/tiles')).filter((d) => existsSync(join(root, 'town/tiles', d, 'tile.gen.json'))));
    const id = (tx: number, ty: number) => `${tx < 0 ? '-' : '+'}${Math.abs(tx)}_${ty < 0 ? '-' : '+'}${Math.abs(ty)}`;
    const all = [...blocks.values()].flat();
    overpasses.length = 0;
    const classesOf = new Map<string, Uint8Array>();
    for (const r of overLine) {
        const pts: [number, number][] = [];
        for (let i = 0; i + 1 < r.p.length; i += 2) pts.push([r.p[i]! / 10, r.p[i + 1]! / 10]);
        // the cells round it made first (the rules aren't async)
        for (const [x, z] of pts) for (let dz = -LAND_REACH; dz <= LAND_REACH; dz += LIGHT) for (let dx = -LAND_REACH; dx <= LAND_REACH; dx += LIGHT) await cellAt(x + dx, z + dz);
        const sync = (x: number, z: number) => cells.get(`${Math.floor(x / LIGHT)}_${Math.floor(-z / LIGHT)}`) ?? null;
        for (const [x, z] of pts) { const k = `${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`, b = blockAt(x, z); if (b && !classesOf.has(k)) classesOf.set(k, (await pngIndices(b.png, (d) => new Uint8Array(inflateSync(d)))).px); }
        const ramps = rampsOf(r, all, {
            ground: (x, z) => { const c = sync(x, z); return c ? groundAt(c.b, c.rails, x, z, c.lakes) : NaN; },
            rail: (x, z, max) => { const c = sync(x, z); return c ? nearestRail(c.rails, x, z, max) : null; },
            inTile: (x, z) => tiles.has(id(Math.floor(x / LIGHT), Math.floor(-z / LIGHT))),
            painted: (x, z) => {
                const c = classesOf.get(`${Math.floor(x / 5000)}_${Math.floor(-z / 5000)}`), b = blockAt(x, z);
                if (!c || !b) return null;
                const k = classAt(b, c, x, z);
                return k === CLASS.path ? 'a path' : k === CLASS.street || k === CLASS.main || k === CLASS.casing ? 'a street' : k === CLASS.water ? 'water' : null;
            },
            building: (x, z, rad) => (blockAt(x, z)?.buildings ?? []).some((bd) => {
                const ca = Math.cos(bd.angle), sa = Math.sin(bd.angle), dx = x - bd.cx, dz = z - bd.cz;
                const u = Math.abs(dx * ca + dz * sa) - bd.len / 2, v = Math.abs(-dx * sa + dz * ca) - bd.wid / 2;
                return Math.hypot(Math.max(u, 0), Math.max(v, 0)) < rad;
            }),
        });
        overpasses.push({ at: pts[0]!, ramps });
        if (!ramps.ok) { count.rail++; continue; }
        r.b = 'over';
        r.y = Math.round(ramps.deck * 100);
        r.s = ramps.spines.map((sp) => ({ w: Math.round(sp.w * 100) / 100, p: sp.pts.flatMap(([x, z, y]) => [Math.round(x * 10), Math.round(z * 10), Math.round(y * 100)]) }));
        count.over++;
    }
    return count;
}

/** How far round a bridge over the line its ramps may reach (m). */
const LAND_REACH = 500;

/** The rails of several cells, each segment once. */
function dedupe(r: number[]): RailSegs {
    const seen = new Set<string>(), out: number[] = [];
    for (let k = 0; k + 5 < r.length; k += 6) {
        const key = r.slice(k, k + 6).join(',');
        if (!seen.has(key)) { seen.add(key); out.push(...r.slice(k, k + 6)); }
    }
    return new Float32Array(out);
}

/** town/far/decks.json: every deck over the line, for the overhead line under it (apps/client/src/world/rail/decks.ts):
 *  its line (m), its half width to the outside of its edge beams (m) and its slab's underside (m). Sorted. */
export function decksFile(blocks: Map<string, FarRoad[]>): string {
    const decks: { pts: [number, number][]; half: number; under: number }[] = [];
    for (const k of [...blocks.keys()].sort()) for (const r of blocks.get(k)!) {
        if (r.b !== 'over' || r.y === undefined) continue;
        const pts: [number, number][] = [];
        for (let i = 0; i + 1 < r.p.length; i += 2) pts.push([r.p[i]! / 10, r.p[i + 1]! / 10]);
        decks.push({ pts, half: Math.round((r.w / 2 + BEAM) * 100) / 100, under: Math.round((r.y / 100 - SLAB) * 100) / 100 });
    }
    return JSON.stringify({ note: 'The decks over the line beyond the towns: tools/pipeline/src/build-far-roads.ts. Never by hand.', decks }) + '\n';
}
