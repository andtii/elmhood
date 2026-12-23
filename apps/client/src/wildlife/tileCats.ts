// The loaded tiles' cats (cats.ts) as the tile worker made them, and those near the player as this page has them (Cats.tsx).
import type { Cat, Whereabouts } from './cats.ts';
import type { Herd } from './herds.ts';
export const tileCats = new Map<string, Herd[]>();
export const catsHere = new Map<Herd, { cat: Cat; where: Whereabouts }>();
