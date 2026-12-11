// What Handelsplatsen's shop buildings are put together from: glass entrances, doors, flat roofs
// with an edge, and what of them is solid. Everything is in the building's own frame: u along the
// front, v out from it, y over its floor.
// (A copy lives in each tile that uses it: tiles don't import from each other.)
import { Color } from 'three';
import { CladWall, MeshBuilder, frameBox, glaze, type LocalFrame, type Site, type V3 } from '@elmhood/town-kit';

// each surface its own colour object: CladWall remembers what a wall is made of by it
export const PLINTH = new Color('#a9a7a1'), TRIM = new Color('#dcdcd8'), STEEL = new Color('#9aa0a3'), DARK = new Color('#2b2e31'), DOOR = new Color('#565d63'), FRAME = new Color('#3a3f44');

/** How high the ground is over the frame's floor at (u, v). */
export function groundIn(s: Site, f: LocalFrame, floor: number) {
    return (u: number, v: number) => {
        const p = f.P(u, v, 0), dx = p[0] - s.f.cx, dz = p[2] - s.f.cz;
        return s.ground(dx * s.f.c + dz * s.f.s, -dx * s.f.s + dz * s.f.c) + s.g.base - floor;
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

/** A pair of glazed doors between panes. */
export function entrance(w: CladWall, a: number, wd: number, y: number, top = 2.8, colour = FRAME) {
    const dw = 2.2, side = (wd - dw) / 2;
    if (side > 0.3) for (const d of [-1, 1]) glaze(w, a + d * (dw / 2 + side / 2), y, side - 0.08, top, { frame: colour, cols: Math.max(1, Math.round(side / 1.5)), rows: 1, fw: 0.08, depth: 0.14 });
    w.door(a, y, dw, top - 0.45, { colour, casing: colour, casingW: 0.06, double: true, glazed: 0.9, fanlight: 0.4, sash: colour, crown: false });
}

/** A stretch of glass from a0 to a1, divided about every `step` metres. */
export const glass = (w: CladWall, a0: number, a1: number, y0: number, y1: number, colour = FRAME, step = 1.6, rows = 1) =>
    glaze(w, (a0 + a1) / 2, y0, a1 - a0, y1 - y0, { frame: colour, cols: Math.max(1, Math.round((a1 - a0) / step)), rows, fw: 0.08, depth: 0.16 });

/** A plain steel door. */
export const steelDoor = (w: CladWall, a: number, y: number, double = false, colour = DOOR) => w.door(a, y, double ? 1.8 : 1, 2.15, { colour, casing: colour, casingW: 0.06, double, crown: false });

/** The two ends of a sign on a wall, for Signs.add. */
export const face = (w: CladWall, a: number, y: number, wd: number, out = 0.08): [V3, V3] => [w.at(a - wd / 2, y, out), w.at(a + wd / 2, y, out)];

/** The boxes of a building that are solid: [u0, u1, v0, v1, y0, y1]. */
export type Box = readonly [number, number, number, number, number, number];
export function solidBoxes(f: LocalFrame, boxes: readonly Box[]) {
    const m = new MeshBuilder();
    for (const b of boxes) frameBox(m, f, ...b, DARK);
    return m.trimesh();
}
