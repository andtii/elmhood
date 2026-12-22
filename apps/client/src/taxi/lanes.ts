// The lane a taxi is on, or could be put back on. Pure, tested.
import { wrapAngle } from '@elmhood/protocol';
import { tileKey, TILE_SPAN, type Graph } from '@elmhood/traffic';

/** Lane `lane` of the graph, the point of it nearest to a place, how far off that is (m) and the way it goes there; how far along it (m). */
export type OnLane = { lane: number; s: number; x: number; z: number; d: number; yaw: number };
/** One that goes the other way counts as this much farther off (m). */
const AGAINST = 3;

/** The lane nearest to (x, z), one that goes about the way `yaw` before one that doesn't; null when none is within `within` m. */
export function nearestLane(g: Graph, x: number, z: number, yaw: number, within = 60): OnLane | null {
    let best: OnLane | null = null, least = Infinity;
    const k = tileKey(x, z);
    for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) for (const lane of g.tileLanes.get(k + i * TILE_SPAN + j) ?? []) {
        const p = g.paths[lane]!;
        for (let n = 0; n + 1 < p.xs.length; n++) {
            const ax = p.xs[n]!, az = p.zs[n]!, ex = p.xs[n + 1]! - ax, ez = p.zs[n + 1]! - az, l2 = ex * ex + ez * ez || 1;
            const u = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l2)), qx = ax + ex * u, qz = az + ez * u, d = Math.hypot(qx - x, qz - z);
            if (d > within || d > least) continue;
            const way = Math.atan2(-ex, -ez), cost = d + (Math.abs(wrapAngle(way - yaw)) > Math.PI / 2 ? AGAINST : 0);
            if (cost < least) { least = cost; best = { lane, s: p.cum[n]! + u * Math.sqrt(l2), x: qx, z: qz, d, yaw: way }; }
        }
    }
    return best;
}
