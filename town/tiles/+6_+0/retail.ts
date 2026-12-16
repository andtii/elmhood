// What Handelsplatsen's shop buildings are put together from: the gables' walls, what is
// solid, and their colours. Roofs, porches, canopies, entrances and doors are the kit's.
// Everything is in the building's own frame: u along the front, v out from it, y over its floor.
import { Color } from 'three';
import { CladWall, MeshBuilder, glaze, shopCanopyFrame, type GenBuilding, type LocalFrame, type ShopCanopy, type ShopGable } from '@elmhood/town-kit';

// each surface its own colour object: CladWall remembers what a wall is made of by it
export const PLINTH = new Color('#b3b0a8'), TRIM = new Color('#dcdcd8'), STEEL = new Color('#9aa0a3'), DARK = new Color('#2b2e31'), DOOR = new Color('#565d63'), SASH = new Color('#e9e8e4'), FRAME = new Color('#4a4f54');
export const SOFFIT = new Color('#8d9194');
export const CANOPY = { roof: new Color('#b9bdbf'), edge: new Color('#b9bdbf'), under: new Color('#7d8386'), post: new Color('#8f9699') };

/** What a gabled front is made of. */
export type Skin = { panel: Color; ribbed: Color };
/** A gable of a front, and the height of the ground in front of it. */
export type Gable = ShopGable & { floor: number };

/** The same gable seen from behind, along a wall that starts at u = `e` and runs the other way. */
export const flip = (g: Gable, e: number, floor: number): Gable => ({ ...g, a0: e - g.a1, a1: e - g.a0, peak: e - g.peak, floor });

/** A gable's wall: a concrete foot, ribbed metal as high as the canopy (`ribs`), smooth panels over it. */
export function gableWall(w: CladWall, g: Gable, skin: Skin, ribs: boolean) {
    const y0 = g.floor + 0.8, y1 = ribs ? g.floor + 3.3 : y0;
    w.plain(g.a0, g.a1, g.floor - 2, y0, PLINTH);
    if (ribs) w.metal(g.a0, g.a1, y0, y1, skin.ribbed);
    w.panels(g.a0, g.a1, y1, g.eave, skin.panel, 6, 1.1);
    w.tri([g.a0, g.eave], [g.a1, g.eave], [g.peak, g.top], skin.panel);
}

/** A white-framed window. */
export const pane = (w: CladWall, a: number, y: number, wd = 1, h = 1.2) => glaze(w, a, y, wd, h, { frame: SASH, cols: Math.max(1, Math.round(wd / 1.6)), fw: 0.09 });

/** A building's block and the canopies before it: what you bump into. */
export function blockAndCanopies(gen: GenBuilding, f: LocalFrame, canopies: readonly ShopCanopy[]) {
    const m = new MeshBuilder(), r = gen.footprint, y0 = gen.base - 2.5, y1 = gen.base + gen.height;
    let area = 0;
    for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; area += p[0] * q[1] - q[0] * p[1]; }
    const side = Math.sign(area) || 1;
    for (let i = 0; i < r.length; i++) {
        const p = r[i], q = r[(i + 1) % r.length];
        m.quad([p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]], DARK, [(q[1] - p[1]) * side, 0, (p[0] - q[0]) * side]);
    }
    for (const c of canopies) shopCanopyFrame(m, f, c, CANOPY);
    return m.trimesh();
}
