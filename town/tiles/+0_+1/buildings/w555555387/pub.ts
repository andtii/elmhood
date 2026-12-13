// Blackbird's measures, in the building's frame (LocalFrame.of: u south along Norra Esplanaden, v west,
// away from it, y above the generated base). Shared by building.tsx (the front), pub-inside.ts (the
// room), the collider and ../../halls.ts. What is known and what is guessed: refs.md. Plain numbers:
// to move a wall or a table, change it here.
import { LocalFrame, MeshBuilder, PubFurniture, frameBox, openBlock, type GenBuilding, type PubParts } from '@elmhood/town-kit';
import { Color } from 'three';

/** The street line, the arcade's back wall (the shops' fronts) and the block's two ends. */
export const VE = -19.05, VR = VE + 1.7, UN = -46.7, UBC = -8;
/** The gallery's first floor over the arcade, its slab's underside, and how far apart its columns stand. */
export const GALLERY = 2.29, COLUMN = 5.2;
export const columns = () => { const at: number[] = []; for (let a = 0.15; a <= UBC - UN; a += COLUMN) at.push(UBC - Math.min(a, UBC - UN - 0.15)); return at; };

/** The floor: over the highest ground under the room, a step above the arcade's paving. */
export const FLOOR = -0.86, CEIL = 2.0;
export const ROOM = { u0: -46.4, u1: -33.4, v0: VR + 0.15, v1: -6.4 };
/** The ground before the door (the town's own, measured there). */
export const PAVING = -1.02;

export const DOOR = { u: -42.2, w: 1.6, h: 2.3 };
/** The big window along the arcade. */
export const WINDOW = { u0: -41.0, u1: -33.8, y0: -0.5, y1: 1.85, bays: 4 };

/** The pool table (games.json has the same place): its middle, its long side along u; the game draws it. */
export const POOL = { u: -37.4, v: -11.9, length: 2.2, width: 1.25, clear: 1.5 };

/** The bar along the back wall: the counter, and the shelves behind it. */
export const BAR = { u0: -42.6, u1: -35.4, v0: -8.6, v1: -8.0 };

const C = {
    cue: new Color('#e0c08c'),
    wood: new Color('#6b4428'), woodDark: new Color('#3d2819'), top: new Color('#7a4a26'), black: new Color('#2a2729'),
    leather: new Color('#8e2f2c'), panel: new Color('#4a3023'), steel: new Color('#3a3c40'), brass: new Color('#c79a45'), purple: new Color('#8d52d8'),
};
const FACE = { west: 0, street: Math.PI, south: -Math.PI / 2, north: Math.PI / 2 } as const;   // which way a piece's front looks

/** Everything that stands in the room: drawn, solid, where one can sit (PubParts). */
export function furnish(p: PubParts, f: LocalFrame) { for (const s of furnishing(p, f)) s(); }

/** The same a part at a time, so that none is a long task on a phone. */
export function furnishing(p: PubParts, f: LocalFrame): (() => void)[] {
    const k = new PubFurniture(p, f, FLOOR), ceil = CEIL - FLOOR;
    const B = BAR, mid = (B.u0 + B.u1) / 2;
    const tables = () => {
    // the booths along the north wall: two benches and a table each
    for (const v of [-15.4, -12.9, -10.4]) {
        k.table(-45.3, v, 1.5, 0.7, C.wood);
        k.booth(-45.5, v - 0.85, 1.7, FACE.west, C.leather); k.booth(-45.5, v + 0.85, 1.7, FACE.street, C.leather);
        k.pendant(-45.3, v, ceil, 1.75, { shade: C.black });
    }
    // small tables along the window
    for (const u of [-39.9, -37.7, -35.5]) {
        k.table(u, -16.4, 0.75, 0.75, C.wood);
        k.chair(u - 0.62, -16.4, FACE.south, C.woodDark); k.chair(u + 0.62, -16.4, FACE.north, C.woodDark);
        k.pendant(u, -16.4, ceil, 1.8, { shade: C.black, reach: 4 });
    }
    };
    // the bar: counter, taps, stools, what is on the wall behind
    const bar = () => {
    k.counter(B.u0, B.u1, B.v0, B.v1, { top: C.top, front: C.black, panel: C.panel });
    k.taps(mid, B.v1 - 0.2, 6, FACE.west, [C.black, C.leather, C.brass, C.wood]);
    for (let u = B.u0 + 0.5; u < B.u1; u += 0.9) k.stool(u, B.v0 - 0.45, C.leather);
    k.cabinet(mid, ROOM.v1 - 0.25, 6.6, 0.5, 0.95, C.black);
    k.bottles(mid, ROOM.v1 - 0.02, 6.2, FACE.street, { back: C.purple, shelf: C.woodDark });
    for (const u of [B.u0 + 0.7, mid - 1.5, mid + 1.5, B.u1 - 0.7]) k.pendant(u, (B.v0 + B.v1) / 2, ceil, 1.95, { shade: C.brass, reach: 4, stays: u < mid - 2 });
    };
    const rest = () => {
    // a shelf to put a glass on, by the pool table, and the cues' rack over it
    k.cabinet(ROOM.u1 - 0.13, POOL.v, 0.26, 3.2, 0.05, C.wood, 0, 1.05);
    const g = f.sub(ROOM.u1, POOL.v, FACE.north);
    if (p.m) {
        const box = (a0: number, a1: number, o0: number, o1: number, y0: number, y1: number, c: Color) => frameBox(p.m!, g, a0, a1, o0, o1, FLOOR + y0, FLOOR + y1, c);
        box(1.8, 2.7, 0, 0.05, 0.5, 0.58, C.top); box(1.8, 2.7, 0, 0.05, 1.55, 1.63, C.top);
        for (let i = 0; i < 6; i++) { const a = 1.9 + i * 0.14; box(a - 0.012, a + 0.012, 0.05, 0.075, 0.45, 1.2, C.woodDark); box(a - 0.008, a + 0.008, 0.05, 0.07, 1.2, 1.88, C.cue); }
    }
    // the game hangs its own lamps over the table; this is their light on the room
    for (const d of [-0.75, 0, 0.75]) p.lamps?.push({ at: f.P(POOL.u + d, POOL.v, FLOOR + 1.75), reach: 3.6, light: [0.62, 0.6, 0.46], stays: true });
    // the bar's purple light, and one lamp by the door
    for (const u of [B.u0 + 1, mid, B.u1 - 1]) p.lamps?.push({ at: f.P(u, ROOM.v1 - 0.5, FLOOR + 2.3), reach: 3.4, light: [0.42, 0.2, 0.75] });
    k.pendant(DOOR.u, -15.2, ceil, 2.3, { shade: C.black, reach: 5, stays: true });
    };
    return [tables, bar, rest];
}

const xz = (f: LocalFrame, u: number, v: number): [number, number] => { const p = f.P(u, v, 0); return [p[0], p[2]]; };
export const floorOf = (f: LocalFrame) => [xz(f, ROOM.u0, VR), xz(f, ROOM.u1, VR), xz(f, ROOM.u1, ROOM.v1), xz(f, ROOM.u0, ROOM.v1)];

/** A spot in the arcade before the door, facing it. */
export function outside(f: LocalFrame) {
    const [x, z] = xz(f, DOOR.u, VE - 0.6), n = f.N(0, 1, 0);
    return { x, z, yaw: Math.atan2(-n[0], -n[2]) };
}

/** What the whole building collides as: its generated block, but for the arcade along the street, which
 *  one can walk in, and Blackbird behind it with what stands there. */
export function pubCollider(g: GenBuilding) {
    const f = LocalFrame.of(g), m = new MeshBuilder(), k = new Color(), R = ROOM, low = -2.6;
    const box = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => frameBox(m, f, u0, u1, v0, v1, y0, y1, k);
    openBlock(m, g, { v: VE, u0: UN + 0.05, u1: UBC, top: GALLERY }, low);
    box(UN, UBC, VE, VR, GALLERY, GALLERY + 0.25);
    box(UBC - 0.1, UBC, VE, VR, low, GALLERY);
    for (const u of columns()) box(u - 0.18, u + 0.18, VE + 0.05, VE + 0.41, low, GALLERY);
    // the shops' wall, with the doorway
    const d0 = DOOR.u - DOOR.w / 2, d1 = DOOR.u + DOOR.w / 2;
    box(UN, d0, VR, R.v0, low, GALLERY); box(d1, UBC, VR, R.v0, low, GALLERY); box(d0, d1, VR, R.v0, FLOOR + DOOR.h, GALLERY);
    // the way up to the door
    m.quad(f.P(d0 - 0.2, VR - 0.8, PAVING - 0.03), f.P(d1 + 0.2, VR - 0.8, PAVING - 0.03), f.P(d1 + 0.2, VR, FLOOR), f.P(d0 - 0.2, VR, FLOOR), k, [0, 1, 0]);
    // the room
    box(R.u0 - 0.2, R.u1 + 0.2, VR, R.v1 + 0.2, FLOOR - 0.4, FLOOR);
    box(R.u0 - 0.2, R.u0, VR, R.v1, FLOOR, CEIL); box(R.u1, R.u1 + 0.2, R.v0, R.v1, FLOOR, CEIL);
    box(R.u0, R.u1, R.v1, R.v1 + 0.2, FLOOR, CEIL); box(R.u0, R.u1, R.v0, R.v1, CEIL, CEIL + 0.2);
    furnish({ solid: m }, f);
    return m.trimesh();
}
