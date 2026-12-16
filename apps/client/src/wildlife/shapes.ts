// What the animals are made of: balls drawn out into ellipsoids, and limbs.
import { LatheGeometry, SphereGeometry, Vector2, type BufferGeometry, type Color } from 'three';
import { joined, painted } from '../world/painted.ts';

/** An ellipsoid of radii rx, ry, rz round (x, y, z); `w` × `h` faces. */
export const ell = (rx: number, ry: number, rz: number, x: number, y: number, z: number, c: Color, w = 12, h = 8) =>
    painted(new SphereGeometry(1, w, h).scale(rx, ry, rz).translate(x, y, z), c);

/** A limb hanging from y = 0 down to y = -len, radius r0 at the top and r1 at the bottom. */
export function taper(r0: number, r1: number, len: number, radial: number): BufferGeometry {
    const pts: Vector2[] = [];
    for (let i = 0; i <= 3; i++) { const a = -Math.PI / 2 + (i * Math.PI) / 6; pts.push(new Vector2(r1 * Math.cos(a) + 1e-4, -len + r1 * Math.sin(a))); }
    for (let i = 0; i <= 3; i++) { const a = (i * Math.PI) / 6; pts.push(new Vector2(r0 * Math.cos(a) + 1e-4, r0 * Math.sin(a))); }
    return new LatheGeometry(pts, radial);
}

/** An animal's part from its pieces, faceted. */
export const body = (pieces: readonly BufferGeometry[]) => joined(pieces, true);
