import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { GROUND, openColour } from '@elmhood/town-kit';
import { blendColours, BLEND, COLOUR_N } from './lightWork.ts';
import { groundColourAt, tileEdgeColours } from './tileColour.ts';

const hex = (c: string) => [parseInt(c.slice(1, 3), 16), parseInt(c.slice(3, 5), 16), parseInt(c.slice(5, 7), 16)];

describe('the light ground\'s colours meet the tiles\'', () => {
    it('a tile\'s painted colour: its base, its areas in order, the track bed', () => {
        const t = {
            areas: [{ kind: 'farmland', ring: [[0, 0], [100, 0], [100, 100], [0, 100]] }, { kind: 'forest', ring: [[50, 50], [100, 50], [100, 100], [50, 100]] }],
            rails: [{ pts: [[0, 20], [100, 20]] }], roads: [], homes: [10, 60, 5, 200, 200, 5],
        } as never;
        expect(groundColourAt(t, 200, 200)).toEqual(hex(GROUND.base!));
        expect(groundColourAt(t, 10, 60)).toEqual(hex(GROUND.farmland!));
        expect(groundColourAt(t, 70, 70)).toEqual(openColour('forest', 70, 70).map(Math.round));   // (a wood's floor, by the houses too)
        expect(groundColourAt(t, 30, 21)).toEqual(hex('#77706a'));
        // far from a house it is a field, not a lawn
        expect(groundColourAt(t, 60, 300)).toEqual(openColour('base', 60, 300).map(Math.round));
    });

    it('a cell\'s edge takes the tile\'s colours and goes over to its own by 20 m in', () => {
        const colour = new Uint8Array(COLOUR_N * COLOUR_N * 4).fill(100);
        const n = new Uint8Array(COLOUR_N * 3).fill(200);
        blendColours(colour, { n });
        expect(colour[0]).toBe(200);                              // the edge row: the tile's
        expect(colour[2 * COLOUR_N * 4]).toBe(150);                   // 10 m in: half
        expect(colour[BLEND * COLOUR_N * 4]).toBe(100);           // 20 m in: its own
        expect(colour[(COLOUR_N - 1) * COLOUR_N * 4]).toBe(100);  // the far side untouched
    });

    it('on the real tiles: Älmhult\'s north edge at x 1250..1500 (a light cell beside tile +5_+12)', () => {
        const root = resolve(process.cwd(), '../..');
        const tile = (tx: number, ty: number) => {
            const f = resolve(root, `town/tiles/${tx >= 0 ? '+' : '-'}${Math.abs(tx)}_${ty >= 0 ? '+' : '-'}${Math.abs(ty)}/tile.gen.json`);
            return existsSync(f) ? JSON.parse(readFileSync(f, 'utf8')) : undefined;
        };
        // cell +5_+13 lies north of Älmhult's tile +5_+12: its south side meets it
        const e = tileEdgeColours(5, 13, tile);
        expect(e.s?.length).toBe(COLOUR_N * 3);
        expect(e.n).toBeUndefined();
    });
});
