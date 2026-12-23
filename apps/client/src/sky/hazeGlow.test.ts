import { describe, expect, it } from 'vitest';
import { PointsMaterial, ShaderLib } from 'three';
import { aloft, glowIn, hazy, inFog, updateLamps } from './lamps.ts';

describe('the glow round lamps in fog', () => {
    it('is as ever in clear air, and wide and soft in fog', () => {
        updateLamps(0, 0, 1, 0);
        expect(hazy.value).toBe(0);
        expect(glowIn(hazy.value)).toEqual({ size: 1, strong: 1 });
        updateLamps(0, 0, 1, 0.85);
        expect(glowIn(hazy.value).size).toBeGreaterThan(2);
        expect(glowIn(hazy.value).strong).toBeLessThan(0.8);
        updateLamps(0, 0, 0);
    });
    it('grows in falling snow too, a little in rain, and never beyond a thick fog\'s', () => {
        const at = (fog: number, rain: number, snowfall: number) => { updateLamps(0, 0, 1, aloft({ fog, rain, snowfall })); return glowIn(hazy.value).size; };
        expect(at(0, 0, 0)).toBe(1); expect(at(0, 0, 0.7)).toBeGreaterThan(1.8); expect(at(0, 0.7, 0)).toBeGreaterThan(1.1);
        expect(at(0, 0.7, 0)).toBeLessThan(at(0, 0, 0.7)); expect(at(0, 0, 1)).toBeLessThan(at(0.85, 0, 0)); expect(at(0.85, 0, 1)).toBe(at(0.85, 0, 0));
        updateLamps(0, 0, 0);
    });
    it('never fills the picture near by, whatever three writes', () => {
        const s = { ...ShaderLib.points, uniforms: {} };
        inFog(new PointsMaterial(), 5).onBeforeCompile(s as never, null as never);
        // (after an update of three: the size is set before this place, and `scale` is half the picture's height)
        expect(s.vertexShader.indexOf('gl_PointSize = min(')).toBeGreaterThan(s.vertexShader.indexOf('gl_PointSize *= ( scale'));
        expect(s.fragmentShader).toContain('fogFactor ), uHazy )');
    });
});
