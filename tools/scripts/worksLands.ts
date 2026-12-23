// The yards round the works nobody has made by hand (apps/client/src/world/worksLand.ts), worked out for the whole town at once, since a large works
// lies over its tile's edge, and cut at the tiles' edges: each tile's part comes to the page with the ways over the edges (edgeWays.ts).
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import type { GenTile } from '../../packages/town-kit/src/index.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import { asLoaded } from '../../apps/client/src/world/asLoaded.ts';
import { DRIVE } from '../../apps/client/src/world/ground/carriageway.ts';
import type { StreetData } from '../../apps/client/src/world/ground/streetPaint.ts';
import type { LotStreets } from '../../apps/client/src/world/lotWays.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { waysOut } from '../../apps/client/src/world/waysOut.ts';
import { isWorks, worksLand, type Land, type Works } from '../../apps/client/src/world/worksLand.ts';
import { piecesOf, ringsOf } from './cutTiles.ts';
import { lookAgain } from './lookAgain.ts';
import { genOf, json, seenOf, withGround } from './loadedTiles.ts';
import { townTileIds } from './tileIds.ts';

type XZ = [number, number];
/** So far from where the tiles end nothing of a yard lies (m): the open ground past them takes its colour from their edge. */
const END = 4, LAST = [[-END, 0], [END, 0], [0, -END], [0, END]] as const;
type Tile = { t: GenTile; streets?: StreetData; hand: (id: string) => boolean; made: boolean };
const all = new Map<string, Record<string, Land>>();
const two = (v: number) => Math.round(v * 100) / 100, r2 = ([x, z]: XZ): XZ => [two(x), two(z)], tileAt = (x: number, z: number) => tileId(Math.floor(x / 250), Math.floor(-z / 250));

/** By tile: what lies in it of them. */
export function worksLands(root: string): Record<string, Land> {
    const had = all.get(root);
    if (had) return had;
    const out: Record<string, Land> = {}, tiles = new Map<string, Tile | null>(), again = lookAgain(root);
    const of = (id: string) => {
        if (tiles.has(id)) return tiles.get(id)!;
        const gen = genOf(root, id), dir = join(root, 'town/tiles', id);
        if (!gen) { tiles.set(id, null); return null; }
        const known = seenOf(root, gen), streets = json<StreetData>(join(dir, 'streets.gen.json'));
        const l: Tile = { t: asLoaded(withGround(root, gen), known.town, { ...known, again: again[id], streets }), streets, hand: known.hand, made: existsSync(join(dir, 'tile.tsx')) };
        tiles.set(id, l);
        return l;
    };
    const works: Works[] = [];
    for (const id of townTileIds(root)) {
        // (most tiles have none: their data says so before they are loaded)
        if (!genOf(root, id)!.buildings.some((b) => b.area >= 250)) continue;
        const l = of(id)!, own = l.made ? [] : l.t.buildings.filter((b) => isWorks(b) && !l.hand(b.id));
        if (!own.length) continue;
        const { tx, ty } = l.t, near = [0, -1, 1].flatMap((x) => [0, -1, 1].flatMap((y) => of(tileId(tx + x, ty + y)) ?? [])), site = siteOf(l.t);
        const t = { ...l.t, bounds: { minX: l.t.bounds.minX - 250, maxX: l.t.bounds.maxX + 250, minZ: l.t.bounds.minZ - 250, maxZ: l.t.bounds.maxZ + 250 }, ...Object.fromEntries((['buildings', 'roads', 'areas', 'barriers', 'trees', 'props', 'rails'] as const).map((k) => [k, near.flatMap((o) => (o.t[k] ?? []) as unknown[])])) } as GenTile;
        const lots = near.flatMap((o) => o.streets ?? []), streets: LotStreets = { aprons: lots.flatMap((s) => s.aprons ?? []), bays: lots.flatMap((s) => s.bays), things: lots.flatMap((s) => s.things ?? []), signs: lots.flatMap((s) => s.signs ?? []) };
        const ours = (x: number, z: number) => { const o = of(tileAt(x, z)); return !!o && !o.made && LAST.every(([u, v]) => of(tileAt(x + u, z + v))); };
        for (const b of own) works.push({ b, t, streets, out: waysOut(b, site), ours });
    }
    const land = worksLand(works, DRIVE), at = (id: string) => (out[id] ??= { areas: [], barriers: [], props: [], bays: [] });
    for (const a of land.areas) for (const p of ringsOf(a.ring)) at(p.tile).areas.push({ ...a, ring: p.ring.map(r2) });
    for (const b of land.barriers) for (const [i, p] of piecesOf(b.pts[0]!, b.pts[1]!).entries()) at(p.tile).barriers.push({ ...b, id: i ? `${b.id}~${i}` : b.id, pts: [r2(p.a), r2(p.b)] });
    for (const p of land.props) at(tileAt(...p.p)).props.push({ ...p, p: r2(p.p), a: two(p.a!) });
    for (const r of land.bays) for (const id of new Set(r.at.map(([x, z]) => tileAt(x, z)))) { const own = r.at.filter(([x, z]) => tileAt(x, z) === id); at(id).bays.push({ ...r, ...(r.no && { no: own.map((_, i) => i) }), at: own.map(([x, z, a]) => [two(x), two(z), Math.round(a * 1000) / 1000]) }); }
    all.set(root, out);
    return out;
}
