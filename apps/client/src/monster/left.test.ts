// A truck whose driver went out of the game in the middle of a jump: it stands on the ground, not in the air.
import { afterAll, expect, it, vi } from 'vitest';
import RAPIER from '@dimforge/rapier3d-compat';
import { sim } from '../physics/loop.ts';
import { away } from '../bikes/store.ts';
import { taxis, taxiNear } from '../taxi/taxis.ts';
import { TRUCK_BAYS } from './depot.ts';

vi.mock('../world/terrain.ts', async (real) => ({ ...(await real<object>()), heightAt: () => 0 }));
afterAll(() => { sim.world = null; away.clear(); });

it('a truck left in the air stands on the ground, one left on a bridge on the bridge', async () => {
    await RAPIER.init();
    const world = sim.world = new RAPIER.World({ x: 0, y: -9.81, z: 0 }), id = TRUCK_BAYS[0]!.id;
    world.createCollider(RAPIER.ColliderDesc.cuboid(200, 1, 200).setTranslation(0, -1, 0));
    world.createCollider(RAPIER.ColliderDesc.cuboid(10, 0.5, 10).setTranslation(50, 5.5, 0));
    world.step();
    const left = (x: number, y: number) => { away.set(id, { id, rider: 0, slot: 0, x, y, z: 0, yaw: 0 }); const { list, n } = taxis(0); return list.slice(0, n).find((t) => t.id === id)!.y; };
    expect(left(0, 8)).toBeCloseTo(0, 1);
    expect(taxiNear(2, 0, 0, 0)?.id).toBe(id);
    expect(left(50, 6)).toBeCloseTo(6, 1);
});
