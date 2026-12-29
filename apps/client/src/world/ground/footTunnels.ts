// The foot and cycle tunnels under the railway: as wide as the ways down to them, so the walls meet where one goes in, and what is
// known of some of them by whoever has been there. Done as a tile's data is loaded (asLoaded.ts); drawn by graded.ts. Pure, tested.
import type { GenTile, XZ } from '@elmhood/town-kit';
import { UNDERPASS } from '../../../../../packages/protocol/src/bridge.ts';
import { tunnelEdge } from '../../../../../packages/protocol/src/tunnel.ts';
import { DRIVE } from './carriageway.ts';

type Road = GenTile['roads'][number] & { h?: number[]; low?: true };
/** `low`: the walls of the ways down hardly rise over the ground beside them, with a railing where it is deep. */
type Seen = { width: number; surface: string; low: true };
// Strandtunneln: a foot and cycle way, down under the railway and up on the other side (a player who knows it, 2026-12-29);
// its width is a guess, what such a way usually has.
const STRAND: Seen = { width: 2.5, surface: 'asphalt', low: true };
const SEEN: Readonly<Record<string, Seen>> = { 'w94999693:2': STRAND, 'w179320007:0': STRAND, 'w179320030:0': STRAND };

const key = (p: XZ) => `${Math.round(p[0] * 10)},${Math.round(p[1] * 10)}`;
const ends = (r: Road) => [key(r.pts[0]!), key(r.pts[r.pts.length - 1]!)];

/** Its sharp bends cut off, so a wide way's walls go round them whole. */
function eased(r: Road): Road {
    if (!r.h) return r;
    const pts: XZ[] = [], h: number[] = [], n = r.pts.length;
    r.pts.forEach((p, i) => {
        const a = r.pts[i - 1], c = r.pts[i + 1], to = (q: XZ) => { const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return { l, d: [(q[0] - p[0]) / l, (q[1] - p[1]) / l] as XZ }; };
        const [back, on] = [a && to(a), c && to(c)];
        if (!back || !on || i === n - 1 || back.d[0] * on.d[0] + back.d[1] * on.d[1] < -0.9) { pts.push(p); h.push(r.h![i]!); return; }
        for (const [w, k] of [[back, i - 1], [on, i + 1]] as const) { const f = Math.min(1, w.l * 0.4); pts.push([p[0] + w.d[0] * f, p[1] + w.d[1] * f]); h.push(r.h![i]! + (r.h![k]! - r.h![i]!) * (f / w.l)); }
    });
    return { ...r, pts, h };
}

/** The roads with that done; the same list where there is no such tunnel. */
export function footTunnels(roads: GenTile['roads']): GenTile['roads'] {
    const all = (roads as Road[]).map((r): Road => (SEEN[r.edge] ? eased({ ...r, ...SEEN[r.edge] }) : r)), out = [...all];
    const ways = all.flatMap((r, i) => (r.h && r.pts.length > 1 && !r.bridge && !DRIVE.has(r.kind) && !tunnelEdge(r.edge) && !UNDERPASS.ways.includes(r.edge.split(':')[0]!) ? [i] : []));
    let changed = all.some((r, i) => r !== roads[i]);
    for (const i of ways) if (all[i]!.tunnel) {
        const by = new Set([i]), at = new Set(ends(all[i]!));
        for (let more = true; more;) {
            more = false;
            for (const k of ways) if (!by.has(k) && ends(all[k]!).some((e) => at.has(e))) { by.add(k); for (const e of ends(all[k]!)) at.add(e); more = true; }
        }
        const width = Math.max(...[...by].map((k) => all[k]!.width));
        for (const k of by) if (out[k]!.width !== width) { out[k] = { ...out[k]!, width }; changed = true; }
    }
    return changed ? out : roads;
}
