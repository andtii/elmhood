// Whoever speaks moves the mouth, in syllables with pauses, and lifts a hand now and then; whoever doesn't, keeps still.
import { describe, expect, it } from 'vitest';
import { lookOf } from '../townsfolk/looks.ts';
import { saying, says } from '../folksound/near.ts';
import { makeFigureAnimator, mouthOpen } from './animate.ts';
import { lookTo } from '../voice/mouths.ts';
import { newMouth, type Mouth } from '../voice/mouth.ts';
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
    it('has the mouth of a voice that is heard: wide for e, round for o, a line between two sounds, the smile again after', () => {
        const { bones, dims, mesh } = buildFigure(lookOf(3)), a = makeFigureAnimator(bones, dims, mesh, 0.3), m = newMouth(), oh = bones[FB.oh]!.scale, flat = bones[FB.flat]!.scale, smile = bones[FB.smile]!.scale;
        const shows = (of: Partial<Mouth>) => { Object.assign(m, newMouth(), { says: true }, of); a.talk(true, m); for (let i = 0; i < 40; i++) a.update(1 / 60, 0, 'idle'); return { oh: [oh.x, oh.y], flat: flat.x, smile: smile.x, brow: bones[FB.browR]!.position.y, lean: bones[FB.body]!.rotation.x }; };
        const aa = shows({ open: 1 }), e = shows({ open: 0.5, wide: 1 }), o = shows({ open: 0.5, wide: -1 }), shut = shows({}), hard = shows({ open: 1, stress: 1 }), rest = shows({ says: false });
        expect(aa.oh[1]).toBeGreaterThan(1.4); expect(e.oh[0]).toBeGreaterThan(o.oh[0]! * 1.8);
        for (const q of [aa, e, o, hard]) expect([q.flat, q.smile]).toEqual([0, 0]);
        expect([shut.oh[1], shut.smile]).toEqual([0, 0]); expect(shut.flat).toBeGreaterThan(0.5);
        expect(rest.smile).toBeGreaterThan(0.9); expect(rest.oh[1]).toBeLessThan(0.05);
        expect(hard.brow).toBeGreaterThan(aa.brow + 0.01);
    });
    it('turns to whom they talk with, standing', () => {
        const { bones, dims, mesh } = buildFigure(lookOf(3)), a = makeFigureAnimator(bones, dims, mesh, 0.3);
        a.talk(true, null, 0.5);
        for (let i = 0; i < 180; i++) a.update(1 / 60, 0, 'idle');
        expect(bones[FB.body]!.rotation.y).toBeGreaterThan(0.35);
        expect(lookTo(0, 0, 0, [{ x: 0, z: -3 }, { x: 2, z: 0 }])).toBeCloseTo(-Math.PI / 2);
        expect(lookTo(0, 0, 0, [{ x: 0, z: 3 }])).toBeNaN();   // behind them
        expect(lookTo(0, 0, 0, [{ x: 0, z: -9 }])).toBeNaN();
    });
    it('a swimmer talks at the surface, and not under it', () => {
        const { bones, dims, mesh } = buildFigure(lookOf(3)), a = makeFigureAnimator(bones, dims, mesh, 0.3), says: Mouth = { ...newMouth(), says: true, open: 1 };
        const mouth = (anim: string, own: Mouth | null) => { a.talk(true, own); let most = 0; for (let i = 0; i < 180; i++) { a.update(1 / 60, 1, anim); if (i > 40) most = Math.max(most, bones[FB.oh]!.scale.y); } return most; };
        for (const own of [says, null]) { expect(mouth('swim', own)).toBeGreaterThan(0.8); expect(mouth('swim-under', own)).toBeLessThan(0.1); expect(mouth('swim-dive', own)).toBeLessThan(0.1); expect(mouth('swim-float', own)).toBeGreaterThan(0.8); }
    });
});
