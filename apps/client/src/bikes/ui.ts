// What the HUD shows of bicycles.
import { signal } from 'sigx';

/** `prompt`: what X does here: get on, put it in the stand, get off (shown when slow). */
export const bikeUi = signal({ prompt: '' as '' | 'take' | 'park' | 'off', riding: false });
