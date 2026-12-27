// Whoever is on the beach behind the secret portal is on nobody's map or list: their place is not a number, as that of
// somebody one can't find (friends/rules.ts). Pure, tested.
import { onStrand } from './place.ts';

/** The town's players as its map and lists may have them. */
export const unseenThere = <P extends { x: number; z: number }>(players: P[]): P[] =>
    players.map((p) => (onStrand(p.x, p.z) ? { ...p, x: NaN, z: NaN } : p));
