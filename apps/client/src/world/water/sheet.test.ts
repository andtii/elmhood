import type { BufferAttribute } from 'three';
import { letGo } from '../letGo.ts';
import { sampleGrid } from '../../../../../packages/protocol/src/pastEdge.ts';
import { expect, it } from 'vitest';
import { detailWater, waterSheet } from './sheet.ts';
import { surfaceAt } from './surface.ts';
import { waveAt } from './waves.ts';
import { environment } from '../../sky/environment.ts';
import { windVector } from '../../sky/weather.ts';

it('borrows detail near the eye, returns it far away and uses the same shelter as a swimmer', () => {
    const level = 136.38;
    const grid = { step: 5, n: 3, origin: [0, 0] as const, heights: [level, level-1, level-2, level, level-1, level-2, level, level-1, level-2] };
    const sheet = waterSheet([0,level,0, 0,level,10, 10,level,10, 10,level,0], [0,1,2, 0,2,3], grid, 'test');
    try {
        const uploaded = () => {
            letGo(sheet.object);
            for (const attr of Object.values(sheet.object.geometry.attributes) as BufferAttribute[]) {
                attr.onUploadCallback();
                expect(attr.array.length).toBeGreaterThan(0);
            }
        };
        const base = sheet.base;
        uploaded();
        detailWater(2, 2);
        const fine = sheet.object.geometry;
        uploaded();
        expect(fine.drawRange.count).toBeGreaterThan(base.getAttribute('position').count);
        const p = fine.getAttribute('position'), info = fine.getAttribute('aLake');
        const wind = windVector(1, environment.windDirection, { x: 0, z: 0 });
        for (let i = 0; i < fine.drawRange.count; i++) {
            const x = p.getX(i), z = p.getZ(i);
            const depth = level - sampleGrid(grid, x, z);
            expect(info.getX(i)).toBeCloseTo(depth, 4);
            const high = waveAt(x, z, 42, environment.wind, Infinity, undefined, wind);
            expect(high * info.getY(i)).toBeCloseTo(surfaceAt(x, z, 42, depth, level), 5);
        }
        detailWater(500, 300);
        expect(sheet.object.geometry).toBe(base);
        detailWater(0, 0);
        expect(sheet.object.geometry).toBe(fine);
    } finally { sheet.dispose(); }
});
