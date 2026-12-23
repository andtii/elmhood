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
});
