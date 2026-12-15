// Loading the tiles' commuter routes (`town/tiles/<id>/commuters.ts`). A route needs the ground
// under it, so it can only be made once its tiles are loaded. Making one can be dear (the station's
// builds its whole footbridge to find the paths over it), so a try stops at the first height that
// isn't there, and the next try waits until that place has ground: anywhere far from the station
// a try costs one height lookup, not a footbridge every half second. A tile whose routes come from
// something built in parts (the footbridge, world/steps.ts) answers null until it is whole: then the
// next try asks again, and each try may make one more part of it.
import type { RouteSpec } from './schedule.ts';

export type Heights = (x: number, z: number) => number | null | undefined;
/** A tile's routes; null: not ready yet (it is building what they go by), ask again. */
export type RoutesModule = { commuterRoutes: (h: (x: number, z: number) => number) => RouteSpec[] | null };

/** Thrown through a tile's `commuterRoutes` at the first place without ground. */
class NoGround { constructor(readonly x: number, readonly z: number) {} }

/** `missing` null: a tile wasn't ready, so the next try may come out differently at once. */
export type RouteLoad = { specs: RouteSpec[] } | { missing: [number, number] | null };

/** Every module's routes, or the first place whose ground isn't loaded yet (null: a tile not ready). */
export function routesFrom(mods: RoutesModule[], heightAt: Heights): RouteLoad {
    const h = (x: number, z: number) => {
        const y = heightAt(x, z);
        if (y == null) throw new NoGround(x, z);
        return y;
    };
    const specs: RouteSpec[] = [];
    for (const m of mods) {
        try {
            const got = m.commuterRoutes(h);
            if (got === null) return { missing: null };
            specs.push(...got);
        } catch (e) {
            if (e instanceof NoGround) return { missing: [e.x, e.z] };
            throw e;
        }
    }
    return { specs };
}

/** Whether another try can come out differently: the place that had no ground has it now. */
export const worthRetry = (missing: [number, number] | null, heightAt: Heights) => !missing || heightAt(missing[0], missing[1]) != null;
