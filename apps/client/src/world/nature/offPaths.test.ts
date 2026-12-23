import { expect, it } from 'vitest';
import type { GenTile } from '@elmhood/town-kit';
import { offPaths } from './offPaths.ts';

const DRIVE = new Set(['residential']), road = (kind: string, width: number, ...pts: [number, number][]) => ({ kind, width, pts });
const path = road('footway', 2, [0, 0], [20, 0]);
const at = (trees: GenTile['trees'], ...roads: ReturnType<typeof road>[]) => offPaths(trees, roads, DRIVE);

it('the map\'s tree in a path goes to its edge, on its own side, and keeps the rest of what it is', () => {
    expect(at([[5, 0.4, 7, 'tb']], path)).toEqual([[5, 1.35, 7, 'tb']]);
    expect(at([[5, -0.4, 7, 't']], path)).toEqual([[5, -1.35, 7, 't']]);
});
it('beside it, in a walking street or scattered it stays: the very same list', () => {
    const beside: GenTile['trees'] = [[5, 1.2, 7, 't']], inIt: GenTile['trees'] = [[5, 0, 7, 't']], ours: GenTile['trees'] = [[5, 0, 7, 'g'], [6, 0, 7]];
    expect(at(beside, path)).toBe(beside);
    expect(at(inIt, road('pedestrian', 8, [0, 0], [20, 0]))).toBe(inIt);
    expect(at(ours, path)).toBe(ours);
});
it('not before a bench: on the other side then', () => {
    expect(offPaths([[5, 0.4, 7, 't']], [path], DRIVE, [{ p: [5, 2] }])).toEqual([[5, -1.35, 7, 't']]);
});
it('never into the path beside: with one on either side it stays', () => {
    const t: GenTile['trees'] = [[5, 0.4, 7, 't']];
    const beside = (z: number) => road('cycleway', 2, [0, z], [20, z]);
    expect(at(t, path, beside(1.8))).toEqual([[5, -1.35, 7, 't']]);
    expect(at(t, path, beside(1.8), beside(-1.8))).toBe(t);
});
