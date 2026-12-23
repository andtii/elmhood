// The inside of a room's wall (town-kit's parts/room-wall.ts) and the shade in its corners (lamplight.ts).
import { describe, expect, it } from 'vitest';
import { Color, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { cornerCuts, LocalFrame, MeshBuilder, radiator, roomWall, shadeCorners, sheet, type RoomHole } from '@elmhood/town-kit';

const f = new LocalFrame(40, -7, 0.6, 100), white = new Color(1, 1, 1);
const look = { plaster: white, skirting: white, trim: white, cornice: white, bars: true, panel: { h: 1, colour: white, rail: white } };
const door: RoomHole = { a0: 1, a1: 2.5, y0: 0, y1: 2.2 }, window: RoomHole = { a0: 4, a1: 5.2, y0: 1.2, y1: 2.4 };
const wall = (holes: RoomHole[]) => { const m = new MeshBuilder(); roomWall(m, f, [0, 0], [8, 0], [0, 1], 0, 3, look, holes, 0.3); return m; };

describe('the inside of a room\'s wall', () => {
    const mesh = new Mesh(wall([door, window]).geometry(), new MeshBasicMaterial());
    mesh.updateMatrixWorld();
    /** How far a ray from 2 m into the room goes before it meets the wall there, seen from the room; null: right through. */
    const seen = (a: number, y: number) => {
        const hit = new Raycaster(new Vector3(...f.P(a, 2, y)), new Vector3(...f.N(0, -1, 0))).intersectObject(mesh)[0];
        return hit ? 2 - hit.distance : null;
    };
    it('is whole but for its openings, and faces the room', () => {
        for (const [a, y] of [[0.5, 1.5], [3, 0.5], [3, 2.6], [6.5, 1.8], [7.9, 0.5], [1.7, 2.6]] as const) expect(seen(a, y), `${a}, ${y}`).toBeCloseTo(0, 2);
        expect(seen(1.7, 1)).toBeNull();
        expect(seen(4.3, 1.4)).toBeNull();                        // between the bars
        expect(seen(4.6, 1.4)).toBeLessThan(-0.1);                // the upright one, back in the opening
    });
    it('has a skirting, a rail and a cornice that stand out, not across the doorway', () => {
        expect(seen(3, 0.06)).toBeCloseTo(0.022);
        expect(seen(3, 1)).toBeCloseTo(0.035);
        expect(seen(3, 2.94)).toBeGreaterThan(0.03);
        expect(seen(1.7, 0.06)).toBeNull();
        expect(seen(4.6, 1.18)).toBeCloseTo(0.12);                // the sill
    });
    it('is cut finer towards its corners', () => {
        const cuts = cornerCuts(10);
        expect([cuts[0], cuts[1], cuts.at(-1)]).toEqual([0, 0.2, 10]);
        expect(Math.max(...cuts.slice(1).map((c, i) => c - cuts[i]!))).toBeLessThanOrEqual(1.2);
        expect(cornerCuts(0.3)).toEqual([0, 0.3]);
    });
    it('costs a bare wall of that size little', () => { expect(wall([]).triangles).toBeLessThan(220); });
    it('has a radiator that stands out into the room, whichever way the wall faces', () => {
        for (const n of [[0, 1], [0, -1], [1, 0], [-1, 0]] as const) {
            const m = new MeshBuilder();
            radiator(m, f, 3, 2, n, 0, 1, 0.6, white, white);
            const pos = m.geometry().getAttribute('position'), o = f.P(3, 2, 0), out = f.N(n[0], n[1], 0);
            const d = Array.from({ length: pos.count }, (_, i) => (pos.getX(i) - o[0]) * out[0] + (pos.getZ(i) - o[2]) * out[2]);
            expect(Math.min(...d)).toBeGreaterThan(0.04); expect(Math.max(...d)).toBeLessThan(0.14);
        }
    });
});

it('a room is darker in its corners and under what stands there, and as bright as before in the middle', () => {
    const m = new MeshBuilder();
    sheet(m, f.P(0, 0, 0), f.N(8, 0, 0), f.N(0, 8, 0), white, [0, 1, 0], 0.5);
    const geo = shadeCorners(m.geometry(), f, { u0: 0, u1: 8, v0: 0, v1: 8, y0: 0, y1: 3, stands: [{ u0: 5, u1: 6, v0: 2, v1: 3 }] }), pos = geo.getAttribute('position'), col = geo.getAttribute('color');
    const at = (u: number, v: number) => { const p = f.P(u, v, 0); for (let i = 0; i < pos.count; i++) if (Math.hypot(pos.getX(i) - p[0], pos.getZ(i) - p[2]) < 0.01) return col.getX(i); throw new Error('no vertex'); };
    expect(at(4, 4)).toBeGreaterThan(0.98);
    expect(at(0, 4)).toBeLessThan(0.7);
    expect(at(0, 0)).toBeLessThan(at(0, 4));
    expect(at(5.5, 2.5)).toBeLessThan(0.6);
    expect(at(5.5, 4)).toBeGreaterThan(0.95);
});
