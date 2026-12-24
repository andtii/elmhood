// Field, meadow and lawn (town-kit's open-ground.ts): lawn by the houses, fields beyond, the same in every tile and from afar.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { inflateSync } from 'node:zlib';
import { GROUND, OPEN_KINDS, OPEN_STEP, ROAD, grassAt, meanOpen, openColour, openPicture, openShare, openSide, tallAt } from '@elmhood/town-kit';
import { edgeWays } from '../../../../tools/scripts/edgeWays.ts';
import { loadedTile } from '../../../../tools/scripts/loadedTiles.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { withHomes } from './gardens/overEdges.ts';
import { CLASS, COLOUR_N, COLOUR_STEP, cellCorner, classAt, lightCell, pngIndices } from './light/lightWork.ts';
import { LEAVES } from './ground/materials.ts';
import { groundColourAt } from './light/tileColour.ts';
import { decodeMid } from './mid/format.ts';
import { mownBeyond } from './mown.ts';

const ROOT = resolve(process.cwd(), '../..');
/** the colour of what the map calls grass, where it is mown */
const LAWN = [1, 3, 5].map((i) => parseInt(GROUND.grass!.slice(i, i + 2), 16));
const pixel = (p: Uint8ClampedArray, side: number, i: number, j: number) => [...p.subarray((j * side + i) * 4, (j * side + i) * 4 + 4)];

describe('open ground', () => {
    it('is lawn by a house and field out in the open, and goes over evenly', () => {
        const homes = [0, 0, 6], hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
        expect(grassAt('grass', 15, 0, homes)).toEqual(hex(GROUND.grass!));
        expect(grassAt('grass', 90, 0, homes)).toEqual(openColour('grass', 90, 0));
        let last = 0;
        for (let x = 20; x < 60; x++) { const k = openShare(x, 0, homes); expect(k).toBeGreaterThanOrEqual(last); expect(k - last).toBeLessThan(0.1); last = k; }
        expect(last).toBe(1);
    });
    it('is green enough for the ground\'s grass everywhere, and no two kinds have the same middle colour', () => {
        for (const kind of OPEN_KINDS) for (let i = 0; i < 4000; i++) {
            const c = openColour(kind, (i % 80) * 13.7 - 9000, Math.floor(i / 80) * 21.3 - 4000), most = Math.max(...c);
            // (the shader tells grass from hard ground by this: ground/materials.ts TERRAIN_FRAG)
            expect((most - Math.min(...c)) / most).toBeGreaterThan(0.42);
        }
        const [base, , farm] = OPEN_KINDS.map(meanOpen);
        expect(farm![0] - base![0]).toBeGreaterThan(5);
    });
    it('is nowhere taken for a beech wood\'s fallen leaves, which are', () => {
        // (the shader goes by how red the paint is, in linear colour)
        const linear = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4), red = ([r, g]: readonly number[]) => linear(r!) / linear(g!);
        const hex = (c: string) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16));
        let most = 0;
        for (const kind of OPEN_KINDS) for (let i = 0; i < 8000; i++) for (const blades of [false, true]) most = Math.max(most, red(openColour(kind, (i % 80) * 13.7 - 9000, Math.floor(i / 80) * 21.3 - 4000, blades)));
        // the map's areas, and whatever else ground.ts paints with a colour of its own (shore, paths, the railway's bed)
        const own = [...readFileSync(resolve(ROOT, 'apps/client/src/world/ground.ts'), 'utf8').matchAll(/#[0-9a-f]{6}/g)].map(([c]) => c);
        expect(own.length).toBeGreaterThan(3);
        for (const c of [...Object.entries(GROUND).flatMap(([k, c]) => (k === 'beech' ? [] : [c])), ...Object.values(ROAD), ...own]) most = Math.max(most, red(hex(c)));
        expect(most).toBeGreaterThan(1.7);   // (the needles)
        expect(most).toBeLessThan(LEAVES[0]);
        expect(red(hex(GROUND.beech!))).toBeGreaterThan(LEAVES[1]);
    });
    it('lies in shade where the grass stands high, and a kind keeps nearly its middle colour: the far land is painted with that', () => {
        const mean = (kind: (typeof OPEN_KINDS)[number], blades: boolean) => { let s = 0; for (let i = 0; i < 8100; i++) s += openColour(kind, (i % 90) * 37, Math.floor(i / 90) * 37, blades)[1] / 8100; return s; };
        for (const kind of ['base', 'grass', 'farmland'] as const) expect(Math.abs(mean(kind, false) / mean(kind, true) - 1), kind).toBeLessThan(0.045);
        let high = 0;
        for (let i = 0; i < 4000; i++) {
            const at = ['base', (i % 80) * 13.7 - 9000, Math.floor(i / 80) * 21.3 - 4000] as const, [ground, blades] = [openColour(...at)[1], openColour(...at, true)[1]];
            if (tallAt(...at) < 0.55) continue;
            high++;
            expect(ground).toBeLessThan(blades * 0.9);
        }
        expect(high).toBeGreaterThan(800);
    });
    it('meets over the edge of two tiles: the same colours, and as much of them', () => {
        // two tiles in Göteryd, one beside the other, with houses near the edge
        const ids = ['-62_+9', '-61_+9'], ways = edgeWays(ROOT, [...ids, '-62_+10', '-61_+10', '-62_+8', '-61_+8', '-63_+9', '-60_+9']);
        const [w, e] = ids.map((id) => withHomes(loadedTile(ROOT, id)!.t, ways[id]));
        const side = openSide(250), a = openPicture('base', w!.bounds.minX, w!.bounds.minZ, 250, w!.homes!)!, b = openPicture('base', e!.bounds.minX, e!.bounds.minZ, 250, e!.homes!)!;
        let seen = 0;
        for (let j = 0; j < side; j++) for (const [i, k] of [[side - 2, 0], [side - 1, 1]] as const) {
            const p = pixel(a, side, i, j), q = pixel(b, side, k, j);
            expect(p).toEqual(q);
            if (p[3]) seen++;
        }
        expect(seen).toBeGreaterThan(side / 2);
        expect(OPEN_STEP * (side - 2)).toBe(250);
    });
    it('stays a lawn in a park and on a fairway, however far the houses are', () => {
        const of = (id: string) => withHomes(loadedTile(ROOT, id)!.t, undefined);
        // the largest park in Älmhult
        const t = of('+0_-3'), park = t.areas.filter((a) => a.mown);
        let far = 0;
        for (let x = t.bounds.minX + 5; x < t.bounds.maxX; x += 10) for (let z = t.bounds.minZ + 5; z < t.bounds.maxZ; z += 10) {
            if (!park.some((a) => inRing(a.ring, x, z)) || openShare(x, z, t.homes!) < 1) continue;
            const c = groundColourAt({ ...t, roads: [], rails: [] }, x, z), last = t.areas.filter((a) => inRing(a.ring, x, z)).pop()!;
            if (last.mown) { far++; expect(c).toEqual(LAWN); }
        }
        expect(far).toBeGreaterThan(5);
        // the discs' ground: along the first hole of the 18
        const d = of('+2_-3');
        for (const [x, z] of [[551, 662.5], [595.5, 664], [628.9, 659], [659.3, 649.9]] as const) expect(openShare(x, z, d.homes!)).toBe(0);
    });
    it('is a lawn on the golf course in the light ground too, and a field beyond it', async () => {
        const [tx, ty] = [10, 6], c = cellCorner(tx, ty), box = { minX: c.x, maxX: c.x + 250, minZ: c.z, maxZ: c.z + 250 }, golf = mownBeyond(box);
        const b = decodeMid(new Uint8Array(readFileSync(`${ROOT}/town/far/f${Math.floor(c.x / 5000)}_${Math.floor(-(c.z + 1) / 5000)}.bin`))), { px } = await pngIndices(b.png, (z) => new Uint8Array(inflateSync(z)));
        const { colour } = lightCell(b, px, tx, ty, new Float32Array(0));
        let lawn = 0;
        for (let j = 0; j < COLOUR_N; j++) for (let i = 0; i < COLOUR_N; i++) {
            const x = c.x + i * COLOUR_STEP, z = c.z + j * COLOUR_STEP, round = [-15, -10, -5, 0, 5, 10, 15].flatMap((u) => [-15, -10, -5, 0, 5, 10, 15].map((v) => [x + u, z + v] as const));
            if (!round.every(([p, q]) => classAt(b, px, p, q) === CLASS.grass && golf.some((r) => inRing(r, p, q)))) continue;
            lawn++;
            expect([...colour.subarray((j * COLOUR_N + i) * 4, (j * COLOUR_N + i) * 4 + 3)]).toEqual(LAWN);
        }
        expect(lawn).toBeGreaterThan(50);
    });
});
