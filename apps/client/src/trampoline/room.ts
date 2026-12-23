// Where on a mat one bounces when others are on it already: beside them, never in them. Pure, tested.
export type Other = { x: number; z: number; /** when both came at once, this one stays where they are */ first: boolean };

/** One bounces so far off the middle (m), farther out where that is taken; and two stand so far apart. */
export const ASIDE = 0.4, APART = 0.79;
const RINGS = [ASIDE, 0.7, 0.95], TURNS = Array.from({ length: 16 }, (_, k) => (k % 2 ? 1 : -1) * Math.ceil(k / 2) * (Math.PI / 8));

type P = { x: number; z: number };
const free = (p: P, others: readonly P[]) => others.reduce((s, o) => Math.min(s, Math.hypot(o.x - p.x, o.z - p.z)), Infinity);

/** The place on it for whoever comes from (x, z), both from its middle: on their own side, else as little round it as leaves
 *  the others room; on a full one where there is most. */
export function roomOn(x: number, z: number, others: readonly P[]): P {
    const d = Math.hypot(x, z), a = Math.atan2(z, x), own = { x, z };
    if (d <= ASIDE && free(own, others) >= APART) return own;
    let best = own, most = -1;
    for (const r of RINGS) for (const t of TURNS) {
        const p = { x: Math.cos(a + t) * r, z: Math.sin(a + t) * r }, f = free(p, others);
        if (f >= APART) return p;
        if (f > most) { most = f; best = p; }
    }
    return best;
}
/** Where one goes who bounces in somebody that was first (two hopped up in the same moment); null: one stays. On a full mat
 *  nobody goes from place to place for a little more room. */
export function giveWay(p: P, others: readonly Other[]): P | null {
    if (free(p, others.filter((o) => o.first)) >= APART * 0.9) return null;
    const to = roomOn(p.x, p.z, others);
    return free(to, others) > free(p, others) + 0.1 ? to : null;
}
