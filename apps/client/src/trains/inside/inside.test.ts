import { describe, expect, it } from 'vitest';
import { krosatagInside } from './krosatag.ts';
import { endInside, lowInside, midInside } from './pagatag.ts';
import { endInside as oresundEnd, midInside as oresundMid } from './oresund.ts';
import { floorAt, seatBox, yawOf, type Inside } from './plan.ts';

const PLANS: [string, Inside][] = [['krosatag', krosatagInside], ['pagatag, by the cab', endInside], ['pagatag, one door', midInside], ['pagatag, two doors', lowInside], ['oresundstag, first and last', oresundEnd], ['oresundstag, middle', oresundMid]];
const BODY = 0.22;   // half the width of somebody walking
type Rect = [number, number, number, number];
const meet = (a: Rect, b: Rect, by = 0.005) => a[0] < b[1] - by && a[1] > b[0] + by && a[2] < b[3] - by && a[3] > b[2] + by;
const solid = (p: Inside): [string, Rect][] => [
    ...p.seats.map((s, i): [string, Rect] => [`seat ${i}`, seatBox(s)]),
    ...p.boxes.map((b): [string, Rect] => [`${b.what} at ${b.x0.toFixed(2)}`, [b.x0, b.x1, b.z0, b.z1]]),
];

describe.each(PLANS)("a car's inside: %s", (_name, p) => {
    it('has every seat between its walls, on its floor, clear of its neighbours', () => {
        const all = solid(p);
        for (const [i, s] of p.seats.entries()) {
            const b = seatBox(s);
            expect(b[0], `seat ${i}`).toBeGreaterThan(p.x0 - 0.01); expect(b[1], `seat ${i}`).toBeLessThan(p.x1 + 0.01);
            expect(Math.max(-b[2], b[3]), `seat ${i}`).toBeLessThan(p.half + 0.01);
            expect(floorAt(p, s.x, s.z), `seat ${i}`).toBeCloseTo(s.y, 6);
            for (const [what, r] of all) if (what !== `seat ${i}` && !what.startsWith('table')) expect(meet(b, r), `seat ${i} and ${what}`).toBe(false);
        }
    });
    it('leaves the doorways free, on both sides', () => {
        for (const d of p.doors) for (const s of [1, -1]) {
            const r: Rect = [d.x - d.w / 2, d.x + d.w / 2, s > 0 ? 0 : -p.half, s > 0 ? p.half : 0];
            for (const [what, q] of solid(p)) expect(meet(r, q), `${what} in the doorway at ${d.x.toFixed(2)}`).toBe(false);
        }
    });
    it('can be walked from end to end, and from the aisle to every seat', () => {
        // a fill over a 5 cm grid, for a body that is round
        const h = 0.05, nx = Math.ceil((p.x1 - p.x0) / h), nz = Math.ceil((2 * p.half) / h), rects = solid(p).map((r) => r[1]);
        const free = (i: number, j: number) => {
            const x = p.x0 + (i + 0.5) * h, z = -p.half + (j + 0.5) * h;
            return Math.abs(z) < p.half - BODY && !rects.some((r) => Math.hypot(Math.max(r[0] - x, 0, x - r[1]), Math.max(r[2] - z, 0, z - r[3])) < BODY);
        };
        const seen = new Uint8Array(nx * nz), start = Math.floor((p.doors[0]!.x - p.x0) / h), todo = [[start, nz >> 1]];
        while (todo.length) {
            const [i, j] = todo.pop()!;
            if (i! < 0 || j! < 0 || i! >= nx || j! >= nz || seen[j! * nx + i!] || !free(i!, j!)) continue;
            seen[j! * nx + i!] = 1;
            todo.push([i! + 1, j!], [i! - 1, j!], [i!, j! + 1], [i!, j! - 1]);
        }
        const been = (x: number, z: number, r: number) => { for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) if (seen[j * nx + i] && Math.hypot(p.x0 + (i + 0.5) * h - x, -p.half + (j + 0.5) * h - z) < r) return true; return false; };
        for (const e of [p.ends.front && p.x1 - 0.3, p.ends.rear && p.x0 + 0.3]) if (typeof e === 'number') expect(been(e, 0, 0.15), `the end at ${e}`).toBe(true);
        for (const d of p.doors) for (const s of [1, -1]) expect(been(d.x, s * (p.half - 0.35), 0.2)).toBe(true);
        for (const [i, s] of p.seats.entries()) expect(been(s.x, s.z, 1.0), `seat ${i}`).toBe(true);
    });
    it('has steps one can take', () => {
        for (let x = p.x0; x < p.x1 - 0.02; x += 0.02) expect(Math.abs(floorAt(p, x + 0.02, 0) - floorAt(p, x, 0))).toBeLessThan(0.2);
    });
});

describe('who sits where', () => {
    it('looks at somebody across a table in a Krösatåg', () => {
        const { seats, boxes } = krosatagInside;
        const tables = boxes.filter((b) => b.what === 'table');
        expect(tables.length).toBe(10);
        for (const t of tables) {
            const x = (t.x0 + t.x1) / 2, near = seats.filter((s) => Math.abs(s.x - x) < 0.9 && s.z * (t.z0 + t.z1) > 0);
            expect(near).toHaveLength(4);
            for (const s of near) expect(Math.sign(x - s.x)).toBe(Math.round(Math.cos(yawOf(s.face))));
        }
    });
    it('has about as many seats as the real trains', () => {
        expect(2 * krosatagInside.seats.length).toBe(128);
        expect(2 * oresundEnd.seats.length + oresundMid.seats.length).toBe(228);   // (229)
        const x61 = 2 * endInside.seats.length + midInside.seats.length + lowInside.seats.length;
        expect(x61).toBeGreaterThan(180); expect(x61).toBeLessThan(245);   // (234 with the folding ones)
    });
});
