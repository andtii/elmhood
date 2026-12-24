import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ShaderChunk, ShaderLib } from 'three';
import { pointsAt } from '../sky/headlights.ts';
import { light } from '../sky/materials.ts';
import { torch, torchWay } from '../sky/worldShading.ts';
import { lean } from './others.ts';
import { flashlight, headlamps, shine, shining, toggleFlashlight } from './state.ts';

vi.mock('../ambience/synth.ts', () => ({ synth: () => ({ tone() {}, hiss() {} }) }));

const night = (n: number) => { light.night = n; shine(true, 0, 0, 0, 0, 0); };

describe('the flashlight', () => {
    beforeEach(() => { night(1); if (flashlight.on) toggleFlashlight(); });

    it('is turned on and off in the dark, and this device remembers it', () => {
        expect([flashlight.dark, flashlight.on, shining()]).toEqual([true, false, false]);
        toggleFlashlight();
        expect(localStorage.getItem('elmhood:flashlight')).toBe('1');
        expect(shine(true, 0, 0, 0, 0, 0) && shining()).toBe(true);
        toggleFlashlight();
        expect(localStorage.getItem('elmhood:flashlight')).toBeNull();
        expect(shine(true, 0, 0, 0, 0, 0) || shining()).toBe(false);
    });

    it('does nothing by day, goes out at dawn and is lit again the next evening', () => {
        toggleFlashlight();
        night(0);
        expect([flashlight.dark, flashlight.on, shining()]).toEqual([false, true, false]);
        toggleFlashlight();
        expect(flashlight.on).toBe(true);
        night(1);
        expect(shining()).toBe(true);
    });

    it('is out while there is no hand for it (a seat in a train, a game\'s own picture)', () => {
        toggleFlashlight();
        expect(shine(false, 0, 0, 0, 0, 0) || shining()).toBe(false);
    });

    it('shines from the right hand, the way one looks', () => {
        toggleFlashlight();
        shine(true, 10, 100, 20, 0, 0);          // facing north (-z): the right hand is east
        expect(torch.x).toBeGreaterThan(10); expect(torch.z).toBeLessThan(20); expect(torch.y).toBeCloseTo(101.05);
        expect(torchWay.z).toBeCloseTo(-1);
        shine(true, 10, 100, 20, -Math.PI / 2, 0.5);   // east, looking up
        expect(torchWay.x).toBeCloseTo(Math.cos(0.5)); expect(torchWay.y).toBeCloseTo(Math.sin(0.5)); expect(torch.z).toBeGreaterThan(20);
    });

    it('is the headlamps\' of the car one drives, which nobody sees as a flashlight, only in the dark', () => {
        shine(false, 0, 0, 0, 0, 0);
        headlamps(10, 100, 20, 0, 0);            // facing north (-z)
        expect(torch.w).toBe(2); expect(shining()).toBe(false);
        expect(torch.x).toBe(10); expect(torch.z).toBeCloseTo(17.6); expect(torchWay.y).toBeLessThan(0);
        headlamps(10, 100, 20, 0, 0.2);          // uphill
        expect(torch.y).toBeGreaterThan(101); expect(torchWay.y).toBeGreaterThan(0.1);
        night(0); headlamps(10, 100, 20, 0, 0);
        expect(torch.w).toBe(0);
    });

    it('is one light every lit material shares, asked for only where it is dark', () => {
        for (const lib of ['standard', 'lambert', 'toon'] as const) expect(ShaderLib[lib].uniforms.uTorch!.value).toBe(torch);
        expect(torch.clone()).toBe(torch);
        const text = ShaderChunk.lights_fragment_end;
        expect(text.indexOf('uLampMap.w > 0.001')).toBeLessThan(text.indexOf('uTorch.w > 0.0'));
    });
});

describe('the others\' flashlights', () => {
    it('glare only at whom they point at', () => {
        expect(pointsAt(0, 0, 0, 0, -10)).toBe(true);
        expect(pointsAt(0, 0, 0, 0, 10)).toBe(false);
        expect(pointsAt(0, 0, 0, 10, 0)).toBe(false);
    });

    it('light the ground as it leans, and a floor flat', () => {
        const hill = (_x: number, z: number) => 100 - z * 0.2;
        expect(lean(hill, 0, 100, 0, 0)).toBeCloseTo(Math.atan(0.2));
        expect(lean(hill, 0, 100, 0, Math.PI)).toBeCloseTo(-Math.atan(0.2));
        expect(lean(hill, 0, 103, 0, 0)).toBe(0);
        expect(lean(() => null, 0, 100, 0, 0)).toBe(0);
    });
});
