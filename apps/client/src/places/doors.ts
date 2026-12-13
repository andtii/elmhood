// Shop doors: which hand-made door is a shop's, when a door opens, how it swings. Pure, tested;
// drawn by DoorSet.ts.
import type { HandDoor } from '@elmhood/town-kit';

/** A hand-made door this near a place's own door point (m) is that shop's. */
const SAME = 1.5;

/** The hand-made door of a shop whose door point is (x, y, z) in a wall facing (nx, nz). */
export function doorFor(doors: Iterable<HandDoor>, x: number, y: number, z: number, nx: number, nz: number): HandDoor | null {
    let best: HandDoor | null = null, bestD = SAME;
    for (const d of doors) {
        if (d.nx * nx + d.nz * nz < 0.8 || Math.abs(d.y - y) > 1.2) continue;
        const dist = Math.hypot(d.x - x, d.z - z);
        if (dist < bestD) { bestD = dist; best = d; }
    }
    return best;
}

/** Is the place open that a door into a room belongs to: one of the fronts within 4 m of it in the
 *  same wall is (a pub may have a second door, to its stairs). With no front near it, it is nobody's
 *  and stays open. */
export function wayOpen(d: HandDoor, fronts: Iterable<{ x: number; z: number; nx: number; nz: number; open: boolean }>): boolean {
    let any = false;
    for (const p of fronts) {
        if (p.nx * d.nx + p.nz * d.nz < 0.8 || Math.hypot(p.x - d.x, p.z - d.z) > 4) continue;
        if (p.open) return true;
        any = true;
    }
    return !any;
}

/** Whom a door opens for. A shop's: everyone while it is open. One into a room you can walk into
 *  (a hall): players at any hour, the townsfolk while the place is open. */
export const opensFor = (d: { open: boolean; way: boolean }) => ({ players: d.open || d.way, people: d.open });

/** Nearer than this to a point half a metre outside the door (m), somebody is at it. */
export const AT_DOOR = 1.9;
/** How long a door stays open after the last one left (s), and how long it takes to swing (s). */
const STAY = 1.2, SWING = 0.6;

/** The state of one door; `open` 0..1. */
export type Swing = { open: number; stay: number };

/** A door after dt more seconds, with somebody at it or not. True: it moved. */
export function swing(s: Swing, dt: number, someone: boolean): boolean {
    s.stay = someone ? STAY : Math.max(0, s.stay - dt);
    const want = s.stay > 0 ? 1 : 0, was = s.open, step = dt / SWING;
    s.open = want > was ? Math.min(1, was + step) : Math.max(want, was - step);
    return s.open !== was;
}

const FULL = (80 * Math.PI) / 180;
/** How far round its hinge a door that is `open` (0..1) has swung, radians: eased at both ends. */
export const angleOf = (open: number) => FULL * open * open * (3 - 2 * open);
