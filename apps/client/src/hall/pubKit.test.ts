// A pub's furniture and its house's walls (town-kit's pub-furniture.ts and open-block.ts).
import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { LocalFrame, MeshBuilder, openBlock, PubFurniture, type GenBuilding, type RoomLamp } from '@elmhood/town-kit';
import { hangPictures } from './pictures.ts';
import { roomShows } from './room.ts';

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

describe('a room drawn only near', () => {
    it('comes within its reach, and goes a little farther off', () => {
        expect([39, 41, 45, 47].map((d) => roomShows(d, 40, false))).toEqual([true, false, false, false]);
        expect([39, 41, 45, 47].map((d) => roomShows(d, 40, true))).toEqual([true, true, true, false]);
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
