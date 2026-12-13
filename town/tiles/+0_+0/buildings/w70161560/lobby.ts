// Kommunhuset's lobby as drawn: grey floor, white walls, a panelled ceiling with round lights, a
// curved dark counter, grey tub chairs and palms, as in the photos refs.md names. Idéväggen on the
// north wall and the sliding doors are the client's (apps/client/src/hall/).
import { CanvasTexture, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, SRGBColorSpace } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, frameBox, type V3 } from '@elmhood/town-kit';
import { cylinder, disc, wallMaker } from '../../kit.ts';
import { BOARD, BUILDING, CHAIRS, COLUMNS, COUNTER, DOOR, HDOOR, PALMS, PANEL, ROOM, ROOM_U, TABLE, VN, WALL, WINDOW, bayAt } from './hall.ts';
import { LAMPS, followDay, roomMaterial } from './light.ts';

const C = {
    wall: new Color('#f1f0ec'), floor: new Color('#7d838c'), seam: new Color('#747a83'), ceiling: new Color('#f7f6f3'), grid: new Color('#cfccc5'),
    desk: new Color('#50535d'), top: new Color('#646872'), steel: new Color('#b9bdc2'), wood: new Color('#e2bd87'),
    chair: new Color('#8e96a8'), seat: new Color('#7f879a'), skirting: new Color('#23252a'), pot: new Color('#f4f4f2'),
    leaf: new Color('#4a8f50'), leaf2: new Color('#5fa565'), light: new Color('#fff8e8'), oak: new Color('#8a5a34'),
};
const rad = (d: number) => (d * Math.PI) / 180;

/** The room's frame: x along the front (south), z towards the square, heights above the building's base. */
export const roomFrame = (f: LocalFrame) => f.sub(ROOM_U, 0, Math.PI / 2);

/** A piece of a ring standing on its edge: its outside, inside, top and ends. */
export function arc(m: MeshBuilder, r: LocalFrame, x: number, z: number, r0: number, r1: number, d0: number, d1: number, y0: number, y1: number, col: Color, n: number) {
    const P = (t: number, k: number, y: number): V3 => r.P(x + k * Math.cos(t), z + k * Math.sin(t), y);
    for (let i = 0; i < n; i++) {
        const a = rad(d0 + ((d1 - d0) * i) / n), b = rad(d0 + ((d1 - d0) * (i + 1)) / n), t = (a + b) / 2, c = Math.cos(t), s = Math.sin(t);
        m.quad(P(a, r1, y0), P(b, r1, y0), P(b, r1, y1), P(a, r1, y1), col, r.N(c, s, 0));
        m.quad(P(a, r0, y0), P(b, r0, y0), P(b, r0, y1), P(a, r0, y1), col, r.N(-c, -s, 0));
        m.quad(P(a, r0, y1), P(b, r0, y1), P(b, r1, y1), P(a, r1, y1), col, [0, 1, 0]);
    }
    for (const [d, k] of [[d0, 1], [d1, -1]] as const) {
        const t = rad(d);
        m.quad(P(t, r0, y0), P(t, r1, y0), P(t, r1, y1), P(t, r0, y1), col, r.N(k * Math.sin(t), -k * Math.cos(t), 0));
    }
}

/** The mat inside the doors, with the game's name. */
function mat(r: LocalFrame): { mesh: Mesh; dispose(): void } | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512; canvas.height = 180;
    const c = canvas.getContext('2d');
    if (!c) return null;
    c.fillStyle = '#2e3a5c'; c.fillRect(0, 0, 512, 180);
    c.fillStyle = '#f2c14e'; c.font = '600 104px Fredoka, Nunito, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('Elmhood', 256, 95);
    const tex = new CanvasTexture(canvas);
    tex.colorSpace = SRGBColorSpace;
    tex.anisotropy = 4;
    // read by whoever comes in: its foot is towards the doors
    const geo = new PlaneGeometry(3.4, 1.2).rotateX(-Math.PI / 2), material = new MeshStandardMaterial({ map: tex, roughness: 1 });
    const mesh = new Mesh(geo, material), [dx, , dz] = r.N(1, 0, 0);
    mesh.position.set(...r.P(-3.0, 3.6, ROOM.floor + 0.016));
    mesh.rotation.y = Math.atan2(-dz, dx);
    return { mesh, dispose() { geo.dispose(); material.dispose(); tex.dispose(); } };
}

/** The room with everything in it, and the glass in its front. */
export function buildLobby(f: LocalFrame) {
    const r = roomFrame(f), m = new MeshBuilder(), lights = new MeshBuilder(), glass = new MeshBuilder();
    const { hw, hd, floor: y0, height } = ROOM, y1 = y0 + height, y = (h: number) => y0 + h;
    const box = (xa: number, xb: number, za: number, zb: number, ya: number, yb: number, col: Color, to = m) => frameBox(to, r, xa, xb, za, zb, y(ya), y(yb), col);

    // ---- floor and ceiling -----------------------------------------------------------------
    const flat = (xa: number, xb: number, za: number, zb: number, yy: number, col: Color, up: number) =>
        m.quad(r.P(xa, za, yy), r.P(xb, za, yy), r.P(xb, zb, yy), r.P(xa, zb, yy), col, [0, up, 0]);
    flat(-hw, hw, -hd, hd, y0 + 0.004, C.floor, 1);
    for (let x = -hw + 2; x < hw - 0.5; x += 2) flat(x - 0.005, x + 0.005, -hd, hd, y0 + 0.008, C.seam, 1);
    flat(-hw, hw, -hd, hd, y1, C.ceiling, -1);
    for (let x = -hw + 0.6; x < hw; x += 0.6) flat(x - 0.008, x + 0.008, -hd, hd, y1 - 0.004, C.grid, -1);
    for (let z = -hd + 0.6; z < hd; z += 0.6) flat(-hw, hw, z - 0.008, z + 0.008, y1 - 0.004, C.grid, -1);
    for (const [x, z] of LAMPS) {
        const P = (t: number): V3 => r.P(x + 0.17 * Math.cos(t), z + 0.17 * Math.sin(t), y1 - 0.02);
        for (let i = 0; i < 12; i++) lights.tri(r.P(x, z, y1 - 0.02), P((i / 12) * 2 * Math.PI), P(((i + 1) / 12) * 2 * Math.PI), C.light, [0, -1, 0]);
    }

    // ---- walls -----------------------------------------------------------------------------
    const { walls, wall } = wallMaker(m, r);
    // each starts at its left end seen from the room
    const rear = wall(-hw, -hd, 0, 1, hw * 2), north = wall(-hw, hd, 1, 0, hd * 2), south = wall(hw, -hd, -1, 0, hd * 2), front = wall(hw, hd, 0, -1, hw * 2);
    for (const w of [rear, north, south, front]) w.plain(0, w.len, y0, y1, C.wall);
    // the glass doors to Historiken in the south wall, near the rear (historiken.ts draws the way through)
    const hd0 = HDOOR.z - HDOOR.w / 2 + hd, hd1 = HDOOR.z + HDOOR.w / 2 + hd;
    south.holes.push([hd0, hd1, y0, y(HDOOR.h)]);
    for (const w of [rear, north]) w.block(0, w.len, y0, y(0.1), 0, 0.015, C.skirting);
    for (const [a0, a1] of [[0, hd0], [hd1, south.len]] as const) south.block(a0, a1, y0, y(0.1), 0, 0.015, C.skirting);
    // the front's openings: reveals as deep as the wall, and glass in those that aren't doors
    const open = (bay: number, w: number, ya: number, yb: number, glazed: boolean, col: Color, uprights: number[] = [], bar?: number) => {
        const a = hw - (bayAt(bay) + VN), a0 = a - w / 2, a1 = a + w / 2, at = front.at;
        front.holes.push([a0, a1, y(ya), y(yb)]);
        m.quad(at(a0, y(ya)), at(a0, y(yb)), at(a0, y(yb), -WALL), at(a0, y(ya), -WALL), C.wall, r.N(front.tu, front.tv, 0));
        m.quad(at(a1, y(ya)), at(a1, y(yb)), at(a1, y(yb), -WALL), at(a1, y(ya), -WALL), C.wall, r.N(-front.tu, -front.tv, 0));
        m.quad(at(a0, y(yb)), at(a1, y(yb)), at(a1, y(yb), -WALL), at(a0, y(yb), -WALL), C.wall, [0, -1, 0]);
        m.quad(at(a0, y(ya) + 0.004), at(a1, y(ya) + 0.004), at(a1, y(ya) + 0.004, -WALL), at(a0, y(ya) + 0.004, -WALL), glazed ? C.wall : C.floor, [0, 1, 0]);
        if (!glazed) return;
        // the frame's inner half (building.tsx draws the outer one)
        const fr = (p0: number, p1: number, q0: number, q1: number) => front.block(p0, p1, y(q0), y(q1), -WALL / 2, -WALL / 2 + 0.04, col);
        fr(a0, a0 + 0.07, ya, yb); fr(a1 - 0.07, a1, ya, yb); fr(a0, a1, ya, ya + 0.07); fr(a0, a1, yb - 0.07, yb);
        for (const d of uprights) fr(a - d - 0.03, a - d + 0.03, ya, yb);
        if (bar) fr(a0, a1, bar - 0.025, bar + 0.025);
        glass.quad(at(a0, y(ya), -WALL / 2), at(a1, y(ya), -WALL / 2), at(a1, y(yb), -WALL / 2), at(a0, y(yb), -WALL / 2), new Color('#ffffff'), front.n);
    };
    for (const b of DOOR.bays) open(b, DOOR.w, 0, DOOR.h, false, C.oak);
    open(5, PANEL.w, PANEL.y, PANEL.y + PANEL.h, true, C.oak);
    for (const b of [3, 7]) open(b, WINDOW.w, WINDOW.y, WINDOW.y + WINDOW.h, true, C.pot, [-WINDOW.w / 6, WINDOW.w / 6], WINDOW.y + 0.72 * WINDOW.h);
    for (const [x, z] of COLUMNS.at) box(x - COLUMNS.w / 2, x + COLUMNS.w / 2, z - COLUMNS.w / 2, z + COLUMNS.w / 2, 0, height, C.wall);

    // ---- the counter -----------------------------------------------------------------------
    {
        const { x, z, r0, r1, parts } = COUNTER;
        arc(m, r, x, z, r0 + 0.08, r1 - 0.1, 35, 145, y0, y(0.14), C.steel, 16);
        for (const [a, b, h] of parts) {
            arc(m, r, x, z, r0, r1, a, b, y(0.14), y(h), C.desk, 8);
            arc(m, r, x, z, r0 - 0.25, r1 + 0.06, a, b, y(h), y(h + 0.04), C.top, 8);
        }
        // two screens on desks of their own behind it
        for (const sx of [-3.2, -0.7]) {
            box(sx - 0.7, sx + 0.7, -3.75, -3.2, 0.7, 0.74, C.top);
            for (const e of [-0.66, 0.62]) box(sx + e, sx + e + 0.04, -3.7, -3.25, 0, 0.7, C.steel);
            box(sx - 0.28, sx + 0.28, -3.42, -3.39, 0.92, 1.26, C.skirting);
            box(sx - 0.03, sx + 0.03, -3.44, -3.4, 0.74, 0.95, C.skirting);
        }
    }

    // ---- chairs, a table, palms --------------------------------------------------------------
    for (const [x, z, turn] of CHAIRS) {
        cylinder(m, r, x, z, 0.33, y(0.32), y(0.47), 0, 2 * Math.PI, C.seat, 14);
        disc(m, r, x, z, 0.33, y(0.47), 0, 2 * Math.PI, C.seat, 14);
        arc(m, r, x, z, 0.33, 0.43, turn + 50, turn + 310, y(0.3), y(0.8), C.chair, 12);
        for (const [a, b] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.22], [0.22, 0.22]] as const) box(x + a - 0.018, x + a + 0.018, z + b - 0.018, z + b + 0.018, 0, 0.32, C.wood);
    }
    {
        const [x, z] = TABLE;
        cylinder(m, r, x, z, 0.4, y(0.5), y(0.53), 0, 2 * Math.PI, C.wood, 18);
        disc(m, r, x, z, 0.4, y(0.53), 0, 2 * Math.PI, C.wood, 18);
        for (let i = 0; i < 3; i++) { const a = x + 0.25 * Math.cos(i * 2.1), b = z + 0.25 * Math.sin(i * 2.1); box(a - 0.018, a + 0.018, b - 0.018, b + 0.018, 0, 0.5, C.wood); }
    }
    for (const [x, z, h] of PALMS) {
        cylinder(m, r, x, z, 0.2, y0, y(0.34), 0, 2 * Math.PI, C.pot, 12);
        disc(m, r, x, z, 0.18, y(0.33), 0, 2 * Math.PI, C.skirting, 12);
        // leaves: each bends out from the pot in three pieces, both sides of it drawn
        for (let i = 0; i < 18; i++) {
            const t = i * 2.4, lean = 0.1 + (i % 6) * 0.11, len = h * (0.75 + (i % 4) * 0.08), c = Math.cos(t), s = Math.sin(t), col = i % 3 ? C.leaf : C.leaf2;
            const p = (k: number, side: number): V3 => {
                const out = Math.min(0.42, len * lean * k * (0.5 + k)), wd = side * 0.05 * Math.sin(Math.PI * Math.min(0.96, 0.12 + k * 0.84));
                return r.P(Math.max(-hw + 0.03, Math.min(hw - 0.03, x + out * c - wd * s)), Math.max(-hd + 0.03, Math.min(hd - 0.03, z + out * s + wd * c)), y(0.33 + len * k * (1 - 0.25 * lean * k)));
            };
            for (let k = 0; k < 3; k++) for (const up of [1, -1]) m.quad(p(k / 3, -1), p(k / 3, 1), p((k + 1) / 3, 1), p((k + 1) / 3, -1), col, r.N(-c * up, -s * up, 0.4 * up));
        }
    }

    // what Byggs nu hangs in (the client draws the board itself)
    for (const s of [-1, 1]) { const x = BUILDING.x + s * (BUILDING.width / 2 - 0.4); box(x - 0.015, x + 0.015, BUILDING.z, BUILDING.z + 0.03, BUILDING.y + BUILDING.height, height, C.skirting); }

    // ---- words -----------------------------------------------------------------------------
    const signs = new SignSheet(), round = 'Fredoka, Nunito, system-ui, sans-serif';
    signs.on(north, hd - BOARD.z, y(BOARD.y + BOARD.height + 0.07), 1.7, 0.2, 0.01, { text: 'IDÉVÄGGEN', fg: '#2e3a5c', font: round, weight: '600' });
    signs.on(rear, hw - 1.9, y(1.95), 3.6, 0.42, 0.01, { text: 'Idéverkstan', fg: '#2e3a5c', font: round, weight: '600' });
    signs.on(rear, hw - 1.9, y(1.66), 2.2, 0.28, 0.01, { text: 'Vad ska vi bygga härnäst?', fg: '#5a5d66', font: round, weight: '500' });
    signs.on(south, (hd0 + hd1) / 2, y(HDOOR.h + 0.36), 1.5, 0.26, 0.01, { text: 'Historiken', fg: '#2e3a5c', font: round, weight: '600' });
    signs.on(south, (hd0 + hd1) / 2, y(HDOOR.h + 0.12), 1.5, 0.15, 0.01, { text: 'Allt som har byggts', fg: '#5a5d66', font: round, weight: '500' });

    for (const w of walls) w.done();
    const geos = [m.geometry(), lights.geometry(), glass.geometry()] as const;
    const mats = [
        roomMaterial(r),
        new MeshBasicMaterial({ vertexColors: true }),
        new MeshStandardMaterial({ color: '#cfe3ea', roughness: 0.06, transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide }),
    ] as const;
    const group = new Group();
    group.name = 'Idéverkstan';
    geos.forEach((g, i) => group.add(new Mesh(g, mats[i])));
    group.children[0]!.onBeforeRender = followDay;
    const carpet = mat(r), signMesh = signs.build();
    if (carpet) group.add(carpet.mesh);
    if (signMesh) { signMesh.receiveShadow = false; group.add(signMesh); }
    return {
        group,
        dispose() { for (const d of [...geos, ...mats, signs]) d.dispose(); carpet?.dispose(); },
    };
}
