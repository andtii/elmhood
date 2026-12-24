// What the HUD shows of the taxi one drives (TaxiHud.tsx), and its presses until the player takes them.
import { signal } from 'sigx';

/** `prompt`: what X does here; `road`: "Till vägen" is offered; `kmh`, `limit`: on the little plate; `held`: why it waits; `offer`: a trip one can take; `trip`, `tripSmall`: what to do for the one taken (TripRun.ts). */
export const taxiUi = signal({ prompt: '' as '' | 'in' | 'out' | 'none', /** which kind the prompt is for, or one drives */ kind: 'taxi' as 'taxi' | 'monster', driving: false, road: false, kmh: 0, limit: 0, held: '' as '' | 'who' | 'train' | 'wall', fresh: false, offer: '', trip: '', tripSmall: '' });
export const taxiPress = { road: false, take: false, pass: false };
