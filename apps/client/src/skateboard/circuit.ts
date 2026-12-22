// Proposed lines within the school's existing slab. The tile supplies the
// footprint, rack and quarters. These additions are game design, not survey data.
import type { Park } from './park.ts';

export const SCHOOL = 'skatepark-+1_+3';
export const PAD = { x: 495.51, w: 1.86, top: -786, end: -784, steps: 4, tread: .4, height: .68 };
export const RADIUS = 3.65, INNER = 2.85, OUTER = 5.55;
export const TURNS = [{ x: 490, z: -789.25, sign: -1 }, { x: 490, z: -772.75, sign: 1 }];
export type Bend = typeof TURNS[number];

export function circuit(p: Park): Park {
    if (p.id !== SCHOOL) return p;
    const d = PAD, len = 2.8;
    return {
        ...p,
        // Clear lanes beside the box. The old east kicker now feeds the step set.
        funboxes: p.funboxes.map(f => ({ ...f, w: 4 })),
        kickers: [{ x: d.x, z: d.top - len / 2, yaw: Math.PI, w: d.w, len, h: d.height }],
        rails: [...p.rails, { kind: 'rail', a: [d.x + .46, d.end - .6, d.height + .38], b: [d.x + .46, d.end + d.steps * d.tread + .7, .38] }],
    };
}

/** A bank carrying round to the opposite lane. Fade to slab level where
 * the straight path to the quarter crosses it, and at both seams. */
export function bendPoint(b: Bend, angle: number, radius: number) {
    const dx = Math.cos(angle) * radius, dz = Math.sin(angle) * radius;
    const edge = Math.max(0, Math.min(1, (Math.abs(dx) - 1.3) / 2, dz / 2.3));
    const t = (radius - INNER) / (OUTER - INNER);
    const h = edge * edge * (3 - 2 * edge) * t * t * .88;
    return { x: b.x + dx, z: b.z + b.sign * dz, h };
}
