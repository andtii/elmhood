// "Fullt spelljud med mikrofonen": the mic without echo cancellation. With it (the browser's default
// for a voice chat) an iPhone or iPad runs the sound through its voice processing while the mic is open,
// as in a phone call: the game's sound turns thin ("burkigt") and is turned down, so it isn't heard back
// in the mic. Without it the game sounds as it does with the mic off, but those one talks to may hear
// the game and their own voices echo, unless one wears headphones. So it is a choice, off by default,
// kept on this device, in the menu on a phone or tablet (where the difference is). Pure but for the
// stored choice, tested.
import { signal } from 'sigx';
import { load, save } from '../storage.ts';

const KEY = 'elmhood:fullsound';

/** `on`: the mic opens without echo cancellation (for headphones). */
export const fullSound = signal({ on: load(KEY) === '1' });

/** What the mic is asked for: a voice chat's processing, or none of it (full sound: headphones). */
export function micAudio(full: boolean): MediaTrackConstraints {
    return full
        ? { echoCancellation: false, noiseSuppression: false, autoGainControl: false, channelCount: 1 }
        : { echoCancellation: true, noiseSuppression: true, autoGainControl: true, channelCount: 1 };
}

/** The choice changed: kept, and `reopen` opens the mic anew with it when it is open. */
export function setFullSound(on: boolean, reopen: () => void) {
    if (fullSound.on === on) return;
    fullSound.on = on;
    save(KEY, on ? '1' : null);
    reopen();
}
