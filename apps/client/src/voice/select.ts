// Which players to hold a voice call with: pure functions, so the rules are unit-tested
// (select.test.ts) apart from WebRTC.

export type SelectOptions = {
    connectRadius: number;
    dropRadius: number;
    maxPeers: number;
    swapMargin: number;
};

export type Candidate = { id: number; d: number };

/**
 * The ids to be in a call with, given every nearby player's distance and the ids already in a
 * call. New players join within `connectRadius`; current ones stay up to `dropRadius`. If more
 * qualify than `maxPeers`, the nearest win, with current peers counted `swapMargin` m nearer than
 * they are, so two players at about the same distance don't swap the last slot back and forth.
 * `out` is cleared and filled (reused between calls).
 */
export function selectPeers(cands: readonly Candidate[], current: ReadonlySet<number>, o: SelectOptions, out: Set<number> = new Set()): Set<number> {
    out.clear();
    const ok: { id: number; score: number }[] = [];
    for (const c of cands) {
        const has = current.has(c.id);
        if (!(c.d <= (has ? o.dropRadius : o.connectRadius))) continue; // also drops NaN
        ok.push({ id: c.id, score: has ? c.d - o.swapMargin : c.d });
    }
    ok.sort((a, b) => a.score - b.score || a.id - b.id);
    for (let i = 0; i < ok.length && i < o.maxPeers; i++) out.add(ok[i].id);
    return out;
}

/**
 * Whether to answer a call from a player at distance `d`: more lenient than selectPeers (the
 * caller decided with its own, slightly different view of positions), so a call is declined
 * only when the player is out of range or every slot holds someone nearer.
 */
export function acceptCall(d: number, wanted: boolean, peers: number, o: SelectOptions): boolean {
    return d <= o.dropRadius && (wanted || peers < o.maxPeers);
}

/** Wait before calling a player again after the call was declined or failed: `min` ms the first
 *  time, doubling with each failure in a row up to `max` (prev = the last wait, if any). */
export function retryDelay(prev: number | undefined, min: number, max: number): number {
    return prev === undefined ? min : Math.min(prev * 2, max);
}

/**
 * Whom to hold voice calls with while in a group call (friends/calls.ts): its other members,
 * wherever they are, and nobody else; and whether to answer an offer from `from`. Out of a call
 * the rules above hold.
 */
export function callPeers(members: ReadonlySet<number>, out: Set<number> = new Set()): Set<number> {
    out.clear();
    for (const id of members) out.add(id);
    return out;
}
export const answerInCall = (members: ReadonlySet<number>, from: number) => members.has(from);
