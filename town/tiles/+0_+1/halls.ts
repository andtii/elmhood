// Blackbird (Norra Esplanaden 13): the burger bar one can walk into. Measures in the building's pub.ts.
import { LocalFrame, type GenTile, type Seat } from '@elmhood/town-kit';
import type { Hall } from '../../../apps/client/src/hall/types.ts';
import { CEIL, FLOOR, floorOf, furnish, outside } from './buildings/w555555387/pub.ts';

export function halls(tile: GenTile): Hall[] {
    const g = tile.buildings.find((b) => b.id === 'w555555387');
    if (!g) return [];
    const f = LocalFrame.of(g), seats: Seat[] = [];
    furnish({ seats }, f);
    return [{ id: 'blackbird', name: 'Blackbird', floor: floorOf(f), floorY: g.base + FLOOR, ceilingY: g.base + CEIL, boards: [], doors: [], seats, out: outside(f) }];
}
