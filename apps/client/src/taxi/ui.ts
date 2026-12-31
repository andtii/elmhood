// What the HUD shows of the taxi one drives (TaxiHud.tsx), and its presses until the player takes them.
import type { RideOutMsg } from '@elmhood/protocol';
import { signal } from 'sigx';
import { say } from '../hud/say.ts';

/** `prompt`: what X does here (`with`: along in a friend's, `ask`: ask somebody else, `asked`: they have the question, `off`: out of it); `road`: "Till vägen" is offered; `kmh`, `limit`: on the little plate; `held`: why it waits; `offer`: a trip one can take; `trip`, `tripSmall`: what to do for the one taken (TripRun.ts). */
export const taxiUi = signal({ prompt: '' as '' | 'in' | 'out' | 'none' | 'with' | 'ask' | 'asked' | 'off', /** which kind the prompt is for, or one drives */ kind: 'taxi' as 'taxi' | 'monster', driving: false, road: false, kmh: 0, limit: 0, held: '' as '' | 'who' | 'train' | 'wall' | 'out', fresh: false, offer: '', trip: '', tripSmall: '', /** whose taxi one can ride along in, or ask to */ who: '', /** those who ask to ride along with us, the first first (along.ts) */ asks: [] as { id: number; name: string }[], /** the friends in the taxi one drives, by seat */ friends: [] as { id: number; name: string }[], /** one takes nobody along (kept on the device: along.ts) */ alone: false });
/** A question on the card above the road that J, N, the gamepad's X and Y answer: somebody who wants to come along, else a trip. */
export const cardUp = () => taxiUi.asks.length > 0 || !!taxiUi.offer;
export const taxiPress = { road: false, take: false, pass: false };

/** The server's word on riding along: a question, an answer (along.ts takes them), or why one doesn't get in. */
export const rideWire = { onMsg: (_: RideOutMsg) => {} };
export function rideRefused(why: string) { say(why, 3500); }
