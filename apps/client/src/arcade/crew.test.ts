import { describe, expect, it } from 'vitest';
import { allSpots, bartender, crewAt, floorStaff, guestsAt, guestsFor, inHours, machineSpot, route, BAR_PACE, FLOOR_STAND, FLOOR_VISIT } from './crew.ts';
import { solidOf } from './cabinet.ts';
import type { Crew, Machine, XZ } from './types.ts';
import { MeshBuilder } from '@elmhood/town-kit';

const arc: XZ[] = [[0, 0], [5, 0], [10, 0], [15, 0]];
const crew: Crew = {
    bar: { x: 20, z: 20, floor: 1, r: 1.5, staff: 2 },
    dj: { x: 0, z: 30, floor: 1.45, fx: 0, fz: -1, from: 19, to: 1 },
    floor: { y: 1, arc, staff: 1, spurs: [{ at: 0, pts: [[0, 3]], fx: 0, fz: 1 }, { at: 2, pts: [[10, 2], [10, 5]], fx: 1, fz: 0 }, { at: 3, pts: [], fx: 0, fz: 1 }] },
    spots: [
        { x: 1, z: 1, floor: 1, fx: 1, fz: 0, kind: 'stool', y: 0.78 },
        { x: 2, z: 1, floor: 1, fx: 1, fz: 0, kind: 'table', y: 0 },
        { x: 3, z: 1, floor: 1, fx: 1, fz: 0, kind: 'sofa', y: 0.42 },
    ],
};
const machines: Machine[] = (['upright', 'quad', 'table', 'pinball', 'racer', 'lane'] as const).map((kind, i) => ({ id: `m${i}`, kind, game: 'algen', x: i * 4, y: 1, z: -10, fx: 0.6, fz: 0.8, trim: '#fff' }));

describe('crew', () => {
    it('is the same for the same moment', () => {
        expect(crewAt(crew, machines, 12345.6, 20, 5)).toEqual(crewAt(crew, machines, 12345.6, 20, 5));
    });

    it('bartenders keep to their part of the ring and never jump', () => {
        for (let b = 0; b < 2; b++) {
            let last = bartender(crew.bar!, b, 1000);
            for (let t = 1000; t < 1600; t += 0.05) {
                const p = bartender(crew.bar!, b, t);
                expect(Math.hypot(p.x - 20, p.z - 20)).toBeCloseTo(1.5, 6);
                const a = (Math.atan2(p.z - 20, p.x - 20) + Math.PI * 2) % (Math.PI * 2);
                expect(a >= b * Math.PI - 1e-6 && a <= (b + 1) * Math.PI + 1e-6).toBe(true);
                expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThanOrEqual(BAR_PACE * 0.05 + 1e-6);
                last = p;
            }
        }
    });

    it('the floor staff walk the way, stand a while at each stop, and never jump', () => {
        let last = floorStaff(crew.floor!, 0, 5000), standing = 0, most = 0;
        for (let t = 5000; t < 5000 + FLOOR_VISIT * 12; t += 0.05) {
            const p = floorStaff(crew.floor!, 0, t);
            expect(Math.hypot(p.x - last.x, p.z - last.z)).toBeLessThanOrEqual(p.speed * 0.05 + 0.08);
            standing = p.anim === 'idle' ? standing + 0.05 : 0;
            most = Math.max(most, standing);
            last = p;
        }
        expect(most).toBeGreaterThan(FLOOR_STAND - 0.1);
    });

    it('a route goes out of one stop, along the hall and into the next', () => {
        expect(route(crew.floor!, 0, 1)).toEqual([[0, 3], [0, 0], [5, 0], [10, 0], [10, 2], [10, 5]]);
        expect(route(crew.floor!, 2, 0)).toEqual([[15, 0], [10, 0], [5, 0], [0, 0], [0, 3]]);
    });

    it('the DJ plays in the evening only, past midnight too', () => {
        expect(inHours(20, 19, 1)).toBe(true);
        expect(inHours(0.5, 19, 1)).toBe(true);
        expect(inHours(14, 19, 1)).toBe(false);
        expect(crewAt(crew, machines, 0, 21, 3).some((p) => p.role === 'dj')).toBe(true);
        expect(crewAt(crew, machines, 0, 13, 3).some((p) => p.role === 'dj')).toBe(false);
    });

    it('more guests in the evening than in the morning, most at the weekend', () => {
        expect(guestsFor(20, 3)).toBeGreaterThan(guestsFor(11, 3));
        expect(guestsFor(20, 5)).toBeGreaterThan(guestsFor(20, 3));
        const spots = Array.from({ length: 60 }, (_, i) => ({ x: i, z: 0, floor: 0, fx: 1, fz: 0, kind: 'stool' as const, y: 0.78 }));
        const mean = (h: number) => { let n = 0; for (let t = 0; t < 86400; t += 600) n += guestsAt(spots, t, h, 3).length; return n / 144; };
        expect(mean(20)).toBeGreaterThan(mean(8) * 3);
        expect(Math.abs(mean(20) - guestsFor(20, 3))).toBeLessThan(3);
    });

    it('guests come and go one place at a time', () => {
        const spots = allSpots(crew, machines);
        let changes = 0, steps = 0;
        let last = new Set(guestsAt(spots, 0, 20, 5).map((p) => `${p.key}:${p.look}`));
        for (let t = 10; t < 7200; t += 10) {
            const now = new Set(guestsAt(spots, t, 20, 5).map((p) => `${p.key}:${p.look}`));
            // the places whose guest changed in these 10 s
            const spot = (k: string) => k.split(':')[0];
            const d = new Set([...now].filter((k) => !last.has(k)).concat([...last].filter((k) => !now.has(k))).map(spot)).size;
            expect(d).toBeLessThanOrEqual(3);
            changes += d; steps++;
            last = now;
        }
        expect(changes).toBeGreaterThan(0);
    });

    it('a guest at a machine stands clear of it, facing it', () => {
        for (const m of machines) {
            const s = machineSpot(m), solid = new MeshBuilder();
            solidOf(solid, m);
            const { vertices } = solid.trimesh();
            // how far out along the machine's front its solid reaches
            let reach = 0;
            for (let i = 0; i < vertices.length; i += 3) reach = Math.max(reach, (vertices[i]! - m.x) * m.fx + (vertices[i + 2]! - m.z) * m.fz);
            const out = (s.x - m.x) * m.fx + (s.z - m.z) * m.fz;
            if (m.kind === 'racer') expect(s.y).toBeGreaterThan(0);
            else expect(out - reach).toBeGreaterThan(0.3);
            expect(s.fx * m.fx + s.fz * m.fz).toBeCloseTo(-1, 6);
        }
    });
});
