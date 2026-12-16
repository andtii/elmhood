import { describe, expect, it } from 'vitest';
import { Group, Mesh } from 'three';
import { labelOf, pieceOf } from './labels.ts';

const chain = (...names: string[]) => {
    let o = new Group();
    o.name = names[0]!;
    for (const n of names.slice(1)) { const c = new Mesh() as unknown as Group; c.name = n; o.add(c); o = c; }
    return o;
};

describe('what a mesh is counted under', () => {
    it('hand-made content is one thing to the overlay, and its pieces apart to pnpm perf', () => {
        const o = chain('tiles', 'tile-+0_-1', 'hand-made', 'bus-terminal', '', 'streets');
        expect(labelOf(o)).toBe('hand-made');
        expect(pieceOf(o)).toBe('tile-+0_-1 / bus-terminal / streets');
    });
});
