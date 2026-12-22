// Proposed lines within the school's existing slab. The tile supplies the
// footprint, rack and quarters. These additions are game design, not survey data.
import type { Park } from './park.ts';

export const SCHOOL = 'skatepark-+1_+3';
export const PAD = { x: 495.51, w: 1.86, top: -786, end: -784, steps: 4, tread: .4, height: .68 };
export const RADIUS = 3.65, INNER = 2.85, OUTER = 4.92;
export const TURNS = [{ x: 490, z: -789.25, sign: -1 }, { x: 490, z: -772.75, sign: 1 }];
export type Bend = typeof TURNS[number];

export function circuit(p: Park): Park {
    if (p.id !== SCHOOL) return p;
    const d = PAD, len = 2.8;
    return {
        ...p,
        // Clear lanes beside the box. The old east kicker now feeds the step set.
        funboxes: p.funboxes.map(f => ({ ...f, w: 3.3 })),
        kickers: [{ x: d.x, z: d.top - len / 2, yaw: Math.PI, w: d.w, len, h: d.height }],
        rails: [...p.rails, { kind: 'rail', a: [d.x + .46, d.end - .6, d.height + .38], b: [d.x + .46, d.end + d.steps * d.tread + .7, .38] }],
    };
}

/** A bank carrying round to the opposite lane. Fade to slab level where
 * the straight path to the quarter crosses it, and at both seams. */
export function bendPoint(b: Bend, angle: number, radius: number) {
    const dx = Math.cos(angle) * radius, dz = Math.sin(angle) * radius;
    const edge = Math.max(0, Math.min(1, (Math.abs(dx) - 1.3) / 2, dz / 2.3, (5.35 - Math.abs(dx)) / .95));
    const t = (radius - INNER) / (OUTER - INNER);
    // A continuous roll-over on the outside lets a rider returning
    // diagonally from the quarter cross the bank from either side.
    const slope = Math.max(0, Math.min(1, t <= 1 ? t : (1.6 - t) / .6));
    const h = edge * edge * (3 - 2 * edge) * slope * slope * (3 - 2 * slope) * .59;
    return { x: b.x + dx, z: b.z + b.sign * dz, h };
}

export type Carve = { bend: Bend; side: number; angle: number; entry: number; exit: number };

/** Straight into either mouth of a bank, from either lane. Aiming at
 * the middle or crossing at an angle leaves the rider in free control. */
export function intoBend(x: number, z: number, yaw: number, speed: number): Carve | null {
    if (speed < 3) return null;
    for (const bend of TURNS) {
        const dx = x - bend.x, depth = (z - bend.z) * bend.sign;
        if (-Math.cos(yaw) * bend.sign < .88 || depth < -.05 || depth > .42) continue;
        if (Math.abs(Math.abs(dx) - RADIUS) > .84) continue;
        return { bend, side: Math.sign(dx), angle: Math.max(0, depth / RADIUS), entry: Math.abs(dx), exit: 0 };
    }
    return null;
}

/** Pump round an arc on the same surface the mesh samples. Steering near
 * the end selects the box or the outside rail. A pop can leave at any point. */
export function carve(c: Carve, speed: number, steer: number, dt: number) {
    c.angle = Math.min(Math.PI, c.angle + speed * dt / RADIUS);
    const t = c.angle / Math.PI;
    const entry = Math.max(0, 1 - t * 3);
    if (t > .45) c.exit = Math.max(-1.6, Math.min(1.6, c.exit + steer * dt * 3.8));
    const r = RADIUS + (c.entry - RADIUS) * entry ** 2 - c.exit * c.side * c.bend.sign;
    const pos = bendPoint(c.bend, c.side > 0 ? c.angle : Math.PI - c.angle, r);
    const yaw = Math.atan2(c.side * Math.sin(c.angle), -c.bend.sign * Math.cos(c.angle));
    return { ...pos, yaw, end: c.angle === Math.PI };
}
