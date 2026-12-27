import { expect, test } from 'vitest';
import { Vector3 } from 'three';
import { buildFigure, FB } from '../kuller/figure.ts';
import { makeFigureAnimator } from '../kuller/animate.ts';
import { DEFAULT_LOOK } from '../kuller/look.ts';
import { GymPose } from './pose.ts';
import { BAR_Y, TURF_Y } from './place.ts';

function figure(child = false) {
    const f = buildFigure(DEFAULT_LOOK, child), anim = makeFigureAnimator(f.bones, f.dims, f.mesh), pose = new GymPose(f.mesh, f.bones, f.dims);
    const where = (b: number) => { f.mesh.updateMatrixWorld(true); return f.bones[b]!.getWorldPosition(new Vector3()); };
    const run = (a: string, s: number, each?: () => void) => { for (let i = 0; i < s * 60; i++) { anim.update(1 / 60, 0, a); pose.update(1 / 60, a); each?.(); } };
    return { f, where, run };
}
const BAR = BAR_Y - TURF_Y;

test('hanging and pulling up, both hands are on the bar, the feet off the ground, and the head comes over it', () => {
    for (const child of [false, true]) {
        const { where, run, f } = figure(child);
        run('gym-hang', 1.5);
        for (const h of [FB.handR, FB.handL]) { expect(where(h).y).toBeCloseTo(BAR, 1); expect(Math.abs(where(h).z)).toBeLessThan(0.06); }
        expect(where(FB.legR).y - f.dims.leg).toBeGreaterThan(0.25);
        const low = where(FB.body).y;
        run('gym-pull', 0.42);
        expect(where(FB.handR).y).toBeCloseTo(BAR, 1);
        expect(where(FB.smile).y).toBeGreaterThan(BAR);
        expect(where(FB.body).y).toBeGreaterThan(low + 0.5);
    }
});
test('a hand that slips is off the bar, the other holds it; the left on the screen is the right one of the figure', () => {
    const { where, run } = figure();
    run('gym-slip-l', 1);
    expect(where(FB.handL).y).toBeCloseTo(BAR, 1);
    expect(where(FB.handR).y).toBeLessThan(BAR - 0.15);
});
test('in the plank the hands are on the ground, the head forward and low, and it leans the way it is told', () => {
    const { where, run } = figure();
    run('gym-planka0', 1.2);
    for (const h of [FB.handR, FB.handL]) expect(where(h).y).toBeLessThan(0.16);
    expect(where(FB.smile).z).toBeLessThan(-1);
    expect(where(FB.body).y).toBeGreaterThan(0.15);
    // tipped to the right on the screen, which is the figure's left: that shoulder is the lower one
    const roll = () => where(FB.browR).y - where(FB.browL).y;
    run('gym-planka3', 1);
    expect(roll()).toBeGreaterThan(0.03);
    run('gym-planka-3', 1);
    expect(roll()).toBeLessThan(-0.03);
});
test('a good burpee jumps higher than a hop, and afterwards the figure is its own again', () => {
    const top = (a: string) => { const { where, run } = figure(); run('gym-floor', 0.6); let y = 0; run(a, 0.7, () => { y = Math.max(y, where(FB.legR).y); }); return y; };
    expect(top('gym-leap')).toBeGreaterThan(top('gym-jump') + 0.15);
    expect(top('gym-jump')).toBeGreaterThan(top('gym-hop') + 0.1);
    const { f, run, where } = figure();
    run('gym-hang', 1); run('idle', 1);
    expect(f.bones[FB.root]!.position.length()).toBeLessThan(0.05);
    expect(where(FB.legR).y).toBeCloseTo(f.dims.leg, 1);
});
