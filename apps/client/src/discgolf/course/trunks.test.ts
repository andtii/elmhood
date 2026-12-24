// A tree measured in a photo or by the laser (a course's `trees`) stops a disc and a player where it is
// drawn: through the same steps as a loading tile, the scattered trees cleared off the lanes first.
import { beforeAll, describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import RAPIER from '@dimforge/rapier3d-compat';
import { discSpec, sampleGrid, type DiscSpec } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { PlayerBody, RADIUS } from '../../physics/playerBody.ts';
import { trunkTrimesh } from '../../physics/trunks.ts';
import { clearTrees } from '../../world/nature/clearings.ts';
import { placeTrees, trunkColliders, withMeasuredTrees, type MeasuredTree } from '../../world/nature/placement.ts';
import { launch, release, step, type Cast } from '../flight.ts';
import { clearingsOf, courseTrees, COURSES } from './courses.ts';

beforeAll(async () => { await RAPIER.init(); });

const ID = '+2_-3';
const tile = JSON.parse(readFileSync(resolve(process.cwd(), '../../town/tiles', ID, 'tile.gen.json'), 'utf8')) as GenTile;
// a beech and a spruce of our own, on a lane, and those the tile's courses have
const own: MeasuredTree[] = [[600, 669, 25, 4.4, 'linden'], [640, 664, 26, 3.6, 'spruce']];

describe('a measured tree by a disc golf lane', () => {
    const measured = [...own, ...courseTrees.get(ID) ?? []];
    const grown = withMeasuredTrees(clearTrees(tile, COURSES.flatMap(clearingsOf)), measured);
    const trunks = trunkColliders(placeTrees(grown)).subarray((grown.trees.length - measured.length) * 5);
    /** One trunk and level ground at its foot. */
    const world = (i: number) => {
        const w = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), [x, z] = measured[i]!, y = sampleGrid(tile.terrain[0]!, x, z);
        w.timestep = 1 / 60;
        w.createCollider(RAPIER.ColliderDesc.cuboid(30, 1, 30).setTranslation(x, y - 1, z));
        const m = trunkTrimesh(trunks.slice(i * 5, i * 5 + 5));
        w.createCollider(RAPIER.ColliderDesc.trimesh(m.vertices, m.indices));
        w.step();
        return { w, x, y, z, r: trunks[i * 5 + 3]! };
    };

    it('stands where it was measured, after the lane is cleared', () => {
        measured.forEach(([x, z], i) => expect(Math.hypot(trunks[i * 5]! - x, trunks[i * 5 + 2]! - z), `tree ${i}`).toBeLessThan(0.01));
    });
    it('knocks a disc down, and stops who runs into it', () => {
        measured.forEach((_, i) => {
            const { w, x, y, z, r } = world(i);
            const cast: Cast = (ox, oy, oz, dx, dy, dz, len) => {
                const hit = w.castRayAndGetNormal(new RAPIER.Ray({ x: ox, y: oy, z: oz }, { x: dx, y: dy, z: dz }), len, true);
                return hit && { t: hit.timeOfImpact, nx: hit.normal.x, ny: hit.normal.y, nz: hit.normal.z };
            };
            const v = release('bh', 0, 0.05, 1), d = launch(discSpec('mid') as DiscSpec, 'bh', x, y + 1.2, z + 6, v.vx, v.vy, v.vz, 0, null, y);
            let hits = 0;
            for (let k = 0; k < 1200 && d.phase !== 'rest'; k++) { step(d, 1 / 60, cast, null); if (d.event === 'trunk') hits++; }
            expect(hits, `tree ${i}: the disc`).toBeGreaterThan(0);
            expect(d.z, `tree ${i}: the disc`).toBeGreaterThan(z);

            const p = new PlayerBody(RAPIER, w);
            p.place(x - 4, y, z);
            let near = Infinity;
            for (let k = 0; k < 90; k++) { w.step(); p.step(1 / 60, { x: 6, z: 0, jump: false }); near = Math.min(near, Math.hypot(p.curr.x - x, p.curr.z - z)); }
            expect(near, `tree ${i}: the player`).toBeGreaterThan(r + RADIUS - 0.04);
            expect(near, `tree ${i}: the player`).toBeLessThan(r + RADIUS + 0.2);
            w.free();
        });
    });
});
