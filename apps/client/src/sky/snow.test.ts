import { describe, expect, it } from 'vitest';
import { ShaderChunk } from 'three';
import './worldShading.ts';

describe('snow on the ground', () => {
    const text = ShaderChunk.normal_fragment_maps;
    it('has drifts only where it lies, on level ground, not far off', () => {
        expect(text).toMatch(/float drift = snow \* smoothstep\( 0\.8, 0\.97, up \) \* smoothstep\( 110\.0, 30\.0, length\( vViewPosition \) \);\s+if \( drift > 0\.02 \)/);
    });
    it('glitters by the light that reaches it: not in shadow', () => {
        expect(ShaderChunk.lights_fragment_end).toContain('if ( wxGlitter > 0.0 ) reflectedLight.directDiffuse *=');
    });
    it('has no sine of a large number in its pattern: in Pjätteryd it was stripes', () => {
        expect(text.slice(text.indexOf('// a crystal'), text.indexOf('wxGlitter ='))).not.toContain('sin(');
    });
});
