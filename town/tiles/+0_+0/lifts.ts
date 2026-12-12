// The footbridge's three lifts (AGENTS.md "Lifts"): plain data for the lift layer, which draws
// the cars and doors and runs them. The towers round them are drawn by footbridge.ts, with a
// doorway at each stop in the plane `door` (bridge-site.ts).
import type { GenTile } from '@elmhood/town-kit';
import type { Lift } from '../../../apps/client/src/lift/types.ts';
import { CAR, DECK, LIFT_SITES, carAt } from './bridge-site.ts';

export function lifts(_tile: GenTile): Lift[] {
    return LIFT_SITES.map((l) => {
        const { c, front } = carAt(l);
        return {
            id: `bro-${l.id}`,
            x: c[0], z: c[1], front,
            ...CAR,
            stops: [
                { y: l.bottom, side: 1, name: l.name },
                { y: DECK, side: 1, name: 'Gångbron' },
            ],
            glass: true,
        };
    });
}
