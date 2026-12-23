import { describe, expect, it } from 'vitest';
import { CROSS_DROP, crossesOf, crossingGround, crossingPanels, levelCrossings, onPanel, PANEL_DOWN, PANEL_HALF, panelMesh, panelPieces } from './crossings.ts';
import type { FarRoad } from './roads.ts';

// a straight track along z at x = 0, its top at 100.2; a road along x across it at z = 0
const rails = new Float32Array([0, 100.2, -200, 0, 100.2, 200]);
const road = (p: number[], o?: 1, k = 'unclassified', b?: FarRoad['b']): FarRoad => ({ k, w: 6, l: 2, p: p.map((v) => v * 10), ...(o ? { o } : {}), ...(b ? { b } : {}) });
const flat = () => 100;

describe('level crossings on the light ground', () => {
    it('are found where a road meets the line at its height, not on a bank, not on a bridge', () => {
        const [c] = levelCrossings([road([-100, 0, 100, 0])], rails, flat, 2, -125, -125, 250);
        expect(c).toBeDefined();
        expect(c!.x).toBeCloseTo(0); expect(c!.z).toBeCloseTo(0);
        expect(c!.tracks[0]!.y).toBeCloseTo(100.2);
        expect(levelCrossings([road([-100, 0, 100, 0])], rails, () => 95, 2, -125, -125, 250)).toEqual([]);
        expect(levelCrossings([road([-100, 0, 100, 0], undefined, 'tertiary', 'ground')], rails, flat, 2, -125, -125, 250)).toEqual([]);
    });

    it('count a road over two tracks side by side once', () => {
        const two = new Float32Array([0, 100.2, -200, 0, 100.2, 200, 4.5, 100.2, -200, 4.5, 100.2, 200]);
        const cs = levelCrossings([road([-100, 0, 100, 0])], two, flat, 2, -125, -125, 250);
        expect(cs).toHaveLength(1);
        expect(cs[0]!.tracks).toHaveLength(2);
    });

    it('raise the ground under the road to just under the rails, and leave it alone away from the road', () => {
        const cs = levelCrossings([road([-100, 0, 100, 0])], rails, flat, 2, -125, -125, 250);
        // over the track: the rails' top less CROSS_DROP, whatever the bed had it at
        expect(crossingGround(cs, 0, 0, 99.75)).toBeCloseTo(100.2 - CROSS_DROP);
        expect(crossingGround(cs, 1.5, 2, 99.75)).toBeCloseTo(100.2 - CROSS_DROP);
        // down to the ground along the road, gently: never steeper than about 1:10 on the way
        let last = crossingGround(cs, 0, 0, 100);
        for (let x = 1; x <= 30; x++) {
            const h = crossingGround(cs, x, 0, 100);
            expect(Math.abs(h - last)).toBeLessThan(0.11);
            last = h;
        }
        expect(crossingGround(cs, 40, 0, 100)).toBeCloseTo(100);
        // beside the road, along the track: the bed as it was
        expect(crossingGround(cs, 0, 15, 99.75)).toBeCloseTo(99.75);
    });

    it('lay a panel across each track, within the road', () => {
        const [c] = levelCrossings([road([-100, 0, 100, 0])], rails, flat, 2, -125, -125, 250);
        const [p] = crossingPanels(c!);
        for (const [x, z] of p!) { expect(Math.abs(x)).toBeLessThan(1.5); expect(Math.abs(z)).toBeLessThan(3); }
        expect(onPanel([c!], 0, 0)).toBe(true);
        expect(onPanel([c!], 5, 0)).toBe(false);
        expect(onPanel([c!], 0, 5)).toBe(false);
    });

    it('are concrete slabs with a groove inside each rail, never over the rail heads', () => {
        const [c] = levelCrossings([road([-100, 0, 100, 0])], rails, flat, 2, -125, -125, 250);
        const ps = panelPieces(c!);
        expect(ps.filter((p) => p.kind === 'slab')).toHaveLength(1);
        const grooves = ps.filter((p) => p.kind === 'groove');
        expect(grooves).toHaveLength(2);
        // the track runs along z at x = 0: a groove lies across x, inside the rail's head (0.7175 m out)
        for (const g of grooves) for (const [x] of g.q) { expect(Math.abs(x)).toBeGreaterThan(0.6); expect(Math.abs(x)).toBeLessThanOrEqual(0.7175); }
        // joints across the track, none over a rail's head or a groove
        const joints = ps.filter((p) => p.kind === 'joint');
        expect(joints.length).toBeGreaterThan(0);
        for (const j of joints) {
            const xs = j.q.map(([x]) => Math.abs(x)), lo = Math.min(...xs), hi = Math.max(...xs);
            expect(hi <= 0.64 + 1e-9 || lo >= 0.79 - 1e-9).toBe(true);
        }
    });

    it('have the road come up to the panels: no edge to go over, and never under the road', () => {
        const [c] = levelCrossings([road([-100, 0, 100, 0])], rails, flat, 2, -125, -125, 250), top = 100.2 - PANEL_DOWN;
        const at = (x: number) => 100.1 - 0.02 * Math.abs(x), o = { pos: [], nrm: [], col: [], tuv: [], srf: [], idx: [] } as Parameters<typeof panelMesh>[0], solid = { v: [] as number[], i: [] as number[] };
        panelMesh(o, c!, () => true, solid, { at, c: [0, 0, 0], type: 0 });
        const on: [number, number][] = [];
        for (let k = 0; k < o.nrm.length; k += 3) if (o.nrm[k + 1] === 1 && Math.abs(o.pos[k]!) >= PANEL_HALF - 1e-6) on.push([Math.abs(o.pos[k]!), o.pos[k + 1]!]);
        const out = Math.max(...on.map(([x]) => x));
        expect(out).toBeGreaterThan(PANEL_HALF + 1);
        for (const [x, y] of on) {
            expect(y).toBeGreaterThan(at(x));
            if (x > out - 1e-6) expect(y - at(x)).toBeLessThan(0.01);      // out there it meets the road
            if (x < PANEL_HALF + 1e-6) expect(Math.abs(y - top)).toBeLessThan(0.007);          // and at the panel the panel
        }
        expect(Math.max(...solid.v.filter((_, k) => k % 3 === 0))).toBeCloseTo(out);
    });

    it('stand a cross on the right of each way in, facing the traffic; one for a one-way road, none for a path', () => {
        const [c] = levelCrossings([road([-100, 0, 100, 0])], rails, flat, 2, -125, -125, 250);
        const signs = crossesOf(c!);
        expect(signs).toHaveLength(2);
        // coming from the west (x < 0, going +x = east): the right is south, +z; the cross faces west
        const west = signs.find((s) => s.x < 0)!;
        expect(west.z).toBeGreaterThan(3); expect(west.fx).toBeCloseTo(-1);
        const east = signs.find((s) => s.x > 0)!;
        expect(east.z).toBeLessThan(-3); expect(east.fx).toBeCloseTo(1);
        // clear of the rails
        for (const s of signs) expect(Math.abs(s.x)).toBeGreaterThan(4);
        const [one] = levelCrossings([road([-100, 0, 100, 0], 1)], rails, flat, 2, -125, -125, 250);
        expect(crossesOf(one!)).toHaveLength(1);
        expect(crossesOf(one!)[0]!.x).toBeLessThan(0);
        const [path] = levelCrossings([road([-100, 0, 100, 0], undefined, 'path')], rails, flat, 2, -125, -125, 250);
        expect(crossesOf(path!)).toEqual([]);
        // one with lights, in town/crossings.json, has its own
        expect(crossesOf(c!, [{ x: 3, z: 3 }])).toEqual([]);
        expect(crossesOf(c!, [{ x: 300, z: 3 }])).toHaveLength(2);
    });
});
