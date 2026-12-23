// A swimming pool in a hall (hall/types.ts `pool`): plain data, and the sums of it (pure, tested). For the swimmer
// it is water as a lake's is (state.ts), with a flat rim to climb up on all round it.

/** `x`, `z`: its middle; `yaw`: the way from its shallow end to its deep one (as a player who swims so faces); `len`, `wid` (m);
 *  `y`: the floor round it (above sea level); `depth`: the water at either end (m), deep enough to swim in all over; `lanes`:
 *  how many; `boards`: where along the deep end springboards stand (m to the right of the middle, seen from the shallow end). */
export type Pool = { x: number; z: number; yaw: number; len: number; wid: number; y: number; depth: [shallow: number, deep: number]; lanes: number; boards?: number[] };

/** The water stands so far under the rim (m). */
export const LIP = 0.12;
/** A springboard: how high over the floor its top is, how wide, how far out over the water and back over the floor it reaches (m). */
export const BOARD = { up: 1, wid: 0.5, out: 1.5, back: 2.4, thick: 0.06 } as const;
/** A jump from its tip goes so much faster upwards than one from the floor. */
export const SPRING = 1.4;

export const poolLevel = (p: Pool) => p.y - LIP;

/** (x, z) in the pool's own frame: `a` from its middle towards the deep end, `b` to the right of that. */
export function inFrame(p: Pool, x: number, z: number): { a: number; b: number } {
    const ux = -Math.sin(p.yaw), uz = -Math.cos(p.yaw), dx = x - p.x, dz = z - p.z;
    return { a: dx * ux + dz * uz, b: -dx * uz + dz * ux };
}
/** The place at (a, b) of its frame. */
export function onPool(p: Pool, a: number, b: number): [number, number] {
    const ux = -Math.sin(p.yaw), uz = -Math.cos(p.yaw);
    return [p.x + a * ux - b * uz, p.z + a * uz + b * ux];
}
export const inPool = (p: Pool, x: number, z: number): boolean => {
    const { a, b } = inFrame(p, x, z);
    return Math.abs(a) < p.len / 2 && Math.abs(b) < p.wid / 2;
};

/** Where the bottom begins to go down and where it is all the way down, as shares of the length. */
export const SLOPE: readonly [number, number] = [0.35, 0.65];
/** How deep the water is `a` metres from the middle towards the deep end. */
export function depthAt(p: Pool, a: number): number {
    const t = (a / p.len + 0.5 - SLOPE[0]) / (SLOPE[1] - SLOPE[0]);
    return p.depth[0] + (p.depth[1] - p.depth[0]) * Math.max(0, Math.min(1, t));
}
export const bottomAt = (p: Pool, x: number, z: number): number => poolLevel(p) - depthAt(p, inFrame(p, x, z).a);

/** So near the rim one can climb up (m), so far in over the floor one stands then, and so long one pushes first (s): one who
 *  turns at the end of a lane stays in the water. */
const GRIP = 0.7, IN = 0.45;
export const RIM_PUSH = 0.7;
/** Where one who swims at (x, z) the way (dx, dz) gets up on the rim, or null. */
export function outOf(p: Pool, x: number, z: number, dx: number, dz: number): [number, number] | null {
    if (!inPool(p, x, z) || inPool(p, x + dx * GRIP, z + dz * GRIP)) return null;
    const { a, b } = inFrame(p, x, z), to = inFrame(p, x + dx * GRIP, z + dz * GRIP), ha = p.len / 2, hb = p.wid / 2;
    return Math.abs(to.b) - hb > Math.abs(to.a) - ha ? onPool(p, a, Math.sign(to.b) * (hb + IN)) : onPool(p, Math.sign(to.a) * (ha + IN), b);
}

/** Whether somebody with their feet at (x, y, z) stands on the tip of one of its springboards. */
export function onSpring(p: Pool, x: number, y: number, z: number): boolean {
    const { a, b } = inFrame(p, x, z);
    return a > p.len / 2 - BOARD.out - 0.3 && a < p.len / 2 && Math.abs(y - p.y - BOARD.up) < 0.25 && !!p.boards?.some((o) => Math.abs(b - o) < BOARD.wid / 2 + 0.3);
}
