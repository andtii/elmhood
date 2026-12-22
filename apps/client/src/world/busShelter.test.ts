// The bus shelter (town-kit's parts/bus-shelter.ts): the streets' and those a tile stands up by hand are one part.
import { describe, expect, it } from 'vitest';
import { MeshBuilder, busShelter, shelterSolid } from '@elmhood/town-kit';
import { THING_SOLID, thingModels } from './props/streetThings.ts';

const made = (l?: number, w?: number, y = 0) => {
    const m = new MeshBuilder(), solid = new MeshBuilder(), glass = new MeshBuilder();
    busShelter({ m, solid, y: () => y, month: 6 }, glass, 0, 0, 0, l, w);
    return { m: m.trimesh().vertices, solid: solid.trimesh().vertices, glass: glass.trimesh().vertices };
};
const reach = (v: ArrayLike<number>, k: number) => { let lo = Infinity, hi = -Infinity; for (let i = k; i < v.length; i += 3) { lo = Math.min(lo, v[i]!); hi = Math.max(hi, v[i]!); } return [lo, hi].map((n) => Math.round(n * 100) / 100); };

describe('a bus shelter', () => {
    it('in the streets is 3.2 by 1.4 m, with its panes apart from the rest', () => {
        const { shelter, shelterPanes } = thingModels(), p = shelter!.attributes.position!.array;
        expect([reach(p, 0), reach(p, 1), reach(p, 2)]).toEqual([[-1.6, 1.6], [-0.3, 2.42], [-0.7, 0.7]]);
        expect(shelterPanes!.attributes.position!.count).toBeGreaterThan(0);
        expect(THING_SOLID.shelter).toEqual(shelterSolid(3.2, 1.4));
    });
    it('is as long and deep as it is asked for, on the ground there, and one walks in at its front', () => {
        const s = made(4.6, 1.7, 100);
        expect([reach(s.m, 0), reach(s.m, 1), reach(s.m, 2)]).toEqual([[-2.3, 2.3], [99.7, 102.42], [-0.85, 0.85]]);
        // nothing solid in the front's middle
        for (const [u, v, hu, hv] of shelterSolid(4.6, 1.7)) expect(v + hv < 0.3 || Math.abs(u) - hu > 2, `${u}, ${v}`).toBe(true);
        expect(reach(s.glass, 0)[1]).toBeLessThan(2.3);
    });
});
