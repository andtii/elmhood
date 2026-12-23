// The lamps along the lit foot and cycle paths (town/path-lamps.gen.json, made by tools/pipeline/src/build-path-lamps.ts): they join a tile's
// props as it is loaded, so they are drawn, solid and shine as the street's do, and step aside for a garden's path (lampsAside.ts). Pure.
import { tileId, tileOfWorld } from '@elmhood/protocol';
import type { GenTile } from '@elmhood/town-kit';
import { PATH_H } from './lampArm.ts';
import file from '../../../../../town/path-lamps.gen.json' with { type: 'json' };

type Prop = GenTile['props'][0];
const byTile = new Map<string, Prop[]>();
for (const [i, [x, z, a]] of file.lamps.entries()) {
    const { tx, ty } = tileOfWorld(x!, z!), id = tileId(tx, ty), l = byTile.get(id) ?? byTile.set(id, []).get(id)!;
    l.push({ id: `lamp-path${i}`, kind: 'lamp', p: [x!, z!], a: a!, h: PATH_H });
}

/** The tile with its paths' lamps among its props (the same object when it has none). */
export function withPathLamps<T extends Pick<GenTile, 'id' | 'props'>>(t: T): T {
    const more = byTile.get(t.id);
    return more ? { ...t, props: [...t.props, ...more] } : t;
}
