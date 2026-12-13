// Where along a platform a train stands. Everything is metres along the way it runs. Pure (stand.test.ts).

/** The ends of a train keep this far from the platform's, when there is room. */
const EDGE = 12;

/**
 * Where the head of a train `len` long stops at a platform from `p0` to `p1`, so that its middle is
 * as near as the platform lets it to `by`: where people come onto the platform. (It used to stop at
 * the far end, so a train from the north ran past Älmhult's station to a stand 170 m south of it.)
 * One longer than the platform stands with as much of it beyond either end.
 */
export function headAt(p0: number, p1: number, len: number, by: number): number {
    const room = p1 - p0 - len;
    if (room <= 0) return (p0 + p1 + len) / 2;
    const edge = Math.min(EDGE, room / 2);
    return Math.max(p0 + edge + len, Math.min(p1 - edge, by + len / 2));
}
