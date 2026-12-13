// Two Guys (Norra Esplanaden 16A): the street floor, and the pub in the cellar down its stairs.
// Measures in the building's pub.ts.
import { LocalFrame, type GenTile } from '@elmhood/town-kit';
import type { Hall } from '../../../apps/client/src/hall/types.ts';
import { CEIL, CELLAR, CELLAR_FLOOR, FLOOR, ROOM, corners, outside, stairCut } from './buildings/w552878075/pub.ts';

export function halls(tile: GenTile): Hall[] {
    const g = tile.buildings.find((b) => b.id === 'w552878075');
    if (!g) return [];
    const f = LocalFrame.of(g), out = outside(f);
    return [
        { id: 'two-guys', name: 'Two Guys', floor: corners(f, ROOM), floorY: g.base + FLOOR, ceilingY: g.base + CEIL, boards: [], doors: [], cuts: [stairCut(f)], out },
        { id: 'two-guys-kallaren', name: 'Two Guys, källaren', floor: corners(f, CELLAR), floorY: g.base + CELLAR_FLOOR, ceilingY: g.base + FLOOR - 0.35, boards: [], doors: [], out },
    ];
}
