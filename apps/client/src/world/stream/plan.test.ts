import { describe, expect, it } from 'vitest';
import { cellAt, distToCell, planLevel, type Cell, type Level, type Viewer } from './plan.ts';

const L: Level = { size: 250, load: 300, unload: 450, cap: 16, perPlan: 99, ahead: 4 };
const id = (c: Cell) => `${c.cx}_${c.cy}`;
const cell = (k: string): Cell => { const [cx, cy] = k.split('_').map(Number); return { cx: cx!, cy: cy! }; };
const all = () => true;
const still = (x: number, z: number, fx = 0, fz = -1): Viewer => ({ x, z, vx: 0, vz: 0, fx, fz });
const held = (...ks: string[]) => new Map(ks.map((k) => [k, cell(k)]));

describe('stream plan', () => {
    it('places cells as the tile grid does', () => {
        expect(cellAt(250, 10, -10)).toEqual({ cx: 0, cy: 0 });
        expect(cellAt(250, -1, 1)).toEqual({ cx: -1, cy: -1 });
        expect(distToCell(250, { cx: 0, cy: 0 }, 100, -100)).toBe(0);
        expect(distToCell(250, { cx: 1, cy: 0 }, 200, -100)).toBe(50);
    });

    it('loads the cell underfoot first, then the near ones, in front before behind', () => {
        // in the middle of cell 0_0 looking north (−z): 0_1 is in front, 0_-1 behind, both 125 m off
        const p = planLevel(L, still(125, -125), new Map(), id, all);
        expect(p.load[0]).toBe('0_0');
        expect(p.load.indexOf('0_1')).toBeLessThan(p.load.indexOf('0_-1'));
        expect(p.load).toHaveLength(9);
        expect(p.drop).toEqual([]);
    });

    it('starts only perPlan at a time, and skips what is held or missing', () => {
        const p = planLevel({ ...L, perPlan: 2 }, still(125, -125), held('0_0'), id, (k) => k !== '1_0');
        expect(p.load).toHaveLength(2);
        expect(p.load).not.toContain('0_0');
        expect(p.load).not.toContain('1_0');
    });

    it('keeps cells inside the unload ring and drops those beyond it', () => {
        const p = planLevel(L, still(125, -125), held('2_0', '3_0'), id, all);   // 2_0 is 375 m, 3_0 625 m off
        expect(p.drop).toEqual(['3_0']);
    });

    it('looks ahead by the speed', () => {
        const v = { ...still(125, -125), vx: 50 };   // 200 m east in 4 s
        const p = planLevel(L, v, new Map(), id, all);
        expect(p.load).toContain('2_0');
        expect(planLevel(L, still(125, -125), new Map(), id, all).load).not.toContain('2_0');
    });

    it('never holds more than the cap: lets the farthest one outside the load ring go for a nearer one', () => {
        const capped = { ...L, cap: 3 };
        const full = held('0_0', '1_0', '-2_0');       // -2_0 is 375 m off: kept by hysteresis
        const p = planLevel(capped, still(125, -125), full, id, all);
        expect(p.drop).toEqual(['-2_0']);
        expect(p.load).toHaveLength(1);
        // with nothing to give up, nothing more loads
        const q = planLevel(capped, still(125, -125), held('0_0', '1_0', '0_1'), id, all);
        expect(q.load).toEqual([]);
        expect(q.drop).toEqual([]);
    });

    it('is the same plan for the same input (sorted, ties by id)', () => {
        const a = planLevel(L, still(125, -125, 0.6, -0.8), new Map(), id, all);
        const b = planLevel(L, still(125, -125, 0.6, -0.8), new Map(), id, all);
        expect(a).toEqual(b);
    });

    it('works 20 km from the station', () => {
        const p = planLevel(L, still(-8730, 19060), new Map(), id, all);
        expect(p.load[0]).toBe('-35_-77');
    });
});
