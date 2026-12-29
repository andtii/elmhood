// Trails trodden on the light ground: those of town/trails.gen.json that are seen out there, as ways of the kind the cells lay (roads.ts), so
// they are cut at the ground's triangles and no tree stands on them. They are nobody's road: the farms, pastures and cars know nothing of
// them. Pure but for the fetch.
import { TAXAS_TRAILS, AREA } from '../../taxas/places.ts';
import type { FarRoad } from './roads.ts';

/** How wide one is (m). */
export const TRAIL_W = 1.3;
type Trails = { trails: { id: string; lines: number[][] }[] };

export const trailWays = (file: Trails, ids: readonly string[] = TAXAS_TRAILS): FarRoad[] =>
    file.trails.filter((t) => ids.includes(t.id)).flatMap((t) => t.lines.map((l) => ({ k: 'path', w: TRAIL_W, l: 1, g: 1 as const, p: l.map((v) => v * 10) })));

/** Does a cell with its corner at (x, z) see any of them? */
export const hasTrail = (x: number, z: number, size: number) => x < AREA.maxX && x + size > AREA.minX && z < AREA.maxZ && z + size > AREA.minZ;

let got: Promise<FarRoad[]> | null = null;
/** Fetched when the first cell that sees one is made; that fails: the ground without them, and the next cell asks again. */
export function trailsOf(url: string): Promise<FarRoad[]> {
    return got ??= fetch(url).then(async (r) => { if (!r.ok) throw new Error(`trails: ${r.status}`); return trailWays((await r.json()) as Trails); }).catch(() => { got = null; return []; });
}
