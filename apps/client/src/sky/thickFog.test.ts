import { describe, expect, it } from 'vitest';
import { ShaderChunk, ShaderLib } from 'three';
import { thickFog } from './worldShading.ts';

const smoothstep = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };

describe('thick fog', () => {
    it('is told to three\'s haze as the depth at which that gives what the fog takes, metre for metre', () => {
        const near = 3, far = 94, reach = 45;
        for (const d of [0, 2, 10, 30, 60, 94, 150, 400, 5000]) {
            const fogged = 1 - Math.exp(-d / reach), depth = near + (far - near) * (0.5 - Math.sin(Math.asin(1 - 2 * fogged) / 3));
            expect(smoothstep(near, far, depth), `${d} m`).toBeCloseTo(fogged, 5);
        }
        expect(ShaderChunk.fog_vertex).toContain('0.5 - sin( asin( 1.0 - 2.0 * fogged ) / 3.0 )');
        // (what it is the inverse of: after an update of three, look at both)
        expect(ShaderChunk.fog_fragment).toContain('smoothstep( fogNear, fogFar, vFogDepth )');
    });
    it('is worked out at the corners, in every material with the haze', () => {
        expect(ShaderChunk.fog_fragment).not.toContain('uThickFog');
        for (const lib of ['standard', 'lambert', 'toon', 'basic', 'points'] as const) expect(ShaderLib[lib].uniforms.uThickFog!.value).toBe(thickFog);
    });
});
