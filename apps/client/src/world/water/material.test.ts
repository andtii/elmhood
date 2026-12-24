import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { waterMaterial } from './material.ts';

// Use only the Three chunks patched by water, so unrelated lighting changes
// don't invalidate the byte-for-byte reference from main (89b14bd11).
function source(material: ReturnType<typeof waterMaterial>) {
    const shader = {
        uniforms: {},
        vertexShader: '#include <common>\n#include <begin_vertex>',
        fragmentShader: '#include <common>\n#include <normal_fragment_maps>\n#include <opaque_fragment>',
    };
    material.onBeforeCompile(shader as never, null as never);
    return shader;
}

it('keeps the lake vertex and fragment source identical to main before the brook', () => {
    const lake = source(waterMaterial());
    const digest = (text: string) => createHash('sha256').update(text).digest('hex');
    // After reviewing an intentional lake shader change, run this file in Vitest.
    // Copy the Received hash into the matching assertion and rerun. If both
    // changed, the fragment mismatch appears once the vertex assertion passes.
    expect(digest(lake.vertexShader)).toBe('072c2ac07447a6b3f495e3f1705d70fb6f1fe9c4d4aea38f909d8cdc691f2558');
    expect(digest(lake.fragmentShader)).toBe('328f1e76069f35048e4f44ae0ce65c10731c68170c74fa2c60f540ae0ff0315f');
});

it('caches separate programs and chooses per fragment only on mixed meshes', () => {
    const kinds = ['lake', 'mixed', 'brook'] as const;
    const programs = kinds.map(kind => waterMaterial(kind));
    expect(new Set(programs.map(m => m.customProgramCacheKey())).size).toBe(3);
    for (const kind of kinds) {
        const m = waterMaterial(kind);
        expect(m).toBe(waterMaterial(kind));
        const { vertexShader, fragmentShader } = source(m);
        expect(vertexShader.includes('attribute float aRoom;')).toBe(kind === 'lake');
        expect(fragmentShader.includes('vFlow > 0.')).toBe(kind === 'mixed');
        expect(fragmentShader.includes('pebbles(')).toBe(kind !== 'lake');
        expect(fragmentShader.includes('uFronts[i]')).toBe(kind !== 'brook');
    }
});
