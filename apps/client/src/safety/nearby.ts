// Who stood near this player lately (pure, tested), for a report: the moderators see who else was
// there (docs/design/accounts-and-profiles.md 7.2). From the players this page draws (`remotes`),
// noted every few seconds; never sent anywhere but with a report.
import { NEARBY_M, NEARBY_MOST, NEARBY_S } from '@elmhood/protocol';

export type Near = { pid: string; x: number; z: number };

/** Notes those within NEARBY_M of (x, z) at `now` (ms) and forgets whoever was last near over NEARBY_S ago. */
export function noteNear(seen: Map<string, number>, players: Iterable<Near>, x: number, z: number, now: number) {
    for (const p of players) if (p.pid && Math.hypot(p.x - x, p.z - z) <= NEARBY_M) seen.set(p.pid, now);
    for (const [pid, at] of seen) if (now - at > NEARBY_S * 1000) seen.delete(pid);
}

/** Those near in the last NEARBY_S seconds, the latest first, at most NEARBY_MOST. */
export function recentNear(seen: ReadonlyMap<string, number>, now: number): string[] {
    return [...seen].filter(([, at]) => now - at <= NEARBY_S * 1000).sort((a, b) => b[1] - a[1]).slice(0, NEARBY_MOST).map(([pid]) => pid);
}
