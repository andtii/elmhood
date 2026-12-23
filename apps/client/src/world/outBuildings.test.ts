import { describe, expect, it } from 'vitest';
import { FacadeStyle, SILO, facadeStyle, floorsUp, isRound, outBuildings, type GenBuilding, type GenTile, type XZ } from '@elmhood/town-kit';

const rect = (id: string, kind: string, x: number, z: number, len: number, wid: number, more: Partial<GenBuilding> = {}): GenBuilding => ({
    id, kind, footprint: [[x, z], [x + len, z], [x + len, z + wid], [x, z + wid]], base: 10, ground: 10, height: 2.6, levels: 1, roof: { shape: 'flat', height: 0 },
    heightSource: 'default', rect: 1, obb: { cx: x + len / 2, cz: z + wid / 2, angle: 0, len, wid }, area: len * wid, ...more,
});
const circle = (r: number, n: number): XZ[] => Array.from({ length: n }, (_, k) => [r * Math.cos((2 * Math.PI * k) / n), r * Math.sin((2 * Math.PI * k) / n)]);
const none = () => false, put = (list: GenBuilding[], village = true, areas: GenTile['areas'] = [], keep: (id: string) => boolean = none) => outBuildings(list, areas, keep, village);
const red = (c?: string) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(c!.slice(i, i + 2), 16)) as [number, number, number]; return r > 2 * g && r > 2 * b; };

describe('outbuildings put right as a tile loads', () => {
    it('leaves out a garage that lies in others, and keeps one built onto another', () => {
        const a = rect('a', 'garage', 0, 0, 6, 6), b = rect('b', 'shed', 6, 0, 4, 6), twice = rect('c', 'garage', 3, 0.2, 5, 5.6), onto = rect('d', 'garage', 9, 0, 6, 5);
        expect(put([a, b, twice, onto]).map((o) => o.id)).toEqual(['a', 'b', 'd']);
        expect(put([a, b, twice], true, [], (id) => id === 'c')).toHaveLength(3);
        // of two that are the same one stays
        expect(put([a, { ...a, id: 'e' }])).toHaveLength(1);
    });
    it('makes a round building a silo without windows or a door', () => {
        const ring = circle(4.7, 19), b = { ...rect('w', 'yes', 0, 0, 9.4, 9.4), footprint: ring, area: 69 };
        expect(isRound(ring)).toBe(true);
        expect(isRound(rect('x', 'yes', 0, 0, 9, 9).footprint)).toBe(false);
        const [s] = put([b], false);
        expect(s!.kind).toBe(SILO);
        expect(facadeStyle(s!)).toBe(FacadeStyle.None);
        // one that is something said (a church's tower, a school) is as it is
        expect(put([{ ...b, kind: 'school' }])[0]!.kind).toBe('school');
    });
    it('paints the villages\' big outbuildings as barns, and no others', () => {
        const barn = rect('lm1', 'garages', 0, 0, 24, 15), [b] = put([barn]);
        expect(b!.kind).toBe('barn');
        expect(red(b!.colour)).toBe(true);
        expect(b!.roof.shape).toBe('gabled');
        expect(b!.height).toBeGreaterThan(3);
        // one the laser has measured keeps its height and its roof, a flat one too
        for (const roof of [{ shape: 'flat', height: 0 }, { shape: 'gabled', height: 2.5, ridge: 1.2 }] as GenBuilding['roof'][]) {
            const [m] = put([{ ...barn, heightSource: 'laser', height: 2.8, roof }]);
            expect([m!.kind, m!.height, m!.roof]).toEqual(['barn', 2.8, roof]);
        }
        const works = [{ id: 'i', kind: 'industrial', ring: [[-50, -50], [50, -50], [50, 50], [-50, 50]] as XZ[] }];
        for (const same of [put([barn], false), put([barn], true, works), put([barn], true, [], () => true), put([rect('r', 'garages', 0, 0, 32, 7)]), put([rect('s', 'garages', 0, 0, 12, 10)]), put([{ ...barn, colour: '#eeeeee' }])]) expect(same[0]!.kind).toBe('garages');
        // not one like the other
        expect(new Set(Array.from({ length: 20 }, (_, k) => { const [o] = put([{ ...barn, id: `lm${k}` }]); return `${o!.colour} ${o!.roofColour}`; })).size).toBeGreaterThan(2);
    });
    it('lets the walls down to the ground as it is drawn', () => {
        const terrain = { step: 10, n: 4, origin: [-10, -10] as XZ, heights: Array.from({ length: 16 }, (_, k) => 10 - (k % 4) * 1) }, b = rect('a', 'shed', 0, 0, 9, 5, { base: 9.05, ground: 9 });
        const [d] = floorsUp([b], terrain, none);
        expect(d!.ground).toBeCloseTo(8.1, 2);
        expect(d!.base).toBe(9.05);
        expect(floorsUp([b], terrain, () => true)[0]!.ground).toBe(9);
    });
});
