import { ShaderLib, UniformsUtils } from 'three';
import { expect, it } from 'vitest';
import '../sky/worldShading.ts';
import { vehicleMaterial } from './material.ts';

it('the dirt and the snow left on a roof know the weather: they stand where it is declared', () => {
    const lib = ShaderLib.standard, s = { uniforms: UniformsUtils.clone(lib.uniforms), vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
    vehicleMaterial.onBeforeCompile(s as never, null as never);
    const declared = s.fragmentShader.indexOf('#include <fog_pars_fragment>'), main = s.fragmentShader.indexOf('void main()');
    expect(declared).toBeGreaterThan(0);
    for (const f of ['float dirtAt(', 'float leftOnRoof(']) {
        const at = s.fragmentShader.indexOf(f);
        expect(at, f).toBeGreaterThan(declared);
        expect(at, f).toBeLessThan(main);
    }
});
