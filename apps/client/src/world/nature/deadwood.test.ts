// Stumps and fallen trunks: every triangle faces out, or one would look into them, and none of their bark's picture is another's.
import { Vector3 } from 'three';
import { expect, it } from 'vitest';
import { log, stump } from './deadwood.ts';
import { barkU } from './placement.ts';

it.each([['stump', stump(), 'plates'], ['log', log(), 'plates']] as const)('a %s faces outwards all round, in its bark and its wood', (_, g, bark) => {
    const at = (name: string, i: number) => new Vector3().fromBufferAttribute(g.getAttribute(name), i), ix = g.index!.array, uv = g.getAttribute('uv'), of = [barkU(bark), barkU('ridges')];
    for (let k = 0; k < ix.length; k += 3) {
        const [a, b, c] = [ix[k]!, ix[k + 1]!, ix[k + 2]!], p = at('position', a), face = at('position', b).sub(p).cross(at('position', c).sub(p));
        expect(face.dot(at('normal', a).add(at('normal', b)).add(at('normal', c)))).toBeGreaterThan(0);
        expect(of.some(([u0, u1]) => [a, b, c].every((i) => uv.getX(i) > u0 - 1e-6 && uv.getX(i) < u1 + 1e-6))).toBe(true);
    }
    expect(ix.length / 3).toBeLessThan(420);
});
