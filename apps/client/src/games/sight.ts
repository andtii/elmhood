// Who stands in the way of a table's camera (pool, section 49; shuffleboard, 51): while I aim or
// watch the balls from it, somebody between it and the table isn't drawn on my page (veil.ts), nor
// is a name tag that covers the table. Pure, tested.
import type { BoardTable } from '@elmhood/protocol';
import { inHall } from '../hall/geom.ts';
import type { Hall } from '../hall/types.ts';
import { toWorld } from '../pool/frame.ts';

export type P3 = readonly [number, number, number];
/** The camera, and the points of the bed it should see (world). */
export type Sight = { eye: P3; bed: readonly P3[] };

/** A standing figure as a cylinder (m): its radius, its height with a hat on. */
const BODY_R = 0.34, BODY_TOP = 1.75;
/** A name tag, a bubble: it always faces the camera, so its half width goes all round. */
const TAG_R = 0.8, TAG_TOP = 2.6;
/** One who is out of the picture comes back only when this much clear of it: no flicker on the line. */
const KEEP = 0.1;
/** So near the camera a figure fills the picture, whatever is behind it. */
const CLOSE = 0.9;

/** A grid of points over a bed `width` × `length`, `h` above the table's floor. */
export function bedPoints(t: BoardTable, width: number, length: number, h: number): P3[] {
    const out: P3[] = [];
    for (const i of [-1, 0, 1]) for (const j of [-1, -0.5, 0, 0.5, 1]) {
        const [x, z] = toWorld(t, (i * width) / 2, (j * length) / 2);
        out.push([x, t.y + h, z]);
    }
    return out;
}

/** Whether the line from `a` to `b` passes through an upright cylinder at (x, z), from y0 to y1. */
export function throughCylinder(a: P3, b: P3, x: number, z: number, r: number, y0: number, y1: number): boolean {
    const dx = b[0] - a[0], dz = b[2] - a[2], ox = a[0] - x, oz = a[2] - z;
    const A = dx * dx + dz * dz, B = ox * dx + oz * dz, C = ox * ox + oz * oz - r * r;
    let t0 = 0, t1 = 1;
    if (A < 1e-9) { if (C > 0) return false; } else {
        const D = B * B - A * C;
        if (D <= 0) return false;
        const s = Math.sqrt(D);
        t0 = Math.max(0, (-B - s) / A); t1 = Math.min(1, (-B + s) / A);
        if (t0 >= t1) return false;
    }
    const ya = a[1] + (b[1] - a[1]) * t0, yb = a[1] + (b[1] - a[1]) * t1;
    return Math.max(ya, yb) > y0 && Math.min(ya, yb) < y1;
}

/** What of a figure with its feet at (x, y, z) is in the way: all of it, only what hangs over its
 *  head, or nothing. `was`: what was in the way the frame before. */
export function inTheWay(s: Sight, x: number, y: number, z: number, was: '' | 'tag' | 'all' = ''): '' | 'tag' | 'all' {
    const e = s.eye;
    if (Math.hypot(e[0] - x, e[2] - z) > 12 || Math.abs(e[1] - y) > 4) return '';
    const b = was === 'all' ? KEEP : 0, t = was ? KEEP : 0;
    if (Math.hypot(e[0] - x, e[2] - z) < CLOSE + b && e[1] > y && e[1] < y + BODY_TOP + 0.4) return 'all';
    if (s.bed.some((q) => throughCylinder(e, q, x, z, BODY_R + b, y, y + BODY_TOP))) return 'all';
    return s.bed.some((q) => throughCylinder(e, q, x, z, TAG_R + t, y + BODY_TOP, y + TAG_TOP)) ? 'tag' : '';
}

/** The camera at my table this frame: null while no table has it. Player.tsx clears it before the
 *  tables' cameras, which set it. */
export const tableSight = { now: null as Sight | null };

/** Whether somebody at `me` sees the game at a table from the same room: both in no hall, or in the
 *  same one. From the pavement before a pub, or the floor over its cellar, a table's score isn't shown. */
export function sameRoom(halls: readonly Hall[], t: { x: number; y: number; z: number }, me: { x: number; y: number; z: number }): boolean {
    const room = (p: { x: number; y: number; z: number }) => halls.filter((h) => inHall(h, p.x, p.y + 0.5, p.z));
    const a = room(t), b = room(me);
    return a.length ? a.some((h) => b.includes(h)) : true;
}
