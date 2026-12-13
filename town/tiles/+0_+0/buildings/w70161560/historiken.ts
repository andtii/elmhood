// Historiken as drawn: the room south of the lobby, behind the front's bays 8 to 10 and the south
// gable, through glass doors near the lobby's rear wall. The same grey floor, white walls and
// panelled ceiling as the lobby; the name on the gable between its windows, a bench to look at the
// wall from, two palms. The timeline wall and the kiosk are the client's (apps/client/src/hall/,
// History.tsx), from the screens halls.ts gives it.
import { Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, frameBox, type V3 } from '@elmhood/town-kit';
import { cylinder, disc, wallMaker } from '../../kit.ts';
import { BENCH, GABLE, HDOOR, HPALMS, HW, HX, KIOSK, PART, ROOM, ROOM_U, SIGN_Z, VN, WALL, WINDOW, bayAt } from './hall.ts';
import { followDay, roomMaterial, type RoomLight } from './light.ts';

const C = {
    wall: new Color('#f1f0ec'), floor: new Color('#7d838c'), seam: new Color('#747a83'), ceiling: new Color('#f7f6f3'), grid: new Color('#cfccc5'),
    skirting: new Color('#23252a'), light: new Color('#fff8e8'), frame: new Color('#f4f4f2'), oak: new Color('#a87a4c'), steel: new Color('#9aa0a8'),
    pot: new Color('#f4f4f2'), leaf: new Color('#4a8f50'), leaf2: new Color('#5fa565'), rail: new Color('#c9a24a'),
};

/** Historiken's frame: its middle on the floor's level, x along the front (south), z towards the square. */
export const historikenFrame = (f: LocalFrame) => f.sub(ROOM_U, HX, Math.PI / 2);
/** Its lamps (x, z in its frame). */
export const HLAMPS = [[-2.6, -2.5], [-2.6, 2.3], [1.7, -2.5], [1.7, 2.3], [-0.4, 0]] as const;
const LIGHT: RoomLight = { lamps: HLAMPS, hw: HW, hd: ROOM.hd, key: 'historiken' };

export function buildHistoriken(f: LocalFrame) {
    const r = historikenFrame(f), m = new MeshBuilder(), lights = new MeshBuilder(), glass = new MeshBuilder();
    const { hd, floor: y0, height } = ROOM, y1 = y0 + height, y = (h: number) => y0 + h, x0 = -HW, x1 = HW;
    const box = (xa: number, xb: number, za: number, zb: number, ya: number, yb: number, col: Color) => frameBox(m, r, xa, xb, za, zb, y(ya), y(yb), col);
    const flat = (xa: number, xb: number, za: number, zb: number, yy: number, col: Color, up: number) =>
        m.quad(r.P(xa, za, yy), r.P(xb, za, yy), r.P(xb, zb, yy), r.P(xa, zb, yy), col, [0, up, 0]);

    // ---- floor, ceiling, lamps ---------------------------------------------------------------
    flat(x0, x1, -hd, hd, y0 + 0.004, C.floor, 1);
    for (let x = x0 + 2; x < x1 - 0.5; x += 2) flat(x - 0.005, x + 0.005, -hd, hd, y0 + 0.008, C.seam, 1);
    flat(x0, x1, -hd, hd, y1, C.ceiling, -1);
    for (let x = x0 + 0.6; x < x1; x += 0.6) flat(x - 0.008, x + 0.008, -hd, hd, y1 - 0.004, C.grid, -1);
    for (let z = -hd + 0.6; z < hd; z += 0.6) flat(x0, x1, z - 0.008, z + 0.008, y1 - 0.004, C.grid, -1);
    for (const [x, z] of HLAMPS) {
        const P = (t: number): V3 => r.P(x + 0.17 * Math.cos(t), z + 0.17 * Math.sin(t), y1 - 0.02);
        for (let i = 0; i < 12; i++) lights.tri(r.P(x, z, y1 - 0.02), P((i / 12) * 2 * Math.PI), P(((i + 1) / 12) * 2 * Math.PI), C.light, [0, -1, 0]);
    }

    // ---- walls -------------------------------------------------------------------------------
    const { walls, wall } = wallMaker(m, r);
    // each starts at its left end seen from the room
    const rear = wall(x0, -hd, 0, 1, HW * 2), part = wall(x0, hd, 1, 0, hd * 2), gable = wall(x1, -hd, -1, 0, hd * 2), front = wall(x1, hd, 0, -1, HW * 2);
    for (const w of [rear, part, gable, front]) w.plain(0, w.len, y0, y1, C.wall);
    // the doorway to the lobby, and the way through the partition
    const da0 = hd - HDOOR.z - HDOOR.w / 2, da1 = hd - HDOOR.z + HDOOR.w / 2;
    part.holes.push([da0, da1, y0, y(HDOOR.h)]);
    {
        const xl = x0 - PART, zs = [HDOOR.z - HDOOR.w / 2, HDOOR.z + HDOOR.w / 2] as const;
        m.quad(r.P(xl, zs[0], y0), r.P(x0, zs[0], y0), r.P(x0, zs[0], y(HDOOR.h)), r.P(xl, zs[0], y(HDOOR.h)), C.wall, r.N(0, 1, 0));
        m.quad(r.P(xl, zs[1], y0), r.P(x0, zs[1], y0), r.P(x0, zs[1], y(HDOOR.h)), r.P(xl, zs[1], y(HDOOR.h)), C.wall, r.N(0, -1, 0));
        flat(xl, x0, zs[0], zs[1], y(HDOOR.h), C.wall, -1);
        flat(xl, x0, zs[0], zs[1], y0 + 0.006, C.floor, 1);
    }
    for (const w of [rear, front]) w.block(0, w.len, y0, y(0.1), 0, 0.015, C.skirting);
    for (const [a0, a1] of [[0, da0], [da1, part.len]] as const) part.block(a0, a1, y0, y(0.1), 0, 0.015, C.skirting);
    gable.block(0, gable.len, y0, y(0.1), 0, 0.015, C.skirting);
    // the front's windows (bays 8 to 10), as the lobby's: reveals as deep as the wall, the frame's inner half, glass
    const open = (w: typeof front, a: number, wd: number, ya: number, yb: number, depth: number, uprights: number[], bar?: number) => {
        const a0 = a - wd / 2, a1 = a + wd / 2, at = w.at;
        w.holes.push([a0, a1, y(ya), y(yb)]);
        m.quad(at(a0, y(ya)), at(a0, y(yb)), at(a0, y(yb), -depth), at(a0, y(ya), -depth), C.wall, r.N(w.tu, w.tv, 0));
        m.quad(at(a1, y(ya)), at(a1, y(yb)), at(a1, y(yb), -depth), at(a1, y(ya), -depth), C.wall, r.N(-w.tu, -w.tv, 0));
        m.quad(at(a0, y(yb)), at(a1, y(yb)), at(a1, y(yb), -depth), at(a0, y(yb), -depth), C.wall, [0, -1, 0]);
        m.quad(at(a0, y(ya) + 0.004), at(a1, y(ya) + 0.004), at(a1, y(ya) + 0.004, -depth), at(a0, y(ya) + 0.004, -depth), C.wall, [0, 1, 0]);
        const fr = (p0: number, p1: number, q0: number, q1: number) => w.block(p0, p1, y(q0), y(q1), -depth, -depth + 0.04, C.frame);
        fr(a0, a0 + 0.07, ya, yb); fr(a1 - 0.07, a1, ya, yb); fr(a0, a1, ya, ya + 0.07); fr(a0, a1, yb - 0.07, yb);
        for (const d of uprights) fr(a - d - 0.03, a - d + 0.03, ya, yb);
        if (bar) fr(a0, a1, bar - 0.025, bar + 0.025);
        glass.quad(at(a0, y(ya), -depth), at(a1, y(ya), -depth), at(a1, y(yb), -depth), at(a0, y(yb), -depth), new Color('#ffffff'), w.n);
    };
    for (const b of [8, 9, 10]) open(front, HW - (bayAt(b) + VN - HX), WINDOW.w, WINDOW.y, WINDOW.y + WINDOW.h, WALL / 2, [-WINDOW.w / 6, WINDOW.w / 6], WINDOW.y + 0.72 * WINDOW.h);
    // the gable's windows: building.tsx draws them from outside, set 0.16 into the wall
    for (const z of GABLE.z) open(gable, z + hd, GABLE.w, GABLE.y, GABLE.y + GABLE.h, 0.18, []);

    // ---- a rail along the timeline wall's foot, the bench, palms ---------------------------------
    rear.block(0.15, rear.len - 0.15, y(0.38), y(0.42), 0, 0.06, C.rail);
    part.block(0.2, da0 - 0.2, y(0.38), y(0.42), 0, 0.06, C.rail);
    {
        const [bx, bz, bl, bd] = BENCH, x = bx - HX;
        box(x - bl / 2, x + bl / 2, bz - bd / 2, bz + bd / 2, 0.42, 0.46, C.oak);
        for (const s of [-1, 1]) box(x + s * (bl / 2 - 0.2) - 0.03, x + s * (bl / 2 - 0.2) + 0.03, bz - bd / 2 + 0.04, bz + bd / 2 - 0.04, 0, 0.42, C.steel);
    }
    for (const [px, z, h] of HPALMS) {
        const x = px - HX;
        cylinder(m, r, x, z, 0.2, y0, y(0.34), 0, 2 * Math.PI, C.pot, 12);
        disc(m, r, x, z, 0.18, y(0.33), 0, 2 * Math.PI, C.skirting, 12);
        for (let i = 0; i < 16; i++) {
            const t = i * 2.4, lean = 0.1 + (i % 6) * 0.11, len = h * (0.75 + (i % 4) * 0.08), c = Math.cos(t), s = Math.sin(t), col = i % 3 ? C.leaf : C.leaf2;
            const p = (k: number, side: number): V3 => {
                const out = Math.min(0.36, len * lean * k * (0.5 + k)), wd = side * 0.05 * Math.sin(Math.PI * Math.min(0.96, 0.12 + k * 0.84));
                return r.P(Math.min(x1 - 0.03, x + out * c - wd * s), z + out * s + wd * c, y(0.33 + len * k * (1 - 0.25 * lean * k)));
            };
            for (let k = 0; k < 3; k++) for (const up of [1, -1]) m.quad(p(k / 3, -1), p(k / 3, 1), p((k + 1) / 3, 1), p((k + 1) / 3, -1), col, r.N(-c * up, -s * up, 0.4 * up));
        }
    }
    // the kiosk's place on the floor: a dark mat round its foot
    flat(KIOSK.x - HX - 0.5, KIOSK.x - HX + 0.6, KIOSK.z - 0.6, KIOSK.z + 0.6, y0 + 0.01, C.skirting, 1);

    // ---- words -------------------------------------------------------------------------------
    const signs = new SignSheet(), round = 'Fredoka, Nunito, system-ui, sans-serif';
    signs.on(gable, SIGN_Z + hd, y(1.85), 2.6, 0.46, 0.01, { text: 'Historiken', fg: '#2e3a5c', font: round, weight: '600' });
    signs.on(gable, SIGN_Z + hd, y(1.52), 2.6, 0.26, 0.01, { text: 'Allt som har byggts i Elmhood', fg: '#5a5d66', font: round, weight: '500' });
    signs.on(gable, SIGN_Z + hd, y(1.18), 2.6, 0.22, 0.01, { text: 'Följ tidslinjen längs väggarna', fg: '#8a6a2a', font: round, weight: '500' });

    for (const w of walls) w.done();
    const geos = [m.geometry(), lights.geometry(), glass.geometry()] as const;
    const mats = [
        roomMaterial(r, LIGHT),
        new MeshBasicMaterial({ vertexColors: true }),
        new MeshStandardMaterial({ color: '#cfe3ea', roughness: 0.06, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide }),
    ] as const;
    const group = new Group();
    group.name = 'Historiken';
    geos.forEach((g, i) => group.add(new Mesh(g, mats[i])));
    group.children[0]!.onBeforeRender = followDay;
    const signMesh = signs.build();
    if (signMesh) { signMesh.receiveShadow = false; group.add(signMesh); }
    return {
        group,
        dispose() { for (const d of [...geos, ...mats, signs]) d.dispose(); },
    };
}

/** What is solid in it, in the lobby's frame (building.tsx's collider): the bench, the palms, the kiosk's foot. */
export function historikenSolids(box: (xa: number, xb: number, za: number, zb: number, h: number) => void) {
    const [bx, bz, bl, bd] = BENCH;
    box(bx - bl / 2, bx + bl / 2, bz - bd / 2, bz + bd / 2, 0.46);
    for (const [x, z] of HPALMS) box(x - 0.2, x + 0.2, z - 0.2, z + 0.2, 1.4);
    box(KIOSK.x - 0.25, KIOSK.x + 0.15, KIOSK.z - KIOSK.w / 2 - 0.05, KIOSK.z + KIOSK.w / 2 + 0.05, KIOSK.y + KIOSK.h + 0.05);
}

