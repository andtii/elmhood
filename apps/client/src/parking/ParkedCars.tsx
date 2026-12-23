// The parked cars, drawn with the traffic's (traffic/models.ts carFleet): put there anew only when
// the player has walked on a bit or the hour has changed what stands there. Mounted before the
// traffic, which adds the cars that drive after them in the same frame.
import { component } from 'sigx';
import { useTimedFrame } from '../meter/timing.ts';
import { me } from '../state.ts';
import { tileData } from '../world/tileIndex.ts';
import { carFleet, carModels, modelOf, paintOf, seedOf } from '../traffic/models.ts';
import { levelAt } from '../vehicles/fleet.ts';
import { underCar } from '../world/contact.ts';
import { gardenCars } from './parked.ts';
import { OFF, nearby, refresh, type Parked } from './nearby.ts';

/** Look round again after the player has moved this far (m), or this long (s). */
const STEP = 12, EVERY = 20;
/** How willingly snow lies on a car that has stood a while (sky/worldShading.ts). */
const SNOW = 0.9;

export const ParkedCars = component((ctx) => {
    const fleet = carFleet(), models = carModels();
    let ax = NaN, az = NaN, tiles = -1, left = 0;
    /** the level each is drawn at (vehicles/fleet.ts): looked at every frame, as one comes near */
    const levels = new WeakMap<Parked['stall'], number>();
    /** whether any of them is due another level where the player is now */
    const moved = (x: number, z: number) => {
        for (const c of nearby) {
            const was = levels.get(c.stall) ?? -1, d2 = (c.x - x) ** 2 + (c.z - z) ** 2;
            if (levelAt(d2, was) !== was) return true;
        }
        return false;
    };

    // (a tile that has just loaded brings its own, and its gardens theirs a little later)
    const loaded = () => tileData.size * 1000 + gardenCars.size;
    useTimedFrame('parkerade', (_s, dt) => {
        if (OFF) return;
        left -= dt;
        const p = me.position;
        for (const c of nearby) underCar(c.m, models[modelOf(c.kind, c.stall.seed)]!, Math.hypot(c.x - p.x, c.z - p.z));
        if (left > 0 && tiles === loaded() && Math.hypot(p.x - ax, p.z - az) < STEP) {
            if (moved(p.x, p.z)) { fleet.park(write); fleet.flush(); }
            return;
        }
        // a tile's ground is there a little after its data
        left = tiles === loaded() ? EVERY : 1;
        ax = p.x; az = p.z; tiles = loaded();
        refresh(ax, az);
        fleet.park(write);
        fleet.flush();
    });
    const write = () => {
        const { x, z } = me.position;
        for (const c of nearby) {
            // some have been left with the wheels turned
            const u = c.stall.seed % 97 / 97, steer = u < 0.4 ? (u - 0.2) * 2.4 : 0;
            const id = c.stall.seed;
            const level = levelAt((c.x - x) ** 2 + (c.z - z) ** 2, levels.get(c.stall));
            levels.set(c.stall, level);
            fleet.push(modelOf(c.kind, id), level, c.m, paintOf(c.kind, id), u * 6, steer, 0, SNOW, 0, 0, 0, seedOf(c.kind, id));
        }
    };

    ctx.onUnmounted(() => fleet.park(() => {}));
    return () => null;
});
