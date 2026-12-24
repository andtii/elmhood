// What is inside a bus goes by its own lamps: three's shader has the places they are written in, and the next-stop display has a back.
import { ShaderLib, type WebGLProgramParametersWithUniforms, type WebGLRenderer } from 'three';
import { expect, it } from 'vitest';
import { busModels } from '../buses/models.ts';
import { buildShell } from '../buses/interior.ts';
import { seatPlan } from '../buses/seats.ts';
import { cabinLight, insideMaterial } from './insideMaterial.ts';

it('is lit by its own ceiling, and little by the street lamps it passes', () => {
    const s = { uniforms: {} as Record<string, unknown>, vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
    insideMaterial.onBeforeCompile(s as unknown as WebGLProgramParametersWithUniforms, null as unknown as WebGLRenderer);
    expect(s.uniforms.uCabin).toBe(cabinLight);
    expect(s.fragmentShader).toMatch(/uCabin;\s+totalEmissiveRadiance/);
    // (after three's own, where sky/worldShading.ts has added the lamps' light)
    expect(s.fragmentShader).toMatch(/#include <lights_fragment_end>\s+#ifdef WORLD_SHADING\s+reflectedLight\.indirectDiffuse -= diffuseColor\.rgb \* wxLampLight/);
});

it('the next-stop display has a case behind it, wider and higher than its face', () => {
    for (const [name, { spec: m }] of Object.entries(busModels())) {
        const p = seatPlan(m), at = buildShell(m, p).getAttribute('position');
        let x = 0, lo = Infinity, hi = -Infinity;
        for (let i = 0; i < at.count; i++) if (Math.abs(at.getZ(i) - (p.cab + 0.045)) < 1e-4) { x = Math.max(x, at.getX(i)); lo = Math.min(lo, at.getY(i)); hi = Math.max(hi, at.getY(i)); }
        expect(x, name).toBeGreaterThan(0.8);
        expect(lo, name).toBeLessThan(p.ceil - 0.2 - 0.0615);
        expect(hi, name).toBeGreaterThan(p.ceil - 0.2 + 0.0615);
    }
});
