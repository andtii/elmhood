// Pure helpers for halls: inside a room, aiming at a board, picking a note, door opening.
import type { Hall, HallBoard, HallDoor, Pane, V3 } from './types.ts';
import type { Lamp } from '../sky/lamps.ts';
import { inPool, poolLevel } from '../swim/pool.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';

/** Side of a note on the board, metres. */
export const NOTE_SIZE = 0.42;

export function inHall(h: Hall, x: number, y: number, z: number): boolean {
    // (in its pool: down to the bottom)
    const low = h.pool && inPool(h.pool, x, z) ? poolLevel(h.pool) - h.pool.depth[1] : h.floorY;
    return y > low - 1 && y < h.ceilingY && inRing(h.floor, x, z);
}

/** Below a hall's floor, where nobody should be (the ground under it); in its pool one may. */
export const under = (h: Hall, x: number, y: number, z: number) => y <= h.floorY - 0.3 && y >= h.floorY - 3 && inRing(h.floor, x, z) && !(h.pool && inPool(h.pool, x, z));

/** Where one stands outside a hall, facing its way in; null when it has none of its own. */
export const wayOut = (h: Hall) => h.out ?? (h.doors[0] ? outsideDoor(h, h.doors[0]) : null);

/** A cellar's ceiling ends at most this far under the floor over it (m): what is between is the floor itself. */
const SLAB = 0.6;

/** In the cellar `g` of the hall `h`, or on the stairs between the two: from its floor all the way up to
 *  the floor over it, whatever its own ceiling says, so that no height belongs to neither. */
export const inCellarOf = (g: Hall, h: Hall, x: number, y: number, z: number) =>
    g.floorY < h.floorY && h.floorY - g.ceilingY <= SLAB && y > g.floorY - 0.3 && y < h.floorY && inRing(g.floor, x, z);

/** The hall under whose floor somebody stands on the ground (a jump, a reload or a fall put them there),
 *  if any: not one whose cellar or stairs they are in, nor one they are only a step down in. `ground`:
 *  the terrain there, null when it isn't known. */
export function trappedUnder(halls: readonly Hall[], x: number, y: number, z: number, ground: number | null): Hall | null {
    for (const h of halls) {
        if (!under(h, x, y, z)) continue;
        if (halls.some((g) => g !== h && (inCellarOf(g, h, x, y, z) || (inHall(g, x, y, z) && !under(g, x, y, z))))) continue;
        if (inHall(h, x, y, z) && ground != null && Math.abs(y - ground) > 0.4) continue;
        return h;
    }
    return null;
}

/** What somebody at (x, y, z) stands over, for the last resort against falling through the world
 *  (`PlayerBody.rescue`): in or below a cellar its floor, however deep under the ground it lies; else the ground. */
export function floorBelow(halls: readonly Hall[], x: number, y: number, z: number, ground: number | null): number | null {
    let low = ground;
    if (ground != null) for (const h of halls) if (h.floorY < low! && y < h.ceilingY && inRing(h.floor, x, z)) low = h.floorY;
    return low;
}

/** A jump that aims into a room lands on its floor when that lies at most this far above the ground (m). */
export const STEP_UP = 1.2;

/** The floor somebody who jumps to (x, z) stands on: a room's, a little above the ground there; null when
 *  there is none, or it is farther up (then one goes in by the door). */
export function floorOver(halls: readonly Hall[], x: number, z: number, ground: number): number | null {
    for (const h of halls) if (h.floorY > ground && h.floorY - ground <= STEP_UP && inRing(h.floor, x, z)) return h.floorY;
    return null;
}

/** How far over a room's floor somebody who has just jumped in may stand before they are taken to be on
 *  something in it (m): a table, a machine. */
export const PERCHED = 0.4;

/** The room somebody stands in on top of what stands there, just after a jump put them at that very
 *  spot (`landed`): the room's furniture is made after the jump has landed (a scene is loaded as one
 *  comes near), so it can rise under them and lift them onto a table. Only while they have done nothing
 *  since (`still`: no key or stick, no hop, no seat) and stand on it (`standing`: not in the air); null
 *  when they moved, stand on its floor, or are more than a body over it (stairs, a gallery). */
export function perched(halls: readonly Hall[], x: number, y: number, z: number, landed: { x: number; z: number; still: boolean } | null, standing: boolean): Hall | null {
    if (!landed?.still || !standing || Math.hypot(landed.x - x, landed.z - z) >= 1) return null;
    for (const h of halls) if (y > h.floorY + PERCHED && y < h.floorY + 1.8 && inRing(h.floor, x, z)) return h;
    return null;
}

/** The room whose floor at (x, z) lies at `y` (a jump's landing height), if any. */
export function roomAt(halls: readonly Hall[], x: number, y: number, z: number): Hall | null {
    return halls.find((h) => Math.abs(h.floorY - y) < 0.01 && inRing(h.floor, x, z)) ?? null;
}

/** The box round a hall's floor, turned as its first wall: its middle, that wall's direction, half its sides. */
export type FloorBox = { x: number; z: number; dx: number; dz: number; hu: number; hv: number };
const boxes = new WeakMap<Hall, FloorBox>();
export function floorBox(h: Hall): FloorBox {
    const known = boxes.get(h);
    if (known) return known;
    const [a, b] = h.floor as [[number, number], [number, number]], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, z] of h.floor) {
        const u = x * dx + z * dz, v = z * dx - x * dz;
        u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const u = (u0 + u1) / 2, v = (v0 + v1) / 2;
    const box = { x: u * dx - v * dz, z: u * dz + v * dx, dx, dz, hu: (u1 - u0) / 2, hv: (v1 - v0) / 2 };
    boxes.set(h, box);
    return box;
}

/** Where it neither rains nor snows: the hall one is in, or the nearest within 120 m, from the lowest
 *  floor of those over and under it to the highest ceiling. */
export function dryRoom(halls: readonly Hall[], x: number, y: number, z: number): (FloorBox & { y0: number; y1: number }) | null {
    let best: Hall | null = null, bestD = 120;
    for (const h of halls) {
        const b = floorBox(h), d = inHall(h, x, y, z) ? -1 : Math.hypot(b.x - x, b.z - z);
        if (d < bestD) { best = h; bestD = d; }
    }
    if (!best) return null;
    let y0 = best.floorY, y1 = best.ceilingY;
    for (const h of halls) {
        if (h === best || Math.abs(h.floorY - best.floorY) > 6) continue;
        const b = floorBox(h);
        if (inRing(best.floor, b.x, b.z)) { y0 = Math.min(y0, h.floorY); y1 = Math.max(y1, h.ceilingY); }
    }
    return { ...floorBox(best), y0: y0 - 0.5, y1: y1 + 0.3 };
}

/** The board's normal, towards whoever stands in front of it. */
export const boardNormal = (b: Pane): V3 => [-b.right[2], 0, b.right[0]];

/** A world point on the board at (u, v), `out` metres in front of it. */
export function boardPoint(b: Pane, u: number, v: number, out = 0): V3 {
    const n = boardNormal(b);
    return [
        b.origin[0] + b.right[0] * u * b.width + n[0] * out,
        b.origin[1] + v * b.height,
        b.origin[2] + b.right[2] * u * b.width + n[2] * out,
    ];
}

/**
 * Where a ray from `eye` along `dir` meets the board, as (u, v) in 0..1, and how far away; null if
 * it misses, comes from behind, or is further than `reach`.
 */
export function aimAt(b: Pane, eye: V3, dir: V3, reach = 6): { u: number; v: number; dist: number } | null {
    const n = boardNormal(b);
    const dn = dir[0] * n[0] + dir[1] * n[1] + dir[2] * n[2];
    if (dn > -1e-3) return null; // looking away from it, or along it
    const t = ((b.origin[0] - eye[0]) * n[0] + (b.origin[1] - eye[1]) * n[1] + (b.origin[2] - eye[2]) * n[2]) / dn;
    if (t < 0 || t > reach) return null;
    const hx = eye[0] + dir[0] * t - b.origin[0], hy = eye[1] + dir[1] * t - b.origin[1], hz = eye[2] + dir[2] * t - b.origin[2];
    const u = (hx * b.right[0] + hz * b.right[2]) / b.width, v = hy / b.height;
    if (u < 0 || u > 1 || v < 0 || v > 1) return null;
    return { u, v, dist: t };
}

/** The topmost (latest) note under (u, v), or null. Notes are in the order they went up. */
export function noteAt<T extends { u: number; v: number }>(b: HallBoard, notes: T[], u: number, v: number): T | null {
    const hx = NOTE_SIZE / 2 / b.width, hy = NOTE_SIZE / 2 / b.height;
    for (let i = notes.length - 1; i >= 0; i--) {
        const n = notes[i]!;
        if (Math.abs(n.u - u) <= hx && Math.abs(n.v - v) <= hy) return n;
    }
    return null;
}

/** Keeps a new note's centre far enough in that the whole note is on the board. */
export function fitOnBoard(b: HallBoard, u: number, v: number): { u: number; v: number } {
    const hx = NOTE_SIZE / 2 / b.width + 0.005, hy = NOTE_SIZE / 2 / b.height + 0.005;
    return { u: Math.min(1 - hx, Math.max(hx, u)), v: Math.min(1 - hy, Math.max(hy, v)) };
}

/** A free-ish spot for a note when the player isn't aiming at the board: the emptiest cell of a grid. */
export function freeSpot(b: HallBoard, notes: { u: number; v: number }[]): { u: number; v: number } {
    const cols = Math.max(1, Math.floor(b.width / (NOTE_SIZE * 1.15))), rows = Math.max(1, Math.floor(b.height / (NOTE_SIZE * 1.15)));
    let best = { u: 0.5, v: 0.5 }, bestD = -1;
    for (let r = rows - 1; r >= 0; r--) for (let c = 0; c < cols; c++) {
        const u = (c + 0.5) / cols, v = (r + 0.5) / rows;
        let d = Infinity;
        for (const n of notes) d = Math.min(d, Math.hypot((n.u - u) * b.width, (n.v - v) * b.height));
        if (d > bestD + 1e-6) { bestD = d; best = { u, v }; }
    }
    return fitOnBoard(b, best.u, best.v);
}

/** Where a note aimed at (u, v) goes: right there, or the nearest spot that covers no other note, so a new
 *  note never hides one already up; the emptiest spot when the board is too full for that. */
export function spotNear(b: HallBoard, notes: { u: number; v: number }[], u: number, v: number): { u: number; v: number } {
    const clear = NOTE_SIZE * 1.05;
    const gap = (q: { u: number; v: number }) => {
        let d = Infinity;
        for (const n of notes) d = Math.min(d, Math.hypot((n.u - q.u) * b.width, (n.v - q.v) * b.height));
        return d;
    };
    const want = fitOnBoard(b, u, v);
    if (gap(want) >= clear) return want;
    const step = NOTE_SIZE / 4, cols = Math.floor(b.width / step), rows = Math.floor(b.height / step);
    let best: { u: number; v: number } | null = null, bestD = Infinity;
    for (let r = 0; r <= rows; r++) for (let c = 0; c <= cols; c++) {
        const q = fitOnBoard(b, c / cols, r / rows);
        if (gap(q) < clear) continue;
        const d = Math.hypot((q.u - want.u) * b.width, (q.v - want.v) * b.height);
        if (d < bestD) { bestD = d; best = q; }
    }
    return best ?? freeSpot(b, notes);
}

/** How far a sliding door should be open (0..1) for a player at distance `d` from it. */
export const doorWanted = (d: number) => (d < 2.6 ? 1 : 0);

/** A spot `dist` metres outside a hall's door, facing it (for "go there" and getting out from under the floor). */
export function outsideDoor(h: Hall, d: HallDoor, dist = 5): { x: number; z: number; yaw: number } {
    const px = -d.along[2], pz = d.along[0];
    const s = inRing(h.floor, d.centre[0] + px * 1.5, d.centre[2] + pz * 1.5) ? -1 : 1;
    const x = d.centre[0] + px * s * dist, z = d.centre[2] + pz * s * dist;
    // face the door: the player looks along (-sin yaw, -cos yaw)
    return { x, z, yaw: Math.atan2(px * s, pz * s) };
}

/** A hall's ceiling lights, for the town's map of lamps (sky/lamps.ts): one in the middle of a room, and in a large one
 *  (a sports hall, a rink) rows of them, at most 10 m apart, so its corners aren't left in the
 *  dark, and hardly any of it falls outside. One in a cellar (`buried`) however large: the map is seen from above, and the ground over it is no part of it. */
export function hallLamps(h: Hall, buried = false): Lamp[] {
    const b = floorBox(h), y = h.ceilingY + 0.5;
    if (buried || Math.max(b.hu, b.hv) * 2 < LARGE) return [{ x: b.x, z: b.z, y, r: 9, k: 1.2 }];
    // (well over the ceiling, or a low lamp by the door outside takes the light from the top of the wall there)
    const nu = Math.ceil(b.hu / 5), nv = Math.ceil(b.hv / 5), out: Lamp[] = [];
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
        const u = (2 * (i + 0.5) / nu - 1) * b.hu, v = (2 * (j + 0.5) / nv - 1) * b.hv;
        out.push({ x: b.x + u * b.dx - v * b.dz, z: b.z + u * b.dz + v * b.dx, y: y + 2, r: 13, k: 0.7, within: h.floor });
    }
    return out;
}
/** From this length (m) one lamp doesn't reach a hall's ends. */
const LARGE = 24;
