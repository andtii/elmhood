import { describe, expect, it } from 'vitest';
import { BoxGeometry, Group, Mesh, MeshStandardMaterial, ShaderLib } from 'three';
import { clearFog, reach, seenFromAfar } from './landmark.ts';

describe('landmarks', () => {
    it('are seen farther than the town on a clear day, and no farther in fog', () => {
        expect(reach(900)).toBe(2700);
        expect(reach(63)).toBe(63);
        for (let far = 60; far < 900; far += 20) expect(reach(far + 20)).toBeGreaterThan(reach(far));
    });

    it("replace the fog in three's own shaders", () => {
        const s = { vertexShader: ShaderLib.standard.vertexShader, fragmentShader: ShaderLib.standard.fragmentShader };
        clearFog(s);
        expect(s.vertexShader).toContain('vLmY = (');
        expect(s.fragmentShader).not.toContain('#include <fog_fragment>');
        expect(s.fragmentShader).toContain('uniform float uFoot');
    });

    it('keep what a material did to its shader before, and change one that is used twice once', () => {
        let calls = 0;
        const mat = new MeshStandardMaterial();
        mat.onBeforeCompile = () => { calls++; };
        mat.customProgramCacheKey = () => 'mine';
        const root = new Group();
        root.add(new Mesh(new BoxGeometry(), mat), new Mesh(new BoxGeometry(), mat));
        seenFromAfar(root, 12);
        const s = { uniforms: {} as Record<string, { value: number }>, vertexShader: '', fragmentShader: '' };
        mat.onBeforeCompile(s as never, null as never);
        expect(calls).toBe(1);
        expect(s.uniforms.uFoot!.value).toBe(12);
        expect(mat.customProgramCacheKey()).toBe('mine landmark');
    });
});
