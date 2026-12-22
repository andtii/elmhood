// One outline that is several homes (town-kit's split-rows.ts): which are cut, that the homes together
// have the outline's own ground, and that a line in looks.ts settles what the outline doesn't show.
import { describe, expect, it, vi } from 'vitest';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { applyLooks, isHouse, refineBuildings, roofParts, splitRows, type GenBuilding, type GenTile, type XZ } from '@elmhood/town-kit';
import { inRing, lineDist } from '@elmhood/protocol';

vi.setConfig({ testTimeout: 30_000 }); // every building there is
const TILES = resolve(process.cwd(), '../../town/tiles');
const tile = (id: string) => JSON.parse(readFileSync(`${TILES}/${id}/tile.gen.json`, 'utf8')) as GenTile;
const one = (id: string, b: string) => tile(id).buildings.find((o) => o.id === b)!;
const ringArea = (r: XZ[]) => Math.abs(r.reduce((s, [x, z], i) => { const [p, q] = r[(i + 1) % r.length]!; return s + x * q - p * z; }, 0)) / 2;
const edge = (r: XZ[], x: number, z: number) => lineDist([...r, r[0]!], x, z);

/** The homes have all of the outline and nothing else, and no two the same ground. */
function sameGround(b: GenBuilding, homes: GenBuilding[]) {
    const box = [b.footprint.map((p) => p[0]), b.footprint.map((p) => p[1])].flatMap((v) => [Math.min(...v) - 1, Math.max(...v) + 1]);
    for (let x = box[0]!; x < box[1]!; x += 0.7) for (let z = box[2]!; z < box[3]!; z += 0.7) {
        if (edge(b.footprint, x, z) < 0.02 || homes.some((h) => edge(h.footprint, x, z) < 0.02)) continue;
        expect(homes.filter((h) => inRing(h.footprint, x, z)).length, `${b.id} at ${x}, ${z}`).toBe(inRing(b.footprint, x, z) ? 1 : 0);
    }
    // a point up to 1 cm off a wall is no corner of a home: that much ground may differ along a row
    expect(Math.abs(homes.reduce((s, h) => s + ringArea(h.footprint), 0) - ringArea(b.footprint))).toBeLessThan(0.2);
    // and the outer walls are the outline's own: no corner of a home lies off it but where two homes meet in it
    for (const h of homes) for (const [x, z] of h.footprint) expect(edge(b.footprint, x, z), b.id).toBeLessThan(0.01);
}

const cut = readdirSync(TILES).flatMap((id) => {
    const t = tile(id), hand = (b: string) => existsSync(`${TILES}/${id}/buildings/${b}/building.tsx`);
    return t.buildings.flatMap((b) => { const homes = splitRows([b], hand); return homes.length > 1 ? [{ id, b, homes }] : []; });
});

describe('an outline that is a row of homes', () => {
    it('is cut where its steps come evenly', () => {
        expect(splitRows([one('+1_-4', 'w1409241344')])).toHaveLength(6);
        expect(splitRows([one('+1_-3', 'w1409241338')])).toHaveLength(6);
        expect(splitRows([one('+3_-1', 'w475102359')])).toHaveLength(5);   // each a step past the last
        expect(splitRows([one('-4_+2', 'w1425227390')])).toHaveLength(6);
    });

    it('is left whole where they don\'t: few steps, a bend, a villa with wings', () => {
        for (const [id, b] of [['+3_-1', 'w475102358'], ['-4_+2', 'w1425226962'], ['-6_-2', 'w1156921590'], ['+1_+3', 'w1424948384']] as const) expect(splitRows([one(id, b)]), b).toEqual([one(id, b)]);
    });

    it('leaves the homes together with the outline\'s own ground, in every tile', () => {
        expect(cut.length).toBeGreaterThan(20);
        for (const { b, homes } of cut) sameGround(b, homes);
    });

    it('names the homes the same every time: the first by the outline\'s id, the others after it along the row', () => {
        const b = one('+1_-4', 'w1409241344'), homes = splitRows([b]);
        expect(homes.map((h) => h.id)).toEqual(['w1409241344', 'w1409241344~2', 'w1409241344~3', 'w1409241344~4', 'w1409241344~5', 'w1409241344~6']);
        expect(splitRows([b])).toEqual(homes);
        const gaps = homes.slice(1).map((h, i) => Math.hypot(h.obb.cx - homes[i]!.obb.cx, h.obb.cz - homes[i]!.obb.cz));
        for (const g of gaps) { expect(g).toBeGreaterThan(9); expect(g).toBeLessThan(16); }
    });

    it('never cuts a hand-made house or one with a place in it, whatever looks.ts says', () => {
        const b = { ...one('+1_-4', 'w1409241344'), homes: 6 };
        expect(splitRows([b], (id) => id === b.id)).toEqual([b]);
    });
});

describe('the homes in a row', () => {
    it('are houses with one roof line and one look', () => {
        for (const { b, homes } of cut) {
            const done = refineBuildings(homes);
            for (const h of done) { expect(isHouse(h), h.id).toBe(true); expect(h.row).toBe(b.id); expect(h.kind).toBe('terrace'); }
            const tops = done.map((h) => { const r = roofParts(h); return Math.round((h.base + h.height + (r?.[0]?.h ?? 0)) * 100) / 100; });
            expect(new Set(tops).size, `${b.id}: ${tops}`).toBe(1);
        }
    });

    it('nobody has measured are as high as the measured row beside them, else as their type is', () => {
        const b = one('+3_-1', 'w475102359'), by = one('+3_-1', 'w475102360'), far = { ...by, obb: { ...by.obb, cx: by.obb.cx + 500 } };
        expect(b.heightSource).toBe('default');
        for (const h of refineBuildings(splitRows([b, by])).slice(0, 5)) expect([h.height, h.roof.height]).toEqual([by.height, by.roof.height]);
        expect(splitRows([b, far])[0]!.heightSource).toBe('default');
    });

    it('keep what was measured of the whole', () => {
        const b = one('-4_+2', 'w1425227178');
        for (const h of splitRows([b])) expect([h.base, h.height, h.roof, h.heightSource]).toEqual([b.base, b.height, b.roof, 'laser']);
    });
});

describe('a line in looks.ts', () => {
    const said = (id: string, b: string, homes: number) => splitRows(applyLooks([one(id, b)], { [b]: { homes } }));

    it('says how many homes an outline is: a plain box, a semi-detached house, a row counted wrong', () => {
        for (const [id, b, n] of [['+0_-3', 'w1408923586', 5], ['+5_+1', 'w1098995693', 2], ['+3_-1', 'w475102358', 7], ['-4_+2', 'w1425226962', 13], ['+1_-4', 'w1409241344', 5]] as const) {
            const homes = said(id, b, n);
            expect(homes, b).toHaveLength(n);
            sameGround(one(id, b), homes);
        }
    });

    it('says that a row is one house after all', () => {
        const [b, ...more] = said('+1_-4', 'w1409241344', 1);
        expect(more).toHaveLength(0);
        expect(b!.footprint).toEqual(one('+1_-4', 'w1409241344').footprint);
    });

    it('leaves each home one front wall where the outline has points along it', () => {
        const longest = (f: readonly (readonly [number, number])[]) => Math.max(...f.map(([x, z], i) => Math.hypot(f[(i + 1) % f.length]![0] - x, f[(i + 1) % f.length]![1] - z)));
        // the row is some 13 m a home, with points in its wall every 3 to 6 m
        expect(Math.min(...said('+1_-3', 'w1409241338', 5).map((h) => longest(h.footprint)))).toBeGreaterThan(12);
    });

    it('says what each home has of its own, from the left as seen from the street', () => {
        const doors = ['#111111', '#222222', '#333333', '#444444', '#555555', '#666666'], each = doors.map((door, i) => (i === 3 ? { door, wall: '#ffffff' } : { door }));
        const row = (front: number) => splitRows(applyLooks([one('+1_-4', 'w1409241344')], { w1409241344: { homes: 6, wall: '#b06a48', front, each } })), east = row(103), west = row(283);
        // (the row runs north to south: with its front to the east its left end is the southern one)
        const south = [...east].sort((a, b) => b.obb.cz - a.obb.cz);
        expect(south.map((h) => h.doorColour)).toEqual(doors);
        expect(south.map((h) => h.colour)).toEqual(doors.map((_, i) => (i === 3 ? '#ffffff' : '#b06a48')));
        expect([...west].sort((a, b) => a.obb.cz - b.obb.cz).map((h) => h.doorColour)).toEqual(doors);
        expect(east.every((h) => !('each' in h))).toBe(true);
    });

    it('may say nothing of the colour', () => {
        const homes = said('+1_-4', 'w1409241344', 6);
        expect(homes.every((h) => h.colour === undefined && !('homes' in h))).toBe(true);
    });
});
