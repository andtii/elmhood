// The gardens are made in the tile worker with their plan (tileWork.ts): the page only puts the
// meshes together (drawGardens), as it does the ground and the buildings.
import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import type { Mesh } from 'three';
import { refineBuildings, type GenTile } from '@elmhood/town-kit';
import { workTile, buffersOfWork } from '../tileWork.ts';
import { Geo } from '../nature/geo.ts';
import { buildGardens, drawGardens } from './gardens.ts';

// (the page's materials draw their textures on a canvas: not here. The worker's part needs none.)
vi.mock('../nature/materials.ts', async () => { const { MeshBasicMaterial } = await import('three'); return { propMaterial: () => new MeshBasicMaterial(), barsShadow: () => new MeshBasicMaterial() }; });
vi.mock('../nature/barriers.ts', async () => { const { MeshBasicMaterial } = await import('three'); return { hedgeMat: new MeshBasicMaterial() }; });

/** A tile with its houses as they are loaded (tileIndex.ts): what stands round their gardens is said there. */
const tile = (id: string) => { const t = JSON.parse(readFileSync(resolve(process.cwd(), `../../town/tiles/${id}/tile.gen.json`), 'utf8')) as GenTile; return { ...t, buildings: refineBuildings(t.buildings) }; };
const counts = (o: { object: { children: { children: unknown[] }[] } }) => (o.object.children[0]!.children as Mesh[]).map((m) => [m.name, m.geometry.attributes.position!.count]);

describe('the gardens', () => {
    const t = tile('+1_+0');
    const work = workTile({ tile: t, hand: [], shops: [], gardens: true });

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
