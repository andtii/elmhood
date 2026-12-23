import { describe, expect, it } from 'vitest';
import { PATH_H, lampModel, postOf } from './lampArm.ts';

const box = (g: ReturnType<typeof lampModel>['post']) => { g.computeBoundingBox(); return g.boundingBox!; };

describe('the street lamps', () => {
    it.each([6, 7, 8, 10])('%i m: the glass is where its light is, under the arm the birds sit on', (h) => {
        const { post, glass } = lampModel(h, true), p = postOf(h), g = box(glass), b = box(post);
        expect(g.min.z).toBeLessThan(p.light.out);
        expect(g.max.z).toBeGreaterThan(p.light.out);
        expect(Math.abs((g.min.y + g.max.y) / 2 - h - p.light.up)).toBeLessThan(0.12);
        expect(b.max.y).toBeGreaterThan(h);
        expect(b.max.y).toBeLessThan(h + 0.5);
        expect(b.min.y).toBeCloseTo(-0.3, 5);
        // the top of what is drawn along the arm is where one sits
        const at = post.getAttribute('position');
        for (const t of [0.3, 0.6, 0.9]) {
            const z = t * p.out, near = Array.from({ length: at.count }, (_, i) => i).filter((i) => Math.abs(at.getZ(i) - z) < 0.35 && at.getY(i) > h - 0.1).map((i) => at.getY(i));
            expect(Math.abs(Math.max(...near) - (h + p.at(t) + p.r))).toBeLessThan(0.12);
        }
    });
    it('by a path: low, its glass round the post\'s top where its light is', () => {
        const { post, glass } = lampModel(PATH_H, true), p = postOf(PATH_H), g = box(glass);
        expect([p.light.out, p.out]).toEqual([0, 0]);
        expect(g.min.y).toBeLessThan(PATH_H + p.light.up);
        expect(g.max.y).toBeGreaterThan(PATH_H + p.light.up);
        expect(box(post).max.y).toBeLessThan(PATH_H + 0.6);
    });
    it('are slimmer on the villa streets, and have no foot on a bridge\'s edge', () => {
        expect(postOf(6).out).toBeLessThan(postOf(8).out);
        expect(box(lampModel(8, false).post).min.y).toBe(0);
    });
});
