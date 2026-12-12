// Kurragömma's sign on Stortorget, beside the sandpit and the path across the square: where the game
// of hide and seek is started (its board in games.json, the same place; the lobby opens from the
// prompt). Not a real sign in town: a painted board on two posts, made for the game, facing south to
// the path. A small picture (a tree, a child peeking out from behind it, a lamp post the seeker
// counts at) under its name. One mesh, the names on the tile's sign sheet, and a collider of its
// own (posts and board).
import { Color } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';

/** Where the sign stands (world metres). Its board in games.json is 1.5 m in front of it (south),
 *  where a jump to the game lands: move the two together. */
export const SIGN = { x: 112.5, z: -63.5 };

const WOOD = new Color('#6b4a2f'), FRAME = new Color('#2f5d3a'), BACK = new Color('#7a5a3c');
const SKY = new Color('#f6d9a0'), DUSK = new Color('#e9a06a'), GRASS = new Color('#6f9a4a');
const CROWN = new Color('#3f6f35'), CROWN_LIT = new Color('#55893f'), TRUNK = new Color('#5a3d26');
const SKIN = new Color('#f0c7a0'), HAIR = new Color('#6b3b1f'), SHIRT = new Color('#d9483b'), EYE = new Color('#222222');
const POST = new Color('#3a3a3a'), LAMP = new Color('#fff1b8');

type HeightAt = (x: number, z: number) => number;
type Text = { left: V3; right: V3; h: number; text: string; fg: string; bg: string };

/** An axis-aligned box. */
function box(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, c: Color) {
    m.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1], c, [0, 0, 1]);
    m.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0], c, [0, 0, -1]);
    m.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0], c, [-1, 0, 0]);
    m.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1], c, [1, 0, 0]);
    m.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], c, [0, 1, 0]);
}

/** A flat rectangle on the board's face (z), seen from the south. */
function patch(m: MeshBuilder, x0: number, x1: number, y0: number, y1: number, z: number, c: Color) {
    m.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], c, [0, 0, 1]);
}

/** A round patch (an ellipse rx by ry) on the board's face. */
function blob(m: MeshBuilder, cx: number, cy: number, rx: number, ry: number, z: number, c: Color, n = 14) {
    for (let i = 0; i < n; i++) {
        const a = (2 * Math.PI * i) / n, b = (2 * Math.PI * (i + 1)) / n;
        m.tri([cx, cy, z], [cx + rx * Math.cos(a), cy + ry * Math.sin(a), z], [cx + rx * Math.cos(b), cy + ry * Math.sin(b), z], c, [0, 0, 1]);
    }
}

type Trimesh = { vertices: Float32Array; indices: Uint32Array };

/** Two trimeshes as one, for the tile's single collider. */
export function mergeTrimesh(a: Trimesh, b: Trimesh): Trimesh {
    const vertices = new Float32Array(a.vertices.length + b.vertices.length);
    vertices.set(a.vertices);
    vertices.set(b.vertices, a.vertices.length);
    const indices = new Uint32Array(a.indices.length + b.indices.length);
    indices.set(a.indices);
    const off = a.vertices.length / 3;
    for (let i = 0; i < b.indices.length; i++) indices[a.indices.length + i] = b.indices[i]! + off;
    return { vertices, indices };
}

/** The sign: its mesh builder, the collider's, and the texts for the tile's sign sheet. */
export function kurragommaSign(heightAt: HeightAt): { m: MeshBuilder; solid: MeshBuilder; texts: Text[] } {
    const m = new MeshBuilder(), solid = new MeshBuilder();
    const { x, z } = SIGN;
    const g = Math.min(heightAt(x - 1, z), heightAt(x + 1, z));
    const W = 1.1;                  // half the board's width
    const b0 = g + 0.85, b1 = g + 2.25;
    const zf = z + 0.05;            // the board's face
    // posts, a little cap over the board, the board and its frame, a plain back
    for (const px of [x - W + 0.08, x + W - 0.08]) {
        box(m, px - 0.06, px + 0.06, g - 0.1, b1 + 0.1, z - 0.06, z + 0.02, WOOD);
        box(solid, px - 0.06, px + 0.06, g - 0.1, b1 + 0.1, z - 0.06, z + 0.02, WOOD);
    }
    box(m, x - W - 0.08, x + W + 0.08, b1 + 0.1, b1 + 0.17, z - 0.12, z + 0.14, FRAME);
    box(m, x - W, x + W, b0, b1, z - 0.03, z + 0.04, FRAME);
    box(solid, x - W, x + W, b0, b1, z - 0.03, z + 0.04, FRAME);
    const zb = z - 0.031, bl = x + W - 0.04, br = x - W + 0.04;       // the back, seen from the north
    m.quad([bl, b0 + 0.04, zb], [br, b0 + 0.04, zb], [br, b1 - 0.04, zb], [bl, b1 - 0.04, zb], BACK, [0, 0, -1]);
    // the picture, between the name (top) and the line under it
    const p0 = b0 + 0.3, p1 = b1 - 0.42, l = x - W + 0.08, r = x + W - 0.08;
    patch(m, l, r, p0, p1, zf, SKY);
    patch(m, l, r, p0 + (p1 - p0) * 0.62, p1, zf + 0.001, DUSK);
    patch(m, l, r, p0, p0 + 0.16, zf + 0.002, GRASS);
    // the lamp post the seeker counts at (right)
    patch(m, r - 0.32, r - 0.28, p0 + 0.14, p1 - 0.08, zf + 0.003, POST);
    blob(m, r - 0.3, p1 - 0.1, 0.07, 0.05, zf + 0.004, LAMP);
    // the tree (left of the middle) and the child peeking out from behind it
    const tx = x - 0.35;
    patch(m, tx - 0.07, tx + 0.07, p0 + 0.12, p0 + 0.42, zf + 0.003, TRUNK);
    blob(m, tx, p0 + 0.6, 0.36, 0.28, zf + 0.004, CROWN, 18);
    blob(m, tx - 0.08, p0 + 0.66, 0.2, 0.15, zf + 0.005, CROWN_LIT, 14);
    const hx = tx + 0.13, hy = p0 + 0.36;
    patch(m, hx - 0.03, hx + 0.09, p0 + 0.14, hy - 0.04, zf + 0.002, SHIRT);   // half the body, behind the trunk
    blob(m, hx + 0.02, hy, 0.07, 0.07, zf + 0.0045, SKIN, 12);
    blob(m, hx + 0.02, hy + 0.045, 0.075, 0.035, zf + 0.0048, HAIR, 10);
    blob(m, hx + 0.045, hy - 0.005, 0.012, 0.016, zf + 0.005, EYE, 6);
    blob(m, hx + 0.005, hy - 0.005, 0.012, 0.016, zf + 0.005, EYE, 6);
    // the texts: the name on top, what to do under the picture
    const texts: Text[] = [
        { left: [l, b1 - 0.4, zf + 0.006], right: [r, b1 - 0.4, zf + 0.006], h: 0.34, text: 'KURRAGÖMMA', fg: '#fff6d8', bg: '#c2452d' },
        { left: [l, b0 + 0.06, zf + 0.006], right: [r, b0 + 0.06, zf + 0.006], h: 0.2, text: 'Göm dig, leta, lek här!', fg: '#2f3a2a', bg: '#f3ead2' },
    ];
    return { m, solid, texts };
}
