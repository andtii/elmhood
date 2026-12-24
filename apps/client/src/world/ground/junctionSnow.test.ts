// Ploughed snow where streets meet: the lanes go by the streets' own edges, only inside a car park is the distance measured from the edge of all the
// asphalt, and in the junction itself there are no lanes, which would lie in rings.
import { expect, it } from 'vitest';
import { resolve } from 'node:path';
import { loadedTile } from '../../../../../tools/scripts/loadedTiles.ts';
import { SurfaceBuilder } from './builder.ts';
import { carriageway, inRing } from './carriageway.ts';
import { SALT_LEFT, lying } from './plough.ts';
import { buildRoads } from './roads.ts';
import { SALTED, SURF } from './surf.ts';

it('no street, junction or roundabout is deeper than its own edges say; car parks that lie side by side are', () => {
    let streets = 0, lots = 0;
    for (const id of ['+1_+1', '+2_-2', '+0_-1', '-4_-2', '-2_-1']) {
        const { t, streets: data } = loadedTile(resolve(process.cwd(), '../..'), id)!, own = carriageway(t, data?.aprons), drawn = buildRoads(t, new SurfaceBuilder(), new SurfaceBuilder(), data);
        const { fc, parking } = own, other: string[] = [];
        for (let k = 0; k < fc.d.length; k++) {
            if (fc.d[k]! >= 0) continue;
            const x = fc.minX + (k % fc.n), z = fc.minZ + Math.floor(k / fc.n), lot = parking.some((p) => inRing([x, z], p.ring));
            if (!lot) { streets++; if (drawn.d[k]! < fc.d[k]! - 1e-6) other.push(`${x}, ${z}`); } else if (drawn.d[k]! < fc.d[k]! - 0.5) lots++;
        }
        expect(other, id).toEqual([]);
    }
    expect(streets).toBeGreaterThan(20_000); expect(lots).toBeGreaterThan(1000);
});

it('a junction has little snow all over and no lanes, a street by itself its lanes', () => {
    const { t, streets } = loadedTile(resolve(process.cwd(), '../..'), '+21_+39')!, b = new SurfaceBuilder();
    buildRoads(t, b, new SurfaceBuilder(), streets);
    // (Gemlagatan comes out on Växjövägen in Diö)
    const at = [5376.6, -9975.3] as const;
    // (the metre by the kerb has its own snow, by how far it is from it)
    const near: number[] = [];
    for (let i = 0; i < b.pos.length / 3; i++) if (Math.abs(b.srf[i * 3]! - SURF.asphalt) < 0.1 && b.srf[i * 3 + 2]! > 1.01 && Math.hypot(b.pos[i * 3]! - at[0], b.pos[i * 3 + 2]! - at[1]) < 2.5) near.push(b.srf[i * 3 + 2]!);
    expect(near.length).toBeGreaterThan(2);
    // (told as how much may lie, `lying`, not as a distance)
    for (const v of near) { expect(v).toBeGreaterThan(lying(0) - 1e-6); expect(v).toBeLessThan(lying(0.35)); }
});

it('a national road is bare past a small street that comes out on it, and the street has its snow again some metres off', () => {
    const { t, streets } = loadedTile(resolve(process.cwd(), '../..'), '+53_+65')!, b = new SurfaceBuilder();
    buildRoads(t, b, new SurfaceBuilder(), streets);
    // (by Eneryda)
    const at = [13329.24, -16373.19] as const, said: number[] = [], streetToo: number[] = [];
    for (let i = 0; i < b.pos.length / 3; i++) {
        const type = b.srf[i * 3]!, z = b.srf[i * 3 + 2]!, off = Math.hypot(b.pos[i * 3]! - at[0], b.pos[i * 3 + 2]! - at[1]);
        if (off > 25 || type > 0.5) continue;
        if (Math.abs(type - SURF.asphalt - SALTED) < 1e-6 && z > lying(0) - 1e-6) said.push(z - lying(0));
        if (type < 1e-6) streetToo.push(z);
    }
    expect(said.length).toBeGreaterThan(5);
    expect(Math.max(...said)).toBeLessThan(SALT_LEFT + 1e-6);
    expect(streetToo.length).toBeGreaterThan(5);
});
