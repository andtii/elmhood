// Whoever speaks moves the mouth, in syllables with pauses, and lifts a hand now and then; whoever doesn't, keeps still.
import { describe, expect, it } from 'vitest';
import { lookOf } from '../townsfolk/looks.ts';
import { saying, says } from '../folksound/near.ts';
import { makeFigureAnimator, mouthOpen } from './animate.ts';
import { buildFigure, FB } from './figure.ts';

function stand(talks: boolean, seconds: number) {
    const { bones, dims, mesh } = buildFigure(lookOf(3)), a = makeFigureAnimator(bones, dims, mesh, 0.3);
    for (let t = 0; t < 1; t += 1 / 60) a.update(1 / 60, 0, 'idle');
    a.talk(talks);
    const rest = bones[FB.handR]!.position.y, mouth: number[] = [];
    let up = 0, none = 0, two = 0;
    for (let t = 0; t < seconds; t += 1 / 60) {
        a.update(1 / 60, 0, 'idle');
        const oh = bones[FB.oh]!.scale, smile = bones[FB.smile]!.scale.x;
        mouth.push(oh.y);
        if (oh.x < 0.5 && smile < 0.5) none++;
        if (oh.x > 0.1 && smile > 0.1) two++;
        up = Math.max(up, bones[FB.handR]!.position.y - rest);
    }
    let opened = 0;
    for (let i = 1; i < mouth.length; i++) if (mouth[i - 1]! < 0.6 && mouth[i]! >= 0.6) opened++;
    return { opened, most: Math.max(...mouth), up, none, two };
}

describe('somebody who speaks', () => {
    it('opens and shuts the mouth some times a second, and lifts a hand', () => {
        const s = stand(true, 8);
        expect(s.opened / 8).toBeGreaterThan(1.5);
        expect(s.opened / 8).toBeLessThan(7);
        expect(s.most).toBeGreaterThan(0.6);
        expect([s.none, s.two]).toEqual([0, 0]);   // always one mouth
        expect(s.up).toBeGreaterThan(0.1);
    });
    it('and nobody else does', () => {
        const s = stand(false, 8);
        expect(s.opened).toBe(0);
        expect(s.up).toBeLessThan(0.06);
    });
    it('is shut now and then, for breath', () => {
        let still = 0;
        for (let t = 0; t < 30; t += 0.02) if (mouthOpen(t) < 0) still++;
        expect(still / 1500).toBeGreaterThan(0.08);
        expect(still / 1500).toBeLessThan(0.4);
    });
    it('is so from when the line begins until it ends', () => {
        saying.set('a', { from: 100, until: 200 });
        expect([says('a', 50), says('a', 150), says('a', 200), says('b', 150)]).toEqual([false, true, false, false]);
        saying.clear();
    });
});
