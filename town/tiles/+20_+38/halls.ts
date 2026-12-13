// Diö ishall: inside it the view goes first-person and it doesn't rain. The way in is the glazed
// double door in the high long side, whose sliding leaves the hall layer draws. Measures in the
// building's hall.ts.
import type { GenTile } from '@elmhood/town-kit';
import { LocalFrame } from '@elmhood/town-kit';
import type { Hall } from '../../../apps/client/src/hall/types.ts';
import { DOOR, EAVE, HU, HV, WALL } from './buildings/w368690259/hall.ts';

export function halls(tile: GenTile): Hall[] {
    const g = tile.buildings.find((b) => b.id === 'w368690259');
    if (!g) return [];
    const f = LocalFrame.of(g), iu = HU - WALL, iv = HV - WALL;
    const xz = (u: number, v: number): [number, number] => { const p = f.P(u, v, 0); return [p[0], p[2]]; };
    const along = f.N(1, 0, 0);
    return [{
        id: 'dio-ishall', name: 'Diö ishall',
        floor: [xz(-iu, -iv), xz(iu, -iv), xz(iu, iv), xz(-iu, iv)],
        floorY: g.base, ceilingY: g.base + EAVE,
        boards: [],
        doors: [{ centre: f.P(DOOR.u, -HV + WALL / 2, 0), along: [along[0], 0, along[2]], width: DOOR.w, height: DOOR.h }],
    }];
}
