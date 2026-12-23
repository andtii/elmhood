import { describe, expect, it } from 'vitest';
import { ShaderChunk, ShaderLib } from 'three';
import { rainfall } from './worldShading.ts';

describe('puddles', () => {
    it('have rings only while it rains, in the pool, near by', () => {
        const text = ShaderChunk.normal_fragment_maps;
        expect(text).toMatch(/float close = smoothstep\( 16\.0, 6\.0, length\( vViewPosition \) \) \* pool \* uRain\.y;\s+if \( close > 0\.01 \)/);
        expect(ShaderLib.standard.uniforms.uRain!.value).toBe(rainfall);
        expect(rainfall.clone()).toBe(rainfall);      // each material reads the one that Sky.tsx sets
    });
    it('mirror the sky, by day a pale one and by night less of it (all mirror, they were black holes in the road), and take less of the lamps\' light than the street', () => {
        const text = ShaderChunk.normal_fragment_maps;
        expect(text).toContain('metalnessFactor = max( metalnessFactor, ( 0.86 - 0.42 * uLampMap.w ) * pool );');
        // (three makes the mirror of the metalness after this, in lights_physical_fragment)
        const f = ShaderLib.standard.fragmentShader, at = (c: string) => f.indexOf(`#include <${c}>`);
        expect(at('metalnessmap_fragment')).toBeLessThan(at('normal_fragment_maps'));
        expect(at('normal_fragment_maps')).toBeLessThan(at('lights_physical_fragment'));
        expect(ShaderChunk.lights_fragment_end).toContain('( 1.0 - 0.38 * wxPool )');
    });
});
