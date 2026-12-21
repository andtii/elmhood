import { DART } from './dart.ts';
import { VANDSKIVAN } from './vandskivan.ts';
// Full playable definitions. The room uses the smaller cabinet catalog.
import { TEGELKROSS } from './tegelkross.ts';
import { ALGEN } from './algen.ts';
import { RALSRUSCH } from './ralsrusch.ts';
import { RULLBOLL } from './rullboll.ts';
import { STANDARD } from './cabinets.ts';
import { FLIPPERS } from './flipper.ts';
import { SPARVAXEL } from './sparvaxel.ts';
import type { GameDef } from './types.ts';

export const GAMES: Record<string, GameDef> = Object.fromEntries(
    [...STANDARD, SPARVAXEL, DART, RULLBOLL, VANDSKIVAN, RALSRUSCH, TEGELKROSS, ALGEN, ...FLIPPERS].map(d => [d.id, d]),
);
export type { Game, GameDef, Pad } from './types.ts';
