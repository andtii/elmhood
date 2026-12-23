// How a flat roof's felt lies on its outline (town-kit's roof-felt.ts).
import { describe, expect, it } from 'vitest';
import { Color } from 'three';
import { FacadeStyle, MeshBuilder } from '@elmhood/town-kit';
import { addFlatRoof } from '../../../../packages/town-kit/src/massing.ts';
import { feltOn } from '../../../../packages/town-kit/src/roof-felt.ts';

const GREY = new Color('#4a4a4a'), turned = (pts: [number, number][], a: number) => pts.map(([x, z]) => [9000 + x * Math.cos(a) - z * Math.sin(a), z * Math.cos(a) + x * Math.sin(a) - 700] as [number, number]);
const L: [number, number][] = [[0, 0], [30, 0], [30, 8], [12, 8], [12, 15], [0, 15]];

describe('roofing felt', () => {
    it('lies along the longest wall, in metres, however the house is turned', () => {
        for (const a of [0, 0.4, 2, -1.3]) {
            const ring = turned(L, a), at = feltOn(ring, GREY)!, uv = ring.map(([x, z]) => at(x, z));
            uv.forEach(([u, v], i) => { expect(u).toBeCloseTo(L[i]![0], 6); expect(v).toBeCloseTo(L[i]![1], 6); expect(uv[i]![4]).toBe(FacadeStyle.Felt); });
        }
    });
    it('is on every corner of the roof drawn, and adds no triangle', () => {
        const m = new MeshBuilder();
        addFlatRoof(m, L, [], 5, GREY);
        expect(m.pos.length).toBe(4 * 9);
        for (let v = 0; v < m.pos.length / 3; v++) { expect(m.fb[v * 4]).toBe(FacadeStyle.Felt); expect(m.fa[v * 4]).toBeCloseTo(m.pos[v * 3]!, 6); expect(m.fa[v * 4 + 1]).toBeCloseTo(m.pos[v * 3 + 2]!, 6); }
    });
    it('is not on a canopy, nor on copper or a painted deck', () => {
        expect(feltOn([[0, 0], [4, 0], [4, 3], [0, 3]], GREY)).toBeNull();
        for (const c of ['#3f6b52', '#a4412f']) expect(feltOn(L, new Color(c))).toBeNull();
    });
});
