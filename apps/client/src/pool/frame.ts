// Pool's tables in the world and the aim (section 49). Pure, tested.
//
// A table's frame (packages/protocol/src/poolSim.ts): x across the bed, y along it, the head at -y.
// In the world the long axis runs along (sin yaw, cos yaw) from the head, so a point (x, y) on the
// table is at  (cx + x cos yaw + y sin yaw,  cz - x sin yaw + y cos yaw)  — the frame a three.js
// group at (cx, cz) turned by `yaw` about +y gives, with y along its local +z.
import { POOL_CORNER, POOL_SIDE, poolGroup, POOL_HL, POOL_HW, POOL_R, type Board, type BoardTable, type PoolSpot } from '@elmhood/protocol';

/** The bed's top above the floor (m): a pub table's 0.79 m. */
export const BED_Y = 0.79;

export const tableOf = (b: Board): BoardTable => b.table ?? { x: b.x, y: 0, z: b.z, yaw: 0, length: 2.2, width: 1.25 };

/** A point on the table (x, y) in the world (x, z). */
export function toWorld(t: BoardTable, x: number, y: number): [number, number] {
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw);
    return [t.x + x * c + y * s, t.z - x * s + y * c];
}

/** A point in the world (x, z) on the table (x, y). */
export function toTable(t: BoardTable, wx: number, wz: number): [number, number] {
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw), dx = wx - t.x, dz = wz - t.z;
    return [dx * c - dz * s, dx * s + dz * c];
}

/** A direction on the table as the world's yaw that looks along it (three.js: looking along -z at yaw 0). */
export function yawOf(t: BoardTable, dx: number, dy: number): number {
    const c = Math.cos(t.yaw), s = Math.sin(t.yaw);
    const wx = dx * c + dy * s, wz = -dx * s + dy * c;
    return Math.atan2(-wx, -wz);
}

/** What the aim line shows: where the cue ball goes until it first meets a ball or a cushion; for
 *  a ball, the ghost ball's place, where the object ball goes and where the cue ball glances off. */
export type Aim = { hit: number; gx: number; gy: number; ox: number; oy: number; tx: number; ty: number };

/** The cue ball at (cx, cy) sent along (dx, dy): what it meets first. `hit` the ball's number, -1
 *  a cushion (then gx, gy where), and the directions as unit vectors (0, 0 when there are none). */
export function aimAt(balls: PoolSpot[], cx: number, cy: number, dx: number, dy: number): Aim {
    const l = Math.hypot(dx, dy) || 1;
    const ux = dx / l, uy = dy / l;
    let best = Infinity, hit = -1, hx = 0, hy = 0;
    for (const b of balls) {
        if (b.n === 0) continue;
        // where the cue ball's middle comes within 2R of this ball's
        const px = b.x - cx, py = b.y - cy;
        const along = px * ux + py * uy;
        if (along <= 0) continue;
        const off2 = px * px + py * py - along * along, r2 = 4 * POOL_R * POOL_R;
        if (off2 >= r2) continue;
        const d = along - Math.sqrt(r2 - off2);
        if (d < best) { best = d; hit = b.n; hx = b.x; hy = b.y; }
    }
    // the cushion: where the middle reaches R from a rail's line
    const wall = (lim: number, p: number, u: number) => (u > 0 ? (lim - POOL_R - p) / u : u < 0 ? (-lim + POOL_R - p) / u : Infinity);
    const toRail = Math.max(0, Math.min(wall(POOL_HW, cx, ux), wall(POOL_HL, cy, uy)));
    if (hit < 0 || best > toRail) return { hit: -1, gx: cx + ux * toRail, gy: cy + uy * toRail, ox: 0, oy: 0, tx: 0, ty: 0 };
    const gx = cx + ux * best, gy = cy + uy * best;
    let ox = hx - gx, oy = hy - gy;
    const ol = Math.hypot(ox, oy) || 1;
    ox /= ol; oy /= ol;
    // the cue ball leaves at right angles to the object ball's line (stun), on the side it came from
    let tx = ux - (ux * ox + uy * oy) * ox, ty = uy - (ux * ox + uy * oy) * oy;
    const tl = Math.hypot(tx, ty);
    if (tl < 1e-6) { tx = 0; ty = 0; } else { tx /= tl; ty /= tl; }
    return { hit, gx, gy, ox, oy, tx, ty };
}

/** Turns (dx, dy) by `a` radians (positive: counter-clockwise seen from above the table's frame). */
export function turn(dx: number, dy: number, a: number): [number, number] {
    const c = Math.cos(a), s = Math.sin(a);
    return [dx * c - dy * s, dx * s + dy * c];
}

/** What a drag on the power bar means: how far it is pulled (px) of how far it can go, as power 0..1. */
export function pullPower(pull: number, most: number): number {
    return Math.max(0, Math.min(1, pull / Math.max(1, most)));
}

/** The spin pad: a point in a circle of radius `r` (px from its middle) as side and spin -1..1,
 *  kept inside the circle (the tip can't leave the ball). Screen y grows downwards: up is follow. */
export function padSpin(px: number, py: number, r: number): [number, number] {
    let x = px / r, y = -py / r;
    const l = Math.hypot(x, y);
    if (l > 1) { x /= l; y /= l; }
    return [Math.round(x * 20) / 20, Math.round(y * 20) / 20];
}

/** The groups' words on the card. */
export const groupWord = (g: number) => (g === 1 ? 'Hela' : g === 2 ? 'Halva' : '');

/** One rail only. Don't draw a bank through the jaws of a pocket. */
export function bank(a: Aim, dx: number, dy: number): number[] | null {
    if (a.hit >= 0) return null;
    const side = Math.abs(a.gx) >= POOL_HW - POOL_R - 1e-6;
    if (side ? Math.abs(a.gy) < POOL_SIDE || Math.abs(a.gy) > POOL_HL - POOL_CORNER : Math.abs(a.gx) > POOL_HW - POOL_CORNER) return null;
    return [a.gx, a.gy, a.gx + (side ? -dx : dx) * .28, a.gy + (side ? dy : -dy) * .28];
}

export function target(n: number, group: number, left: boolean) {
    return n > 0 && (group === 0 ? n !== 8 : left ? poolGroup(n) === group : n === 8);
}
