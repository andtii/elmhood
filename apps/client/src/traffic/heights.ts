// How high the road surface is under a car. On the ground it is the terrain plus the road's lift.
// On bridges, embankments and underpasses the pipeline gives the road absolute heights (`h` on a
// tile's road pieces, tools/pipeline grade.ts): there we follow those.
import type { GenTile } from '@elmhood/town-kit';
import { heightAt } from '../world/terrain.ts';
import { tileAt } from '../world/tileAt.ts';
import { tileData } from '../world/tileIndex.ts';
import { ROAD_LIFT } from '../world/ground/roads.ts';
import { deckOver } from '../world/rail/decks.ts';
import { SLAB } from '../world/light/roads.ts';
import type { OnRoad } from './joined.ts';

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

/** How far over a tile's edge a car's road may lie (m): half a wide road. */
const NEXT_TO = 5;
const BESIDE = [[NEXT_TO, 0], [-NEXT_TO, 0], [0, NEXT_TO], [0, -NEXT_TO]] as const;

/** The height of `edge`'s graded pieces in a tile where they pass nearest (x, z), within `r` metres. Asked for each car twice
 *  a frame: it makes nothing. */
function gradedIn(id: string, edge: string, x: number, z: number, r: number): number | null {
    let best = r * r, h: number | null = null;
    const pieces = piecesOf(id)?.get(edge);
    if (!pieces) return null;
    for (let k = 0; k < pieces.length; k++) {
        const p = pieces[k]!;
        for (let i = 0; i + 1 < p.pts.length; i++) {
            const a = p.pts[i]!, b = p.pts[i + 1]!, ax = a[0], az = a[1], bx = b[0], bz = b[1];
            const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz;
            const u = l2 > 0 ? Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)) : 0;
            const ex = ax + dx * u - x, ez = az + dz * u - z, d = ex * ex + ez * ez;
            if (d < best) { best = d; h = p.h[i] + (p.h[i + 1] - p.h[i]) * u; }
        }
    }
    return h;
}

/**
 * The road surface height at (x, z) for a car on road edge `edge` ('' for none), or null
 * when the tile isn't loaded.
 */
export function roadHeight(edge: string, x: number, z: number): number | null {
    if (edge !== '') {
        const id = tileAt(x, z);
        const h = gradedIn(id, edge, x, z, 10);
        if (h !== null) return h;
        // a lane beside a tile's edge: the road's own line, and its heights, may lie in the next tile
        for (let i = 0; i < BESIDE.length; i++) {
            const by = BESIDE[i]!, next = tileAt(x + by[0], z + by[1]);
            const k = next === id ? null : gradedIn(next, edge, x, z, NEXT_TO);
            if (k !== null) return k;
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

/**
 * The road surface height at (x, z) for a car on `road`. Through a node it goes evenly from the one
 * road's height to the other's: where a tunnel's road meets the ramp down to it the node lies in the
 * trench, and the terrain there is what is over it (cars jumped up and down again there: #842).
 */
export function heightOn(road: OnRoad, x: number, z: number): number | null {
    const a = roadHeight(road.edge, x, z);
    if (a === null || !road.to || road.k === 0) return a;
    const b = roadHeight(road.to, x, z);
    return b === null ? null : a + (b - a) * road.k;
}
