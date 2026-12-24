import { expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';

vi.mock('../device.ts', async (original) => ({ ...await original<typeof import('../device.ts')>(), LITEST: true }));
import { Color, Vector2, type Mesh, type ShaderMaterial, type Texture } from 'three';
import { makeCurtain, showerShaders } from './curtain.ts';

const main = (f: string) => f.slice(f.indexOf('void main'));

it('a pixel of a shower on a phone is given its colour and works nothing out', () => {
    const none = { value: null as unknown as Texture };
    const c = makeCurtain({ uCloudLit: { value: new Color() }, uDrift: { value: new Vector2() }, uNoise: none } as unknown as Parameters<typeof makeCurtain>[0]);
    const m = (c.mesh as Mesh).material as ShaderMaterial;
    expect(m.fragmentShader).toBe(showerShaders(true).frag);
    expect(main(m.fragmentShader).replace(/\s+/g, ' ')).toBe('void main() { gl_FragColor = vLook; }');
    expect(m.vertexShader).toMatch(/vLook = .*look\(\)/);
    c.dispose();
});
it('elsewhere the cloud and the streaks are looked up in each pixel', () => {
    const { vert, frag } = showerShaders(false);
    expect(frag).toMatch(/gl_FragColor = look\(\)/);
    expect(vert).not.toContain('look()');
});
it("nothing of it is in the sky's own shader, which phones have", () => {
    for (const f of ['dome.ts', 'heaps.ts', 'worldShading.ts']) expect(readFileSync(`src/sky/${f}`, 'utf8')).not.toMatch(/curtain|uShower/i);
});
