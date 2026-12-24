// How high the road is under a bus: the deck of a bridge or a graded ramp running its way (between the towns the
// deck over the line), else the ground. (The road crossing under a bridge runs another way, so its buses stay down there.)
import type { GenTile } from '@elmhood/town-kit';
import { heightAt } from '../world/terrain.ts';
import { tileAt } from '../world/tileAt.ts';
import { tileData } from '../world/tileIndex.ts';
import { ROAD_LIFT } from '../world/ground/roads.ts';
import { deckOver } from '../world/rail/decks.ts';
import { SLAB } from '../world/light/roads.ts';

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

/** The same `ahead` m straight on from (x, z), where it heads by `yaw`. */
export function busGroundAhead(x: number, z: number, yaw: number, ahead: number): number | null {
    const dx = -Math.sin(yaw), dz = -Math.cos(yaw);
    return busGround(x + dx * ahead, z + dz * ahead, dx, dz);
}

/** The road's height at (x, z) for a bus heading (dx, dz), or null where the tile isn't loaded. */
export function busGround(x: number, z: number, dx: number, dz: number): number | null {
    const id = tileAt(x, z), l = Math.sqrt(dx * dx + dz * dz) || 1, list = gradedIn(id);
    let best = Infinity, h = 0;
    for (let k = 0; k < list.length; k++) {
        const g = list[k]!;
        for (let i = 0; i + 1 < g.pts.length; i++) {
            const a = g.pts[i]!, b = g.pts[i + 1]!, ax = a[0], az = a[1], ex = b[0] - ax, ez = b[1] - az, L2 = ex * ex + ez * ez;
            if (L2 < 1e-6 || Math.abs(ex * dx + ez * dz) < 0.8 * Math.sqrt(L2) * l) continue;
            const u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / L2));
            const px = ax + ex * u - x, pz = az + ez * u - z, d = Math.sqrt(px * px + pz * pz);
            if (d < g.half && d < best) { best = d; h = g.h[i] + (g.h[i + 1] - g.h[i]) * u; }
        }
    }
    if (best < Infinity) return h;
    // between the towns (no tile): on a bridge's deck over the line (world/rail/decks.ts), as the cars there
    if (!tileData.has(id)) {
        const under = deckOver(x, z);
        if (under !== null) return under + SLAB + ROAD_LIFT;
    }
    const y = heightAt(x, z);
    return y === null ? null : y + ROAD_LIFT;
}
