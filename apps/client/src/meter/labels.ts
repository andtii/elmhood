// Who draws an object, as a name to count and price it under: perf.ts and parts.ts. Pure.
import type { Object3D } from 'three';

type Named = Pick<Object3D, 'name' | 'type'> & { parent: Named | null };

/** Hand-made content as such, anything else by the nearest name above it. */
export function labelOf(o: Named): string {
    let name = '', top = '', tile = false, generated = false;
    for (let q: Named | null = o; q; q = q.parent) {
        if (!name && q.name) name = q.name;
        if (q.name.startsWith('tile ')) generated = true;
        if (q.name.startsWith('tile-')) tile = true;
        if (q.name) top = q.name;
    }
    if (tile && !generated) return 'hand-made';
    if (tile && name.startsWith('tile')) return `tile: ${o.type}`;
    return (tile ? `tile: ${name}` : top && top !== name ? `${top}: ${name}` : name || `(${o.parent?.parent ? 'nested ' : ''}${o.type})`).replace(/[+-]?\d+_[+-]?\d+|\d+/g, '#');
}
