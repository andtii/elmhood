import { describe, expect, it } from 'vitest';
import { cellShown, outside, pastBorder, toBorder } from './border.ts';
import { atEdge, slideAlong } from './light/edge.ts';

// the border south of Älmhult: the line crosses it at about (-848, 4688)
const AT = { x: -848, z: 4688 };

describe('the world ends at the kommun\'s border', () => {
    it('Älmhult, Diö and Liatorp are inside, Killeberg, Osby and Loshult outside', () => {
        for (const [x, z] of [[0, 0], [4760, -9160], [7920, -12490]] as const) { expect(pastBorder(x, z)).toBe(false); expect(outside(x, z)).toBe(0); }
        for (const [x, z] of [[-2440, 8330], [-8730, 19060], [-1588, 5341]] as const) expect(pastBorder(x, z)).toBe(true);
    });
    it('says the same a step at a time across it as asked anew', () => {
        let turns = 0, was = pastBorder(AT.x, AT.z - 400);
        for (let z = AT.z - 400; z < AT.z + 400; z += 0.7) {
            const p = pastBorder(AT.x, z);
            expect(p).toBe(outside(AT.x, z) > 0);
            if (p !== was) { turns++; was = p; }
        }
        expect(turns % 2).toBe(1);
    });
    it('ground is drawn a way past it, and no farther', () => {
        expect(cellShown(AT.x, AT.z + 100)).toBe(true);
        expect(cellShown(-2440, 8330)).toBe(false);
    });
    it('one stops at it, walks along it, and always gets back in', () => {
        const ground = () => 150;
        // right at the border, on its inside
        let z = AT.z - 60;
        while (!pastBorder(AT.x, z + 0.5)) z += 0.5;
        expect(toBorder(AT.x, z)).toBeLessThan(1);
        const depth = outside;
        // the way straight out, over the nearest border
        const out: [number, number] = [0, 1];
        expect(atEdge(ground, AT.x, z, ...out, pastBorder, depth)).toBe(true);
        const [sx, sz] = slideAlong(ground, AT.x, z, ...out, pastBorder, depth);
        expect(Math.hypot(sx, sz)).toBeGreaterThan(0);
        expect(atEdge(ground, AT.x, z + 30, 0, -1, pastBorder, depth)).toBe(false);   // somehow outside: back in is free
        expect(atEdge(ground, AT.x, z + 30, 0, 1, pastBorder, depth)).toBe(true);     // farther out isn't
    });
});
