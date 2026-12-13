// A pub's furniture and its house's walls (town-kit's pub-furniture.ts and open-block.ts).
import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { bakeOpenAndShut, LocalFrame, MeshBuilder, openBlock, PubFurniture, shutGlow, type GenBuilding, type RoomLamp, type Seat } from '@elmhood/town-kit';
import { BOARDS, boardOf, hangPictures, layBoards } from './pictures.ts';
import { upSpots } from '../seats/pick.ts';
import { roomShows } from './room.ts';
import { roomHides, roomShown, tellRoom } from './shown.ts';

const f = new LocalFrame(0, 0, 0, 100), RED = new Color('#aa2222');
/** A builder's points: [x, y, z] each. */
const points = (m: MeshBuilder) => Array.from({ length: m.pos.length / 3 }, (_, i) => m.pos.slice(i * 3, i * 3 + 3));

function furnish(p: ConstructorParameters<typeof PubFurniture>[0]) {
    const k = new PubFurniture(p, f, 2);
    k.table(0, 0, 0.8, 0.8, RED); k.table(3, 0, 2.4, 0.9, RED); k.barrel(6, 0, RED);
    k.chair(0, -1, 0, RED); k.chair(0, 1, Math.PI, RED, { shell: true }); k.stool(8, 0, RED); k.booth(10, 0, 1.8, 0, RED);
    k.counter(12, 16, 0, 0.6, { top: RED, front: RED, panel: RED }); k.taps(14, 0.3, 5, 0, [RED]); k.bottles(14, 3, 3, Math.PI);
    k.pendant(0, 0, 2.6, 1.8, { shade: RED }); k.pendant(3, 0, 2.6, 1.8, { shade: RED, kind: 'basket' }); k.pendant(6, 0, 2.6, 1.8, { shade: RED, kind: 'globe' });
}

describe('a pub\'s furniture', () => {
    const p = { m: new MeshBuilder(), glow: new MeshBuilder(), solid: new MeshBuilder(), lamps: [] as RoomLamp[] };
    furnish(p);
    it('stands on its floor and hangs under its ceiling', () => {
        for (const m of [p.m, p.glow, p.solid]) {
            const y = points(m).map((q) => q[1]!);
            expect(Math.min(...y)).toBeGreaterThanOrEqual(102 - 1e-6);
            expect(Math.max(...y)).toBeLessThanOrEqual(104.6 + 1e-6);
        }
        expect(Math.min(...points(p.m).map((q) => q[1]!))).toBeCloseTo(102);
        expect(p.lamps.map((l) => l.at[0])).toEqual([0, 3, 6]);
    });
    it('is cheap, and as a collider only a few boxes', () => {
        expect(p.m.triangles).toBeLessThan(1600);
        const only = new MeshBuilder();
        furnish({ solid: only });
        expect(only.pos).toEqual(p.solid.pos);
        expect(only.triangles).toBeLessThanOrEqual(9 * 10);
    });
    it('turns a chair to face its table', () => {
        const back = (turn: number) => { const m = new MeshBuilder(); new PubFurniture({ m }, f, 2).chair(0, 0, turn, RED); const high = points(m).filter((q) => q[1]! > 102.6); return high.reduce((s, q) => s + q[2]!, 0) / high.length; };
        expect(back(0)).toBeLessThan(-0.1);
        expect(back(Math.PI)).toBeGreaterThan(0.1);
    });
});

describe('a block with a stretch of its front left out', () => {
    const g = { id: 'w1', base: 100, height: 9, footprint: [[-20, -5], [20, -5], [20, 5], [-20, 5]], obb: { cx: 0, cz: 0, angle: 0, len: 40, wid: 10 } } as unknown as GenBuilding;
    const m = new MeshBuilder();
    openBlock(m, g, { v: 5, u0: -3, u1: 4, top: 2.5 }, -1);
    /** Does a wall of the block stand in the way at (x, y) on the side z? */
    const wall = (x: number, y: number, z: number) => {
        const q = points(m);
        for (let i = 0; i < q.length; i += 3) {
            const t = q.slice(i, i + 3);
            if (!t.every((v) => Math.abs(v[2]! - z) < 1e-6)) continue;
            const s = [0, 1, 2].map((k) => { const a = t[k]!, b = t[(k + 1) % 3]!; return (b[0]! - a[0]!) * (y - a[1]!) - (b[1]! - a[1]!) * (x - a[0]!); });
            if (s.every((v) => v >= -1e-9) || s.every((v) => v <= 1e-9)) return true;
        }
        return false;
    };
    it('is open there up to its top, and nowhere else', () => {
        expect(wall(0, 101, 5)).toBe(false);
        expect(wall(0, 103, 5)).toBe(true);
        for (const x of [-19, -3.2, 4.2, 19]) expect(wall(x, 101, 5)).toBe(true);
        for (const x of [-19, 0, 19]) expect(wall(x, 101, -5)).toBe(true);
    });
});

describe('a room drawn only where one can look into it', () => {
    const street = (distance: number, open = true) => ({ distance, front: distance, inside: false, open });
    it('comes within its reach, and goes a little farther off', () => {
        expect([39, 41, 45, 47].map((d) => roomShows(street(d), 40, false))).toEqual([true, false, false, false]);
        expect([39, 41, 45, 47].map((d) => roomShows(street(d), 40, true))).toEqual([true, true, true, false]);
    });
    it('is dark from the street when its place is shut, but for right by the door', () => {
        expect([5, 8, 13].map((d) => roomShows(street(d, false), 40, false))).toEqual([true, false, false]);
        expect([5, 8, 13].map((d) => roomShows(street(d, false), 40, true))).toEqual([true, true, false]);
    });
    it('is not drawn to somebody behind or inside the house beside it', () => {
        expect(roomShows({ distance: 9, front: -6, inside: false, open: true }, 40, true)).toBe(false);
        expect(roomShows({ distance: 1, front: -0.8, inside: false, open: true }, 40, false)).toBe(true);
    });
    it('is drawn to those in it, however far in, open or shut', () => {
        for (const open of [true, false]) expect(roomShows({ distance: 14, front: -12, inside: true, open }, 40, false)).toBe(true);
    });
});

describe('a table in a room', () => {
    const floor = [[0, 0], [10, 0], [10, 8], [0, 8]] as [number, number][];
    const hall = (name: string, floorY: number, ceilingY: number) => ({ id: name, name, floor, floorY, ceilingY, boards: [], doors: [] });
    const halls = [hall('krogen', 100, 103), hall('källaren', 97, 99.7), hall('lobbyn', 200, 203)];
    it('is hidden while its room is, on its own floor only', () => {
        tellRoom('krogen', () => true); tellRoom('källaren', () => false);
        expect(roomHides(halls, 5, 100, 4)).toBe(false);
        expect(roomHides(halls, 5, 97, 4)).toBe(true);
        tellRoom('källaren', () => true);
        expect(roomHides(halls, 5, 97, 4)).toBe(false);
    });
    it('is never hidden out of doors, in a hall without such a room, or when the house is gone', () => {
        const old = tellRoom('krogen', () => true), gone = tellRoom('krogen', () => false);
        old();   // the house that was there before: the new one's word stands
        expect(roomHides(halls, 15, 100, 4)).toBe(false);
        expect(roomHides(halls, 5, 200, 4)).toBe(false);
        expect(roomHides(halls, 5, 100, 4)).toBe(true);
        gone();
        expect(roomHides(halls, 5, 100, 4)).toBe(false);
    });
    it('a room asked by name: its word while it tells, shown when nothing tells', () => {
        expect(roomShown('lokstallarna-test')).toBe(true);
        const quiet = tellRoom('lokstallarna-test', () => false);
        expect(roomShown('lokstallarna-test')).toBe(false);
        quiet();
        expect(roomShown('lokstallarna-test')).toBe(true);
    });
});

describe('pictures on a wall', () => {
    it('hang upright, face the room and read from left to right, on every wall', () => {
        for (const turned of [0, 0.7, -2]) for (const [nu, nv] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
            const t = new LocalFrame(30, -20, turned, 100);
            const g = hangPictures(t, { w: 100, h: 200, at: { a: [10, 20, 50, 60] } }, [{ art: 'a', u: 3, v: 4, y: 1, w: 2, h: 1, nu, nv }]);
            const p = g.getAttribute('position'), uv = g.getAttribute('uv');
            const at = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)] as const;
            const [a, b, , d] = [at(0), at(1), at(2), at(3)], n = t.N(nu, nv, 0);
            // a: bottom left, b: bottom right, d: top left; left to right times up looks out of the wall
            const r = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], up = [d[0] - a[0], d[1] - a[1], d[2] - a[2]];
            const out = [r[1]! * up[2]! - r[2]! * up[1]!, r[2]! * up[0]! - r[0]! * up[2]!, r[0]! * up[1]! - r[1]! * up[0]!];
            expect(out[0]! * n[0] + out[1]! * n[1] + out[2]! * n[2]).toBeCloseTo(2);
            expect(a[1]).toBeCloseTo(101); expect(d[1]).toBeCloseTo(102);
            expect([uv.getX(0), uv.getY(0), uv.getX(2), uv.getY(2)].map((v) => +v.toFixed(3))).toEqual([0.1, 0.6, 0.6, 0.9]);
        }
    });
});

describe('a floor of boards', () => {
    it('is laid in metres, whichever way the house is turned', () => {
        const t = new LocalFrame(30, -20, 0.7, 100), m = new MeshBuilder();
        m.quad(t.P(0, 0, 0), t.P(4, 0, 0), t.P(4, 3, 0), t.P(0, 3, 0), RED);
        const uv = layBoards(m.geometry(), t).getAttribute('uv'), us = Array.from({ length: uv.count }, (_, i) => uv.getX(i)), vs = Array.from({ length: uv.count }, (_, i) => uv.getY(i));
        expect(Math.max(...us) - Math.min(...us)).toBeCloseTo(4 / BOARDS.along);
        expect(Math.max(...vs) - Math.min(...vs)).toBeCloseTo(3 / BOARDS.across);
    });
    it('has no two joints beside each other, also where the picture repeats', () => {
        for (let i = 0; i < BOARDS.n; i++) {
            const d = Math.abs(boardOf(i).joint - boardOf((i + 1) % BOARDS.n).joint);
            expect(Math.min(d, 1 - d)).toBeGreaterThan(0.2);
        }
    });
});

describe('a room when its place is shut', () => {
    const lamp = (x: number, stays: boolean): RoomLamp => ({ at: [x, 2, 0], reach: 4, light: [1, 1, 1], stays });
    const spot = (x: number, y = 0) => { const m = new MeshBuilder(); m.quad([x, y, 0], [x, y, 0.1], [x + 0.1, y, 0.1], [x + 0.1, y, 0], new Color(0.5, 0.5, 0.5), [0, 1, 0]); return m.geometry(); };
    it('is lit only by the lamps that stay on', () => {
        const at = (x: number) => { const g = bakeOpenAndShut(spot(x), [lamp(0, true), lamp(20, false)], [0.2, 0.2, 0.2]); return [g.getAttribute('color').getX(0), g.userData.shut.getX(0)] as const; };
        const [near, nearShut] = at(0), [far, farShut] = at(20);
        expect(near).toBeCloseTo(far); expect(farShut).toBeLessThan(far * 0.4);
        expect(nearShut).toBeGreaterThan(farShut * 2); expect(nearShut).toBeLessThan(near);
    });
    it('has its shelves and other lamps out', () => {
        const [on, off] = [0, 20].map((x) => { const g = shutGlow(spot(x, 2), [lamp(0, true), lamp(20, false)]); return g.userData.shut.getX(0) / g.getAttribute('color').getX(0); });
        expect(on).toBeCloseTo(1); expect(off).toBeLessThan(0.2);
    });
});

describe('seats', () => {
    it('are one per chair and stool and one every 0.6 m on a bench, on the floor, facing what they stand at', () => {
        const seats: Seat[] = [], t = new LocalFrame(30, -20, 0.7, 100), k = new PubFurniture({ seats }, t, 2);
        k.chair(0, -1, 0, RED); k.stool(5, 1, RED, Math.PI); k.booth(9, 0, 1.9, -Math.PI / 2, RED);
        expect(seats.map((s) => s.h)).toEqual([0.47, 0.76, 0.46, 0.46, 0.46]);
        for (const s of seats) expect(s.y).toBeCloseTo(102);
        // which way each looks, in the frame: +v, -v, +u
        const look = seats.map((s) => { const a = t.N(1, 0, 0), b = t.N(0, 1, 0), x = -Math.sin(s.yaw), z = -Math.cos(s.yaw); return [x * a[0] + z * a[2], x * b[0] + z * b[2]].map((v) => Math.round(v) + 0); });
        expect(look).toEqual([[0, 1], [0, -1], [1, 0], [1, 0], [1, 0]]);
        const [x, , z] = t.P(0, -1, 0);
        expect(seats[0]!.x).toBeCloseTo(x); expect(seats[0]!.z).toBeCloseTo(z);
    });
    it('leaves room to get up beside a booth, whatever its length', () => {
        for (const w of [1.2, 1.5, 1.7, 1.9, 2.2]) {
            const seats: Seat[] = [];
            new PubFurniture({ seats }, f, 2).booth(0, 0, w, 0, RED);
            // a player (0.3 m round) stands clear of the bench at one of the places beside each outer seat
            for (const s of [seats[0]!, seats.at(-1)!]) expect(upSpots(s).some(([x, z]) => Math.abs(x) > w / 2 + 0.3 && Math.abs(z) < 0.3), `a bench of ${w} m`).toBe(true);
            for (const s of seats) expect(Math.abs(s.x)).toBeLessThanOrEqual(w / 2 - 0.25);
        }
    });
});
