// The halls tiles declare (town/tiles/<id>/halls.ts, found by path like every tile file).
import type { GenTile } from '@elmhood/town-kit';
import { tileData } from '../world/tileIndex.ts';
import type { Hall, HallsModule } from './types.ts';

const modules = import.meta.glob<HallsModule['halls']>('../../../../town/tiles/*/halls.ts', { import: 'halls', eager: true });
export const hallsByTile = new Map<string, HallsModule['halls']>();
for (const [p, f] of Object.entries(modules)) hallsByTile.set(p.match(/tiles\/([^/]+)\/halls\.ts$/)?.[1] ?? '', f);

const cache = new WeakMap<GenTile, Hall[]>();
/** A tile's halls (none for most tiles). */
export function hallsOf(t: GenTile): Hall[] {
    let h = cache.get(t);
    if (!h) { h = hallsByTile.get(t.id)?.(t) ?? []; cache.set(t, h); }
    return h;
}

/** The halls of every tile whose data is here. */
export function loadedHalls(): Hall[] {
    return [...hallsByTile.keys()].flatMap((id) => { const t = tileData.get(id); return t ? hallsOf(t as GenTile) : []; });
}
