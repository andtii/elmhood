// What the HUD shows of the taxi one drives (TaxiHud.tsx), and its presses until the player takes them.
import { signal } from 'sigx';
import { say } from '../hud/say.ts';

/** `prompt`: what X does here (`with`: along in a friend's, `off`: out of it); `road`: "Till vägen" is offered; `kmh`, `limit`: on the little plate; `held`: why it waits; `offer`: a trip one can take; `trip`, `tripSmall`: what to do for the one taken (TripRun.ts). */
export const taxiUi = signal({ prompt: '' as '' | 'in' | 'out' | 'none' | 'with' | 'off', /** which kind the prompt is for, or one drives */ kind: 'taxi' as 'taxi' | 'monster', driving: false, road: false, kmh: 0, limit: 0, held: '' as '' | 'who' | 'train' | 'wall' | 'out', fresh: false, offer: '', trip: '', tripSmall: '', /** the friend whose taxi one can ride along in */ who: '', /** the friends in the taxi one drives, by seat */ friends: [] as { id: number; name: string }[], /** one takes nobody along (kept on the device: along.ts) */ alone: false });
export const taxiPress = { road: false, take: false, pass: false };

/** The server lets us into no taxi: why. */
export function rideRefused(why: string) { say(why, 3500); }
