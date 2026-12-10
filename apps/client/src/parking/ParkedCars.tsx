// The parked cars, drawn with the traffic's (traffic/models.ts carFleet): put there anew only when
// the player has walked on a bit or the hour has changed what stands there. Mounted before the
// traffic, which adds the cars that drive after them in the same frame.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { tileData } from '../world/tileIndex.ts';
import { carFleet, carModels, paintOf } from '../traffic/models.ts';
import { NEAR } from '../vehicles/fleet.ts';
import { gardenCars } from './parked.ts';
import { OFF, nearby, refresh } from './nearby.ts';

/** Look round again after the player has moved this far (m), or this long (s). */
const STEP = 12, EVERY = 20;

export const ParkedCars = component((ctx) => {
    const fleet = carFleet(), types = carModels().length;
    let ax = NaN, az = NaN, tiles = -1, left = 0;

    // (a tile that has just loaded brings its own, and its gardens theirs a little later)
    const loaded = () => tileData.size * 1000 + gardenCars.size;
    useTimedFrame('parkerade', (_s, dt) => {
        if (OFF) return;
        left -= dt;
        const p = me.position;
        if (left > 0 && tiles === loaded() && Math.hypot(p.x - ax, p.z - az) < STEP) return;
        // a tile's ground is there a little after its data
        left = tiles === loaded() ? EVERY : 1;
        ax = p.x; az = p.z; tiles = loaded();
        refresh(ax, az);
        fleet.park(write);
        fleet.flush();
    });
    const write = () => {
        for (const c of nearby) {
            // some have been left with the wheels turned
            const u = c.stall.seed % 97 / 97, steer = u < 0.4 ? (u - 0.2) * 2.4 : 0;
            fleet.push((c.kind >> 4) % types, c.d2 < NEAR * NEAR, c.m, paintOf(c.kind), u * 6, steer, 0, 0, 0, 0, 0);
        }
    };

    ctx.onUnmounted(() => fleet.park(() => {}));
    return () => null;
});
