// The armour a player may put on for hjältedagen (day.ts): their own choice, kept on this device,
// sent to the others with the player's state (EntityState.costume). Off by itself when the day ends.
import { signal } from 'sigx';
import { load, save } from '../storage.ts';
import { serverNow } from '../net/clock.ts';
import { heroDayAt } from './day.ts';

const KEY = 'elmhood:suit';

export const suit = signal({ on: load(KEY) === '1' });

export function setSuit(on: boolean) {
    suit.on = on;
    save(KEY, on ? '1' : null);
}

/** The costume the player wears now: 'rustning' while they have it on and the day lasts, else ''. */
export const myCostume = () => (suit.on && heroDayAt(serverNow()) ? 'rustning' : '');
