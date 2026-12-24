import { ShaderLib, UniformsUtils } from 'three';
import { expect, it, vi } from 'vitest';
import '../../sky/worldShading.ts';
import { carModel } from './all.ts';
import { PAINT, PANE } from './build.ts';
import { ENDWAYS, dustAt, wearAt } from './wear.ts';

vi.mock('./atlas.ts', async (own) => ({ ...await own<typeof import('./atlas.ts')>(), atlas: () => null }));

it('dust lies low and on the roof, none by the windows, and is never all there is to see', () => {
    for (let x = -10; x < 10; x += 0.37) {
        expect(dustAt([x, 0.5, 1.5])).toBeGreaterThan(0.25);
        expect(dustAt([x, 2.4, 1.5])).toBeLessThan(0.01);
        expect(dustAt([x, 3.8, 0.5])).toBeGreaterThan(0.1);
        for (let y = 0; y < 4.2; y += 0.3) expect(dustAt([x, y, 1.5])).toBeLessThan(0.45);
    }
});

it('stands in the fourth number of the corners’ colours, and tells the panes in front from those at the side', () => {
    expect(wearAt(PANE, [0, 0.5, 1.5], 0)).toBe(1);
    expect(wearAt(PANE, [0, 2, 0], 0.9)).toBe(ENDWAYS);
    const g = carModel('x31First').geo, c = g.getAttribute('color'), k = g.getAttribute('aKind'), n = g.getAttribute('normal');
    let front = 0;
    for (let i = 0; i < c.count; i++) {
        const a = c.getW(i), kind = k.getX(i);
        if (kind === PAINT) expect(a).toBeLessThan(ENDWAYS - 0.005);
        else if (kind === PANE) { if (Math.abs(n.getX(i)) > 0.65) { front++; expect(a).toBeCloseTo(ENDWAYS, 3); } }
        expect(a).toBeGreaterThan(0.5);
    }
    expect(front).toBeGreaterThan(0);
});

it('is worked out in the vertex shader: the pixel only mixes, and asks for the weather after it is declared', async () => {
    const { trainMaterial } = await import('./material.ts'), lib = ShaderLib.toon;
    const s = { uniforms: UniformsUtils.clone(lib.uniforms), vertexShader: lib.vertexShader, fragmentShader: lib.fragmentShader };
    trainMaterial().onBeforeCompile(s as never, null as never);
    expect(s.vertexShader).toMatch(/uniform vec3 uGround;[\s\S]*float lies = /);
    expect(s.fragmentShader).not.toMatch(/float lies = /);
    expect(s.fragmentShader.indexOf('abs( vColor.a - 1.0 )')).toBeGreaterThan(s.fragmentShader.indexOf('#include <fog_pars_fragment>'));
    // the drops: only where there is glass, and no derivative asked for in there
    expect(s.fragmentShader).toMatch(/if \( glassy > 0\.0 \) \{\s+float bead = 0\.0;\s+#ifdef WORLD_SHADING\s+if \( uRain\.y > 0\.02 \) \{\s+vec3 dn = vec3\(/);
});
