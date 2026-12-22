// Every course a tile declares: 18 holes, each lying wholly in its room, none on another, the
// doors' prompts apart and their destinations inside or outside as they should be.
import { describe, expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import type { CourseModule } from './course.ts';
import { MINI_PARS, MINI_SIZE } from '@elmhood/protocol';
import { HOLES } from './holes.ts';
import { HoleFrame } from './build.ts';
import { ready } from './sim.ts';

const modules = import.meta.glob<CourseModule['course']>('../../../../town/tiles/*/minigolf.ts', { import: 'course', eager: true });

describe('the courses in the tiles', () => {
    // (a core branch has the tiles of main: maybe none with a course yet)
    if (!Object.keys(modules).length) it('no tile has a course yet', () => expect(HOLES).toHaveLength(18));
    for (const [path, fn] of Object.entries(modules)) {
        const id = path.match(/tiles\/([^/]+)\//)?.[1] ?? path;
        const c = fn({ id } as GenTile)!;
        it(`${id}: 18 holes in the room, apart`, () => {
            expect(c).toBeTruthy();
            expect(c.holes.map((h) => h.n).sort((a, b) => a - b)).toEqual(HOLES.map((h) => h.n));
            const r = c.room!;
            const cs = Math.cos(r.angle), sn = Math.sin(r.angle);
            const inRoom = (x: number, z: number, m = 0) => { const dx = x - r.cx, dz = z - r.cz, u = dx * cs + dz * sn, v = -dx * sn + dz * cs; return u > r.u0 + m && u < r.u1 - m && v > r.v0 + m && v < r.v1 - m; };
            const boxes = c.holes.map((p) => {
                const f = new HoleFrame(p), h = HOLES[p.n - 1]!;
                const pts = ready(h).floors.flatMap((q) => q.rings.flat()).map(([x, y]) => f.P(x, y, 0));
                for (const [x, , z] of pts) expect(inRoom(x, z, 0.2), `hole ${p.n} pokes out of the room`).toBe(true);
                expect(p.y).toBe(r.floorY);
                return pts;
            });
            // no hole's corner inside another's box (holes are drawn in cells: compare their bounds in the room's frame)
            const uv = (x: number, z: number) => { const dx = x - r.cx, dz = z - r.cz; return [dx * cs + dz * sn, -dx * sn + dz * cs] as const; };
            const bounds = boxes.map((pts) => { const q = pts.map(([x, , z]) => uv(x, z)); return [Math.min(...q.map((p) => p[0])), Math.max(...q.map((p) => p[0])), Math.min(...q.map((p) => p[1])), Math.max(...q.map((p) => p[1]))]; });
            bounds.forEach((a, i) => bounds.forEach((b, j) => { if (i < j) expect(a[1] <= b[0] || b[1] <= a[0] || a[3] <= b[2] || b[3] <= a[2], `holes ${i + 1} and ${j + 1} overlap`).toBe(true); }));
        });
        it(`${id}: the way down lands in the room, the way up outside it`, () => {
            const r = c.room!;
            const cs = Math.cos(r.angle), sn = Math.sin(r.angle);
            const inRoom = (x: number, z: number) => { const dx = x - r.cx, dz = z - r.cz, u = dx * cs + dz * sn, v = -dx * sn + dz * cs; return u > r.u0 && u < r.u1 && v > r.v0 && v < r.v1; };
            for (const p of c.passages) {
                const down = p.y > r.ceilingY;
                expect(inRoom(p.to.x, p.to.z) && p.to.y === r.floorY, `${p.text}`).toBe(down);
                // the destination isn't on another prompt (no loop back and forth)
                for (const q of c.passages) expect(Math.hypot(q.x - p.to.x, q.z - p.to.z) > 1.6 || Math.abs(q.y - p.to.y) > 1.6).toBe(true);
            }
            expect(inRoom(c.start.x, c.start.z)).toBe(true);
        });
    }
});

describe('the holes the server counts', () => {
    it('has the same pars as the protocol (the server knows no lanes)', () => {
        expect(HOLES.map((h) => h.par)).toEqual(MINI_PARS);
        expect(HOLES.map((h) => h.n)).toEqual(MINI_PARS.map((_, i) => i + 1));
    });
    it('keeps every tee and cup within a lane\'s size', () => {
        for (const h of HOLES) for (const [x, y] of [h.tee, h.cup]) {
            expect(Math.abs(x)).toBeLessThan(MINI_SIZE);
            expect(y).toBeGreaterThan(-2);
            expect(y).toBeLessThan(MINI_SIZE);
        }
    });
});
