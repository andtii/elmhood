import { describe, expect, it } from 'vitest';
import { bedOf } from '../ground/trianglesAt.ts';
import { CLASS, brookMap } from '../light/lightWork.ts';
import { asDrawn, POST, shoulderOf } from '../light/roadLook.ts';
import { groundGrid } from '../light/groundGrid.ts';
import { BufferAttribute, BufferGeometry } from 'three';
import { levelBrookNormals, nearWater, streams } from './streams.ts';
import { waterQuads } from './lake.ts';
import type { Growth } from '../nature/undergrowthPlan.ts';

const grid = (x = 0) => ({ origin: [x, 0] as const, n: 11, step: 5, heights: new Float32Array(121).fill(100) });
const wet = (_x: number, z: number) => z === 25;
const height = (x: number) => -x;

describe('a mapped brook', () => {
    it('keeps the lake and restores each reach when walking back', () => {
        const pos = new Float32Array([0, 0, 0, 1, 0, 0, 0, 0, 1, 150, 0, 0, 151, 0, 0, 150, 0, 1]);
        const index = new Uint32Array([2, 1, 0, 0, 1, 2, 3, 4, 5]), out = index.slice();
        const seen = (x: number) => Array.from(out.subarray(0, nearWater(pos, index, 3, x, 0, out)));
        expect(seen(150)).toEqual([2, 1, 0, 3, 4, 5]);
        expect(seen(75)).toEqual([2, 1, 0]);
        expect(seen(0)).toEqual([2, 1, 0, 0, 1, 2]);
        expect(nearWater(pos, index, 0, 75, 0, out)).toBe(0);
    });

    it('cuts a bed and grows sedge even between neighbouring forks', () => {
        const g = grid(), under: Growth[] = [];
        const brook = streams(g, 10, (x, z) => z === 25 || x === 15 || x === 25, height, [], under)!;
        const surface = bedOf(brook.water.position, brook.water.index);
        expect(surface(20, 25)!).toBeLessThan(99.8);
        expect(under.filter((p) => p.kind === 'sedge' && Math.hypot(p.x - 20, p.z - 25) < 4).length).toBeGreaterThan(0);
    });

    it('bows a reach, shades only wooded water and groups growth along both banks', () => {
        const g = grid(), under: Growth[] = [];
        const bend = (x: number, z: number) => z === 25 && x <= 25 || x === 25 && z > 25;
        const wood = streams(g, 10, bend, height, [], under, () => true)!;
        const open = streams(g, 10, bend, height)!;
        expect(wood.water.shade.length).toBe(wood.water.position.length / 3);
        expect(wood.water.shade.every((v) => Math.abs(v - 1) < .001)).toBe(true);
        expect(open.water.shade.every((v) => v === 0)).toBe(true);
        expect(wood.water.position).toEqual(open.water.position);
        const mid = wood.banks.map(({ bed }) => [(bed[0]![0] + bed[3]![0]) / 2, (bed[0]![1] + bed[3]![1]) / 2] as const);
        expect(mid.filter(([x, z]) => x > 15 && x < 25 && z < 30).length).toBeGreaterThan(1);
        for (const kind of ['pebble', 'sedge']) {
            const own = under.filter((g) => g.kind === kind);
            expect(own.some((a) => own.some((b) => b !== a && Math.hypot(b.x - a.x, b.z - a.z) < 1))).toBe(true);
        }
    });

    it('spreads a mapped right angle over small turns on both phone banks', () => {
        const bend = (x: number, z: number) => z === 25 && x <= 25 || x === 25 && z > 25;
        const { banks } = streams(grid(), 10, bend, height, [], [], undefined, true)!;
        for (let i = 1; i < banks.length; i++) {
            const a = banks[i - 1]!.bed, b = banks[i]!.bed;
            for (const [j, k] of [[0, 1], [3, 2]] as const) {
                const [x, z] = a[k]!;
                expect(b[j]![0]).toBeCloseTo(x);
                expect(b[j]![1]).toBeCloseTo(z);
                const dx = x - a[j]![0], dz = z - a[j]![1];
                const nx = b[k]![0] - x, nz = b[k]![1] - z;
                const cosine = (dx * nx + dz * nz) / (Math.hypot(dx, dz) * Math.hypot(nx, nz));
                expect(cosine).toBeGreaterThan(Math.cos(25 * Math.PI / 180));
            }
        }
    });

    it('keeps the phone channel open through a fork and tapers only the tributary', () => {
        const g = grid(), under: Growth[] = [];
        const phone = streams(g, 10, (x, z) => z === 25 || x === 25 && z < 25, height, [], under, undefined, true)!;
        const water = bedOf(phone.water.position, phone.water.index);
        const cell = { ...g, normals: new Float32Array(363), shore: new Float32Array(242) };
        const cut = groundGrid({ x: 0, z: 0 }, cell, 11, 5, 10, 6, phone);
        const bottom = bedOf(cut.pos, Uint32Array.from(cut.index.subarray(cut.bedStart)));
        for (const [x, z] of [[25, 25], [25, 24.5], [25, 25.5], [25, 23], [23, 25], [27, 25]] as const) {
            const y = water(x, z);
            expect(y).not.toBeNull();
            expect(y!).toBeLessThan(99.8);
            expect(bottom(x, z)).not.toBeNull();
            expect(bottom(x, z)!).toBeLessThan(y!);
        }
        expect(under.some((p) => p.kind === 'sedge' && Math.hypot(p.x - 25, p.z - 25) < 10)).toBe(true);
    });

    it('uses fewer sections and plain banks on the phone without removing the bed or lake shore', () => {
        const g = grid(), under: Growth[] = [];
        const phone = streams(g, 10, wet, height, [], under, undefined, true)!;
        const full = streams(g, 10, wet, height)!;
        expect(phone.cuts.length).toBeLessThan(full.cuts.length);
        expect(under.length).toBeLessThanOrEqual(96);
        const cell = { ...g, normals: new Float32Array(363), shore: new Float32Array(242) };
        cell.shore.set([98, 1]);
        const cut = groundGrid({ x: 0, z: 0 }, cell, 11, 5, 10, 6, phone);
        expect(cut.shore[0]).toBe(98);
        expect(cut.shore[1]).toBe(1);
        expect(cut.shore.subarray(2).every((v) => v === 0)).toBe(true);
        const bottom = bedOf(cut.pos, Uint32Array.from(cut.index.subarray(cut.bedStart)));
        const water = bedOf(phone.water.position, phone.water.index);
        for (const x of [5, 15, 25, 35, 45]) {
            const z = 25 + .95 * Math.sin(x * .15);
            expect(water(x, z)).not.toBeNull();
            expect(bottom(x, z)).not.toBeNull();
            expect(bottom(x, z)!).toBeLessThan(water(x, z)!);
        }
    });

    it('sets the water below the grass and above a walkable bed, with a matching cut through the old ground', () => {
        const g = grid(), under: Growth[] = [];
        const brook = streams(g, 10, wet, height, [], under)!;
        const { water } = brook;
        const cut = groundGrid({ x: 0, z: 0 }, { ...g, normals: new Float32Array(363), shore: new Float32Array(242) }, 11, 5, 10, 6, brook);
        const land = bedOf(cut.pos, Uint32Array.from(cut.index.subarray(0, cut.bedStart)));
        const bottom = bedOf(cut.pos, Uint32Array.from(cut.index.subarray(cut.bedStart)));
        const surface = bedOf(water.position, water.index);
        for (let x = .1; x < 50; x += .39) {
            for (let z = 20.1; z < 30; z += .24) {
                const b = bottom(x, z), l = land(x, z), w = surface(x, z);
                expect(b ?? l).not.toBeNull();
                if (w != null) {
                    expect(l).toBeNull();
                    expect(w).toBeGreaterThan(99.6);
                    expect(w).toBeLessThan(99.8);
                }
            }
        }
        // Even at a pinch there is room to wade between the banks.
        const mid = 25 + .95 * Math.sin(25 * .15);
        expect(bottom(25, mid)!).toBeLessThan(surface(25, mid)!);
        expect(water.across.length).toBe(water.position.length / 3);
        expect(under.length).toBeLessThanOrEqual(200);
        expect(under.length).toBeGreaterThan(0);
        expect(under.every((q) => q.kind === 'sedge' || q.kind === 'pebble')).toBe(true);
        expect(streams(g, 10, () => false, height)).toBeUndefined();
    });

    it('matches width, height and phase across cells and reverses the current on the opposite grade', () => {
        const edge = (left: number) => {
            const { water: s } = streams(grid(left), 10, wet, height)!;
            const at = new Set<string>();
            for (let i = 0; i < s.phase.length; i++) if (s.position[i * 3] === 50) {
                at.add([s.position[i * 3 + 1], s.position[i * 3 + 2], s.phase[i]].map((v) => v!.toFixed(3)).join(','));
            }
            return [...at].sort();
        };
        expect(edge(0)).toEqual(edge(50));
        expect(edge(0).length).toBeGreaterThan(1);
        const { water } = streams(grid(), 10, wet, (x) => x)!;
        expect(Math.min(...water.phase)).toBeCloseTo(4);
        const lake = waterQuads(0, 0, new Float32Array([101]), 1, 10, water);
        expect(lake.position.length).toBe(12 + water.position.length);
        expect(lake.index[6]).toBe(4);
    });

    it('keeps brook normals level across a change of slope at the cell border and leaves lakes alone', () => {
        const border = (x: number) => {
            const g = grid(x);
            for (let i = 0; i < g.heights.length; i++) g.heights[i] = 100 + .02 * Math.abs(x + i % 11 * 5 - 50);
            const { water } = streams(g, 10, wet, height)!;
            const q = waterQuads(x, 0, new Float32Array([101]), 1, 10, water);
            const geo = new BufferGeometry();
            geo.setAttribute('position', new BufferAttribute(q.position, 3));
            geo.setIndex(new BufferAttribute(q.index, 1));
            geo.computeVertexNormals();
            const n = geo.getAttribute('normal');
            const lake = n.array.slice(0, 12);
            levelBrookNormals(geo, water);
            expect(n.array.slice(0, 12)).toEqual(lake);
            const edge = new Set<string>();
            for (let i = 4; i < n.count; i++) if (q.position[i * 3] === 50) {
                edge.add([n.getX(i), n.getY(i), n.getZ(i)].join(','));
            }
            return [...edge];
        };
        expect(border(0)).toEqual(['0,1,0']);
        expect(border(50)).toEqual(['0,1,0']);
    });

    it('uses the neighbouring far map for a crossing, without inventing water beyond a missing block', () => {
        const block = (bx: number) => ({
            b: { bx, by: -1, size: 50, n: 2, heights: new Float32Array(4), cells: 1, subs: 1,
                forest: new Uint8Array(1), buildings: [], png: new Uint8Array() },
            classes: new Uint8Array(25).fill(CLASS.water, 10, 15),
        });
        const a = block(0), b = block(1), blocks = new Map([['0_-1', a], ['1_-1', b]]);
        expect(brookMap(a.b, a.classes).wet(55, 25)).toBe(false);
        for (const m of [a, b]) {
            const map = brookMap(m.b, m.classes, blocks);
            const { water } = streams(grid(m.b.bx * 50), 10, map.wet, map.height)!;
            const y = bedOf(water.position, water.index)(50, 25.4);
            expect(y).toBeGreaterThan(99.6);
            expect(y).toBeLessThan(99.8);
        }
    });

    it('ends in a culvert short of the road, without cutting the carriageway', () => {
        const g = grid();
        for (const r of asDrawn([
            { k: 'primary', l: 2, w: 7, p: [] },
            { k: 'unclassified', l: 2, w: 6.5, p: [] },
            { k: 'unclassified', l: 2, w: 6.5, g: 1, p: [] },
        ])) {
            const b = streams(g, 10, (x, z) => wet(x, z) && x < 30, height, [{ pts: [[35, 0], [35, 50]], w: r.w }])!;
            const edge = 35 - r.w / 2;
            expect(b.culverts).toBe(1);
            expect(b.cuts.flat().every(([x]) => x < edge - shoulderOf(r))).toBe(true);
            expect(b.details.pos.every((v, i) => i % 3 !== 0 || v < edge - POST.out)).toBe(true);
        }
        expect(streams(g, 10, wet, height, [{ pts: [[0, 35], [50, 35]], w: 4 }])!.culverts).toBe(0);
    });
});
