// Street furniture pieces for tile +0_+0 (placed in props.ts): concrete planters, bike hoops and
// pavement A-boards. All plain geometry at world coordinates, added to one MeshBuilder.
import { Color } from 'three';
import { MeshBuilder, type V3 } from '@elmhood/town-kit';

/** A box centred at (x, z), half sizes hx along (dx, dz) and hz across it, from y0 to y1. */
export function orientedBox(m: MeshBuilder, x: number, z: number, dx: number, dz: number, hx: number, hz: number, y0: number, y1: number, c: Color) {
    const l = Math.hypot(dx, dz) || 1, ax = dx / l, az = dz / l, bx = -az, bz = ax;
    const P = (s: number, t: number, y: number): V3 => [x + ax * s * hx + bx * t * hz, y, z + az * s * hx + bz * t * hz];
    const N = (s: number, t: number): V3 => [ax * s + bx * t, 0, az * s + bz * t];
    m.quad(P(-1, 1, y0), P(1, 1, y0), P(1, 1, y1), P(-1, 1, y1), c, N(0, 1));
    m.quad(P(1, -1, y0), P(-1, -1, y0), P(-1, -1, y1), P(1, -1, y1), c, N(0, -1));
    m.quad(P(1, 1, y0), P(1, -1, y0), P(1, -1, y1), P(1, 1, y1), c, N(1, 0));
    m.quad(P(-1, -1, y0), P(-1, 1, y0), P(-1, 1, y1), P(-1, -1, y1), c, N(-1, 0));
    m.quad(P(-1, 1, y1), P(1, 1, y1), P(1, -1, y1), P(-1, -1, y1), c, [0, 1, 0]);
}

const STONE = new Color('#9c9a95'), SOIL = new Color('#4a3b2e'), LEAF = new Color('#4f6f3a'), STEEL = new Color('#8d9194');

/** A square grey concrete planter (size s, height h) with a low clipped shrub in it. */
export function planter(m: MeshBuilder, x: number, z: number, y: number, dx: number, dz: number, s = 0.8, h = 0.7) {
    orientedBox(m, x, z, dx, dz, s / 2, s / 2, y, y + h, STONE);
    orientedBox(m, x, z, dx, dz, s / 2 - 0.06, s / 2 - 0.06, y + h, y + h + 0.02, SOIL);
    orientedBox(m, x, z, dx, dz, s / 2 - 0.12, s / 2 - 0.12, y + h, y + h + 0.45, LEAF);
    orientedBox(m, x, z, dx, dz, s / 2 - 0.22, s / 2 - 0.22, y + h + 0.45, y + h + 0.65, LEAF);
}

/** A row of n steel bike hoops along (dx, dz) from (x, z), each hoop standing across the row. */
export function bikeHoops(m: MeshBuilder, heightAt: (x: number, z: number) => number, x: number, z: number, dx: number, dz: number, n: number, gap = 0.9) {
    const l = Math.hypot(dx, dz) || 1, ax = dx / l, az = dz / l;
    for (let i = 0; i < n; i++) {
        const px = x + ax * gap * i, pz = z + az * gap * i, y = heightAt(px, pz);
        // the hoop: two legs and a top bar, 0.75 m wide across the row
        for (const t of [-0.35, 0.35]) orientedBox(m, px - az * t, pz + ax * t, dx, dz, 0.025, 0.025, y, y + 0.8, STEEL);
        orientedBox(m, px, pz, -az, ax, 0.375, 0.025, y + 0.78, y + 0.83, STEEL);
    }
}

/** A pavement A-board facing along (dx, dz): two boards leaning together, the front in `face`. */
export function aBoard(m: MeshBuilder, x: number, z: number, y: number, dx: number, dz: number, face: Color, frame = new Color('#1f1f20')) {
    const l = Math.hypot(dx, dz) || 1, ax = dx / l, az = dz / l, bx = -az, bz = ax;
    const P = (s: number, t: number, h: number): V3 => [x + ax * s + bx * t, y + h, z + az * s + bz * t];
    // two leaves leaning together (one double-sided quad each: the material is DoubleSide), with
    // a dark frame strip along the top
    for (const side of [1, -1]) {
        m.quad(P(side * 0.3, -0.3, 0), P(side * 0.3, 0.3, 0), P(side * 0.03, 0.3, 1.0), P(side * 0.03, -0.3, 1.0), face, [ax * side, 0.3, az * side]);
        m.quad(P(side * 0.04, -0.31, 0.93), P(side * 0.04, 0.31, 0.93), P(side * 0.0, 0.31, 1.03), P(side * 0.0, -0.31, 1.03), frame, [ax * side, 0.3, az * side]);
    }
}

const IRON = new Color('#1c1d1f');

/** A black metal bistro chair at (x, z) facing along (dx, dz). */
export function bistroChair(m: MeshBuilder, x: number, z: number, y: number, dx: number, dz: number) {
    const l = Math.hypot(dx, dz) || 1, ax = dx / l, az = dz / l, bx = -az, bz = ax;
    for (const [s, t] of [[-0.18, -0.18], [-0.18, 0.18], [0.18, -0.18], [0.18, 0.18]]) {
        orientedBox(m, x + ax * s + bx * t, z + az * s + bz * t, dx, dz, 0.015, 0.015, y, y + 0.45, IRON);
    }
    orientedBox(m, x, z, dx, dz, 0.21, 0.21, y + 0.45, y + 0.48, IRON);                       // the seat
    orientedBox(m, x - ax * 0.2, z - az * 0.2, dx, dz, 0.015, 0.2, y + 0.48, y + 0.88, IRON);  // the back
}

/** A round black bistro table (as an octagon top) at (x, z) with a chair on each side along (dx, dz). */
export function bistroSet(m: MeshBuilder, x: number, z: number, y: number, dx: number, dz: number, r = 0.32) {
    const l = Math.hypot(dx, dz) || 1, ax = dx / l, az = dz / l;
    orientedBox(m, x, z, dx, dz, 0.025, 0.025, y, y + 0.72, IRON);
    orientedBox(m, x, z, dx, dz, 0.2, 0.2, y, y + 0.02, IRON);
    const top = y + 0.74;
    for (let i = 0; i < 8; i++) {
        const a0 = (i / 8) * Math.PI * 2, a1 = ((i + 1) / 8) * Math.PI * 2;
        const p0: V3 = [x + Math.cos(a0) * r, top, z + Math.sin(a0) * r], p1: V3 = [x + Math.cos(a1) * r, top, z + Math.sin(a1) * r];
        m.tri([x, top, z], p1, p0, IRON, [0, 1, 0]);
        m.quad(p0, p1, [p1[0], top - 0.03, p1[2]], [p0[0], top - 0.03, p0[2]], IRON, [Math.cos((a0 + a1) / 2), 0, Math.sin((a0 + a1) / 2)]);
    }
    bistroChair(m, x - ax * 0.6, z - az * 0.6, y, dx, dz);
    bistroChair(m, x + ax * 0.6, z + az * 0.6, y, -dx, -dz);
}
