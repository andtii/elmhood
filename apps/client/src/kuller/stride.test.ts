import { describe, expect, it } from 'vitest';
import { Group } from 'three';
import { buildFigure, FB } from './figure.ts';
import { makeFigureAnimator } from './animate.ts';
import { lookOf } from '../townsfolk/looks.ts';
import { downAt, legAt, shoeAt, strideAt, type Leg } from './stride.ts';

const leg = (): Leg => ({ turn: 0, up: 0, back: 0 });

describe('the feet of a figure that walks', () => {
    it('stay where they are put, rolling, and never go into the ground', () => {
        for (const v of [0.3, 0.8, 1.4, 2.5, 4.5, 7]) {
            const stride = strideAt(v), down = downAt(stride), run = v > 3 ? 1 : 0;
            let lowest = 0, slid = 0, before: { back: number; turn: number } | null = null;
            const n = 400;
            for (let i = 0; i < n; i++) {
                const p = i / n, l = legAt(p, stride, down, 0.05, 0.75 * run, 1, leg()), shoe = shoeAt(l);
                lowest = Math.min(lowest, shoe.height);
                if (p >= down) { before = null; continue; }
                expect(Math.abs(shoe.height)).toBeLessThan(1e-9);
                // over the ground the shoe's middle goes on only as its rounded sole rolls
                if (before) slid = Math.max(slid, Math.abs((shoe.back - before.back) - stride / n) / Math.abs(l.turn - before.turn));
                before = { back: shoe.back, turn: l.turn };
            }
            expect(lowest).toBeGreaterThan(-1e-9);
            expect(slid).toBeLessThan(0.06);
        }
    });
    it('are never both down running, nor both up walking', () => {
        expect(downAt(strideAt(1.4))).toBeGreaterThan(0.5);
        expect(downAt(strideAt(4.5))).toBeLessThan(0.4);
    });
    it('go on without a jump where they are put down and lifted', () => {
        for (const v of [1.4, 4.5]) {
            const stride = strideAt(v), down = downAt(stride), at = (p: number) => { const l = legAt(p, stride, down, 0.05, 0.5, 1, leg()); return [l.turn, l.up, l.back]; };
            for (const p of [0, down]) at(p - 1e-6).forEach((x, i) => expect(Math.abs(x - at(p + 1e-6)[i]!)).toBeLessThan(1e-3));
        }
    });
});

describe('a figure standing still', () => {
    const stand = (anim: string) => {
        const fig = buildFigure(lookOf(3)), a = makeFigureAnimator(fig.bones, fig.dims, new Group(), 0.3);
        let turned = 0, side = 0, feet = 0;
        for (let t = 0; t < 60; t += 1 / 30) {
            a.update(1 / 30, 0, anim);
            turned = Math.max(turned, Math.abs(fig.bones[FB.body]!.rotation.y));
            side = Math.max(side, Math.abs(fig.bones[FB.body]!.position.x));
            feet = Math.max(feet, Math.abs(fig.bones[FB.legR]!.position.z));
        }
        return { turned, side, feet };
    };
    it('shifts its weight and looks round, on its own feet', () => {
        const s = stand('idle');
        expect(s.turned).toBeGreaterThan(0.2);
        expect(s.side).toBeGreaterThan(0.02);
        expect(s.feet).toBeLessThan(0.01);
    });
    it('holds still for what poses it', () => {
        const s = stand('still');
        expect(s.turned).toBeLessThan(0.01);
        expect(s.side).toBeLessThan(0.01);
    });
});
