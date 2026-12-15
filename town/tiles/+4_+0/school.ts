// What Haganässkolan's buildings share: the school's frame (u east along its wings, v south, y over
// BASE metres above the sea), its colours, and the wall most of it has: white brick, a band of
// windows between wooden posts, a white ledge over them, and brown shingles up to a flat roof.
import { Color } from 'three';
import { CladWall, LocalFrame, MeshBuilder, frameBox, glaze, type GenBuilding } from '@elmhood/town-kit';

/** Heights are metres over this: the ground is 1 to 2 m over it, and 1 m under it in the cellar yard to the west. */
export const BASE = 144;
/** The parts in the east and south-east, the swimming hall too, count their heights from this much lower. */
export const EAST = -3.2;
/** The corner the frame starts from (OSM w260626004's first point) and how the wings lie. */
export const schoolFrame = (up = 0) => new LocalFrame(1216.4, -140, 0.1726, BASE + up);

export const BRICK = new Color('#e3ded5'), CONCRETE = new Color('#b9b5ac'), WOOD = new Color('#c08350'), SHINGLE = new Color('#9b7d5a'), LEDGE = new Color('#e8e8e4'), ROOF = new Color('#4d5156'), EDGE = new Color('#33373b'), WHITE = new Color('#eceae5'), GALV = new Color('#b4b9bb'), BLACK = new Color('#34383d');

/** A building's outline in the school's frame. */
export const outline = (g: GenBuilding, f: LocalFrame): [number, number][] => {
    const ring = g.footprint.map(([x, z]) => [(x - f.cx) * f.c + (z - f.cz) * f.s, -(x - f.cx) * f.s + (z - f.cz) * f.c] as [number, number]);
    const p = ring[0], q = ring[ring.length - 1];
    return p[0] === q[0] && p[1] === q[1] ? ring.slice(0, -1) : ring;
};

/** The wall from the outline's point i + 1 back to point i: left to right as seen from outside. */
export function edgeWall(m: MeshBuilder, f: LocalFrame, ring: [number, number][], i: number) {
    const p = ring[i], q = ring[(i + 1) % ring.length], L = Math.hypot(p[0] - q[0], p[1] - q[1]), du = (p[0] - q[0]) / L, dv = (p[1] - q[1]) / L;
    return new CladWall(m, f, q[0], q[1], du, dv, -dv, du, L);
}

/** The school's wall from a0 to a1: floor at F, roof at T; `low` says where small cellar windows go too. */
export function schoolWall(w: CladWall, F: number, T: number, a0 = 0, a1 = w.len, low: readonly number[] = []) {
    const n = Math.floor((a1 - a0 - 0.8) / 6.5), gap = n > 0 ? (a1 - a0 - n * 6) / (n + 1) : 0;
    for (let i = 0; i < n; i++) glaze(w, a0 + gap + 3 + i * (6 + gap), F + 0.95, 6, 1.4, { frame: WOOD, cols: 4, fw: 0.14, bar: 0.2 });
    for (const a of low) glaze(w, a, F - 2.1, 2.2, 1, { frame: WHITE, cols: 3, rows: 2, fw: 0.06 });
    w.plain(a0, a1, -2, F, CONCRETE);
    w.brick(a0, a1, F, F + 0.95, BRICK);
    w.panels(a0, a1, F + 0.95, F + 2.35, WOOD, 1.2, 2);
    w.panels(a0, a1, F + 2.35, T, SHINGLE, 0.6, 0.45);
    w.block(a0, a1, F + 2.45, F + 2.53, 0, 0.5, LEDGE);
    w.block(a0, a1, T - 0.14, T + 0.12, 0, 0.12, EDGE);
}

/** A flat roof over a rectangle, and the sides that show over lower roofs beside it. */
export function flatTop(m: MeshBuilder, f: LocalFrame, u0: number, u1: number, v0: number, v1: number, T: number, side = SHINGLE, down = 1.6) {
    m.quad(f.P(u0, v0, T), f.P(u1, v0, T), f.P(u1, v1, T), f.P(u0, v1, T), ROOF, [0, 1, 0]);
    frameBox(m, f, u0 + 0.4, u1 - 0.4, v0 + 0.4, v1 - 0.4, T - down, T - 0.01, side);
}
