// How high the road surface is under a car. On the ground it is the terrain plus the road's lift.
// On bridges, embankments and underpasses the pipeline gives the road absolute heights (`h` on a
// tile's road pieces, tools/pipeline grade.ts): there we follow those.
import type { GenTile } from '@elmhood/town-kit';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { heightAt } from '../world/terrain.ts';
import { tileData } from '../world/tileIndex.ts';
import { ROAD_LIFT } from '../world/ground/roads.ts';
import { deckOver } from '../world/rail/decks.ts';
import { SLAB } from '../world/light/roads.ts';

type Piece = { pts: [number, number][]; h: number[] };
/** graded road pieces of each loaded tile, by road edge id */
const graded = new Map<string, Map<string, Piece[]>>();

function piecesOf(id: string): Map<string, Piece[]> | null {
    let m = graded.get(id);
    if (m) return m;
    const t = tileData.get(id) as GenTile | undefined;
    if (!t) return null;
    m = new Map();
    for (const r of t.roads as (GenTile['roads'][0] & { h?: number[] })[]) {
        if (!r.h || r.h.length !== r.pts.length) continue;
        let list = m.get(r.edge);
        if (!list) m.set(r.edge, (list = []));
        list.push({ pts: r.pts as [number, number][], h: r.h });
    }
    graded.set(id, m);
    return m;
}

/** Forget tiles that were unloaded (call now and then). */
export function pruneHeights() {
    for (const id of graded.keys()) if (!tileData.has(id)) graded.delete(id);
}

/**
 * The road surface height at (x, z) for a car on road edge `edge` ('' for a junction), or null
 * when the tile isn't loaded.
 */
export function roadHeight(edge: string, x: number, z: number): number | null {
    if (edge !== '') {
        const t = tileOfWorld(x, z);
        const pieces = piecesOf(tileId(t.tx, t.ty))?.get(edge);
        if (pieces) {
            let best = Infinity, h = 0;
            for (const p of pieces) {
                for (let i = 0; i + 1 < p.pts.length; i++) {
                    const [ax, az] = p.pts[i], [bx, bz] = p.pts[i + 1];
                    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
                    const u = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
                    const ex = ax + dx * u - x, ez = az + dz * u - z, d = ex * ex + ez * ez;
                    if (d < best) { best = d; h = p.h[i] + (p.h[i + 1] - p.h[i]) * u; }
                }
            }
            if (best < 100) return h;
        }
    }
    // a road between the towns (links.ts) over a bridge out there: on its deck, not on the track's ground under it
    if (edge.startsWith('link:')) {
        const under = deckOver(x, z);
        if (under !== null) return under + SLAB + ROAD_LIFT;
    }
    const g = heightAt(x, z);
    return g === null ? null : g + ROAD_LIFT;
}
