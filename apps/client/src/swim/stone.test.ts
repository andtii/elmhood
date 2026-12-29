// The big stones in the water: as high as they say, one can hop up them, and they stand in the lake near the shore.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';
import { inKommun, type Kommun } from '@elmhood/protocol';
import { MeshBuilder } from '@elmhood/town-kit';
import { windowOf } from '../world/water/farFiles.ts';
import { cellCorner, lakesOf } from '../world/light/lightWork.ts';
import { STONES } from './places.ts';
import { STEPS, stone } from './stone.ts';

it('a stone is as high and wide as it says, and no step up it is higher than a jump', () => {
    for (const s of STONES) {
        const m = new MeshBuilder();
        stone(m, s, 100, 99.7);
        const p = m.pos;
        let top = 0, low = 999, wide = 0;
        for (let i = 0; i < p.length; i += 3) { top = Math.max(top, p[i + 1]!); low = Math.min(low, p[i + 1]!); wide = Math.max(wide, Math.hypot(p[i]! - s.x, p[i + 2]! - s.z)); }
        expect(top).toBeCloseTo(100 + s.h, 1); expect(low).toBeLessThan(99.7); expect(wide).toBeLessThan(s.r * 2);
        const ups = [0, ...STEPS.map((q) => q[2] * s.h), s.h];
        for (let i = 1; i < ups.length; i++) expect(ups[i]! - ups[i - 1]!).toBeLessThan(0.75);
        expect(m.triangles).toBeLessThan(7000);
    }
});

it('they stand in a lake in the kommun', async () => {
    const kommun = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/kommun.gen.json'), 'utf8')) as Kommun;
    for (const { x, z } of STONES) {
        const tx = Math.floor(x / 250), ty = Math.floor(-z / 250), c = cellCorner(tx, ty), l = lakesOf(null, null, c.x, c.z, await windowOf(tx, ty)).at(x, z);
        expect(l && -l.d).toBeGreaterThan(3); expect(l && -l.d).toBeLessThan(70);
        expect(inKommun(kommun, x, z)).toBe(true);
    }
});
