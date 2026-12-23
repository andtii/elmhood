// Two Guys' measures, in the building's frame (LocalFrame.of: u south along the esplanade, v out
// towards it, y above the generated base). Shared by building.tsx (the front and the collider),
// pub-inside.ts (the rooms) and ../../halls.ts. What is known and what is guessed: refs.md. Plain
// numbers: to move a wall, change it here.
import { LocalFrame, MeshBuilder, frameBox, openBlock, placeChance, roomWall, sheet, type GenBuilding, type RoomBox, type V3 } from '@elmhood/town-kit';
import { Color } from 'three';
import { furnish } from './pub-things.ts';

/** The shop front's face, and the pub's part of it (between Krikor's side and the next shop). */
export const VF = 24.81, FRONT = { u0: -30.2, u1: -21.4 };
/** Wall thickness (the inner face of the front is at VF - WALL). */
export const WALL = 0.3;

/** The street floor: level with the pavement at the door, over the highest ground under the room. */
export const FLOOR = -0.85, CEIL = 2.5;
export const ROOM = { u0: -30.0, u1: -21.6, v0: 12.9, v1: VF - WALL };

/** The recessed entrance: its mouth in the front, its back wall with two glass doors, a tiled post between. */
export const NOOK = { u0: -28.0, u1: -23.8, b0: -27.35, b1: -24.45, v: VF - 1.2, top: 2.0 };
/** The sign over the front: its middle, its foot, its size, and how far out its face is. */
export const SIGN_AT = { u: -25.8, y: 2.81, w: 3.4, h: 0.44, out: 0.2 };
/** The windows' lower edge. */
export const SILL = FLOOR + 0.42;
export const DOOR_W = 1.1, DOOR_H = 2.15;
/** The door down to the cellar (straight before the stairs), and the one to the street floor. */
export const DOWN_DOOR = -26.6, ROOM_DOOR = -25.2;

/** The cellar: the main block's width, further along it than the street floor. */
export const CELLAR = { u0: -37.5, u1: -15.5, v0: 12.9, v1: VF - 0.4 };
export const CELLAR_FLOOR = FLOOR - 3.1, CELLAR_CEIL = FLOOR - 0.6;
/** The beams under the cellar's ceiling: how far they come down, and where (u). */
export const BEAM = 0.15, BEAMS = [-36.6, -34.9, -33.2, -31.5, -29.8, -28.1, -24.9, -23.2, -21.5, -19.8, -18.1, -16.4];

/** The stairs: from the doors inwards. `v1` the top edge, `v0` the bottom one, `open` how far the
 *  opening in the floor reaches (room for a head over every step). */
export const STAIRS = (() => {
    const steps = 18, going = 0.26, v1 = 21.9;
    return { u0: -27.3, u1: -25.9, v1, v0: v1 - steps * going, open: 17.9, steps, going, rise: (FLOOR - CELLAR_FLOOR) / steps };
})();

/** The games' places (games.json has the same): the middle, the long side along u, and the free floor each needs. */
export const POOL = { u: -34.6, v: 15.1, length: 2.2, width: 1.25, ends: 1.5, sides: 1.5 };
export const SHUFFLE = { u: -33.95, v: 23.1, length: 4.3, width: 0.75, ends: 1.4, sides: 0.9 };
/** The dartboard's wall (the cellar's north one), and the free floor before it. */
export const DART = { u: CELLAR.u0, v: 19.5, out: 3.2, wide: 1.8 };

/** The stage at the cellar's end. */
export const STAGE = { u0: -24.6, u1: -19.6, v0: 22.5, h: 0.22 };

/** A step's height at v: 0 at the top edge, all the way down at the bottom one. */
export const stairY = (v: number) => FLOOR - (FLOOR - CELLAR_FLOOR) * Math.min(1, Math.max(0, (STAIRS.v1 - v) / (STAIRS.v1 - STAIRS.v0)));

const xz = (f: LocalFrame, u: number, v: number): [number, number] => { const p = f.P(u, v, 0); return [p[0], p[2]]; };

/** The ground left out for the cellar and its stairs: all of the cellar, from just inside the front
 *  (the pavement keeps its ground) to past the back wall. Its round ends lie under the same house. */
export const cellarCut = (f: LocalFrame) => {
    const v1 = VF - 0.1, hw = (v1 - CELLAR.v0 + 0.8) / 2;
    return { a: xz(f, CELLAR.u0, v1 - hw), b: xz(f, CELLAR.u1, v1 - hw), hw };
};

export const corners = (f: LocalFrame, r: { u0: number; u1: number; v0: number; v1: number }) => [xz(f, r.u0, r.v0), xz(f, r.u1, r.v0), xz(f, r.u1, r.v1), xz(f, r.u0, r.v1)];

/** A spot on the pavement before the doors, facing them. */
export function outside(f: LocalFrame) {
    const [x, z] = xz(f, (NOOK.b0 + NOOK.b1) / 2, VF + 1.6), n = f.N(0, 1, 0);
    return { x, z, yaw: Math.atan2(n[0], n[2]) };
}

/** What the whole building collides as: its outer walls and roof as the generated block has them, but
 *  for the pub's front, which has its recess and its doorways; the two floors, the stairs (a slope
 *  under the steps), the walls and rails, and what stands in the rooms (pub-things.ts). */
export function pubCollider(g: GenBuilding) {
    const f = LocalFrame.of(g), m = new MeshBuilder(), k = new Color();
    const box = (u0: number, u1: number, v0: number, v1: number, y0: number, y1: number) => frameBox(m, f, u0, u1, v0, v1, y0, y1, k);
    openBlock(m, g, { v: VF, u0: FRONT.u0, u1: FRONT.u1, top: NOOK.top + 0.35 }, CELLAR_FLOOR);
    // the front: windows either side, the slanting panes of the recess, its back wall with the doorways
    const R = ROOM, N = NOOK;
    const wall = (u0: number, v0: number, u1: number, v1: number, y0 = FLOOR - 0.6, y1 = CEIL) => {
        const a = f.P(u0, v0, y0), b = f.P(u1, v1, y0), h = y1 - y0;
        m.quad(a, b, [b[0], b[1] + h, b[2]], [a[0], a[1] + h, a[2]], k, [0, 0, 1]);
    };
    wall(FRONT.u0, VF, N.u0, VF); wall(N.u1, VF, FRONT.u1, VF);
    wall(N.u0, VF, N.b0, N.v); wall(N.u1, VF, N.b1, N.v);
    const doors = [DOWN_DOOR, ROOM_DOOR], edges = [N.b0, ...doors.flatMap((d) => [d - DOOR_W / 2, d + DOOR_W / 2]), N.b1];
    for (let i = 0; i < edges.length; i += 2) box(edges[i]!, edges[i + 1]!, N.v - 0.12, N.v, FLOOR, CEIL);
    for (const d of doors) box(d - DOOR_W / 2, d + DOOR_W / 2, N.v - 0.12, N.v, FLOOR + DOOR_H, CEIL);
    // the recess' paving, down to the pavement
    m.quad(f.P(N.u0, VF + 0.45, FLOOR - 0.13), f.P(N.u1, VF + 0.45, FLOOR - 0.13), f.P(N.u1, VF - 0.1, FLOOR), f.P(N.u0, VF - 0.1, FLOOR), k, [0, 1, 0]);
    // the street floor, round the stairwell; its walls and ceiling
    const S = STAIRS, slab = (u0: number, u1: number, v0: number, v1: number) => box(u0, u1, v0, v1, CELLAR_CEIL, FLOOR);
    slab(CELLAR.u0, S.u0, R.v0 - 0.2, VF); slab(S.u1, CELLAR.u1, R.v0 - 0.2, VF);
    slab(S.u0, S.u1, R.v0 - 0.2, S.open); slab(S.u0, S.u1, S.v1, VF);
    for (const [u0, u1] of [[R.u0 - 0.15, R.u0], [R.u1, R.u1 + 0.15]] as const) box(u0, u1, R.v0, VF, FLOOR, CEIL);
    box(R.u0, R.u1, R.v0 - 0.15, R.v0, FLOOR, CEIL);
    box(R.u0, R.u1, R.v0, R.v1, CEIL, CEIL + 0.1);
    // the rail round the stairwell; the one across its far end is solid higher up than it looks: a running
    // jump from the doors reaches over the whole stairwell, and would clear it and miss the cellar
    RAILS.forEach(([u0, u1, v0, v1], i) => box(u0, u1, v0, v1, FLOOR, FLOOR + (i === 2 ? 1.6 : 1.0)));
    // the stairs: a slope through the steps' edges, the walls beside it, what is behind it
    m.quad(f.P(S.u0, S.v1, FLOOR), f.P(S.u1, S.v1, FLOOR), f.P(S.u1, S.v0, CELLAR_FLOOR), f.P(S.u0, S.v0, CELLAR_FLOOR), k, [0, 1, 0]);
    for (const u of [S.u0 - 0.1, S.u1]) box(u, u + 0.1, S.open, S.v1 + 0.1, CELLAR_FLOOR, CELLAR_CEIL);
    box(S.u0 - 0.1, S.u1 + 0.1, S.v1, S.v1 + 0.1, CELLAR_FLOOR, CELLAR_CEIL);
    // the cellar
    const C = CELLAR;
    box(C.u0 - 0.2, C.u1 + 0.2, C.v0 - 0.2, C.v1 + 0.2, CELLAR_FLOOR - 0.3, CELLAR_FLOOR);
    for (const [u0, u1, v0, v1] of [[C.u0 - 0.2, C.u0, C.v0, C.v1], [C.u1, C.u1 + 0.2, C.v0, C.v1], [C.u0, C.u1, C.v0 - 0.2, C.v0], [C.u0, C.u1, C.v1, C.v1 + 0.2]] as const) box(u0, u1, v0, v1, CELLAR_FLOOR, CELLAR_CEIL);
    furnish({ solid: m }, { solid: m }, f);
    return m.trimesh();
}

/** The rail round the stairwell on three sides: [u0, u1, v0, v1]. Solid all the way down. */
export const RAILS = [
    [STAIRS.u0 - 0.06, STAIRS.u0, STAIRS.open, STAIRS.v1], [STAIRS.u1, STAIRS.u1 + 0.06, STAIRS.open, STAIRS.v1],
    [STAIRS.u0 - 0.06, STAIRS.u1 + 0.06, STAIRS.open - 0.06, STAIRS.open],
] as const;

/** The street floor is tiled from here to the doors. */
const TILED = 21.8;

/** The street floor's boards, round the stairwell. */
export function woodFloor(m: MeshBuilder, f: LocalFrame, c: Color) {
    const R = ROOM, S = STAIRS;
    for (const [u0, u1, v1] of [[R.u0, S.u0, TILED], [S.u1, R.u1, TILED], [S.u0, S.u1, S.open]] as const) sheet(m, f.P(u0, R.v0, FLOOR), f.N(u1 - u0, 0, 0), f.N(0, v1 - R.v0, 0), c, f.N(0, 0, 1), 1);
}

/** The two rooms for the shade in their corners (town-kit's shadeCorners), with what stands on the cellar's floor:
 *  the bar, the tables with their chairs, the barrels, the stage and the games' tables. */
export const STREET_ROOM: RoomBox = { u0: ROOM.u0, u1: ROOM.u1, v0: ROOM.v0, v1: ROOM.v1, y0: FLOOR, y1: CEIL };
const round4 = (u: number, v: number, w: number, d: number) => ({ u0: u - w / 2, u1: u + w / 2, v0: v - d / 2, v1: v + d / 2 });
export const CELLAR_ROOM: RoomBox = {
    u0: CELLAR.u0, u1: CELLAR.u1, v0: CELLAR.v0, v1: CELLAR.v1, y0: CELLAR_FLOOR, y1: CELLAR_CEIL,
    stands: [
        { u0: -17.9, u1: -17.3, v0: 14.4, v1: 20.4 }, { u0: STAGE.u0, u1: STAGE.u1, v0: STAGE.v0, v1: CELLAR.v1 },
        ...[[-23.6, 14.5], [-20.7, 14.5], [-23.6, 17.4], [-20.7, 17.4]].map(([u, v]) => round4(u!, v!, 1.1, 1.3)),
        ...[[-23.4, 20.4], [-20.6, 20.4], [-29.2, 19.6]].map(([u, v]) => round4(u!, v!, 0.5, 0.5)),
        round4(POOL.u, POOL.v, POOL.length, POOL.width), round4(SHUFFLE.u, SHUFFLE.v, SHUFFLE.length, SHUFFLE.width),
    ],
};

/** The cellar's dark floor tiles, half a metre, each a shade of its own, with paler joints between; in four by what
 *  stands on them, for its shade. */
function cellarTiles(m: MeshBuilder, f: LocalFrame, tile: Color, joint: Color) {
    const R = CELLAR_ROOM, T = 0.55, gap = 0.008, y = CELLAR_FLOOR, c = new Color(), up = f.N(0, 0, 1);
    sheet(m, f.P(R.u0, R.v0, y - 0.004), f.N(R.u1 - R.u0, 0, 0), f.N(0, R.v1 - R.v0, 0), joint, up, 1.2);
    for (let u = R.u0; u < R.u1 - 0.02; u += T) for (let v = R.v0; v < R.v1 - 0.02; v += T) {
        const ue = Math.min(u + T, R.u1) - gap, ve = Math.min(v + T, R.v1) - gap, by = R.stands!.some((s) => u < s.u1 + 0.35 && ue > s.u0 - 0.35 && v < s.v1 + 0.35 && ve > s.v0 - 0.35), n = by ? 2 : 1;
        c.copy(tile).multiplyScalar(0.86 + 0.28 * placeChance(u, v, 5));
        for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) {
            const a = u + gap, b = v + gap, p = a + ((ue - a) * i) / n, q = a + ((ue - a) * (i + 1)) / n, r = b + ((ve - b) * j) / n, s = b + ((ve - b) * (j + 1)) / n;
            m.quad(f.P(p, r, y), f.P(q, r, y), f.P(q, s, y), f.P(p, s, y), c, up);
        }
    }
}

/** The rooms' bare surfaces, seen from inside: floors, walls, ceilings, the steps. A builder each for
 *  the street floor (`up`), the stairwell (`well`: both seen from the street) and the cellar (`down`). */
export function shell(up: MeshBuilder, well: MeshBuilder, down: MeshBuilder, f: LocalFrame, c: Record<'tiles' | 'wall' | 'ceil' | 'cFloor' | 'cJoint' | 'cSkirt' | 'cWall' | 'cCeil' | 'step' | 'rise', Color>) {
    let m = up;
    const d = (u: number, v: number, y: number): V3 => f.N(u, v, y);
    const flat = (u0: number, u1: number, v0: number, v1: number, y: number, col: Color, up: 1 | -1) => sheet(m, f.P(u0, v0, y), d(u1 - u0, 0, 0), d(0, v1 - v0, 0), col, f.N(0, 0, up), 1.2);
    const upright = (u0: number, v0: number, u1: number, v1: number, y0: number, y1: number, col: Color, nu: number, nv: number) => sheet(m, f.P(u0, v0, y0), d(u1 - u0, v1 - v0, 0), d(0, 0, y1 - y0), col, f.N(nu, nv, 0), 1.2);
    const round = (r: typeof ROOM, y0: number, y1: number, col: Color) => {
        upright(r.u0, r.v0, r.u0, r.v1, y0, y1, col, 1, 0); upright(r.u1, r.v0, r.u1, r.v1, y0, y1, col, -1, 0);
        upright(r.u0, r.v0, r.u1, r.v0, y0, y1, col, 0, 1);
    };
    const R = ROOM, S = STAIRS, C = CELLAR, N = NOOK;
    // the street floor
    // (grey tiles by the doors; further in boards, a mesh of their own: woodFloor)
    flat(R.u0, S.u0, TILED, R.v1, FLOOR, c.tiles, 1); flat(S.u1, R.u1, TILED, R.v1, FLOOR, c.tiles, 1); flat(S.u0, S.u1, S.v1, N.v, FLOOR, c.tiles, 1);
    flat(R.u0, R.u1, R.v0, R.v1, CEIL, c.ceil, -1);
    round(R, FLOOR, CEIL, c.wall);
    // the front from inside: under and over the windows, beside and over the doors
    const inner = VF - WALL, top = N.top + 0.06;
    for (const [u0, u1] of [[R.u0, N.u0], [N.u1, R.u1]] as const) { upright(u0, inner, u1, inner, FLOOR, SILL, c.wall, 0, -1); upright(u0, inner, u1, inner, top, CEIL, c.wall, 0, -1); }
    for (const [u0, u1] of [[R.u0, FRONT.u0 + 0.4], [FRONT.u1 - 0.4, R.u1]] as const) upright(u0, inner, u1, inner, SILL, top, c.wall, 0, -1);
    for (const [u0, v0, u1, v1, nu] of [[N.u0, inner, N.b0, N.v, -1], [N.u1, inner, N.b1, N.v, 1]] as const) { upright(u0, v0, u1, v1, FLOOR, SILL, c.wall, nu, -0.4); upright(u0, v0, u1, v1, top, CEIL, c.wall, nu, -0.4); }
    upright(N.b0, N.v - 0.12, N.b1, N.v - 0.12, FLOOR + DOOR_H, CEIL, c.wall, 0, -1);
    for (const [u0, u1] of [[N.b0, DOWN_DOOR - DOOR_W / 2], [DOWN_DOOR + DOOR_W / 2, ROOM_DOOR - DOOR_W / 2], [ROOM_DOOR + DOOR_W / 2, N.b1]] as const) upright(u0, N.v - 0.12, u1, N.v - 0.12, FLOOR, FLOOR + DOOR_H, c.wall, 0, -1);
    // the stairwell: its sides down to the cellar's ceiling, then the walls beside the stairs
    m = well;
    for (const [u, n] of [[S.u0, 1], [S.u1, -1]] as const) upright(u, S.open, u, S.v1, CELLAR_FLOOR, FLOOR, c.cWall, n, 0);
    upright(S.u0, S.open, S.u1, S.open, CELLAR_CEIL, FLOOR, c.cWall, 0, 1);
    for (let i = 0; i < S.steps; i++) {
        const v1 = S.v1 - i * S.going, y = FLOOR - (i + 1) * S.rise;
        upright(S.u0, v1, S.u1, v1, y, y + S.rise, c.rise, 0, -1);
        flat(S.u0, S.u1, v1 - S.going, v1, y, c.step, 1);
    }
    // the cellar
    m = down;
    cellarTiles(m, f, c.cFloor, c.cJoint);
    flat(C.u0, S.u0, C.v0, C.v1, CELLAR_CEIL, c.cCeil, -1); flat(S.u1, C.u1, C.v0, C.v1, CELLAR_CEIL, c.cCeil, -1);
    flat(S.u0, S.u1, C.v0, S.open, CELLAR_CEIL, c.cCeil, -1); flat(S.u0, S.u1, S.v1 + 0.1, C.v1, CELLAR_CEIL, c.cCeil, -1);
    const look = { plaster: c.cWall, skirting: c.cSkirt, trim: c.cSkirt };
    for (const [a, b, n] of [[[C.u0, C.v0], [C.u0, C.v1], [1, 0]], [[C.u1, C.v0], [C.u1, C.v1], [-1, 0]], [[C.u0, C.v0], [C.u1, C.v0], [0, 1]], [[C.u0, C.v1], [C.u1, C.v1], [0, -1]]] as const) roomWall(m, f, a, b, n, CELLAR_FLOOR, CELLAR_CEIL, look);
    // the stairs' box, seen from the cellar
    upright(S.u0 - 0.1, S.open, S.u0 - 0.1, S.v1 + 0.1, CELLAR_FLOOR, CELLAR_CEIL, c.cWall, -1, 0);
    upright(S.u1 + 0.1, S.open, S.u1 + 0.1, S.v1 + 0.1, CELLAR_FLOOR, CELLAR_CEIL, c.cWall, 1, 0);
    upright(S.u0 - 0.1, S.v1 + 0.1, S.u1 + 0.1, S.v1 + 0.1, CELLAR_FLOOR, CELLAR_CEIL, c.cWall, 0, 1);
    for (const u of [S.u0 - 0.1, S.u1]) upright(u, S.open, u + 0.1, S.open, CELLAR_FLOOR, CELLAR_CEIL, c.cWall, 0, -1);
}
