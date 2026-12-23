// The gardens are made in the tile worker with their plan (tileWork.ts): the page only puts the
// meshes together (drawGardens), as it does the ground and the buildings.
import { describe, expect, it, vi } from 'vitest';
import { covered } from './models.ts';
import { gardenGeo } from './gardenGeo.ts';
import { planGardens } from './plan.ts';
import { sampleGrid } from '../terrain.ts';
import { LAWN_EACH, LAWN_PATCH } from '../nature/lawnPlan.ts';
import { segDist } from '../../../../../packages/protocol/src/segment.ts';
import { environment } from '../../sky/environment.ts';
import { dayOfYear } from '../../sky/season.ts';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Mesh } from 'three';
import { refineBuildings, type GenTile } from '@elmhood/town-kit';
import { workTile, buffersOfWork } from '../tileWork.ts';
import { Geo } from '../nature/geo.ts';
import { fitSeen } from '../asSeen.ts';
import { THROWS } from '../nearShadows.ts';
import { buildGardens, drawGardens } from './gardens.ts';

// (the page's materials draw their textures on a canvas: not here. The worker's part needs none.)
vi.mock('../nature/trees.ts', () => ({ buildBushes: () => null }));   // (the bushes: nature/bush.test.ts)
vi.mock('../nature/materials.ts', async () => { const { MeshBasicMaterial } = await import('three'); return { propMaterial: () => new MeshBasicMaterial(), barsShadow: () => new MeshBasicMaterial() }; });
vi.mock('../nature/barriers.ts', async () => { const { MeshBasicMaterial } = await import('three'); return { hedgeMat: new MeshBasicMaterial() }; });

/** A tile with its houses as they are loaded (tileIndex.ts): what stands round their gardens is said there. */
const tile = (id: string) => { const t = JSON.parse(readFileSync(resolve(process.cwd(), `../../town/tiles/${id}/tile.gen.json`), 'utf8')) as GenTile; return { ...t, buildings: refineBuildings(t.buildings) }; };
const counts = (o: { object: { children: { children: unknown[] }[] } }) => (o.object.children[0]!.children as Mesh[]).map((m) => [m.name, m.geometry.attributes.position!.count]);

describe('the gardens', () => {
    const t = tile('+1_+0');
    const work = workTile({ tile: t, hand: [], shops: [], gardens: true, day: dayOfYear(environment.date) });   // (the day the page has, as tileJob gives it)

    it('come from the worker ready to draw, their buffers handed over with the rest', () => {
        expect(work.gardens.length).toBeGreaterThan(10);
        expect(work.garden?.things).toBeTruthy();
        const handed = new Set(buffersOfWork(work));
        for (const a of Object.values(work.garden!.things!.attributes)) expect(handed.has(a.array.buffer as ArrayBuffer)).toBe(true);
        expect(handed.has(work.garden!.collider!.vertices.buffer as ArrayBuffer)).toBe(true);
    });
    it('are drawn on the page without making any of their geometry there, the same as made there', () => {
        const here = buildGardens(t, work.gardens)!;
        const spy = vi.spyOn(Geo.prototype, 'append');
        const drawn = drawGardens(t, work.garden)!;
        expect(spy).not.toHaveBeenCalled();
        spy.mockRestore();
        expect(counts(drawn)).toEqual(counts(here));
        expect(drawn.collider!.indices.length).toBe(here.collider!.indices.length);
        expect(drawGardens(t, null)).toBeNull();
        here.dispose(); drawn.dispose();
    });
});

it('no lawn grows up through a deck, a shed or another thing that covers its ground', () => {
    let checked = 0, was = 0;
    const into: string[] = [];
    for (const id of ['+2_+1', '-4_-2', '+3_+0']) {
        const { lawn, gardens } = workTile({ tile: tile(id), hand: [], shops: [], gardens: true }), ground = covered(gardens);
        was += ground.length;
        for (let i = 0; i < lawn.length; i += LAWN_EACH) for (const { a, b, w } of ground) if (Math.hypot(lawn[i]! - a[0], lawn[i + 1]! - a[1]) < 8) { checked++; if (segDist(lawn[i]!, lawn[i + 1]!, a, b) < w / 2 + LAWN_PATCH * lawn[i + 3]! * 0.6) into.push(`${id} ${a}`); }
    }
    expect(into).toEqual([]);
    expect(was).toBeGreaterThan(100);
    expect(checked).toBeGreaterThan(500);
}, 60_000);

it('a flower bed follows the ground on a slope', () => {
    const t = tile('-5_-4'), [bed] = planGardens(t).flatMap((g) => g.things).filter((x) => x.kind === 'flowers').sort((a, b) => steep(b) - steep(a)), grid = t.terrain[0]!;
    function steep(x: { x: number; z: number }) { return Math.max(...[[1, 0], [0, 1], [-1, 0], [0, -1]].map(([a, b]) => Math.abs(sampleGrid(grid, x.x + a!, x.z + b!) - sampleGrid(grid, x.x, x.z)))); }
    expect(steep(bed!)).toBeGreaterThan(0.2);
    const { at, things } = gardenGeo(t, [{ id: 'one', plot: [], fences: [], strips: [], things: [bed!] }], 20)!, p = things!.attributes.position!.array;
    for (let i = 0; i < p.length; i += 3) {
        const over = p[i + 1]! - sampleGrid(grid, p[i]! + at[0], p[i + 2]! + at[1]);
        expect(over).toBeGreaterThan(-0.2); expect(over).toBeLessThan(0.2);   // (its stones' feet in the ground, its cut stalks over it)
    }
});

describe('the thujas', () => {
    const t = tile('+1_-3'), made = workTile({ tile: t, hand: [], shops: [], gardens: true }).garden!;
    const { at, size, from } = made.bushes, every = made.hedges!.index!.slice(), place = made.hedges!.attributes.position!.array.slice();
    const sizes = (k: number) => [from[k * 2 + 1]! - from[k * 2]!, from[k * 2 + 2]! - from[k * 2 + 1]!] as const;

    it('are drawn in full near the camera and of a quarter of the triangles far off, the hedges always, no shadow thrown beyond where shadows are drawn', () => {
        expect(at.length / 2).toBeGreaterThan(3);
        const made = workTile({ tile: t, hand: [], shops: [], gardens: true }).garden!, drawn = drawGardens(t, made)!;
        const mesh = (drawn.object.children[0]!.children as Mesh[]).find((m) => m.name === 'garden hedges')!, index = mesh.geometry.index!, range = mesh.geometry.drawRange;
        for (const [x, z] of [[at[0]!, at[1]!], [t.bounds.minX, t.bounds.minZ], [t.bounds.maxX + 100, t.bounds.maxZ]] as const) {
            index.array = new Uint16Array(0);   // (let go of since)
            fitSeen({ x, z }, true);
            const want = new Map<string, number>(), key = (i: ArrayLike<number>, o: number) => `${i[o]} ${i[o + 1]} ${i[o + 2]}`;
            const put = (a: number, b: number) => { for (let i = a; i < b; i += 3) want.set(key(every, i), (want.get(key(every, i)) ?? 0) + 1); };
            let throwing = from[0]!;
            put(0, from[0]!);
            for (let k = 0; k < at.length / 2; k++) {
                const d = Math.hypot(at[k * 2]! - x, at[k * 2 + 1]! - z), far = d < Math.max(60, 45 * size[k]!) ? 0 : 1;
                put(from[k * 2 + far]!, from[k * 2 + far + 1]!);
                if (!far || d < THROWS) throwing += sizes(k)[far];
            }
            for (let i = 0; i < range.count; i += 3) { const q = key(index.array, i); expect(want.get(q)).toBeGreaterThan(0); want.set(q, want.get(q)! - 1); }
            expect([...want.values()].every((n) => n === 0)).toBe(true);
            const all = range.count;
            (mesh.onBeforeShadow as () => void)();
            expect(range.count).toBe(throwing);
            (mesh.onAfterShadow as () => void)();
            expect(range.count).toBe(all);
        }
        drawn.dispose();
    });
    it('are as large from far off as near', () => {
        for (let k = 0; k < at.length / 2; k++) {
            const [full, far] = sizes(k).map((n, i) => {
                const lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], a = from[k * 2 + i]!;
                let holds = 0;
                const p = (j: number) => [0, 1, 2].map((c) => place[every[j]! * 3 + c]!);
                for (let j = a; j < a + n; j += 3) {
                    const [u, v, w] = [p(j), p(j + 1), p(j + 2)] as [number[], number[], number[]];
                    for (const q of [u, v, w]) q.forEach((x, c) => { lo[c] = Math.min(lo[c]!, x); hi[c] = Math.max(hi[c]!, x); });
                    const y = u[1]! + v[1]! + w[1]!;
                    holds += (y / 3) * ((v[2]! - u[2]!) * (w[0]! - u[0]!) - (v[0]! - u[0]!) * (w[2]! - u[2]!)) / 2;
                }
                return { n, holds, wide: hi.map((x, c) => x - lo[c]!) };
            }) as [{ n: number; holds: number; wide: number[] }, { n: number; holds: number; wide: number[] }];
            expect(far.n).toBeLessThan(0.65 * full.n);
            expect(far.holds / full.holds).toBeGreaterThan(0.85);
            expect(far.holds / full.holds).toBeLessThan(1.15);
            far.wide.forEach((w, c) => expect(Math.abs(w - full.wide[c]!)).toBeLessThan(0.2 * full.wide[c]! + 0.02));
        }
    });
});

describe('the cars in the drives', () => {
    it('stay while the tile is drawn anew (the graphics card back) and go with the last drawing', async () => {
        const { gardenCars } = await import('../../parking/parked.ts');
        const id = ['+1_+0', '+2_+0', '+2_+1', '+1_-1', '+3_+0'].find((x) => (workTile({ tile: tile(x), hand: [], shops: [], gardens: true }).garden?.cars.length ?? 0) > 0)!;
        const t = tile(id), job = () => workTile({ tile: t, hand: [], shops: [], gardens: true }).garden;
        const old = drawGardens(t, job())!;
        expect(gardenCars.get(id)?.length).toBeGreaterThan(0);
        const fresh = drawGardens(t, job())!;   // the new drawing first, then the old one let go
        old.dispose();
        expect(gardenCars.get(id)?.length).toBeGreaterThan(0);
        fresh.dispose();
        expect(gardenCars.has(id)).toBe(false);
    });
});
