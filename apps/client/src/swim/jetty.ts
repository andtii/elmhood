// Jetties to jump in from and climb up on (pure, tested): a straight deck out from the shore. Which there are: places.ts.

/** `x`, `z`: where the deck begins, on land; `yaw`: the way it goes out (as a player who walks out on it faces);
 *  `len`, `wid` (m). */
export type Jetty = { x: number; z: number; yaw: number; len: number; wid: number };
/** The straight decks along a line of points, from the land out; each goes on half its width past a corner, so none has a notch. */
export function decksOf(pts: readonly (readonly [number, number])[], wid: number): Jetty[] {
    return pts.slice(1).map(([x1, z1], i) => {
        const [x0, z0] = pts[i]!, l = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / l, uz = (z1 - z0) / l, back = i ? wid / 2 : 0, on = i < pts.length - 2 ? wid / 2 : 0;
        return { x: x0 - ux * back, z: z0 - uz * back, yaw: Math.atan2(-ux, -uz), len: l + back + on, wid };
    });
}
/** The deck lies so high over the water (m). */
export const DECK_UP = 0.45;

const out = (j: Jetty): [number, number] => [-Math.sin(j.yaw), -Math.cos(j.yaw)];
/** (x, z) in the jetty's own frame: `a` out along it from the land, `b` across. */
export function along(j: Jetty, x: number, z: number): { a: number; b: number } {
    const [ux, uz] = out(j), dx = x - j.x, dz = z - j.z;
    return { a: dx * ux + dz * uz, b: -dx * uz + dz * ux };
}
/** The place at (a, b) of the jetty. */
export function onJetty(j: Jetty, a: number, b: number): [number, number] {
    const [ux, uz] = out(j);
    return [j.x + a * ux - b * uz, j.z + a * uz + b * ux];
}
export const over = (j: Jetty, x: number, z: number, margin = 0) => {
    const { a, b } = along(j, x, z);
    return a >= -margin && a <= j.len + margin && Math.abs(b) <= j.wid / 2 + margin;
};
/** So near its edge one can climb up (m), and so far in one stands then. */
const GRIP = 0.75, IN = 0.45;
/** Where one who swims at (x, z) the way (dx, dz) gets up on the jetty, or null. */
export function upOn(j: Jetty, x: number, z: number, dx: number, dz: number): [number, number] | null {
    if (over(j, x, z) || !over(j, x + dx * GRIP, z + dz * GRIP)) return null;
    const { a, b } = along(j, x, z), w = j.wid / 2 - IN;
    return onJetty(j, Math.max(IN, Math.min(j.len - IN, a)), Math.max(-w, Math.min(w, b)));
}
