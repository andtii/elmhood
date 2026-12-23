// A street's pavements are one answer for the whole of it, not one for each tile's piece: whether it runs through built-up land, and so has a kerb and a
// pavement where nobody has said, by the middle and the first point of its line, as the pipeline has it (frontage.ts); and on which side one that was
// seen lies, by the way it runs from end to end (pavements.ts). A tile knows only its own piece and its own land, and often answers another way than the
// tile beside it. So for each tile: its streets that it would get wrong, with what puts them right.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { GenTile } from '../../packages/town-kit/src/index.ts';
import type { WholeStreets } from '../../apps/client/src/world/asLoaded.ts';
import { BUILT_UP_LAND, onBuiltUp } from '../../packages/protocol/src/frontage.ts';
import { midOf, pavementsOn, type Line } from '../../packages/protocol/src/pavements.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import type { XZ } from '../../packages/protocol/src/street.ts';
import { DRIVE } from '../../apps/client/src/world/ground/carriageway.ts';

type Land = GenTile['areas'];
type Whole = { id: string; kind: string; width: number; pts: XZ[]; name?: string; sidewalk?: string };
const lands = new Map<string, Land>(), graphs = new Map<string, Map<string, Whole>>();
const landOf = (t: Pick<GenTile, 'areas'> | null): Land => t?.areas.filter((a) => BUILT_UP_LAND.has(a.kind)) ?? [];
const on = (land: Land) => ([x, z]: XZ) => land.some((a) => inRing(a.ring, x, z) && !a.holes?.some((h) => inRing(h, x, z)));
const read = <T>(f: string): T | null => (existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) as T : null);
/** What is said of a street's pavement where somebody has seen it. */
const saysOf = (r: { sidewalk?: string; kerb?: false; paving?: string }) => `${r.sidewalk} ${r.kerb} ${r.paving}`;
const dm = ([x, z]: XZ): XZ => [Math.round(x * 10) / 10, Math.round(z * 10) / 10];

/** Of the streets of tile `t` as its file has it, in the town `town` (its key, '' for Älmhult). */
export function wholeStreets(root: string, t: GenTile, town: string): WholeStreets {
    const tiles = join(root, 'town/tiles'), graph = join(root, 'town', town && `areas/${town}`, 'roads.gen.json');
    const at = (id: string) => { const f = join(tiles, id, 'tile.gen.json'); return lands.get(f) ?? lands.set(f, landOf(read<GenTile>(f))).get(f)!; };
    lands.set(join(tiles, t.id, 'tile.gen.json'), landOf(t));
    const all = graphs.get(graph) ?? graphs.set(graph, new Map(read<{ edges: Whole[] }>(graph)?.edges.map((e) => [e.id, e]))).get(graph)!;
    const anywhere = (p: XZ) => on(at(tileId(Math.floor(p[0] / 250), Math.floor(-p[1] / 250))))(p), here = on(at(t.id));
    const out: Record<string, { built?: boolean; line?: Line }> = {};
    // (a street that leaves the tile and comes back is there in several pieces: one of them wrong is enough)
    for (const r of t.roads) {
        const e = DRIVE.has(r.kind) && r.pts.length > 1 ? all.get(r.edge) : undefined;
        if (!e || e.pts.length < 2) continue;
        const built = onBuiltUp(e.pts, anywhere), whole = saysOf(pavementsOn(town, [e], DRIVE)[0]!), piece = saysOf(pavementsOn(town, [{ ...r, sidewalk: e.sidewalk }], DRIVE)[0]!);
        if (built !== onBuiltUp(r.pts, here)) (out[r.edge] ??= {}).built = built;
        if (whole !== piece) (out[r.edge] ??= {}).line = [dm(e.pts[0]!), dm(e.pts[e.pts.length - 1]!), dm(midOf(e.pts))];
    }
    return out;
}
