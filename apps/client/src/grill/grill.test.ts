// The fireplaces: how a fire comes and goes, what they are built of, and where one sits.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { FIRE_CATCH, FIRE_MS, FIRE_PLACES, fireAt, inKommun, type Kommun } from '@elmhood/protocol';
import { fireplace, fireSeats, GRATE } from './model.ts';

it('a fire catches, burns and dies down, and is out before and after', () => {
    const until = 1e12, lit = until - FIRE_MS;
    expect(fireAt(0, until)).toBe(0); expect(fireAt(until, until)).toBe(0);
    expect(fireAt(until, lit)).toBeGreaterThan(0); expect(fireAt(until, lit)).toBeLessThan(0.2);
    expect(fireAt(until, lit + FIRE_CATCH)).toBe(1); expect(fireAt(until, lit + FIRE_MS / 2)).toBe(1);
    expect(fireAt(until, until - 9000)).toBeCloseTo(0.1, 5);
});

it('the seats look at the fire from the benches, and the gap is free', () => {
    for (const p of FIRE_PLACES) {
        const seats = fireSeats(p, () => 7);
        expect(seats.length).toBe(12); expect(new Set(seats.map((s) => s.key)).size).toBe(12);
        for (const s of seats) {
            const dx = p.x - s.x, dz = p.z - s.z, d = Math.hypot(dx, dz);
            expect(d).toBeGreaterThan(2); expect(d).toBeLessThan(3);
            expect((-Math.sin(s.yaw) * dx - Math.cos(s.yaw) * dz) / d).toBeGreaterThan(0.95);
            expect(s.y).toBe(7);
        }
        const gap = [p.x + Math.cos(p.open) * 2.5, p.z + Math.sin(p.open) * 2.5];
        expect(Math.min(...seats.map((s) => Math.hypot(s.x - gap[0]!, s.z - gap[1]!)))).toBeGreaterThan(0.9);
    }
});

it('it is built round its middle, on the ground, no larger than it needs', () => {
    const { m, solid } = fireplace(FIRE_PLACES[0]!, (x) => x * 0.05), t = m.pos;
    let top = 0;
    for (let i = 0; i < t.length; i += 3) { expect(Math.hypot(t[i]!, t[i + 2]!)).toBeLessThan(3.2); top = Math.max(top, t[i + 1]!); }
    expect(top).toBeGreaterThan(GRATE); expect(top).toBeLessThan(1.2);
    expect(m.triangles).toBeLessThan(3000); expect(solid.triangles).toBeGreaterThan(50);
});

it('they lie in the kommun, far enough apart', () => {
    const kommun = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/kommun.gen.json'), 'utf8')) as Kommun;
    for (const p of FIRE_PLACES) {
        expect(inKommun(kommun, p.x, p.z)).toBe(true);
        for (const q of FIRE_PLACES) if (q !== p) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(220);
    }
});
