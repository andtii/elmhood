import { describe, expect, it } from 'vitest';
import { ShaderChunk, ShaderLib } from 'three';
import './worldShading.ts';

describe('snow on the ground', () => {
    const text = ShaderChunk.normal_fragment_maps;
    it('has drifts only where it lies, on level ground, not far off', () => {
        expect(text).toMatch(/float off = length\( vViewPosition \), drift = snow \* smoothstep\( 0\.8, 0\.97, up \) \* smoothstep\( [0-9.]+, [0-9.]+, off \);\s+if \( drift > 0\.02 \)/);
    });
    it('glitters by the light that reaches it: not in shadow', () => {
        expect(ShaderChunk.lights_fragment_end).toContain('if ( wxGlitter > 0.0 ) reflectedLight.directDiffuse *=');
    });
    it('has no sine of a large number in its pattern: in Pjätteryd it was stripes', () => {
        expect(text.slice(text.indexOf('// a crystal'), text.indexOf('wxGlitter ='))).not.toContain('sin(');
    });
    it('asks for no patches where all is white, and for drifts only in the ground that has their picture', () => {
        expect(text).toMatch(/if \( uGround\.x \* wxSnow > 0\.97 && up > 0\.9 && uGround\.z <= 0\.0 && wxPuddle <= 0\.0 \) patches = false;\s+if \( patches \)/);
        // and there the snow is whole with the patches' middle, 0.5, and with their most, 1
        for (const p of [0.5, 1]) expect(0.97 * 1.35 - p).toBeGreaterThanOrEqual(0.3);
        const drifts = text.slice(text.indexOf('#ifdef SNOW_DRIFTS'), text.indexOf('#endif', text.indexOf('#ifdef SNOW_DRIFTS')));
        expect(drifts).toContain('tDrifts'); expect(drifts).not.toMatch(/\b(sin|cos|normalize)\(/);
    });
    it('gets into the sides of a hedge by names three.js still has there', () => {
        // (nature/materials.ts, snowInLeaves: its shader is put together in the browser only)
        expect(ShaderChunk.map_fragment).toContain('vec4 sampledDiffuseColor = texture2D( map, vMapUv );');
        const { fragmentShader } = ShaderLib.lambert, map = fragmentShader.indexOf('#include <map_fragment>');
        expect(map).toBeGreaterThan(0);
        expect(fragmentShader.indexOf('#include <normal_fragment_maps>')).toBeGreaterThan(map);
    });
});
