// Whether the player is on a lit track now, and whether the tracks are ski tracks: looked at five
// times a second by the player (player/Player.tsx), read by the drawing and the sounds.
import { environment } from '../sky/environment.ts';
import { modeAt, skiWeather, type Mode } from './track.ts';

export const elljus = {
    /** the tracks are ski tracks (+2 °C and colder) */
    winter: false,
    /** what the player does on one: '' (not on a track), 'jog' or 'ski' */
    mode: '' as Mode,
};

/** Dev, in any build: `?track=jog` or `?track=ski` holds the tracks in summer or winter whatever the weather. */
const forced = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('track');

let lookIn = 0;
/** Five times a second: the weather, and whether (x, z) is on a track. `free`: not flying, riding,
 *  sitting or in a game, so the player can jog or ski at all. */
export function trackTick(x: number, z: number, free: boolean, dt: number) {
    lookIn -= dt;
    if (lookIn > 0) return;
    lookIn = 0.2;
    elljus.winter = forced === 'ski' ? true : forced === 'jog' ? false : skiWeather(environment.airTemperature, elljus.winter);
    elljus.mode = free ? modeAt(x, z, elljus.winter) : '';
}
