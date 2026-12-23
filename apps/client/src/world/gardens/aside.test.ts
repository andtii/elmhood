// A drive to the side street, from a garage in a side wall (looks.ts `garden.aside`), at a real corner house with a made-up garage: Dalgatan's, whose lane goes by to the north.
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import type { GenTile, HouseLooks } from '@elmhood/town-kit';
import { inSunk } from '../../../../../packages/protocol/src/sunk.ts';
import { looks as town } from '../../../../../town/tiles/+1_-2/looks.ts';
import type { Edges } from './overEdges.ts';
import { asLoaded } from '../asLoaded.ts';
import { distToLine } from '../nature/clearings.ts';
import { workTile } from '../tileWork.ts';

const ID = 'w1106018893', gen = JSON.parse(readFileSync('../../town/tiles/+1_-2/tile.gen.json', 'utf8')) as GenTile;
type Look = HouseLooks[string];
const HOUSE: Look = { front: 79, wall: '#a0523a', walls: 'brick', type: 'low', garden: { street: [{ fence: 0.9, colour: '#22221f', m: 14 }], right: { hedge: 1.2 }, aside: { on: 'right', drive: 'asphalt', m: 3.4 } } };
const make = (y: number, more: Partial<Look> = {}, edges?: Edges) => {
    const t = asLoaded(structuredClone(gen), '', { looks: { ...town, [ID]: { ...HOUSE, openings: { right: [{ at: 4, w: 2.4, h: 2, y, kind: 'garage', colour: '#6b4a2f' }] }, ...more } as Look }, hand: () => false, taken: new Set(), middle: () => 500, village: false } as never);
    const work = workTile({ tile: t, hand: [], shops: [], gardens: true, edges });
    // (the tile has more garages in a cellar than this house's)
    const own = t.buildings.find((b) => b.id === ID)!.obb, sunk = (work.sunk ?? []).filter((s) => Math.hypot(s.a[0] - own.cx, s.a[1] - own.cz) < Math.hypot(own.len, own.wid) / 2 + 1);
    return { t, work, sunk, g: work.gardens!.find((q) => q.id === ID)! };
};

describe('a drive to the side street', () => {
    it('goes straight out from the garage in that wall, to the street and through what stands along it', () => {
        const { t, g } = make(0), d = g.strips.find((s) => s.kind === 'drive')!;
        expect(d.paving).toBe('asphalt');
        expect(t.roads.some((r) => distToLine(d.b, r.pts) < r.width / 2)).toBe(true);
        expect(Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1])).toBeLessThan(24);
        for (const f of g.fences) for (const p of f.pts) expect(distToLine(p, [d.a, d.b])).toBeGreaterThan(d.w / 2);
        expect(g.fences.some((f) => f.kind === 'hedge')).toBe(true);
    });
    it('goes down to one in the cellar', () => {
        const { sunk, g } = make(-1.3);
        expect(sunk).toHaveLength(1);
        const s = sunk[0]!, way = g.strips.filter((q) => q.kind === 'drive').at(-1)!;
        expect(inSunk(s, ...way.a).s).toBeCloseTo(inSunk(s, ...s.b).s, 3);
    });
    it('goes over ground guessed to be the neighbour\'s in the next tile, and through the wall said to stand there', () => {
        // (as it is at this very house: the neighbour's garden comes in over the tile's edge)
        const footprint: [number, number][] = [[352, 238], [362, 238], [362, 248], [352, 248]], wall = { kind: 'wall' as const, h: 0.8, v: 0, laid: true, pts: [[355, 258.5], [366, 258.5]] as [number, number][] };
        const theirs = { id: '', house: { id: 'next', footprint, obb: { cx: 357, cz: 243, len: 10, wid: 10, angle: 0 } }, plot: [[345, 250], [372, 250], [372, 262], [345, 262]], fences: [wall], strips: [], things: [] };
        const { work, sunk, g } = make(-1.3, {}, { out: [], in: [], seen: [theirs] } as unknown as Edges), way = g.strips.find((s) => s.aside)!, left = work.gardens.find((q) => q.house?.id === 'next')!.fences;
        expect(sunk).toHaveLength(1);
        expect(left.length).toBeGreaterThan(0);
        for (const f of left) for (const p of f.pts) expect(distToLine(p, [way.a, way.b])).toBeGreaterThan(way.w / 2);
    });
    it('is not there on the side without a street, nor without the garage', () => {
        expect(make(0, { garden: { ...HOUSE.garden, aside: { on: 'left', drive: 'asphalt', m: 3 } } }).g.strips.some((s) => s.kind === 'drive')).toBe(false);
        expect(make(0, { openings: {} }).g.strips.some((s) => s.kind === 'drive')).toBe(false);
    });
});
