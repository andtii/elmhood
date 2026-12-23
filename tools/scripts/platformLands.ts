// What stands on the stations' platforms (apps/client/src/world/platformThings.ts), worked out for each whole platform and handed to the tiles it lies in.
import { join } from 'node:path';
import type { GenTile } from '../../packages/town-kit/src/index.ts';
import region from '../../town/region.json' with { type: 'json' };
import { HALLANDSBRON, deckPoint } from '../../packages/protocol/src/bridge.ts';
import { parseTileId, tileBounds, tileId } from '../../packages/protocol/src/grid.ts';
import { platformFences, platformThings, type Platform, type PlatformThings } from '../../apps/client/src/world/platformThings.ts';
import { getCatenary } from '../../apps/client/src/world/rail/catenary.ts';
import type { RailData } from '../../apps/client/src/world/rail/railData.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import { lineDist } from '../../packages/protocol/src/segment.ts';
import { areaKey, townOfTile } from '../../apps/client/src/world/stream/towns.ts';
import { genOf, json } from './loadedTiles.ts';
import { townTileIds } from './tileIds.ts';

type XZ = [number, number];
/** The tiles whose own code furnishes their platforms (the footbridge, its lifts, the station house), and so far from them nothing of ours stands (m). */
const BY_HAND = ['+0_+0', '-1_+0'], OFF = 12;
/** A track this near a platform's edge is the one that stops at it (m). */
const EDGE = 3.2;

type Areas = (GenTile['areas'][0] & { top?: number[] })[];
const all = new Map<string, Record<string, PlatformThings>>();
export function platformLands(root: string): Record<string, PlatformThings> {
    const had = all.get(root);
    if (had) return had;
    const out: Record<string, PlatformThings> = {}, found = new Map<string, Platform['pieces']>();
    for (const id of townTileIds(root)) for (const a of genOf(root, id)!.areas as Areas) if (a.kind === 'platform' && a.top?.length === a.ring.length) { const l = found.get(a.id); if (l) l.push({ ring: a.ring, top: a.top }); else found.set(a.id, [{ ring: a.ring, top: a.top }]); }
    for (const [id, pieces] of found) {
        const [x0, z0] = pieces[0]!.ring[0]!, key = townOfTile(region.towns, Math.floor(x0 / 250), Math.floor(-z0 / 250)), data = json<RailData>(join(root, 'town', key ? `areas/${key}` : '', 'rail.gen.json'));
        if (!data) continue;
        const tracks = data.edges.map((e) => ({ n: e.track, line: e.pts.map(([x, , z]): XZ => [x, z]) }));
        const columns = key ? [] : HALLANDSBRON.bents.flatMap((x) => HALLANDSBRON.columns.map((u) => { const [cx, cz] = deckPoint(HALLANDSBRON, x, u); return { x: cx, z: cz, r: 1.1 }; }));
        const masts = getCatenary(data).masts.map(({ x, z }) => ({ x, z, r: 0.9 }));
        const ours = (x: number, z: number) => key !== '' || BY_HAND.every((t) => { const { tx, ty } = parseTileId(t), b = tileBounds(tx, ty); return x < b.minX - OFF || x > b.maxX + OFF || z < b.minZ - OFF || z > b.maxZ + OFF; });
        const all = platformThings({ id, station: region.towns.find((t) => areaKey(t.name) === key)?.name ?? 'Älmhult', pieces, ours, keep: [...columns, ...masts], track: (x, z) => { const e = tracks.map((o) => ({ n: o.n, d: lineDist(o.line, x, z) })).sort((p, q) => p.d - q.d)[0]!; return e.d < EDGE ? e : null; } });
        const of = ([x, z]: XZ) => (out[tileId(Math.floor(x / 250), Math.floor(-z / 250))] ??= { props: [], things: [], signs: [], barriers: [] });
        for (const p of all.props) of(p.p).props.push(p);
        for (const t of all.things) of(t.p).things.push(t);
        for (const s of all.signs) of(s.p).signs.push(s);
    }
    for (const id of townTileIds(root)) {
        const t = BY_HAND.includes(id) ? null : genOf(root, id), own = (t?.areas ?? []).filter((a) => a.kind === 'platform'), woods = (t?.areas ?? []).filter((a) => a.kind === 'forest');
        if (!own.length || !woods.length) continue;
        const b = own.flatMap((a) => platformFences(a, (x, z) => woods.some((w) => inRing(w.ring, x, z) && !w.holes?.some((h) => inRing(h, x, z))), (x, z) => t!.roads.some((r) => lineDist(r.pts, x, z) < r.width / 2 + 0.4)));
        if (b.length) (out[id] ??= { props: [], things: [], signs: [], barriers: [] }).barriers.push(...b);
    }
    all.set(root, out);
    return out;
}
