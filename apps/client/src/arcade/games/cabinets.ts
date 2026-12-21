// Every game the arcade's machines can run, by id (the `game` of a machine in a tile's arcade.ts).
import { ALGEN } from './algen.ts';
import { DART } from './dart.ts';
import { LAYOUTS, type TableLayout } from './tables.ts';
import { LUFTPUCK } from './luftpuck.ts';
import { RALSRUSCH } from './ralsrusch.ts';
import { RULLBOLL } from './rullboll.ts';
import { SPARVAXEL } from './sparvaxel.ts';
import { TEGELKROSS } from './tegelkross.ts';
import type { GameDef } from './types.ts';
import { VANDSKIVAN } from './vandskivan.ts';

export const STANDARD = [RALSRUSCH, TEGELKROSS, VANDSKIVAN, ALGEN, SPARVAXEL, LUFTPUCK, RULLBOLL, DART];
type Cabinet = GameDef | (TableLayout & { tag: 'FLIPPER'; seats?: never });
export const CABINETS: Record<string, Cabinet> = Object.fromEntries([
    ...STANDARD.map(d => [d.id, d]),
    ...LAYOUTS.map(d => [d.id, { ...d, tag: 'FLIPPER' }]),
]);
