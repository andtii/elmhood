// Every game the arcade's machines can run, by id (the `game` of a machine in a tile's arcade.ts).
import { ALGEN } from './algen.ts';
import { DART } from './dart.ts';
import { FLIPPERS } from './flipper.ts';
import { LUFTPUCK } from './luftpuck.ts';
import { RALSRUSCH } from './ralsrusch.ts';
import { RULLBOLL } from './rullboll.ts';
import { SPARVAXEL } from './sparvaxel.ts';
import { TEGELKROSS } from './tegelkross.ts';
import type { GameDef } from './types.ts';
import { VANDSKIVAN } from './vandskivan.ts';

export const GAMES: Record<string, GameDef> = Object.fromEntries(
    [RALSRUSCH, TEGELKROSS, VANDSKIVAN, ALGEN, SPARVAXEL, LUFTPUCK, RULLBOLL, DART, ...FLIPPERS].map((d) => [d.id, d]),
);
export type { Game, GameDef, Pad } from './types.ts';
