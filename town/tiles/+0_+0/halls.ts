// Rooms you can walk into on this tile (read by the client's hall layer, apps/client/src/hall/):
// kommunhuset's lobby, Idéverkstan, with the idea wall where anyone can put up a sticky note;
// Historiken beside it, with every piece of news there has been; and the station's waiting hall,
// where the idea wall was before.
import type { GenBuilding, GenTile, Seat } from '@elmhood/town-kit';
import { hallLayout, MONITORS, stationFrame, WALL_T } from './buildings/w50062075/hall.ts';
import { BOARD, BUILDING, CHAIRS, CHAIR_H, DOOR, HDOOR, HW, HX, KIOSK, MODEL, NEWS, PART, PLANNED, ROOM, TIMELINE, VN, WALL, X0, bayAt, frame } from './buildings/w70161560/hall.ts';

export function halls(tile: GenTile) {
    const at = (id: string) => tile.buildings.find((b) => b.id === id);
    const station = at('w50062075'), kommunhus = at('w70161560');
    return [...(kommunhus ? [lobby(kommunhus), historiken(kommunhus)] : []), ...(station ? [waitingHall(station)] : [])];
}

/** Kommunhuset's lobby: Idéväggen on its north wall, two sliding doors from the square. */
function lobby(g: GenBuilding) {
    const f = frame(g), { hw, hd, floor, height } = ROOM;
    const corner = (x: number, z: number): [number, number] => { const p = f.room(x, z, 0); return [p[0], p[2]]; };
    return {
        id: 'kommunhuset',
        name: 'Idéverkstan',
        floor: [corner(-hw, -hd), corner(hw, -hd), corner(hw, hd), corner(-hw, hd)],
        floorY: g.base + floor,
        ceilingY: g.base + floor + height,
        boards: [{
            // the notes are stored under this: the wall keeps the name it had in the waiting hall, and its notes
            id: 'vanthallen',
            origin: f.room(-hw, BOARD.z + BOARD.width / 2, BOARD.y),
            right: f.dir(0, -1),
            width: BOARD.width,
            height: BOARD.height,
        }],
        ...boards(f),
        seats: CHAIRS.map(([x, z, turn]): Seat => {
            const p = f.room(x, z, 0), t = (turn * Math.PI) / 180, d = f.dir(Math.cos(t), Math.sin(t));
            return { x: p[0], y: p[1], z: p[2], yaw: Math.atan2(-d[0], -d[2]), h: CHAIR_H };
        }),
        doors: DOOR.bays.map((b) => ({ centre: f.room(bayAt(b) + VN, hd + WALL / 2, 0), along: f.dir(1, 0), width: DOOR.w, height: DOOR.h })),
        gaps: [],
    };
}

/** What hangs in the lobby besides Idéväggen, and the town on its table (the client draws them: AGENTS.md section 41). */
function boards(f: ReturnType<typeof frame>) {
    const { hw, hd } = ROOM;
    return {
        screens: [
            { kind: 'planned', origin: f.room(PLANNED.x, -hd, PLANNED.y), right: f.dir(1, 0), width: PLANNED.width, height: PLANNED.height },
            { kind: 'news', origin: f.room(hw, NEWS.z - NEWS.width / 2, NEWS.y), right: f.dir(0, 1), width: NEWS.width, height: NEWS.height },
            { kind: 'building', origin: f.room(BUILDING.x - BUILDING.width / 2, BUILDING.z, BUILDING.y), right: f.dir(1, 0), width: BUILDING.width, height: BUILDING.height },
        ],
        // it lies as the town does: the room's front looks west, so east is into the house
        model: { centre: f.room(MODEL.x, MODEL.z, 0), east: f.dir(0, -1) },
    };
}

/** The panes of the timeline wall: the length from a to b cut in parts no longer than `most`. */
function parts(a: number, b: number, most: number): [number, number][] {
    const n = Math.ceil(Math.abs(b - a) / most), d = (b - a) / n;
    return Array.from({ length: n }, (_, i) => [a + i * d, a + (i + 1) * d]);
}

/**
 * Historiken, south of the lobby through glass doors: the timeline wall along the partition and the
 * rear wall, oldest first, and the kiosk in the middle (the client draws both: AGENTS.md section 41).
 */
function historiken(g: GenBuilding) {
    const f = frame(g), { hd, floor, height } = ROOM, x1 = HX + HW;
    const corner = (x: number, z: number): [number, number] => { const p = f.room(x, z, 0); return [p[0], p[2]]; };
    const { y, h } = TIMELINE;
    // along the partition, seen from the room (looking north): from the front (z+) to the doorway
    const part = parts(TIMELINE.part[0], TIMELINE.part[1], 3.5).map(([a, b]) => ({ kind: 'history', origin: f.room(X0, a, y), right: f.dir(0, -1), width: a - b, height: h }));
    // along the rear wall (looking east): from the partition to the gable
    const rear = parts(TIMELINE.rear[0], TIMELINE.rear[1], 3.0).map(([a, b]) => ({ kind: 'history', origin: f.room(a, -hd, y), right: f.dir(1, 0), width: b - a, height: h }));
    // the kiosk's screen faces the doorway (looking south)
    const kiosk = { kind: 'kiosk', origin: f.room(KIOSK.x - 0.06, KIOSK.z - KIOSK.w / 2, KIOSK.y), right: f.dir(0, 1), width: KIOSK.w, height: KIOSK.h };
    return {
        id: 'historiken',
        name: 'Historiken',
        floor: [corner(X0, -hd), corner(x1, -hd), corner(x1, hd), corner(X0, hd)],
        floorY: g.base + floor,
        ceilingY: g.base + floor + height,
        boards: [],
        screens: [...part, ...rear, kiosk],
        doors: [{ centre: f.room(X0 - PART / 2, HDOOR.z, 0), along: f.dir(0, 1), width: HDOOR.w, height: HDOOR.h }],
        gaps: [],
    };
}

/** The station's waiting hall, at the south end of the station. */
function waitingHall(g: GenBuilding) {
    const f = stationFrame(g), h = hallLayout(g);
    const corner = (u: number, v: number): [number, number] => { const p = f.P(u, v, 0); return [p[0], p[2]]; };
    // the monitors, side by side round the middle of the north wall (seen from the hall, west is to the left)
    const { list, gap, y, height } = MONITORS;
    let v = (list.reduce((s, [, w]) => s + w, 0) + gap * (list.length - 1)) / 2;
    const screens = list.map(([kind, width]) => {
        const origin = f.P(h.u0, v, h.floor + y);
        v -= width + gap;
        return { kind, origin, right: f.dir(0, -1), width, height };
    });
    return {
        id: 'vanthallen',
        name: 'Vänthallen',
        floor: [corner(h.u0, h.v0), corner(h.u1, h.v0), corner(h.u1, h.v1), corner(h.u0, h.v1)],
        floorY: f.y0 + h.floor,
        ceilingY: f.y0 + h.ceiling,
        boards: [],
        screens,
        doors: [{ centre: f.P(h.door, -f.W + WALL_T / 2, h.floor), along: f.dir(1, 0), width: h.doorW, height: h.doorH }],
        // the guard rail along the foot of the terrace (OSM w1446699176) opens in front of the hall's steps
        gaps: [{ x: f.P(h.door, -10.6, 0)[0], z: f.P(h.door, -10.6, 0)[2], r: 1.7 }],
    };
}
