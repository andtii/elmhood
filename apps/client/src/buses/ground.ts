// How high the road is under a bus: the deck of a bridge or a graded ramp running its way, else
// the ground. (The road crossing under a bridge runs another way, so its buses stay down there.)
import type { GenTile } from '@elmhood/town-kit';
import { tileId, tileOfWorld } from '@elmhood/protocol';
import { heightAt } from '../world/terrain.ts';
import { tileData } from '../world/tileIndex.ts';
import { ROAD_LIFT } from '../world/ground/roads.ts';

type Graded = { pts: [number, number][]; h: number[]; half: number };
const graded = new Map<string, { of: unknown; list: Graded[] }>();

function gradedIn(id: string): Graded[] {
    const t = tileData.get(id) as GenTile | undefined;
    if (!t) return [];
    let g = graded.get(id);
    if (!g || g.of !== t) {
        const list = (t.roads as (GenTile['roads'][0] & { h?: number[] })[])
            .flatMap((r) => (r.h && r.width >= 3 && r.h.length === r.pts.length ? [{ pts: r.pts as [number, number][], h: r.h, half: r.width / 2 + 0.5 }] : []));
        graded.set(id, g = { of: t, list });
    }
    return g.list;
}

/** The road's height at (x, z) for a bus heading (dx, dz), or null where the tile isn't loaded. */
export function busGround(x: number, z: number, dx: number, dz: number): number | null {
    const t = tileOfWorld(x, z), l = Math.hypot(dx, dz) || 1;
    let best = Infinity, h = 0;
    for (const g of gradedIn(tileId(t.tx, t.ty))) {
        for (let i = 0; i + 1 < g.pts.length; i++) {
            const [ax, az] = g.pts[i], [bx, bz] = g.pts[i + 1], ex = bx - ax, ez = bz - az, L2 = ex * ex + ez * ez;
            if (L2 < 1e-6 || Math.abs(ex * dx + ez * dz) < 0.8 * Math.sqrt(L2) * l) continue;
            const u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
            const d = Math.hypot(ax + ex * u - x, az + ez * u - z);
            if (d < g.half && d < best) { best = d; h = g.h[i] + (g.h[i + 1] - g.h[i]) * u; }
        }
    }
    if (best < Infinity) return h;
    const y = heightAt(x, z);
    return y === null ? null : y + ROAD_LIFT;
}
