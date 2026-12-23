import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { tileId } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { BESIDE, KERB, Obstacles, RAIL, WALL, besideSpot, faceYaw, freeNear, offFurniture, inside, landingSpot, type LandingTile } from './landing.ts';

type XZ = [number, number];
const square = (x0: number, z0: number, x1: number, z1: number): XZ[] => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];

// a 10 m house at the origin, a pond to the east with an island, a street to the south, a rail to the west
const town: LandingTile = {
    buildings: [{ footprint: square(-5, -5, 5, 5) }],
    areas: [{ kind: 'water', ring: square(30, -10, 50, 10), holes: [square(38, -2, 42, 2)] }, { kind: 'grass', ring: square(-100, -100, 100, 100) }],
    roads: [
        { kind: 'residential', width: 6, pts: [[-100, 20], [100, 20]] },
        { kind: 'footway', width: 2, pts: [[-100, 30], [100, 30]] },
        { kind: 'primary', width: 8, pts: [[-100, 60], [100, 60]], tunnel: true },
    ],
    rails: [{ pts: [[-40, -100], [-40, 100]] }],
};
const o = new Obstacles([town], 0, 0, 120);

describe('landing from the town map', () => {
    it('lands right there on open ground and on a footway', () => {
        expect(landingSpot(o, 15, -15)).toEqual({ x: 15, z: -15 });
        expect(o.clear(0, 30)).toBe(true); // a footway is for walking
        expect(o.clear(0, 60)).toBe(true); // over a tunnel is ground
    });

    it('never inside a building, nor against its wall', () => {
        expect(o.clear(0, 0)).toBe(false);
        expect(o.clear(5 + WALL - 0.1, 0)).toBe(false);
        const s = landingSpot(o, 0, 0)!;
        expect(inside([square(-5, -5, 5, 5)], s.x, s.z)).toBe(false);
        // the nearest clear spot: just outside the nearest wall
        const out = Math.max(Math.abs(s.x), Math.abs(s.z));
        expect(out).toBeGreaterThanOrEqual(5 + WALL);
        expect(out).toBeLessThan(5 + WALL + 1.5);
    });

    it('never in water, but on an island', () => {
        expect(o.clear(35, 0)).toBe(false);
        expect(o.clear(40, 0)).toBe(true);
        const s = landingSpot(o, 33, 5)!;
        expect(o.clear(s.x, s.z)).toBe(true);
        expect(s.x < 30 - WALL + 0.01 || s.z > 10 || (s.x > 38 && s.x < 42)).toBe(true);
    });

    it('not in the street or on the tracks: beside them', () => {
        expect(o.clear(0, 20)).toBe(false);
        expect(o.clear(0, 20 + 3 + KERB - 0.1)).toBe(false);
        const s = landingSpot(o, 10, 21)!;
        expect(Math.abs(s.z - 20)).toBeGreaterThanOrEqual(3 + KERB);
        expect(Math.hypot(s.x - 10, s.z - 21)).toBeLessThan(4);
        expect(o.clear(-40, 50)).toBe(false);
        const r = landingSpot(o, -40, 50)!;
        expect(Math.abs(r.x + 40)).toBeGreaterThanOrEqual(RAIL);
    });

    it('is the same spot every time (deterministic)', () => {
        expect(landingSpot(o, 1, 2)).toEqual(landingSpot(o, 1, 2));
    });

    it('goes to a player: beside them, on our side, facing them', () => {
        const s = besideSpot(o, 15, -15, 15, -100); // coming from the north
        expect(Math.hypot(s.x - 15, s.z + 15)).toBeCloseTo(BESIDE, 5);
        expect(s.z).toBeLessThan(-15); // the north side
        // facing the player: forward (-sin yaw, -cos yaw) points at them
        expect(-Math.sin(s.yaw) * (15 - s.x) + -Math.cos(s.yaw) * (-15 - s.z)).toBeCloseTo(BESIDE, 5);
        // a player against a wall: the spot is on the clear side
        const w = besideSpot(o, 6, 0, -100, 0); // west of us is the house
        expect(o.clear(w.x, w.z)).toBe(true);
        expect(Math.hypot(w.x - 6, w.z)).toBeCloseTo(BESIDE, 5);
    });

    it('faces north at yaw 0', () => {
        expect(faceYaw(0, 0, 0, -10)).toBeCloseTo(0, 9);
        expect(faceYaw(0, 0, -10, 0)).toBeCloseTo(Math.PI / 2, 9); // west: turning left
    });
});

describe('off a table', () => {
    // a 2 × 1.2 m table at the origin: the body (0.35 m round) can't stand within it
    const free = (x: number, z: number) => Math.abs(x) > 1 + 0.35 || Math.abs(z) > 0.6 + 0.35;
    it('a spot on the table moves to the nearest free one beside it', () => {
        const s = freeNear(0, 0, free)!;
        expect(free(s.x, s.z)).toBe(true);
        expect(Math.hypot(s.x, s.z)).toBeCloseTo(1, 5);    // 1 m north: past the long side
    });
    it('a free spot stays, and nothing free within reach is null', () => {
        expect(freeNear(3, 0, free)).toEqual({ x: 3, z: 0 });
        expect(freeNear(0, 0, () => false)).toBeNull();
    });
});

describe('a jump outside is never moved', () => {
    it('outside (no room\'s floor) it stays where it was asked, even where the body test says no', () => {
        expect(offFurniture(null, 58.2, -27.6, () => false)).toBeNull();
    });
    it('on a room\'s floor, off the table', () => {
        const free = (x: number, z: number) => Math.abs(x) > 1.35 || Math.abs(z) > 0.95;
        expect(offFurniture(143, 0, 0, free)).toEqual(freeNear(0, 0, free));
    });
});

describe('by the tracks', () => {
    const rail = (x: number) => ({ pts: [[x, -100], [x, 100]] as XZ[] });
    const at = (t: Partial<LandingTile>) => new Obstacles([{ buildings: [], areas: [], roads: [], rails: [], ...t }], 0, 0, 70);
    it('not between two tracks, however far from both, but outside them', () => {
        const two = at({ rails: [rail(-5), rail(5)] });
        expect(two.clear(0, 0)).toBe(false);
        const s = landingSpot(two, 0, 0)!;
        expect(Math.abs(s.x)).toBeGreaterThan(5 + RAIL - 0.01);
        expect(at({ rails: [rail(3), rail(8)] }).clear(0, 0)).toBe(true);      // both on one side
    });
    it('on a platform between them one may stand', () => {
        expect(at({ rails: [rail(-5), rail(5)], areas: [{ kind: 'platform', ring: square(-2, -50, 2, 50) }] }).clear(0, 0)).toBe(true);
    });
    it('not in a hedge, on a fence or against a trunk', () => {
        const o = at({ barriers: [{ kind: 'hedge', pts: [[-10, 0], [10, 0]] }, { kind: 'fence', pts: [[-10, 20], [10, 20]] }], trees: [[0, 40, 1]] });
        for (const z of [0, 0.8, 20, 40.5]) expect(o.clear(0, z), String(z)).toBe(false);
        for (const z of [1.2, 21, 41]) expect(o.clear(0, z), String(z)).toBe(true);
    });
    it('rather on a path a little farther off than on the grass, not on one far away', () => {
        const wall = { footprint: square(-3, -3, 3, 3) }, path = (z: number) => ({ kind: 'path', width: 2, pts: [[-50, z], [50, z]] as XZ[] });
        expect(Math.abs(landingSpot(at({ buildings: [wall], roads: [path(6)] }), 0, 0)!.z - 6)).toBeLessThan(1);
        expect(landingSpot(at({ buildings: [wall], roads: [path(30)] }), 0, 0)!.z).toBeLessThan(10);
        // a clear spot is never moved
        expect(landingSpot(at({ roads: [path(3)] }), 0, 0)).toEqual({ x: 0, z: 0 });
    });
});

describe('in the town as it is', () => {
    const read = new Map<string, GenTile>();
    const near = (x: number, z: number) => {
        const out: GenTile[] = [];
        for (let tx = Math.floor((x - 71) / 250); tx <= Math.floor((x + 71) / 250); tx++) for (let ty = Math.floor(-(z + 71) / 250); ty <= Math.floor(-(z - 71) / 250); ty++) {
            const id = tileId(tx, ty), f = resolve(import.meta.dirname, '../../../../town/tiles', id, 'tile.gen.json');
            if (!read.has(id) && existsSync(f)) read.set(id, JSON.parse(readFileSync(f, 'utf8')) as GenTile);
            if (read.has(id)) out.push(read.get(id)!);
        }
        return out;
    };
    it.each([['the station', 0, 0], ['under the bridge', -60, 90], ['Skånevägen\'s level crossing', 33, 786], ['Stortorget', 128, -48], ['the shore at Möckeln', 1030, -3280]])('%s: from any point round it there is a clear spot near', (_, cx, cz) => {
        let lost = 0, bad = 0, far = 0;
        for (let i = -12; i <= 12; i++) for (let j = -12; j <= 12; j++) {
            const x = cx + i * 5, z = cz + j * 5, o = new Obstacles(near(x, z), x, z, 71), s = landingSpot(o, x, z);
            if (!s) { lost++; continue; }
            if (!o.clear(s.x, s.z)) bad++;
            far = Math.max(far, Math.hypot(s.x - x, s.z - z));
        }
        expect([lost, bad]).toEqual([0, 0]);
        expect(far).toBeLessThan(35);
    });
});
