// Bangolfen i källaren, och sporthallens västra del med basketplanen (sporthall.ts): inne i dem går
// vyn till förstaperson och det regnar inte.
import type { GenTile } from '@elmhood/town-kit';
import type { Hall } from '../../../apps/client/src/hall/types.ts';
import { course } from './minigolf.ts';
import { U0, U1, V0, V1, at, before, ceilingY, floorY } from './sporthall.ts';

export function halls(tile: GenTile): Hall[] {
    const r = course(tile).room!;
    const c = Math.cos(r.angle), s = Math.sin(r.angle);
    const P = (u: number, v: number): [number, number] => [r.cx + u * c - v * s, r.cz + u * s + v * c];
    return [{
        id: 'bangolf', name: 'Bangolfen',
        floor: [P(r.u0, r.v0), P(r.u1, r.v0), P(r.u1, r.v1), P(r.u0, r.v1)],
        floorY: r.floorY, ceilingY: r.ceilingY, boards: [], doors: [],
    }, {
        id: 'sporthallen', name: 'Sporthallen',
        floor: [at(U0, V0), at(U1, V0), at(U1, V1), at(U0, V1)],
        floorY, ceilingY, boards: [], doors: [], out: before(), mark: false,
    }];
}
