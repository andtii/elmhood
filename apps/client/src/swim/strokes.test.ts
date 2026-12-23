import { Object3D } from 'three';
import { expect, it, vi } from 'vitest';
import { makeFigureAnimator } from '../kuller/animate.ts';
import { buildFigure, FB } from '../kuller/figure.ts';
import { DEFAULT_LOOK } from '../kuller/look.ts';
import * as clock from '../net/clock.ts';
import { SWIM, SWIM_FAST } from './rules.ts';

it('pulls and kicks below water, alternates at speed and rolls for air only at the surface', () => {
    const { mesh, bones, dims } = buildFigure(DEFAULT_LOOK);
    const now = vi.spyOn(clock, 'serverNow');
    try {
        const swimmer = makeFigureAnimator(bones, dims, new Object3D());
        const pose = (ms: number, speed: number, anim = 'swim-under', id = 0) => {
            now.mockReturnValue(ms);
            for (let i = 0; i < 50; i++) swimmer.update(1 / 30, speed, anim, 0, 0, id);
        };
        const left = bones[FB.handL], right = bones[FB.handR];
        pose(0, SWIM);
        const extended = left.position.y;
        pose(0, SWIM, 'swim-under', 1);
        expect(extended - left.position.y).toBeGreaterThan(0.5 * dims.k);
        pose(1400, SWIM, 'swim-under', 1);
        expect(extended - left.position.y).toBeGreaterThan(0.5 * dims.k);
        pose(350, SWIM);
        expect(right.position.x - left.position.x).toBeGreaterThan(0.8 * dims.k);
        pose(700, SWIM);
        expect(extended - left.position.y).toBeGreaterThan(0.6 * dims.k);
        expect(left.position.y).toBeCloseTo(right.position.y, 2);
        expect(bones[FB.legR].rotation.z - bones[FB.legL].rotation.z).toBeGreaterThan(0.65);
        pose(1400, SWIM_FAST);
        expect(right.position.y - left.position.y).toBeGreaterThan(0.8 * dims.k);
        pose(2100, SWIM_FAST);
        expect(left.position.y - right.position.y).toBeGreaterThan(0.8 * dims.k);
        pose(2450, SWIM_FAST);
        expect(bones[FB.legR].rotation.x - bones[FB.legL].rotation.x).toBeGreaterThan(0.5);
        const under = bones[FB.body].rotation.y;
        pose(2450, SWIM_FAST, 'swim');
        expect(bones[FB.body].rotation.y - under).toBeGreaterThan(0.5);
        pose(2450, SWIM, 'swim-float');
        expect(bones[FB.root].rotation.x).toBeCloseTo(-1.2, 2);
        expect(left.position.y).toBeCloseTo(extended, 2);
        pose(2450, 0, 'swim-float');
        expect(bones[FB.root].rotation.x).toBeCloseTo(0, 2);
        expect(left.position.y).toBeLessThan(extended - 0.3 * dims.k);
    } finally { now.mockRestore(); mesh.skeleton.dispose(); mesh.geometry.dispose(); }
});
