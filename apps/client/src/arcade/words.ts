// What a machine's screen calls its buttons, as one plays now: a hand controller has its own names for them
// (which button does what: ARCADE in input/games.ts), and changes nothing for the keyboard or the fingers.
import { ARCADE, named } from '../input/games.ts';
import { hands, told } from '../input/playing.ts';
import type { GameDef, PadKeys } from './games/types.ts';

export const padKeys = (): PadKeys => ({ go: named(ARCADE.go), a: named(ARCADE.a), b: named(ARCADE.b), view: named(ARCADE.view) });
/** Words with a controller, said with its buttons' names; else as they were. */
export const orPad = (now: string, pad: (k: PadKeys) => string) => (hands() === 'pad' ? pad(padKeys()) : now);
/** How the machine is played, and how one gets out of it. */
export const howTo = (d: GameDef) => orPad(d.howto, d.padHow) + told({ keys: ' · Esc går därifrån', touch: '', pad: ` · ${named(ARCADE.away)} går därifrån` });
