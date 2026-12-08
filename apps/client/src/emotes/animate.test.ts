import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { buildFigure, FB } from '../kuller/figure.ts';
import { makeFigureAnimator, SIP } from '../kuller/animate.ts';
import { DEFAULT_LOOK } from '../kuller/look.ts';

function run(anim: string, seconds: number) {
    const fig = buildFigure(DEFAULT_LOOK);
    const a = makeFigureAnimator(fig.bones, fig.dims, new Group(), 0.3);
    for (let t = 0; t < seconds; t += 1 / 30) a.update(1 / 30, 0, anim);
    return { fig, a };
}
const finite = (fig: ReturnType<typeof buildFigure>) =>
    fig.bones.every((b) => [b.position.x, b.position.y, b.position.z, b.rotation.x, b.rotation.y, b.rotation.z].every(Number.isFinite));

describe('emote animations', () => {
    it('dancing lifts the hands above the head', () => {
        const { fig } = run('dance', 2);
        expect(finite(fig)).toBe(true);
        const top = Math.max(fig.bones[FB.handR].position.y, fig.bones[FB.handL].position.y);
        expect(top).toBeGreaterThan(fig.dims.top - 0.2);
    });
    it('the beer mug comes out and goes up to the mouth', () => {
        const { fig, a } = run('beer', SIP.TIP + 0.5);
        expect(finite(fig)).toBe(true);
        expect(a.beer.out).toBeGreaterThan(0.9);
        expect(a.beer.sip).toBeGreaterThan(0.9);
        const { a: idle } = run('idle', 1);
        expect(idle.beer.out).toBeLessThan(0.01);
    });
    it('after the fart a hand fans the air behind', () => {
        const { fig } = run('fart', 1.2);
        expect(finite(fig)).toBe(true);
        expect(fig.bones[FB.handR].position.z).toBeGreaterThan(fig.dims.R);
    });
});
