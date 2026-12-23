import { ShaderLib, UniformsUtils } from 'three';
import { expect, it } from 'vitest';
import '../sky/worldShading.ts';
import { vehicleMaterial } from './material.ts';

it('the dirt knows the weather: it stands where the weather is declared', () => {
    const lib = ShaderLib.standard, s = { uniforms: UniformsUtils.clone(lib.uniforms), vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
    vehicleMaterial.onBeforeCompile(s as never, null as never);
    const declared = s.fragmentShader.indexOf('#include <fog_pars_fragment>'), main = s.fragmentShader.indexOf('void main()');
    const at = s.fragmentShader.indexOf('float dirtAt(');
    expect(declared).toBeGreaterThan(0);
    expect(at).toBeGreaterThan(declared);
    expect(at).toBeLessThan(main);
});
