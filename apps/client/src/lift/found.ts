// The lifts tiles declare (town/tiles/<id>/lifts.ts, found by path like every tile file).
import type { GenTile } from '@elmhood/town-kit';
import type { Lift, LiftsModule } from './types.ts';

const modules = import.meta.glob<LiftsModule['lifts']>('../../../../town/tiles/*/lifts.ts', { import: 'lifts', eager: true });
export const liftsByTile = new Map<string, LiftsModule['lifts']>();
for (const [p, f] of Object.entries(modules)) liftsByTile.set(p.match(/tiles\/([^/]+)\/lifts\.ts$/)?.[1] ?? '', f);

const cache = new WeakMap<GenTile, Lift[]>();
/** A tile's lifts (none for most tiles). */
export function liftsOf(t: GenTile): Lift[] {
    let l = cache.get(t);
    if (!l) { l = liftsByTile.get(t.id)?.(t) ?? []; cache.set(t, l); }
    return l;
}
