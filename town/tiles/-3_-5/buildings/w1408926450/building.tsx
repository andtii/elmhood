// Blåljushuset, Bäckgatan 13-17 (OSM w1408926450): Älmhult's fire and police station under one
// roof. The fire side's vehicle hall faces Bäckgatan with five tall red sectional doors over a
// concrete apron, its offices and changing rooms run south round a fenced yard with the training
// and hose-drying tower, and the police have the south-west wing with their own entrance and a
// fenced car yard. Built from OSM's footprint and tags and the usual look of a modern Swedish
// räddningsstation: see refs.md for what is OSM and what is a guess.
import { component } from 'sigx';
import { Color, Group, Mesh, type BufferGeometry } from 'three';
import {
    bigDoor, canopy, CladWall, createBuildingMaterial, downpipe, frameBox, LocalFrame, makeSite, MeshBuilder, midOf, ribbon,
    steelDoor, uvOf, works, footprintUV, glaze, barRail, type Band, type GenBuilding, type Site,
} from '@elmhood/town-kit';
import type { BuildingDetailProps } from '../../../../../apps/client/src/world/detail.ts';
import { handBuilt, inParts } from '../../../../../apps/client/src/world/steps.ts';
import { stepThrough } from '../../../../../apps/client/src/world/slots.ts';
import { addLamps, removeLamps, type Lamp } from '../../../../../apps/client/src/sky/lamps.ts';
import { allFences, EDGE, FENCE_H, FLAGS, lerp, POLICE_GATE, POLICE_YARD, TOWER, YARD_FENCE, YARD_GATE, type XZ } from './plan.ts';
import { bollard, fence, flagPole, gate, line, slab, yardLight, type Ground } from './yard.ts';
import { PARKED, SIZE, parkAll } from './parked.ts';
import { emergencyModelsStep } from '../../../../../assets/vehicles/blaljus/index.ts';
import { timed, useTimedFrame } from '../../../../../apps/client/src/meter/timing.ts';
import { NEAR } from '../../../../../apps/client/src/vehicles/fleet.ts';
import { me } from '../../../../../apps/client/src/state.ts';
import { heightAt as worldHeight } from '../../../../../apps/client/src/world/terrain.ts';

// ---- colours: dark red-brown brick, red standing-seam metal, graphite trim; the police in light grey panels
const BRICK = new Color('#93402f'), PLINTH = new Color('#4d4844'), RED_METAL = new Color('#a3231f'), DARK_METAL = new Color('#4c5258');
const PANEL = new Color('#c3c6c7'), FRAME = new Color('#2c3034'), DOOR_RED = new Color('#b5201b'), DOOR_GREY = new Color('#b9bdbf');
const ROOF = new Color('#3c3f42'), FASCIA = new Color('#2a2d30'), WHITE = new Color('#eeeeea'), CONCRETE = new Color('#a9a7a1');
const ASPHALT = new Color('#4b4d50'), PAINT = new Color('#e9e7df'), YELLOW = new Color('#f0c419'), FENCE_GREEN = new Color('#2f4a37');
const STEEL = new Color('#8d9396'), GALV = new Color('#a5aaad');

/** the walls' top above the ground floor: OSM gives two levels and no height (the pipeline's default is 7 m) */
const EAVE = 7.4;
const LAMPS = 'blaljushuset';

const hall: Band[] = [{ y0: 0, y1: 0.5, skin: 'render', colour: PLINTH }, { y0: 0.5, y1: 5.5, skin: 'brick', colour: BRICK }, { y0: 5.5, y1: EAVE, skin: 'metal', colour: DARK_METAL }];
const office: Band[] = [{ y0: 0, y1: 0.5, skin: 'render', colour: PLINTH }, { y0: 0.5, y1: 3.6, skin: 'brick', colour: BRICK }, { y0: 3.6, y1: EAVE, skin: 'metal', colour: RED_METAL }];
const police: Band[] = [{ y0: 0, y1: 0.9, skin: 'brick', colour: PLINTH }, { y0: 0.9, y1: EAVE, skin: 'panels', colour: PANEL, pw: 1.2, ph: 0.6 }];

/** The original footprint edge (corner i to i + 1) a wall lies on: the one whose middle is nearest. */
function edgeOf(g: GenBuilding, w: CladWall): number {
    const [x, z] = midOf(w), fp = g.footprint;
    let best = -1, d = Infinity;
    for (let i = 0; i < fp.length; i++) {
        const p = fp[i], q = fp[(i + 1) % fp.length];
        // distance to the segment, so a wall that merged two edges still finds one of them
        const dx = q[0] - p[0], dz = q[1] - p[1], L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / L2));
        const e = Math.hypot(p[0] + dx * t - x, p[1] + dz * t - z);
        if (e < d) { d = e; best = i; }
    }
    return best;
}

/** Where along wall w a world point is (metres from its start). */
function aOf(w: CladWall, x: number, z: number) {
    const [x0, , z0] = w.at(0, 0), [x1, , z1] = w.at(w.len, 0);
    return ((x - x0) * (x1 - x0) + (z - z0) * (z1 - z0)) / w.len;
}
/** The world z (or x) at a along wall w. */
const zAt = (w: CladWall, a: number) => w.at(a, 0)[2];
const xAt = (w: CladWall, a: number) => w.at(a, 0)[0];

/** n windows along a0..a1 on both storeys (sills 0.9 and 4.2 above the floor). */
function storeys(w: CladWall, a0: number, a1: number, wd: number, frame: Color, skip: (a: number) => boolean = () => false, lowSill = 0.9) {
    const n = Math.max(1, Math.floor((a1 - a0) / 3.0));
    const step = (a1 - a0) / n;
    for (let i = 0; i < n; i++) {
        const a = a0 + step * (i + 0.5);
        if (skip(a)) continue;
        glaze(w, a, lowSill, wd, 2.3 - lowSill, { frame, cols: wd > 1.5 ? 2 : 1, fw: 0.07, depth: 0.14, sill: GALV });
        glaze(w, a, 4.2, wd, 1.45, { frame, cols: wd > 1.5 ? 2 : 1, fw: 0.07, depth: 0.14, sill: GALV });
    }
}

/** A tall sectional door of the vehicle hall: red, a row of windows, white frame; and its flood light over it. */
function hallDoor(w: CladWall, a: number, wd: number, h: number, lamps: Lamp[]) {
    bigDoor(w, a, 0, wd, h, DOOR_RED);
    const panes = Math.max(3, Math.round(wd / 1.1)), pw = wd / panes, y0 = h * 0.6;
    for (let k = 0; k < panes; k++) w.pane(a - wd / 2 + pw * k + 0.08, a - wd / 2 + pw * (k + 1) - 0.08, y0, y0 + 0.42, -0.094, 0.2 + k * 0.1);
    for (const e of [a - wd / 2 - 0.24, a + wd / 2 + 0.08]) w.block(e, e + 0.16, 0, h + 0.24, 0, 0.05, WHITE);
    w.block(a - wd / 2 - 0.24, a + wd / 2 + 0.24, h + 0.08, h + 0.24, 0, 0.05, WHITE);
    // the flood over it, and the red-and-white striped guard on each side at wheel height
    w.block(a - 0.25, a + 0.25, h + 0.55, h + 0.75, 0, 0.3, DARK_METAL);
    w.block(a - 0.2, a + 0.2, h + 0.53, h + 0.55, 0.05, 0.28, WHITE);
    const [x, y, z] = w.at(a, h + 0.5, 1.2);
    lamps.push({ x, y, z, r: 10, k: 0.75 });
}

/** A glazed entrance: a glass front wd wide with a double door, a canopy over it. */
function entrance(m: MeshBuilder, w: CladWall, a: number, wd: number, frame: Color, canopyCol: Color, lamps: Lamp[]) {
    steelDoor(w, a, frame, 2.0, 2.4, 0.8);
    for (const s of [-1, 1]) glaze(w, a + s * (1.0 + 0.15 + (wd / 2 - 1.15) / 2), 0.05, wd / 2 - 1.3, 2.75, { frame, cols: 2, fw: 0.08, depth: 0.1 });
    w.block(a - wd / 2, a + wd / 2, 2.6, 2.9, -0.1, 0.02, frame);
    glaze(w, a, 2.9, 2.0, 0.35, { frame, fw: 0.06, depth: 0.1 });
    canopy(m, w, a - wd / 2 - 0.6, a + wd / 2 + 0.6, 3.3, 2.4, canopyCol, DARK_METAL);
    for (const s of [-1, 1]) { const [x, y, z] = w.at(a + s * 1.4, 3.1, 1.6); lamps.push({ x, y, z, r: 6, k: 0.6 }); }
}

/** A small step-up box of grey metal on the roof (air handling, a fan): u0..u1, v0..v1 in the frame. */
function plant(m: MeshBuilder, f: LocalFrame, x: number, z: number, l: number, d: number, h: number, roof: number) {
    const [u, v] = uvOf(f, x, z);
    frameBox(m, f, u - l / 2, u + l / 2, v - d / 2, v + d / 2, roof, roof + h, GALV);
    frameBox(m, f, u - l / 2 + 0.2, u + l / 2 - 0.2, v - d / 2 + 0.2, v + d / 2 - 0.2, roof + h, roof + h + 0.08, STEEL);
    for (let k = 0.3; k < l - 0.3; k += 0.5) frameBox(m, f, u - l / 2 + k, u - l / 2 + k + 0.04, v - d / 2 - 0.02, v - d / 2, roof + 0.2, roof + h - 0.2, STEEL);
}

/** The training and hose-drying tower: brick below, red metal round the drying loft, windows to climb in at, a balcony, a caged ladder, a mast. */
function tower(s: Site, f: LocalFrame, floorOf: (x: number, z: number) => number, lamps: Lamp[]) {
    const { m } = s, half = TOWER.side / 2, H = TOWER.h;
    const tf = new LocalFrame(TOWER.x, TOWER.z, f.angle, f.base);
    const low = floorOf(TOWER.x, TOWER.z) - 0.5;
    const faces = [
        new CladWall(m, tf, -half, -half, 1, 0, 0, -1, TOVER),
        new CladWall(m, tf, half, -half, 0, 1, 1, 0, TOVER),
        new CladWall(m, tf, half, half, -1, 0, 0, 1, TOVER),
        new CladWall(m, tf, -half, half, 0, -1, -1, 0, TOVER),
    ];
    faces.forEach((w, i) => {
        // floors every 3 m: a training window on each, a door on the yard side, louvres in the loft
        if (i === 1) steelDoor(w, half, DOOR_RED, 1.2, 2.2);
        for (let y = 3.2; y < 13; y += 3) glaze(w, half + (i % 2 ? 0.6 : -0.6), y, 1.0, 1.3, { frame: FRAME, depth: 0.25, fw: 0.06 });
        w.brick(0, w.len, low, 13.6, BRICK);
        w.metal(0, w.len, 13.6, H, RED_METAL);
        for (let y = 14.2; y < H - 0.6; y += 0.35) w.block(0.4, w.len - 0.4, y, y + 0.06, 0, 0.08, DARK_METAL);
        w.block(0, w.len, 13.5, 13.7, 0, 0.06, DARK_METAL);
        w.done();
    });
    frameBox(m, tf, -half - 0.1, half + 0.1, -half - 0.1, half + 0.1, H, H + 0.3, FASCIA);
    // the balcony on the yard side at the third floor, with its railing, and the hose-hoist beam over the loft
    const bw = faces[3];
    bw.block(0.3, bw.len - 0.3, 8.9, 9.1, 0, 1.3, CONCRETE);
    barRail(bw, 0.3, bw.len - 0.3, 9.1, 1.1, 1.25, GALV, 0.14, 1.3);
    bw.block(half - 0.1, half + 0.1, H - 1.0, H - 0.8, 0, 1.2, DARK_METAL);
    // the caged ladder up the east face to the roof
    const lw = faces[1], la = half;
    for (const e of [-0.22, 0.22]) lw.block(la + e - 0.025, la + e + 0.025, 2.4, H + 1.0, 0.15, 0.2, GALV);
    for (let y = 2.6; y < H + 0.9; y += 0.3) lw.block(la - 0.22, la + 0.22, y, y + 0.025, 0.16, 0.19, GALV);
    for (let y = 4.6; y < H + 0.9; y += 1.1) {
        lw.block(la - 0.36, la + 0.36, y, y + 0.04, 0.85, 0.89, GALV);
        for (const e of [-0.36, 0.32]) lw.block(la + e, la + e + 0.04, y, y + 0.04, 0.2, 0.89, GALV);
    }
    for (const e of [-0.36, 0, 0.32]) lw.block(la + e, la + e + 0.04, 4.6, H + 0.9, e === 0 ? 0.85 : 0.6, e === 0 ? 0.89 : 0.64, GALV);
    // the radio mast and its light
    frameBox(m, tf, -0.06, 0.06, -0.06, 0.06, H + 0.3, H + 6.5, GALV);
    frameBox(m, tf, -0.12, 0.12, -0.12, 0.12, H + 6.5, H + 6.7, new Color('#d62b20'));
    const [x, y, z] = tf.P(0, -half - 1.0, 9.6);
    lamps.push({ x, y, z, r: 7, k: 0.5 });
}
const TOVER = TOWER.side;
const HALL = new Set<number>([EDGE.hallFront, EDGE.hallNorth, EDGE.hallYard, EDGE.hallYardWest]);

export function collider(g: GenBuilding) {
    const m = new MeshBuilder(), ring = footprintUV(g), f = LocalFrame.of(g), c = new Color(0, 0, 0);
    const bot = (g.ground ?? g.base) - g.base - 1, top = ((g.ground ?? g.base) - g.base) / 2 + EAVE;
    ring.forEach((p, i) => {
        const q = ring[(i + 1) % ring.length];
        m.quad(f.P(p[0], p[1], bot), f.P(q[0], q[1], bot), f.P(q[0], q[1], top), f.P(p[0], p[1], top), c);
        m.tri(f.P(0, 0, top), f.P(p[0], p[1], top), f.P(q[0], q[1], top), c);
    });
    // the tower, and the fences and gates round the yards (shut), as thin walls
    const [tu, tv] = uvOf(f, TOWER.x, TOWER.z), h = TOWER.side / 2;
    frameBox(m, f, tu - h, tu + h, tv - h, tv + h, bot, TOWER.h, c);
    for (const [p, q] of allFences()) {
        const [pu, pv] = uvOf(f, ...p), [qu, qv] = uvOf(f, ...q);
        const L = Math.hypot(qu - pu, qv - pv) || 1, nu = (-(qv - pv) / L) * 0.04, nv = ((qu - pu) / L) * 0.04;
        m.quad(f.P(pu - nu, pv - nv, bot), f.P(qu - nu, qv - nv, bot), f.P(qu - nu, qv - nv, FENCE_H + 1), f.P(pu - nu, pv - nv, FENCE_H + 1), c);
        m.quad(f.P(qu + nu, qv + nv, bot), f.P(pu + nu, pv + nv, bot), f.P(pu + nu, pv + nv, FENCE_H + 1), f.P(qu + nu, qv + nv, FENCE_H + 1), c);
    }
    for (const [x, z] of FLAGS) { const [u, v] = uvOf(f, x, z); frameBox(m, f, u - 0.1, u + 0.1, v - 0.1, v + 0.1, bot, 4, c); }
    // the vehicles standing there, as boxes
    for (const p of PARKED) {
        const v = SIZE[p.model]!, vf = new LocalFrame(p.x, p.z, Math.atan2(p.to[1], p.to[0]), g.base);
        frameBox(m, vf, -v.len / 2, v.len / 2, -v.width / 2, v.width / 2, bot, v.height - 0.3, c);
    }
    return m.trimesh();
}

/** The building and the ground round it, a part at a time (it yields between them: world/steps.ts). */
function* build(s: Site, lamps: Lamp[], G: Ground): Generator<void, void, void> {
    const g = s.g;
    const signs = s.signs;
    const { f, floor } = works(s, {
        eave: EAVE, street: [-545, 1080],
        bands: (w) => {
            const e = edgeOf(g, w);
            if (HALL.has(e)) return hall;
            if (e >= 13 && e <= 20) return police;
            return office;
        },
        roof: { kind: 'flat', colour: ROOF, fascia: FASCIA, over: 0.2, thick: 0.55 },
        open: (w) => {
            const e = edgeOf(g, w);
            const end = (a: number) => [0.35, w.len - 0.35].forEach((p) => Math.abs(p - a) < 0.01 && downpipe(w, p, -0.3, EAVE, DARK_METAL));
            if (e === EDGE.hallFront) {
                // five bays for the engines, out onto the apron and Bäckgatan
                const n = 5, a0 = 3.2, a1 = w.len - 3.2, step = (a1 - a0) / n;
                for (let i = 0; i < n; i++) hallDoor(w, a0 + step * (i + 0.5), 4.6, 4.8, lamps);
                signs.on(w, w.len / 2, 5.75, 16, 1.05, 0.06, { text: 'RÄDDNINGSTJÄNSTEN', fg: '#f4f2ea' });
                for (let i = 0; i < n; i++) signs.on(w, a0 + step * (i + 0.5), 4.95, 0.42, 0.42, 0.06, { text: String(i + 1), fg: '#1d1d1d', bg: '#f4f2ea' });
                end(0.35); end(w.len - 0.35);
            } else if (e === EDGE.hallNorth) {
                // the back doors of two bays (drive through), then the workshop and wash bay behind high windows
                const west = (x: number) => aOfX(w, x);
                for (const x of [-509.5, -500.5]) hallDoor(w, west(x), 4.6, 4.8, lamps);
                const r0 = west(-494), r1 = west(-457.5);
                ribbon(w, Math.min(r0, r1), Math.max(r0, r1), 4.4, 1.3, FRAME, 1.6);
                steelDoor(w, west(-489), DOOR_RED, 1.2, 2.2);
                end(0.35); end(w.len - 0.35);
            } else if (e === EDGE.hallEast) {
                // the hall's east side high windows, then the two storeys of the offices and changing rooms
                const hallEnd = 1060, door = (z: number) => aOfZ(w, z);
                const ah = door(hallEnd);
                ribbon(w, Math.min(0.8, ah), Math.max(0.8, ah) - 0.8, 4.4, 1.3, FRAME, 1.6);
                const a0 = Math.min(ah, w.len - 0.8), a1 = Math.max(ah, w.len - 0.8);
                const d1 = door(1095), d0 = door(1048);
                storeys(w, a0 + 0.8, a1, 1.6, FRAME, (a) => Math.abs(a - d1) < 1.6);
                steelDoor(w, d1, DOOR_RED, 1.2, 2.3, 0.3);
                steelDoor(w, d0, DOOR_RED, 1.2, 2.3);
                end(0.35); end(w.len - 0.35);
            } else if (e === EDGE.hallYard) {
                hallDoor(w, w.len * 0.45, 4.6, 4.8, lamps);
                steelDoor(w, w.len * 0.86, DOOR_RED, 1.0, 2.2);
            } else if (e === EDGE.hallYardWest) {
                steelDoor(w, w.len * 0.3, DOOR_RED, 1.0, 2.2);
                glaze(w, w.len * 0.72, 1.0, 2.4, 1.4, { frame: FRAME, cols: 2, depth: 0.14, sill: GALV });
            } else if (e === EDGE.wingSouth) {
                bigDoor(w, w.len * 0.42, 0, 4.0, 4.2, DOOR_RED);
                glaze(w, w.len * 0.86, 1.0, 1.4, 1.4, { frame: FRAME, depth: 0.14, sill: GALV });
                glaze(w, w.len / 2, 4.6, 6, 1.3, { frame: FRAME, cols: 4, depth: 0.14, sill: GALV });
            } else if (e === EDGE.office) {
                // the fire side's front door, between the flag poles and the staff's parking
                const mid = w.len / 2;
                entrance(s.m, w, mid, 5.6, FRAME, DARK_METAL, lamps);
                storeys(w, 0.6, w.len - 0.6, 1.6, FRAME, (a) => Math.abs(a - mid) < 3.6);
                glaze(w, mid, 4.2, 5.0, 1.45, { frame: FRAME, cols: 4, depth: 0.14, sill: GALV });
                signs.on(w, mid, 5.95, 12, 0.85, 0.06, { text: 'Räddningstjänsten Älmhult', fg: '#f4f2ea', weight: '600' });
                end(0.35); end(w.len - 0.35);
            } else if (e === EDGE.police) {
                // the police's own entrance, under a canopy with the blue sign, near the wing's north end
                const ae = aOfZ(w, 1104);
                entrance(s.m, w, ae, 5.2, FRAME, DARK_METAL, lamps);
                signs.on(w, ae, 3.34, 3.6, 0.5, 2.45, { text: 'POLISEN', fg: '#ffffff', bg: '#173f8a' });
                signs.on(w, aOfZ(w, 1126), 6.0, 9, 0.95, 0.06, { text: 'POLISEN', fg: '#173f8a' });
                storeys(w, 0.6, w.len - 0.6, 1.3, FRAME, (a) => Math.abs(a - ae) < 3.4, 1.4);
                glaze(w, ae, 4.2, 4.4, 1.45, { frame: FRAME, cols: 3, depth: 0.14, sill: GALV });
                // the stair by the entrance, in graphite from the plinth to the roof, and pilasters breaking up the long front
                w.block(ae - 2.9, ae + 2.9, 0.9, EAVE, 0, 0.12, DARK_METAL);
                for (let a = 12; a < w.len - 4; a += 12) if (Math.abs(a - ae) > 5) w.block(a - 0.3, a + 0.3, 0.9, EAVE, 0, 0.1, DARK_METAL);
                // a blue lamp by the door, as police stations have
                w.block(ae + 3.0, ae + 3.3, 2.5, 2.95, 0, 0.22, new Color('#2457c5'));
                end(0.35); end(w.len - 0.35);
            } else if (e === EDGE.policeSouth) {
                // the garage for the cars, two doors
                for (const t of [0.28, 0.72]) bigDoor(w, w.len * t, 0, 3.3, 3.1, DOOR_GREY);
                glaze(w, w.len / 2, 4.2, 8, 1.45, { frame: FRAME, cols: 5, depth: 0.14, sill: GALV });
                const [x, y, z] = w.at(w.len / 2, 3.6, 1.2); lamps.push({ x, y, z, r: 8, k: 0.6 });
            } else if (e === EDGE.policeBack) {
                const ad = w.len * 0.5;
                storeys(w, 0.6, w.len - 0.6, 1.3, FRAME, (a) => Math.abs(a - ad) < 1.5, 1.4);
                steelDoor(w, ad, DOOR_GREY, 1.2, 2.2);
            } else if (w.len >= 5) {
                const police = e >= 13 && e <= 20;
                storeys(w, 0.6, w.len - 0.6, police ? 1.3 : 1.6, FRAME, undefined, police ? 1.4 : 0.9);
                if (e === EDGE.wingYard) steelDoor(w, w.len * 0.5, DOOR_RED, 1.2, 2.3, 0.3);
                if (e === EDGE.officeYard) steelDoor(w, w.len * 0.35, DOOR_RED, 1.2, 2.3, 0.3);
            }
        },
    });
    const abs = (x: number, z: number) => G(x, z) - f.base;   // ground above the floor
    const roofTop = EAVE + 0.55;

    yield;
    // ---- on the roof: skylights over the hall, air handling, the police's radio mast
    for (const [x, z] of [[-505, 1022], [-505, 1040], [-490, 1022], [-490, 1040], [-475, 1022], [-475, 1040]] as XZ[]) {
        const [u, v] = uvOf(f, x, z);
        frameBox(s.m, f, u - 1.6, u + 1.6, v - 1.0, v + 1.0, roofTop, roofTop + 0.35, GALV);
        frameBox(s.m, f, u - 1.45, u + 1.45, v - 0.85, v + 0.85, roofTop + 0.35, roofTop + 0.55, new Color('#c9d6db'));
    }
    plant(s.m, f, -470, 1075, 6, 2.6, 1.8, roofTop);
    plant(s.m, f, -505, 1075, 4, 2.2, 1.5, roofTop);
    plant(s.m, f, -521, 1135, 4, 2.2, 1.5, roofTop);
    {
        const [u, v] = uvOf(f, -524, 1112);
        frameBox(s.m, f, u - 0.05, u + 0.05, v - 0.05, v + 0.05, roofTop, roofTop + 7, GALV);
        for (const y of [3, 5, 6.6]) frameBox(s.m, f, u - 0.5, u + 0.5, v - 0.02, v + 0.02, roofTop + y, roofTop + y + 0.04, GALV);
    }

    tower(s, f, abs, lamps);

    yield;
    // ---- the ground round it
    // the apron in front of the hall doors: concrete out to the pavement, with yellow keep-clear stripes
    const fp = g.footprint;
    const out = (p: XZ, q: XZ, d: number): [XZ, XZ] => {
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), nx = (q[1] - p[1]) / L, nz = -(q[0] - p[0]) / L;
        return [[p[0] + nx * d, p[1] + nz * d], [q[0] + nx * d, q[1] + nz * d]];
    };
    {
        const p = fp[EDGE.hallFront] as XZ, q = fp[EDGE.hallFront + 1] as XZ;
        const [po, qo] = out(p, q, 8.5);
        slab(s.m, G, [p, q, qo, po], 0.2, CONCRETE, 3, 0.3);
        for (let t = 0.02; t < 0.98; t += 0.035) {
            const a = lerp(po, qo, t), b = lerp(po, qo, t + 0.018), [, a2] = out(a, b, 1.0);
            line(s.m, G, a, a2, 0.25, 0.22, YELLOW);
        }
        // bollards by each door's frame
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), a0 = 3.2, step = (L - 6.4) / 5;
        for (let i = 0; i < 5; i++) for (const e of [-2.65, 2.65]) {
            const t = (a0 + step * (i + 0.5) + e) / L, [, o] = out(lerp(p, q, t), lerp(p, q, t + 0.01), 0.45);
            bollard(s.m, G, ...o);
        }
    }
    yield;
    // the north apron behind the drive-through doors
    {
        const p = fp[EDGE.hallNorth] as XZ, q = fp[0] as XZ;
        const [po, qo] = out(p, q, 9);
        slab(s.m, G, [p, lerp(p, q, 0.42), lerp(po, qo, 0.42), po], 0.15, CONCRETE, 2, 0.3);
    }
    yield;
    // the yard: concrete, fenced across its open south side, a sliding gate
    {
        const yard: XZ[] = [fp[EDGE.officeYard] as XZ, fp[EDGE.hallYard] as XZ, YARD_FENCE[0], YARD_FENCE[1]];
        slab(s.m, G, yard, 0.15, CONCRETE, 2, 0.35);
        const [p, q] = YARD_FENCE, g0 = lerp(p, q, YARD_GATE[0]), g1 = lerp(p, q, YARD_GATE[1]);
        fence(s.m, G, p, g0, FENCE_H, FENCE_GREEN);
        fence(s.m, G, g1, q, FENCE_H, FENCE_GREEN);
        gate(s.m, G, g0, g1, FENCE_H, FENCE_GREEN, GALV);
        const l1 = yardLight(s.m, G, -497, 1095, Math.PI * 0.5, 7);
        const l2 = yardLight(s.m, G, -486, 1068, Math.PI * 0.6, 7);
        for (const [x, y, z] of [l1, l2]) lamps.push({ x, y, z, r: 14, k: 0.7 });
        // drying racks of rolled hoses by the tower
        for (let k = 0; k < 4; k++) {
            const x = TOWER.x + 3.5, z = TOWER.z - 1.5 + k * 0.9;
            frameBoxW(s.m, x, z, f.angle, 0.7, 0.12, G(x, z), G(x, z) + 0.7, new Color('#e6d8a8'));
        }
    }
    yield;
    // staff parking and the flags in front of the office entrance, between Bäckgatan and the wall
    {
        const p = fp[EDGE.office] as XZ, q = fp[EDGE.office + 1] as XZ;
        const [po, qo] = out(p, q, 13), [pi, qi] = out(p, q, 0.2);
        slab(s.m, G, [pi, qi, qo, po], 0.12, ASPHALT, 2, 0.2);
        // the walk to the door, paved light
        const L = Math.hypot(q[0] - p[0], q[1] - p[1]), m0 = (L / 2 - 2.6) / L, m1 = (L / 2 + 2.6) / L;
        const [w0, w1] = out(lerp(p, q, m0), lerp(p, q, m1), 13);
        slab(s.m, G, [lerp(pi, qi, m0), lerp(pi, qi, m1), w1, w0], 0.14, CONCRETE, 2, 0.2);
        // bays square to the wall, either side of the walk
        for (const [t0, t1] of [[m1 + 0.02, 0.96]]) {
            const n = Math.floor(((t1 - t0) * L) / 2.6);
            for (let i = 0; i <= n; i++) {
                const t = t0 + (i * 2.6) / L, [a] = out(lerp(p, q, t), lerp(p, q, t + 0.01), 1.4), [b] = out(lerp(p, q, t), lerp(p, q, t + 0.01), 6.4);
                line(s.m, G, a, b, 0.12, 0.15, PAINT);
            }
        }
        FLAGS.forEach(([x, z], i) => flagPole(s.m, G, x, z, 10, i === 1, Math.PI * 1.15));
    }
    yield;
    // the police: visitors' bays by the door, the fenced car yard to the south of it
    {
        const p = fp[EDGE.police + 1] as XZ, q = fp[EDGE.police] as XZ;   // north to south
        const [qo, po] = out(q, p, 11);                                    // the wall faces west: out of q -> p
        slab(s.m, G, [p, lerp(p, q, 0.55), lerp(po, qo, 0.55), po], 0.12, ASPHALT, 2, 0.2);
        slab(s.m, G, POLICE_YARD, 0.125, ASPHALT, 2, 0.2);
        for (const t of [0.03, 0.09, 0.15, 0.38, 0.44, 0.5]) {
            const a = lerp(p, q, t), b = lerp(p, q, t + 0.01), [a1] = out(b, a, 1.5), [a2] = out(b, a, 6.5);
            line(s.m, G, a1, a2, 0.12, 0.15, PAINT);
        }
        const Y = POLICE_YARD, g0 = lerp(Y[1], Y[2], POLICE_GATE[0]), g1 = lerp(Y[1], Y[2], POLICE_GATE[1]);
        fence(s.m, G, Y[0], Y[1], FENCE_H, FENCE_GREEN);
        fence(s.m, G, Y[1], g0, FENCE_H, FENCE_GREEN);
        gate(s.m, G, g0, g1, FENCE_H, FENCE_GREEN, GALV);
        fence(s.m, G, g1, Y[2], FENCE_H, FENCE_GREEN);
        fence(s.m, G, Y[2], Y[3], FENCE_H, FENCE_GREEN);
        const l = yardLight(s.m, G, -540.6, 1136, 0, 6);
        lamps.push({ x: l[0], y: l[1], z: l[2], r: 12, k: 0.6 });
        // the yard's bays
        for (const t of [0.1, 0.32, 0.54, 0.76]) {
            const a = lerp(Y[0], Y[3], t), b = lerp(Y[1], Y[2], t);
            line(s.m, G, lerp(a, b, 0.05), lerp(a, b, 0.5), 0.12, 0.155, PAINT);
        }
    }
    yield;
    // a sign at the apron's edge: keep the way out clear
    {
        const x = -527.6, z = 1000.8, y = G(x, z);
        frameBoxW(s.m, x, z, 0, 0.08, 0.08, y - 0.2, y + 2.6, GALV);
        signs.add([x - 0.05, y + 1.9, z - 0.55], [x - 0.05, y + 1.9, z + 0.55], 0.62, { text: 'UTFART RÄDDNINGSFORDON', fg: '#111111', bg: '#f6f3e6' });
    }
    void floor;
}

function frameBoxW(m: MeshBuilder, x: number, z: number, yaw: number, w: number, d: number, y0: number, y1: number, col: Color) {
    frameBox(m, new LocalFrame(x, z, yaw, 0), -w / 2, w / 2, -d / 2, d / 2, y0, y1, col);
}

/** a along a wall that runs mostly east-west, at world x. */
function aOfX(w: CladWall, x: number) {
    const z0 = zAt(w, 0), z1 = zAt(w, w.len), x0 = xAt(w, 0), x1 = xAt(w, w.len);
    return aOf(w, x, z0 + ((z1 - z0) * (x - x0)) / (x1 - x0));
}

/** a along a wall that runs mostly north-south, at world z. */
function aOfZ(w: CladWall, z: number) {
    const z0 = zAt(w, 0), z1 = zAt(w, w.len), x0 = xAt(w, 0), x1 = xAt(w, w.len);
    const t = (z - z0) / (z1 - z0);
    return aOf(w, x0 + (x1 - x0) * t, z);
}

/** The yard, the north apron and the tower stand in the next tile (-2_-5) east, whose ground this
 *  tile's own heights don't have: the town's, once that tile is there. */
const EAST: XZ = [-486, 1090];

export default component<BuildingDetailProps>((ctx) => {
    const gen = ctx.props.gen, heightAt = ctx.props.heightAt;
    const mat = createBuildingMaterial(), group = new Group();
    type Made = { s: Site; geo: BufferGeometry; whole: boolean; root: Group };
    let made: Made | null = null, building = false, gone = false, failed = false;
    const drop = (m: Made) => { group.remove(m.root); m.geo.dispose(); m.s.signs.dispose(); m.s.marks.dispose(); };
    /** The building into a group of its own, a part at a time; shown, and the one before let go, when whole. */
    const parts = (root: Group, done: (m: Made) => void) => (function* () {
        const s = makeSite(gen, heightAt), lamps: Lamp[] = [];
        const whole = worldHeight(...EAST) != null;
        yield* build(s, lamps, (x, z) => worldHeight(x, z) ?? heightAt(x, z));
        yield;
        const geo = s.m.geometry(), mesh = new Mesh(geo, mat);
        mesh.castShadow = mesh.receiveShadow = true;
        mesh.name = 'blaljushuset';
        const sheet = s.signs.build();
        root.add(mesh, ...(sheet ? [sheet] : []), ...s.marks.meshes);
        addLamps(LAMPS, lamps);
        done({ s, geo, whole, root });
    })();
    const first = new Group();
    group.add(first);
    building = true;
    void inParts(ctx, first, parts(first, (m) => { made = m; }), 'w1408926450').catch((e: unknown) => console.warn('w1408926450: not built', e)).finally(() => { building = false; });
    // made again once the ground east of it is there: hidden until whole, then in place of the old
    const again = () => {
        building = true;
        const root = new Group();
        root.visible = false;
        group.add(root);
        let next: Made | null = null;
        void stepThrough(parts(root, (m) => { next = m; }), () => gone, (f) => timed('handgjort', f, 'w1408926450')).then((ok) => {
            building = false;
            const m = next as Made | null;
            if (!ok || gone || !m) { if (m) drop(m); else group.remove(root); return; }
            if (made) drop(made);
            root.visible = true;
            made = m;
            handBuilt.n++;
        }, (e: unknown) => {
            // the old building stays, and it isn't tried again
            building = false; failed = true;
            const m = next as Made | null;
            if (m) drop(m); else group.remove(root);
            console.warn('w1408926450: not built again', e);
        });
    };
    // the fire engines and police cars standing at it: put there anew each second, near models close
    // by; their three models made one a tick once the building's own parts are done (each is a stall of
    // its own: in the same frame as one of the building's parts, the two made one long one)
    const ground = (x: number, z: number) => worldHeight(x, z) ?? heightAt(x, z);
    let left = 0, parked = false;
    useTimedFrame('blåljus', (_s, dt) => {
        if (!parked) {
            if (building || !emergencyModelsStep()) return;
            parked = true; left = 1;
            group.add(parkAll(ground, me.position.x, me.position.z, NEAR).root);
            return;
        }
        left -= dt;
        if (left > 0) return;
        left = 1;
        if (made && !made.whole && !building && !failed && worldHeight(...EAST) != null) again();
        parkAll(ground, me.position.x, me.position.z, NEAR);
    });
    ctx.onUnmounted(() => {
        gone = true;
        if (parked) {
            const fleet = parkAll(ground, 0, 0, 0);
            fleet.park(() => {});
            fleet.flush();
            group.remove(fleet.root);
        }
        removeLamps(LAMPS); mat.dispose();
        if (made) drop(made);
    });
    return () => <primitive object={group} />;
});
