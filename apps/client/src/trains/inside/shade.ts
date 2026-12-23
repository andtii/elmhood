// The shade things stand in inside a car: along the walls and under the seats on the floor, and at the foot of what
// stands there. Multiplied into the model's colours when it is made (in the worker), so it costs the picture nothing.
import type { BufferGeometry } from 'three';
import { floorAt, seatBox, type Inside } from './plan.ts';
import { LAMP } from './textures.ts';

/** How much of the light is left on the floor at (x, z). */
export function floorShade(p: Inside, x: number, z: number): number {
    let k = 1 - 0.32 * Math.exp(-Math.max(0, p.half - Math.abs(z)) / 0.2), under = 0;
    for (const s of p.seats) {
        if (Math.abs(s.x - x) > 1.2) continue;
        const [x0, x1, z0, z1] = seatBox(s), d = Math.hypot(Math.max(x0 - x, 0, x - x1), Math.max(z0 - z, 0, z - z1));
        under = Math.max(under, (s.folds ? 0.2 : 0.5) * Math.exp(-d / 0.16));
    }
    k *= 1 - under;
    return k;
}
/** And on what stands on it, `h` metres up. */
export const footShade = (h: number) => 1 - 0.36 * Math.exp(-Math.max(0, h) / 0.22);

/** Where the floor is cut across the car, so that the shade can fall off between the seats' edge and the aisle. */
export function shadeCuts(p: Inside): number[] {
    const edge = Math.min(p.half - 0.4, ...p.seats.filter((s) => s.face === 'fwd' || s.face === 'back').map((s) => Math.abs(s.z) - 0.23));
    return [edge - 0.28, edge, p.half - 0.25].filter((z) => z > 0.05).flatMap((z) => [-z, z]);
}

export function shadeInside(geo: BufferGeometry, p: Inside): BufferGeometry {
    const pos = geo.getAttribute('position'), nor = geo.getAttribute('normal'), col = geo.getAttribute('color'), kind = geo.getAttribute('aKind');
    for (let i = 0; i < pos.count; i++) {
        if (kind.getZ(i) === LAMP) continue;
        const x = pos.getX(i), z = pos.getZ(i), h = pos.getY(i) - floorAt(p, x, z);
        if (h > 1.2) continue;
        const k = nor.getY(i) > 0.9 && Math.abs(h) < 0.02 ? floorShade(p, x, z) : footShade(h);
        col.setXYZ(i, col.getX(i) * k, col.getY(i) * k, col.getZ(i) * k);
    }
    return geo;
}
