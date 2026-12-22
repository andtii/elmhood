// What one wears on water skis: a wetsuit while the lake is cold, as everybody sees it from the anim and the date.
import { lakeTemp } from '../swim/state.ts';
import { COLD } from '../swim/rules.ts';
import { isWaterski } from './anim.ts';

export const WETSUIT = 'vatdrakt';
export const coldSki = (anim: string) => isWaterski(anim) && lakeTemp() < COLD;
