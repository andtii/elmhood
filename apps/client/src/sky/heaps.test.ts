import { describe, expect, it } from 'vitest';
import { CLOUD_SIZE, cloudPixels } from '../world/ground/pixels.ts';
import { makeDome } from './dome.ts';
import { HEAPS_GLSL } from './heaps.ts';
import { cloudIn } from './passing.ts';
import { makeRainbow } from './rainbow.ts';

/** The shader's own functions, run here: GLSL's sums of these few lines, with the picture read as the graphics card reads it. */
function run(cloud: number, grey: number, drift: [number, number]) {
    const S = CLOUD_SIZE, data = cloudPixels();
    const px = (i: number, j: number, k: number) => data[(((j % S) + S) % S * S + ((i % S) + S) % S) * 4 + k]! / 255;
    const read = (u: number, v: number, k: number) => {
        const x = (u - Math.floor(u)) * S - 0.5, y = (v - Math.floor(v)) * S - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j;
        return (px(i, j, k) * (1 - a) + px(i + 1, j, k) * a) * (1 - b) + (px(i, j + 1, k) * (1 - a) + px(i + 1, j + 1, k) * a) * b;
    };
    const num = (name: string) => [...HEAPS_GLSL.match(new RegExp(`${name}\\(.*`))![0].slice(name.length).matchAll(/(?<![\w.])\d+\.?\d*/g)].map((m) => Number(m[0]));
    const [rise] = num('cloudAt'), [c1, c2, , c3, f1, f2, , f3] = num('cloudCurl'), [s1, s2] = num('cloudSwell'), [none, full, swells] = num('cloudEdge'), [, , size] = num('cloudHeap');
    return (d: { x: number; y: number; z: number }) => {
        const u = d.x / (d.y + rise!), v = d.z / (d.y + rise!), [p, q] = drift;
        const curl = (read(u * c1! + p * c2!, v * c1! + q * c2!, 2) - 0.5) * c3! + (read(u * f1! + p * f2!, v * f1! + q * f2!, 2) - 0.5) * f3!;
        const edge = none! + (full! - none!) * cloud + (read(u * s1! + p * s2!, v * s1! + q * s2!, 1) - 0.5) * swells! * (1 - grey);
        const t = Math.max(0, Math.min(1, (read(u * size! + p, v * size! + q, 0) + curl * 0.55 - edge) / 0.1));
        return t * t * (3 - 2 * t);
    };
}

describe('where the clouds lie', () => {
    it('is the same in the shader and on the page', () => {
        const c = { data: cloudPixels(), width: CLOUD_SIZE };
        let seen = 0;
        for (const [cloud, grey] of [[0.4, 0], [0.7, 0.3]] as const) {
            const shader = run(cloud, grey, [0.31, -0.12]);
            // (well up, where all of the fine curls are there)
            for (let a = 0; a < 6.28; a += 0.21) for (const y of [0.35, 0.6, 0.85]) {
                const r = Math.sqrt(1 - y * y), d = { x: r * Math.cos(a), y, z: r * Math.sin(a) }, k = cloudIn(c, d, { x: 0.31, y: -0.12 }, cloud, grey);
                expect(k).toBeCloseTo(shader(d), 6);
                if (k > 0.5) seen++;
            }
        }
        expect(seen).toBeGreaterThan(10);
    });
    it('is one piece of shader for the sky and the rainbow behind it', () => {
        const d = makeDome(), b = makeRainbow(d.uniforms);
        for (const m of [d.mat, b.mesh.material as typeof d.mat]) {
            expect(m.fragmentShader).toContain(HEAPS_GLSL);
            expect(m.fragmentShader.replace(HEAPS_GLSL, '')).not.toContain('texture2D(uNoise, uv * 0.');
        }
        b.dispose(); d.dispose();
    });
});
