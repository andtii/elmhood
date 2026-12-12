import { describe, expect, it } from 'vitest';
import type { TreeInst } from '../world/nature/placement.ts';
import { BARE, CONIFER, crownChance, crownOf, inside, LEAFY } from './around.ts';

const tree = (sp: TreeInst['sp']): TreeInst => ({ sp, x: 10, y: 100, z: -20, yaw: 0, s: 1, sy: 1, hsl: [0, 0, 0] });

describe('crowns', () => {
    it('a spruce is a cone from its lowest branches, wider low than high', () => {
        const c = crownOf(tree('spruce'));
        expect(inside(c, 10, 101, -20)).toBe(false);          // under its lowest branches
        expect(inside(c, 12, 103, -20)).toBe(true);           // 2 m out, low
        expect(inside(c, 12, 113, -20)).toBe(false);          // 2 m out, high: narrower there
        expect(inside(c, 10.3, 113, -20)).toBe(true);
    });
    it('a broad-leaved crown is an ellipsoid up in the tree', () => {
        const c = crownOf(tree('linden'));
        expect(inside(c, 10, 102, -20)).toBe(false);          // the trunk below the crown
        expect(inside(c, 12, 107, -20)).toBe(true);
        expect(inside(c, 14, 107, -20)).toBe(false);          // past its radius
    });
    it('stops a disc more often in a spruce than a birch, and least bare', () => {
        expect(crownChance(crownOf(tree('spruce')), 0)).toBe(CONIFER);
        expect(crownChance(crownOf(tree('birch')), 1)).toBe(LEAFY);
        expect(crownChance(crownOf(tree('birch')), 0)).toBe(BARE);
        expect(BARE).toBeLessThan(LEAFY);
        expect(LEAFY).toBeLessThan(CONIFER);
    });
});
