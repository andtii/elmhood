// Where the event billboard stands and what it is made of (pure, tested in place.test.ts): a
// mobile LED screen trailer on Stortorget, its screen raised on a scissor lift, with a small open
// equipment trailer at its drawbar and two speakers on stands. It stands on the open paving in the
// west half of the square, along the square, clear of the paths, trees, lamps and benches, with its
// screen facing north-east over the square.
//
// Local frame: origin on the ground under the middle of the axle, +x along the trailer (towards
// its rear; the drawbar points to -x), +y up, and the screen faces -z. World: rotated by YAW about
// y (three.js rotation.y), then moved to (X, ground, Z).

export type XZ = [number, number];

/** The trailer's axle centre in world metres, and its turn (three.js rotation.y). */
export const SPOT = { x: 131.0, z: -38.4, yaw: -0.17 };

/** The LED screen: its size (m), the height of its bottom edge above the ground, its depth. */
export const SCREEN = { w: 6.0, h: 3.4, bottom: 2.75, depth: 0.42 };
/** The screen's canvas texture, pixels (16:9-ish like the screen: 6.0 × 3.4 m). */
export const SCREEN_PX = { w: 1024, h: 580 };

/** How near (m, from the middle of the screen's foot) and how square on (max angle between
 *  where the player faces and the way to the screen) the player must stand for the button. */
export const NEAR = 9;
export const FACING = Math.PI / 3;

/** A box in the local frame: centre (x, y, z) and half sizes. */
export type Box = { x: number; y: number; z: number; hx: number; hy: number; hz: number; turn?: number };

/** Solid parts, for the collider (and the placement test): the trailer body with its wheels, the
 *  lift, the screen, the drawbar, the equipment trailer and the speakers. */
export const SOLIDS: Box[] = [
    { x: 0.0, y: 0.85, z: 0, hx: 3.2, hy: 0.55, hz: 1.15 },              // body and wheels
    { x: 0.0, y: 2.05, z: 0, hx: 1.0, hy: 0.7, hz: 0.5 },                // scissor lift
    { x: 0.0, y: SCREEN.bottom + SCREEN.h / 2, z: 0, hx: SCREEN.w / 2 + 0.1, hy: SCREEN.h / 2 + 0.1, hz: SCREEN.depth / 2 + 0.05 },
    { x: -3.85, y: 0.5, z: 0, hx: 0.65, hy: 0.5, hz: 0.35 },             // drawbar and jockey wheel
    { x: -5.65, y: 0.75, z: 0.25, hx: 1.05, hy: 0.75, hz: 0.75, turn: 0.12 }, // equipment trailer
    { x: -2.6, y: 0.9, z: -2.05, hx: 0.3, hy: 0.9, hz: 0.3 },            // speaker, front left
    { x: 2.6, y: 0.9, z: -2.05, hx: 0.3, hy: 0.9, hz: 0.3 },             // speaker, front right
];

/** Local (x, z) -> world (x, z). */
export function toWorld(lx: number, lz: number): XZ {
    const c = Math.cos(SPOT.yaw), s = Math.sin(SPOT.yaw);
    return [SPOT.x + lx * c + lz * s, SPOT.z - lx * s + lz * c];
}

/** World (x, z) -> local (x, z). */
export function toLocal(wx: number, wz: number): XZ {
    const c = Math.cos(SPOT.yaw), s = Math.sin(SPOT.yaw), dx = wx - SPOT.x, dz = wz - SPOT.z;
    return [dx * c - dz * s, dx * s + dz * c];
}

/** A solid's footprint on the ground: its four corners in world (x, z), grown by `margin`. */
export function footprint(b: Box, margin = 0): XZ[] {
    const t = b.turn ?? 0, c = Math.cos(t), s = Math.sin(t), hx = b.hx + margin, hz = b.hz + margin;
    return [[-hx, -hz], [hx, -hz], [hx, hz], [-hx, hz]].map(([u, v]) => toWorld(b.x + u * c + v * s, b.z - u * s + v * c));
}

/** The middle of the screen's foot on the ground, in world (x, z). */
export const SCREEN_FOOT: XZ = toWorld(0, 0);
/** Which way the screen faces, world (x, z), unit. */
export const SCREEN_NORMAL: XZ = (() => { const [x, z] = toWorld(0, -1); return [x - SPOT.x, z - SPOT.z]; })();

/**
 * Whether a player at (x, z) facing `yaw` (the player's own: forward is (-sin yaw, -cos yaw)) may
 * open the events: in front of the screen, within NEAR metres of its foot, and looking at it.
 */
export function canOpen(x: number, z: number, yaw: number): boolean {
    const dx = SCREEN_FOOT[0] - x, dz = SCREEN_FOOT[1] - z, d = Math.hypot(dx, dz);
    if (d > NEAR) return false;
    // in front: on the screen's side of the trailer
    if (-(dx * SCREEN_NORMAL[0] + dz * SCREEN_NORMAL[1]) < 0.5) return false;
    if (d < 0.5) return true;
    const fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    return (fx * dx + fz * dz) / d >= Math.cos(FACING);
}

/** A good place to stand and look at the screen (in front of it, `d` metres out), and the yaw
 *  that faces it: for the browser check and links. */
export function viewpoint(d = 5): { x: number; z: number; yaw: number } {
    const x = SCREEN_FOOT[0] + SCREEN_NORMAL[0] * d, z = SCREEN_FOOT[1] + SCREEN_NORMAL[1] * d;
    // forward (-sin yaw, -cos yaw) = -normal
    return { x, z, yaw: Math.atan2(SCREEN_NORMAL[0], SCREEN_NORMAL[1]) };
}
