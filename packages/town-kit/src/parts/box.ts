// The plain boxes: `frameBox` (hand.ts) for what isn't in a building's frame.
import type { Color } from 'three';
import { frameBox, LocalFrame, type BoxFaces } from '../hand.ts';
import type { MeshBuilder, V3 } from '../mesh-builder.ts';

const PLAIN = new LocalFrame(0, 0, 0, 0);

/** A box from x0 to x1, y0 to y1 and z0 to z1, in whatever frame the builder is drawn. */
export const plainBox = (m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color, o?: BoxFaces) => frameBox(m, PLAIN, x0, x1, z0, z1, y0, y1, c, o);

/** The same without its underside: what stands on something. */
export const openBox = (m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) => plainBox(m, x0, x1, y0, y1, z0, z1, c, { under: false });

/** A box standing at (x, z) from y0 to y1, without an underside: its half-widths `hx` along the unit vector (ux, uz) and `hz` across it. */
export function standingBox(m: MeshBuilder, x: number, z: number, y0: number, y1: number, hx: number, hz: number, ux: number, uz: number, c: Color) {
    const P = (a: number, b: number, y: number): V3 => [x + ux * a - uz * b, y, z + uz * a + ux * b];
    const N = (a: number, b: number, y: number): V3 => [ux * a - uz * b, y, uz * a + ux * b];
    frameBox(m, { P, N }, -hx, hx, -hz, hz, y0, y1, c, { under: false });
}
