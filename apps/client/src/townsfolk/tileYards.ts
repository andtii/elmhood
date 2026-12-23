// The loaded tiles' gardens somebody may work in (yardwork.ts), as the tile worker made them, and who is out in them near the player now.
import type { Outing, Yard } from './yardwork.ts';
export const tileYards = new Map<string, Yard[]>();
export const gardenersHere = new Map<string, { o: Outing; x: number; z: number; yaw: number; works: boolean; /** the clock its tool goes by (s) */ t: number }>();
