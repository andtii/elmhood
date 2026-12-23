import { describe, expect, it } from 'vitest';
import { aimAt, boardPoint, dryRoom, fitOnBoard, floorBox, floorOver, freeSpot, hallLamps, inHall, NOTE_SIZE, noteAt, outsideDoor, perched, roomAt, spotNear, trappedUnder, under, wayOut } from './geom.ts';
import type { Hall, HallBoard } from './types.ts';
import { splat } from '../sky/lamps.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';

// a 4 x 2 m board on the wall x = 0, facing +x (you stand at x > 0 looking -x): left to right runs -z
const board: HallBoard = { id: 'b', origin: [0, 10, 2], right: [0, 0, -1], width: 4, height: 2 };

describe('halls', () => {
    it('aims at the board from in front, not from behind', () => {
        const hit = aimAt(board, [3, 11, 0], [-1, 0, 0])!;
        expect(hit.u).toBeCloseTo(0.5); expect(hit.v).toBeCloseTo(0.5); expect(hit.dist).toBeCloseTo(3);
        expect(aimAt(board, [-3, 11, 0], [1, 0, 0])).toBeNull();
        expect(aimAt(board, [9, 11, 0], [-1, 0, 0])).toBeNull(); // too far
        expect(aimAt(board, [3, 11, 5], [-1, 0, 0])).toBeNull(); // beside it
    });
    it('board points sit on the wall, out in front along the normal', () => {
        expect(boardPoint(board, 0.5, 0.5, 0.1)).toEqual([0.1, 11, 0]);
    });
    it('picks the latest note under the aim', () => {
        const notes = [{ id: 1, u: 0.5, v: 0.5 }, { id: 2, u: 0.52, v: 0.5 }, { id: 3, u: 0.1, v: 0.1 }];
        expect(noteAt(board, notes, 0.51, 0.5)?.id).toBe(2);
        expect(noteAt(board, notes, 0.9, 0.9)).toBeNull();
    });
    it('keeps notes on the board, and finds an empty spot', () => {
        expect(fitOnBoard(board, 0, 1).u).toBeGreaterThanOrEqual(NOTE_SIZE / 2 / 4);
        const s = freeSpot(board, [{ u: 0.1, v: 0.8 }]);
        expect(Math.hypot((s.u - 0.1) * 4, (s.v - 0.8) * 2)).toBeGreaterThan(1.5);
    });
    it('knows when the player is in the hall', () => {
        const h: Hall = { id: 'h', name: 'H', floor: [[0, 0], [10, 0], [10, 10], [0, 10]], floorY: 5, ceilingY: 9, boards: [], doors: [] };
        expect(inHall(h, 5, 5, 5)).toBe(true);
        expect(inHall(h, 5, 12, 5)).toBe(false);
        expect(inHall(h, 15, 5, 5)).toBe(false);
        // a door in the wall x = 10: outside is +x, and you face back towards -x
        const o = outsideDoor(h, { centre: [10, 5, 5], along: [0, 0, 1], width: 2, height: 2.5 });
        expect(o.x).toBeCloseTo(15); expect(o.z).toBeCloseTo(5);
        expect(-Math.sin(o.yaw)).toBeCloseTo(-1); expect(-Math.cos(o.yaw)).toBeCloseTo(0);
    });
    // a pub: its street floor, and the cellar whose stairs come up through it
    const square: [number, number][] = [[0, 0], [10, 0], [10, 10], [0, 10]], out = { x: 5, z: 15, yaw: 0 };
    const pub: Hall = { id: 'pub', name: 'Pub', floor: square, floorY: 5, ceilingY: 8, boards: [], doors: [], out };
    const cellar: Hall = { ...pub, id: 'cellar', floorY: 2, ceilingY: 4.6 };
    it('counts every step of the stairs to a cellar as inside, and never as under a floor with no hall', () => {
        for (let y = 2; y <= 5; y += 0.05) expect([cellar, pub].some((h) => inHall(h, 5, y, 5))).toBe(true);
        expect(under(pub, 5, 2, 5)).toBe(true);
        expect(under(pub, 5, 4.9, 5)).toBe(false);
        expect(under(pub, 15, 2, 5)).toBe(false);
    });
    it('finds whoever stands on the ground under a floor, however little lower it is, and nobody else', () => {
        // floorY 5: the ground 1.5 m, 0.6 m and 0.1 m under it
        const alone = [pub];
        expect(trappedUnder(alone, 5, 3.5, 5, 3.5)).toBe(pub);
        expect(trappedUnder(alone, 5, 4.4, 5, 4.4)).toBe(pub);
        expect(trappedUnder(alone, 5, 4.4, 5, null)).toBe(pub);
        expect(trappedUnder(alone, 5, 4.9, 5, 4.9)).toBeNull();
        expect(trappedUnder(alone, 5, 5, 5, 3.5)).toBeNull();           // on the floor
        expect(trappedUnder(alone, 5, 4.5, 5, 3.5)).toBeNull();         // a step down in the room
        expect(trappedUnder(alone, 15, 3.5, 5, 3.5)).toBeNull();        // beside the house
        // on the way down to the cellar, and in it, one is where one should be
        // (every height of it, also between the cellar's ceiling and the floor: 4.6 to 4.7 here)
        for (let y = cellar.floorY; y < 5.5; y += 0.01) for (const ground of [4.6, 4.86, 3.5, null]) expect(trappedUnder([pub, cellar], 5, y, 5, ground), `${y}`).toBeNull();
        // a room deep below the house is no cellar of it
        const deep = { ...pub, id: 'deep', floorY: 0, ceilingY: 2.5 };
        expect(trappedUnder([pub, deep], 5, 4, 5, 4)).toBe(pub);
    });
    it('lands a jump into a room on its floor when that is a step up, not a storey', () => {
        // floorY 5; a cellar under it, whose floor is in the ground
        expect(floorOver([pub, cellar], 5, 5, 4.1)).toBe(5);        // 0.9 m up, as Kommunhuset's
        expect(floorOver([cellar, pub], 5, 5, 4.8)).toBe(5);
        expect(floorOver([pub], 5, 5, 3.5)).toBeNull();             // 1.5 m up: in by the door
        expect(floorOver([pub], 15, 5, 4.1)).toBeNull();            // beside the house
        expect(floorOver([pub], 5, 5, 5.02)).toBeNull();            // the ground reaches the floor
    });
    it('puts whoever is under a floor outside the way in: its sliding door, or where the tile says', () => {
        const d = { centre: [10, 5, 5] as [number, number, number], along: [0, 0, 1] as [number, number, number], width: 2, height: 2.5 };
        expect(wayOut(cellar)).toBe(out);
        expect(wayOut({ ...pub, out: undefined, doors: [d] })!.x).toBeCloseTo(15);
        expect(wayOut({ ...pub, out: undefined })).toBeNull();
    });
    it('keeps the weather out of the room and its cellar, and of nothing beside them', () => {
        const a = 0.36, turn = (x: number, z: number): [number, number] => [100 + x * Math.cos(a) - z * Math.sin(a), 50 + x * Math.sin(a) + z * Math.cos(a)];
        const floor = [turn(0, 0), turn(12, 0), turn(12, 5), turn(0, 5)], r = { ...pub, floor }, c = { ...cellar, floor };
        const box = floorBox(r), mid = turn(6, 2.5);
        expect([box.x, box.z, box.hu, box.hv].map((v) => +v.toFixed(6))).toEqual([...mid, 6, 2.5].map((v) => +v.toFixed(6)));
        const dry = dryRoom([r, c], ...[mid[0], 2, mid[1]] as [number, number, number])!;
        expect([dry.y0, dry.y1]).toEqual([1.5, 8.3]);
        for (let x = 90; x < 120; x += 0.7) for (let z = 45; z < 70; z += 0.7) {
            const u = (x - dry.x) * dry.dx + (z - dry.z) * dry.dz, v = (z - dry.z) * dry.dx - (x - dry.x) * dry.dz;
            expect(Math.abs(u) < dry.hu && Math.abs(v) < dry.hv).toBe(inRing(floor, x, z));
        }
        expect(dryRoom([r], 500, 5, 500)).toBeNull();
    });
    it('puts a note aimed at another one next to it, never on top', () => {
        const b: HallBoard = { id: 't', origin: [0, 0, 0], right: [1, 0, 0], width: 6, height: 2.1 };
        const up = [{ u: 0.5, v: 0.5 }];
        expect(spotNear(b, up, 0.2, 0.5)).toEqual({ u: 0.2, v: 0.5 });
        const q = spotNear(b, up, 0.5, 0.5);
        expect(Math.hypot((q.u - 0.5) * 6, (q.v - 0.5) * 2.1)).toBeGreaterThanOrEqual(NOTE_SIZE);
        expect(Math.hypot((q.u - 0.5) * 6, (q.v - 0.5) * 2.1)).toBeLessThan(NOTE_SIZE * 1.4);
    });
    it('takes a jump that ends on a table in a room off it, onto the floor', () => {
        // a room whose floor is a step over the ground (0.3 m), as Lokstallarna's
        const h: Hall = { id: 'h', name: 'H', floor: [[0, 0], [10, 0], [10, 10], [0, 10]], floorY: 5, ceilingY: 9, boards: [], doors: [] };
        const at = () => ({ x: 5, z: 5, still: true });
        expect(perched([h], 5, 5.8, 5, at(), true)).toBe(h);          // a table rose under somebody standing still
        expect(perched([h], 5.3, 5.8, 5.2, at(), true)).toBe(h);      // and pushed them a little aside
        expect(perched([h], 5, 5, 5, at(), true)).toBeNull();         // on the floor
        expect(perched([h], 5, 5.2, 5, at(), true)).toBeNull();       // a mat
        expect(perched([h], 7, 5.8, 5, at(), true)).toBeNull();       // walked over to it and climbed up
        expect(perched([h], 5, 5.8, 5, null, true)).toBeNull();       // no jump
        expect(perched([h], 5, 8, 5, at(), true)).toBeNull();         // a gallery
        expect(perched([h], 15, 5.8, 5, { x: 15, z: 5, still: true }, true)).toBeNull(); // outside it
        // a hop in place: in the air it is left alone, and the hop ended `still` (Player.tsx), so not after either
        expect(perched([h], 5, 5.8, 5, at(), false)).toBeNull();
        const hopped = { ...at(), still: false };
        expect(perched([h], 5, 5.5, 5, hopped, true)).toBeNull();
        // sat down on a stool, or climbed a step, within 1 m of the landing: done something, so left alone
        expect(perched([h], 5.6, 5.5, 5.3, { ...at(), still: false }, true)).toBeNull();
        expect(perched([h], 5.2, 5.45, 4.6, { ...at(), still: false }, true)).toBeNull();
        // once a landing: the first time it acts it clears `still` (Halls.tsx), and then it doesn't again
        const once = at();
        expect(perched([h], 5, 5.8, 5, once, true)).toBe(h);
        once.still = false;
        expect(perched([h], 5, 5.8, 5, once, true)).toBeNull();
        expect(roomAt([h], 5, 5, 5)).toBe(h);
        expect(roomAt([h], 5, 4.7, 5)).toBeNull();
    });
    it('lights a large hall to its corners, and nothing 4 m outside it; one lamp in a room or a cellar', () => {
        const c = Math.cos(0.4), s = Math.sin(0.4), room = (w: number, d: number): Hall => ({ id: 'h', name: 'H', floor: [[0, 0], [w * c, w * s], [w * c - d * s, w * s + d * c], [-d * s, d * c]], floorY: 100, ceilingY: 109, boards: [], doors: [] });
        const big = room(43, 30);
        expect([hallLamps(room(12, 10)).length, hallLamps(big, true).length, hallLamps(big).length]).toEqual([1, 1, 20]);
        const n = 80, m = 1.25, map = new Float32Array(n * n * 4), at = (u: number, v: number) => map[(Math.floor((u * s + v * c + 30) / m) * n + Math.floor((u * c - v * s + 30) / m)) * 4]!;
        splat(hallLamps(big), -30, -30, map, n, m);
        for (const [u, v] of [[1, 1], [42, 1], [42, 29], [1, 29], [21, 15]] as const) expect(at(u, v), `${u}, ${v}`).toBeGreaterThan(0.3);
        for (const [u, v] of [[-4, 15], [47, 15], [21, -4], [21, 34]] as const) expect(at(u, v), `${u}, ${v}`).toBe(0);
    });
    it('lights the top of a large hall\'s wall also where a low lamp hangs by the door outside', () => {
        const h: Hall = { id: 'h', name: 'H', floor: [[0, 0], [40, 0], [40, 30], [0, 30]], floorY: 100, ceilingY: 109, boards: [], doors: [] };
        const n = 80, m = 1.25, map = new Float32Array(n * n * 4), o = (Math.floor(30 / m) * n + Math.floor(50 / m)) * 4;   // at (20, 0)
        splat([{ x: 20, y: 103, z: -0.5, r: 6, k: 0.8 }], -30, -30, map, n, m);
        expect(map[o + 1]! / map[o]!).toBeCloseTo(103 - 100);
        splat(hallLamps(h), -30, -30, map, n, m);
        expect(map[o + 1]! / map[o]!).toBeGreaterThan(9);
    });
});
