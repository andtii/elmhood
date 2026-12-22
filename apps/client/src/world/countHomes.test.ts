// How many homes a row has by what the map has round it (tools/scripts/countHomes.ts), held against the rows whose homes are known.
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { applyLooks, buildingFacade, FacadeStyle, refineBuildings, splitRows, type GenBuilding } from '@elmhood/town-kit';
import { HOMES_COUNTED, ROW_SHEDS } from '../../../../packages/town-kit/src/homes-counted.ts';
import { byAddress, bySheds, countHomes, countTown, rowOf } from '../../../../tools/scripts/countHomes.ts';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';

const ROOT = resolve(process.cwd(), '../..'), { known, list, counted, sheds: rowSheds } = countTown(ROOT);

/** A box `len` by `wid` along x, its corner at (x, z). */
const box = (id: string, x: number, z: number, len: number, wid: number, more: Partial<GenBuilding> = {}) => ({
    id, kind: 'yes', footprint: [[x, z], [x + len, z], [x + len, z + wid], [x, z + wid]], area: len * wid, levels: 1, height: 3, heightSource: 'laser',
    obb: { cx: x + len / 2, cz: z + wid / 2, angle: 0, len, wid }, ...more,
}) as unknown as GenBuilding;
const sheds = (at: number[], z = -6) => at.map((x, i) => box(`s${i}`, x - 1.5, z, 3, 4, { kind: 'shed' }));

describe('homes in a row, counted by the map', () => {
    it('is never wrong of a row whose homes its steps show, and tells of some of them', () => {
        const told = known.map((k) => ({ id: k.row.b.id, n: k.n, counted: countHomes([k.row], known.filter((o) => o !== k), list).get(k.row.b.id) }));
        expect(told.filter((k) => k.counted !== undefined && k.counted !== k.n)).toEqual([]);
        expect(told.filter((k) => k.counted === k.n).length).toBeGreaterThanOrEqual(7);
    });

    it('is never wrong of a row somebody has seen', () => {
        for (const [tile, id, n] of [['+0_-3', 'w1408923586', 5], ['+1_-3', 'w1409241338', 5], ['+1_-3', 'w1409242437', 6], ['+1_-4', 'w1409241344', 6]] as const) {
            expect(loadedTile(ROOT, tile)!.t.buildings.filter((b) => b.row === id), id).toHaveLength(n);
            const b = list.find((o) => o.id === id)!, counted = countHomes([rowOf(b)], known.filter((k) => k.row.b.id !== id), list).get(id);
            expect(counted ?? n, id).toBe(n);
        }
    });

    it('has written down what it counts now (else run: node --experimental-transform-types tools/scripts/countHomes.ts)', () => {
        expect(HOMES_COUNTED).toEqual(Object.fromEntries(counted));
        expect(ROW_SHEDS).toEqual(Object.fromEntries(rowSheds));
    });

    it('goes by the sheds only where they come evenly, one a home', () => {
        const row = rowOf(box('r', 0, 0, 36, 10));
        expect(bySheds(row, sheds([31, 13, 22, 4]))!.map((s) => s.obb.cx)).toEqual([4, 13, 22, 31]);
        expect(bySheds(row, sheds([4, 13, 22]))).toBeNull();        // (one home has none)
        expect(bySheds(row, sheds([4, 9, 22, 31]))).toBeNull();
        expect(bySheds(row, sheds([4, 31]))).toBeNull();
        expect(bySheds(row, [...sheds([4, 13, 22, 31]), ...sheds([6, 18, 30], 12)])).toBeNull();   // (the two sides say different things)
    });

    it('takes numbers in an address for homes, letters for the stairs of flats', () => {
        const by = (address: string, len = 23) => byAddress(rowOf(box('r', 0, 0, len, 12, { address })));
        expect(by('Stenhuggarevägen 17,15,13')).toBe(3);
        expect(by('Göingegatan 9A,9B')).toBeNull();
        expect(by('Eriksgatan 12,14', 60)).toBeNull();   // (30 m wide homes)
        expect(by('Eriksgatan 30')).toBeNull();
    });

    it('gives the sheds of a row one look, its own, unless looks.ts says otherwise', () => {
        const row = Object.values(ROW_SHEDS)[0]!, ids = Object.keys(ROW_SHEDS).filter((id) => ROW_SHEDS[id] === row), made = (looks = {}) => refineBuildings(splitRows(applyLooks(list.filter((b) => b.id === row || ids.includes(b.id)), looks)));
        const all = made(), of = all.find((b) => b.id === row)!, look = (b: GenBuilding) => { const f = buildingFacade(b)!; return [b.colour, b.roofColour, f.style, f.seed]; }, theirs = all.filter((b) => ids.includes(b.id));
        expect(theirs).toHaveLength(ids.length);
        for (const s of theirs) { expect(look(s)).toEqual(look(theirs[0]!)); expect(s.roofColour).toBe(of.roofColour); expect(buildingFacade(s)!.style).toBe(FacadeStyle.Shed); }
        expect(made({ [ids[1]!]: { wall: '#123456', plain: true } }).filter((b) => ids.includes(b.id)).map((b) => b.colour === '#123456')).toEqual(ids.map((_, i) => i === 1));
    });

    it('cuts such a row into its homes, unless looks.ts says otherwise', () => {
        const b = list.find((o) => o.id === 'w509679758')!, whole = Math.round(b.area), homes = splitRows([b]);
        expect(homes.map((h) => h.id)).toEqual(['w509679758', 'w509679758~2', 'w509679758~3']);
        expect(Math.round(homes.reduce((s, h) => s + h.area, 0))).toBe(whole);
        expect(splitRows(applyLooks([b], { [b.id]: { homes: 1 } }))).toHaveLength(1);
        expect(splitRows(applyLooks([b], { [b.id]: { homes: 2 } }))).toHaveLength(2);
        expect(splitRows([b], () => true)).toEqual([b]);
    });
});
