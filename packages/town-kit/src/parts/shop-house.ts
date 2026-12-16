// What a shop in a retail park is put together from: glass entrances and rows of glass, the walls of a
// block, and what of it is solid. Everything is in the building's own frame: u along the front, v out
// from it, y over its floor. Its plain doors are steelDoor (works.ts). Made for Handelsplatsen.
import { Color } from 'three';
import { frameBox, type LocalFrame } from '../hand.ts';
import { MeshBuilder, type V3 } from '../mesh-builder.ts';
import { CladWall } from './clad-wall.ts';
import { glaze } from './glaze.ts';
import type { Site } from './site.ts';
import { uvOf } from './works.ts';

const FRAME = new Color('#3a3f44'), SOLID = new Color('#2b2e31');

/** How high the ground is over the frame's floor at (u, v). */
export function groundIn(s: Site, f: LocalFrame, floor: number) {
    return (u: number, v: number) => {
        const p = f.P(u, v, 0);
        return s.ground(...uvOf(s.f, p[0], p[2])) + s.g.base - floor;
    };
}

/** The four walls of a block from u0 to u1 and from v0 (its front) back to v1, each with a from left to right as seen from outside. */
export function blockWalls(m: MeshBuilder, f: LocalFrame, u0: number, u1: number, v0: number, v1: number) {
    const L = u1 - u0, D = v0 - v1;
    return {
        front: new CladWall(m, f, u0, v0, 1, 0, 0, 1, L), right: new CladWall(m, f, u1, v0, 0, -1, 1, 0, D),
        back: new CladWall(m, f, u1, v1, -1, 0, 0, -1, L), left: new CladWall(m, f, u0, v1, 0, 1, -1, 0, D),
    };
}

/** A pair of glazed doors between panes: each side in `cols`, or one about every 1.5 m. */
export function glassEntrance(w: CladWall, a: number, wd: number, y: number, top = 2.8, colour = FRAME, cols?: number) {
    const dw = 2.2, side = (wd - dw) / 2;
    if (side > 0.3) for (const d of [-1, 1]) glaze(w, a + d * (dw / 2 + side / 2), y, side - 0.08, top, { frame: colour, cols: cols ?? Math.max(1, Math.round(side / 1.5)), rows: 1, fw: 0.08, depth: 0.14 });
    w.door(a, y, dw, top - 0.45, { colour, casing: colour, casingW: 0.06, double: true, glazed: 0.9, fanlight: 0.4, sash: colour, crown: false });
}

/** A stretch of glass from a0 to a1, divided about every `step` metres. */
export const glassRow = (w: CladWall, a0: number, a1: number, y0: number, y1: number, colour = FRAME, step = 1.6, rows = 1) =>
    glaze(w, (a0 + a1) / 2, y0, a1 - a0, y1 - y0, { frame: colour, cols: Math.max(1, Math.round((a1 - a0) / step)), rows, fw: 0.08, depth: 0.16 });

/** The two ends of a sign on a wall, for Signs.add. */
export const signFace = (w: CladWall, a: number, y: number, wd: number, out = 0.08): [V3, V3] => [w.at(a - wd / 2, y, out), w.at(a + wd / 2, y, out)];

/** The boxes of a building that are solid: [u0, u1, v0, v1, y0, y1]. */
export type SolidBox = readonly [number, number, number, number, number, number];
export function solidBoxes(f: LocalFrame, boxes: readonly SolidBox[]) {
    const m = new MeshBuilder();
    for (const b of boxes) frameBox(m, f, ...b, SOLID);
    return m.trimesh();
}
