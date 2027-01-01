// Kommunhuset's lobby as drawn: grey floor, white walls, a panelled ceiling with round lights, a
// curved dark counter, grey tub chairs and palms, as in the photos refs.md names. Idéväggen on the
// north wall and the sliding doors are the client's (apps/client/src/hall/).
import { Color, Mesh, MeshBasicMaterial, PlaneGeometry } from 'three';
import { LocalFrame, MeshBuilder, SignSheet, canvasPicture, cylinder, disc, frameBox, roomWall, wallMaker, type RoomHole, type V3 } from '@elmhood/town-kit';
import { BOARD, BUILDING, CHAIRS, CHAIR_H, COLUMNS, COUNTER, DOOR, HDOOR, MODEL, PALMS, PANEL, PART, ROOM, ROOM_U, TABLE, VN, WALL, WINDOW, bayAt } from './hall.ts';
import { LOOK, Room, standAt } from './room.ts';

const C = {
    wall: new Color('#f1f0ec'),
    desk: new Color('#50535d'), top: new Color('#646872'), steel: new Color('#b9bdc2'), wood: new Color('#e2bd87'),
    chair: new Color('#8e96a8'), seat: new Color('#7f879a'), skirting: new Color('#23252a'), pot: new Color('#f4f4f2'),
    oak: new Color('#8a5a34'),
};
const rad = (d: number) => (d * Math.PI) / 180;

/** The ceiling's lamps (x, z in the room). */
const LAMPS = [[-5.6, 0.6], [-5.6, -2.4], [-2.2, 2.6], [-1.6, -2.6], [2.2, -2.6], [2.6, 2.6], [5.6, -2.4], [5.6, 1.6]] as const;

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
    const tex = canvasPicture(512, 180, (c) => {
        c.fillStyle = '#2e3a5c'; c.fillRect(0, 0, 512, 180);
        c.fillStyle = '#f2c14e'; c.font = '600 104px Fredoka, Nunito, system-ui, sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('Elmhood', 256, 95);
    });
    if (!tex) return null;
    // read by whoever comes in: its foot is towards the doors
    const geo = new PlaneGeometry(3.4, 1.2).rotateX(-Math.PI / 2), material = new MeshBasicMaterial({ map: tex, color: '#d8d6d2', toneMapped: false });
    const mesh = new Mesh(geo, material), [dx, , dz] = r.N(1, 0, 0);
    mesh.position.set(...r.P(-3.0, 3.6, ROOM.floor + 0.016));
    mesh.rotation.y = Math.atan2(-dz, dx);
    return { mesh, dispose() { geo.dispose(); material.dispose(); tex.dispose(); } };
}

/** The room with everything in it, and the glass in its front; in parts of a few ms (world/steps.ts). */
export function* buildLobby(f: LocalFrame) {
    const { hw, hd, floor: y0, height } = ROOM, y1 = y0 + height, y = (h: number) => y0 + h;
    const room = new Room(roomFrame(f), hw, LAMPS, [
        ...COLUMNS.at.map(([x, z]) => standAt(x, z, COLUMNS.w)), ...CHAIRS.map(([x, z]) => standAt(x, z, 0.6)), standAt(TABLE[0], TABLE[1], 0.5), ...PALMS.map(([x, z]) => standAt(x, z, 0.3)),
        standAt(MODEL.x, MODEL.z, MODEL.w, MODEL.d), standAt(COUNTER.x, COUNTER.z + COUNTER.r0 + 0.1, 3.4, 0.5), standAt(COUNTER.x - 2.4, COUNTER.z + 3, 1, 0.8), standAt(COUNTER.x + 2.4, COUNTER.z + 3, 1, 0.8),
    ]);
    const { r, m } = room, box = (xa: number, xb: number, za: number, zb: number, ya: number, yb: number, col: Color) => frameBox(m, r, xa, xb, za, zb, y(ya), y(yb), col);
    room.shell();
    yield;

    // ---- walls -----------------------------------------------------------------------------
    roomWall(m, r, [-hw, -hd], [hw, -hd], [0, 1], y0, y1, LOOK);
    roomWall(m, r, [-hw, hd], [-hw, -hd], [1, 0], y0, y1, LOOK);
    // the glass doors to Historiken in the south wall, near the rear, and the way through (its other side: historiken.ts)
    const hd0 = HDOOR.z - HDOOR.w / 2 + hd, hd1 = HDOOR.z + HDOOR.w / 2 + hd;
    roomWall(m, r, [hw, -hd], [hw, hd], [-1, 0], y0, y1, LOOK, [{ a0: hd0, a1: hd1, y0, y1: y(HDOOR.h) }], PART);
    room.threshold(hw, hw + PART, hd0 - hd, hd1 - hd);
    // the front's openings; the frames' outer halves are building.tsx's
    const holes: RoomHole[] = [], open = (bay: number, w: number, ya: number, yb: number) => { const x = bayAt(bay) + VN, h = { a0: x - w / 2 + hw, a1: x + w / 2 + hw, y0: y(ya), y1: y(yb) }; holes.push(h); return { x, h }; };
    for (const b of DOOR.bays) { const { x } = open(b, DOOR.w, 0, DOOR.h); room.threshold(x - DOOR.w / 2, x + DOOR.w / 2, hd, hd + WALL); }
    const pane = open(5, PANEL.w, PANEL.y, PANEL.y + PANEL.h);
    room.window(r.sub(pane.x, hd, 0), PANEL.w, pane.h, WALL / 2, C.oak);
    for (const b of [3, 7]) {
        const { x, h } = open(b, WINDOW.w, WINDOW.y, WINDOW.y + WINDOW.h);
        room.window(r.sub(x, hd, 0), WINDOW.w, h, WALL / 2, C.pot, [-WINDOW.w / 6, WINDOW.w / 6], h.y0 + 0.72 * WINDOW.h);
        room.heater(x);
    }
    roomWall(m, r, [-hw, hd], [hw, hd], [0, -1], y0, y1, LOOK, holes, WALL);
    yield;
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
        cylinder(m, r, x, z, 0.33, y(0.32), y(CHAIR_H), 0, 2 * Math.PI, C.seat, 14);
        disc(m, r, x, z, 0.33, y(CHAIR_H), 0, 2 * Math.PI, C.seat, 14);
        arc(m, r, x, z, 0.33, 0.43, turn + 50, turn + 310, y(0.3), y(0.8), C.chair, 12);
        for (const [a, b] of [[-0.22, -0.2], [0.22, -0.2], [-0.22, 0.22], [0.22, 0.22]] as const) box(x + a - 0.018, x + a + 0.018, z + b - 0.018, z + b + 0.018, 0, 0.32, C.wood);
    }
    {
        const [x, z] = TABLE;
        cylinder(m, r, x, z, 0.4, y(0.5), y(0.53), 0, 2 * Math.PI, C.wood, 18);
        disc(m, r, x, z, 0.4, y(0.53), 0, 2 * Math.PI, C.wood, 18);
        for (let i = 0; i < 3; i++) { const a = x + 0.25 * Math.cos(i * 2.1), b = z + 0.25 * Math.sin(i * 2.1); box(a - 0.018, a + 0.018, b - 0.018, b + 0.018, 0, 0.5, C.wood); }
    }
    for (const [x, z, h] of PALMS) room.palm(x, z, h, 18, 0.42);

    // what Byggs nu hangs in (the client draws the board itself)
    for (const s of [-1, 1]) { const x = BUILDING.x + s * (BUILDING.width / 2 - 0.4); box(x - 0.015, x + 0.015, BUILDING.z, BUILDING.z + 0.03, BUILDING.y + BUILDING.height, height, C.skirting); }

    // ---- words -----------------------------------------------------------------------------
    const { wall } = wallMaker(new MeshBuilder(), r);   // (only where the words are; each starts at its left end seen from the room)
    const rear = wall(-hw, -hd, 0, 1, hw * 2), north = wall(-hw, hd, 1, 0, hd * 2), south = wall(hw, -hd, -1, 0, hd * 2);
    const signs = new SignSheet(), round = 'Fredoka, Nunito, system-ui, sans-serif';
    signs.on(north, hd - BOARD.z, y(BOARD.y + BOARD.height + 0.07), 1.7, 0.2, 0.01, { text: 'IDÉVÄGGEN', fg: '#2e3a5c', font: round, weight: '600' });
    signs.on(rear, hw - 1.9, y(1.95), 3.6, 0.42, 0.01, { text: 'Idéverkstan', fg: '#2e3a5c', font: round, weight: '600' });
    signs.on(rear, hw - 1.9, y(1.66), 2.2, 0.28, 0.01, { text: 'Vad ska vi bygga härnäst?', fg: '#5a5d66', font: round, weight: '500' });
    signs.on(south, (hd0 + hd1) / 2, y(HDOOR.h + 0.36), 1.5, 0.26, 0.01, { text: 'Historiken', fg: '#2e3a5c', font: round, weight: '600' });
    signs.on(south, (hd0 + hd1) / 2, y(HDOOR.h + 0.12), 1.5, 0.15, 0.01, { text: 'Allt som har byggts', fg: '#5a5d66', font: round, weight: '500' });

    const carpet = mat(r);
    return yield* room.finish('Idéverkstan', signs, carpet ? [carpet] : []);
}
