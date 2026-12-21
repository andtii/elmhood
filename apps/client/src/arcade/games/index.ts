// Full playable definitions. The room uses the smaller cabinet catalog.
import { STANDARD } from './cabinets.ts';
import { FLIPPERS } from './flipper.ts';
import type { GameDef } from './types.ts';

export const GAMES: Record<string, GameDef> = Object.fromEntries(
    [...STANDARD, ...FLIPPERS].map(d => [d.id, d]),
);
export type { Game, GameDef, Pad } from './types.ts';
