import { describe, expect, it } from 'vitest';
import { carModels } from '../traffic/models.ts';
import { inFrame, TRACK } from './depot.ts';
import { BEYOND, CRUMBLES } from './ground.ts';
import { makeWheel, WHEEL } from './model.ts';
import { crushed, earth, GATE, MASTS, standing } from './props.ts';
import { heightOn, JUMPS, moundCorners, moundHeight, WRECK, WRECKS } from './track.ts';

const flat = () => 10;
describe('what the track is built of', () => {
    it('the earth is as high as what is solid of the jumps, and no higher anywhere', () => {
        const p = earth(flat).getAttribute('position');
        let worst = 0, top = 0;
        for (let i = 0; i < p.count; i++) {
            const { a, b } = inFrame(p.getX(i), p.getZ(i)), y = p.getY(i) - 10, inside = JUMPS.some((j) => Math.abs(b - j.b) < j.wide / 2 - 0.01 && Math.abs(a - j.a) < j.len / 2 - 0.01);
            top = Math.max(top, y);
            if (inside && y > 0.1) worst = Math.max(worst, Math.abs(y - heightOn(a, b)));
        }
        expect(top).toBeCloseTo(1.5, 1); expect(worst).toBeLessThan(0.06);
    });
    it('only a strip along the edge is see-through, and all that crumbles away is in it', () => {
        const g = earth(flat), p = g.getAttribute('position'), [all, edge] = g.groups, rim = (i: number) => { const { a, b } = inFrame(p.getX(g.index!.getX(i)), p.getZ(g.index!.getX(i))); return Math.min(TRACK.half + BEYOND - Math.abs(a), TRACK.wide + BEYOND - Math.abs(b)); };
        let near = 99, far = 0;
        for (let i = all!.start; i < all!.start + all!.count; i++) near = Math.min(near, rim(i));
        for (let i = edge!.start; i < edge!.start + edge!.count; i++) far = Math.max(far, rim(i));
        expect(all!.count + edge!.count).toBe(g.index!.count);
        expect(near).toBeGreaterThanOrEqual(CRUMBLES); expect(far).toBeLessThan(2.1);
    });
    it('a jump\'s sides slope off so a truck can come up them, and are solid as they are drawn', () => {
        const j = JUMPS[0]!, lip = j.a + j.way * j.len / 2 - j.way * 0.01, c = moundCorners(j);
        expect(moundHeight(j, lip, j.b)).toBeCloseTo(1.5, 1); expect(moundHeight(j, lip, j.b + j.wide / 2 + 1.37)).toBeCloseTo(0.75, 1); expect(moundHeight(j, lip, j.b + 6)).toBe(0);
        const out = Math.max(...c.map(([, b]) => Math.abs(b - j.b))) - j.wide / 2;
        expect(j.high / out).toBeLessThan(0.6);
    });
    it('a crushed car is no higher than what is solid of it, and stands on the ground', () => {
        const m = carModels()[0]!, p = crushed(m.geo, m.height, WRECKS[0]!.seed).getAttribute('position');
        let top = 0, low = 9;
        for (let i = 0; i < p.count; i++) { top = Math.max(top, p.getY(i)); low = Math.min(low, p.getY(i)); }
        expect(top).toBeLessThanOrEqual(WRECK.high + 1e-4); expect(top).toBeGreaterThan(WRECK.high * 0.7); expect(low).toBeLessThan(0.1);
    });
    it('the gantry leaves the way in free, and the masts stand outside the tyres', () => {
        expect(GATE.b[1]! - GATE.b[0]!).toBeGreaterThan(8); expect(GATE.banner.y - GATE.banner.h / 2).toBeGreaterThan(4);
        for (const m of MASTS) expect(Math.abs(m.a) > TRACK.half + 1 && Math.abs(m.b) > TRACK.wide + 1).toBe(true);
    });
    it('is not too much to draw', () => {
        const tris = (g: { getAttribute(n: string): { count: number } }) => g.getAttribute('position').count / 3;
        expect(tris(makeWheel('#fff'))).toBeLessThan(5000); expect(tris(standing(flat))).toBeLessThan(26000);
    });
    it('a wheel is as big as the truck drives on', () => {
        const g = makeWheel('#fff'); g.computeBoundingBox();
        expect(g.boundingBox!.max.y).toBeGreaterThan(WHEEL.r - 0.05); expect(g.boundingBox!.max.y).toBeLessThan(WHEEL.r + 0.05);
    });
});
