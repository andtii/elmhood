import { describe, expect, it } from 'vitest';
import { ShaderChunk } from 'three';
import { cheaper } from './worldShading.ts';

describe('three\'s shaders, rewritten', () => {
    it('every piece was found (a new three may have worded it otherwise: then look at it again)', () => {
        expect(cheaper).toEqual({ shadowTurn: true, noShadow: true, mattSky: true });
    });

    it('the shadow map is looked at in the same five places as before', () => {
        const text = ShaderChunk.shadowmap_pars_fragment, looks = [...text.matchAll(/turn \* vec2\( (-?[\d.]+), (-?[\d.]+) \)/g)].map((m) => [+m[1]!, +m[2]!] as const);
        expect(looks).toHaveLength(5);
        for (const phi of [0, 1.1, 4]) looks.forEach(([x, y], k) => {
            // three's vogelDiskSample
            const r = Math.sqrt((k + 0.5) / 5), a = k * 2.399963229728653 + phi;
            expect(Math.cos(phi) * x - Math.sin(phi) * y).toBeCloseTo(Math.cos(a) * r, 5);
            expect(Math.sin(phi) * x + Math.cos(phi) * y).toBeCloseTo(Math.sin(a) * r, 5);
        });
    });

    it('a matt surface\'s reflection is three\'s own: the sky at its blurriest, along the normal', () => {
        expect(ShaderChunk.envmap_common_pars_fragment).toContain('return ENVMAP_MAX_LOD * r * ( 2.0 - r );');
        expect(ShaderChunk.envmap_physical_pars_fragment).toContain('vec4 envMapColor = textureLod( envMap, envMapRotation * worldNormal, ENVMAP_MAX_LOD );');
        expect(ShaderChunk.envmap_physical_pars_fragment).toContain('reflectVec = normalize( mix( reflectVec, normal, pow4( roughness ) ) );');
    });
});
