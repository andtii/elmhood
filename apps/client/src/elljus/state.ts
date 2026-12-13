// Whether the player is on a lit track now, and whether the tracks are ski tracks: looked at five
// times a second by the player (player/Player.tsx), read by the drawing and the sounds.
import { environment } from '../sky/environment.ts';
import { snowHere } from '../sky/weather.ts';
import { follow, modeOf, nearest, NOT_FOLLOWING, skiSeason, SNOW_AREA, TRACKS, type Follow, type Mode } from './track.ts';

export const elljus = {
    /** the tracks are ski tracks (November to March) */
    winter: false,
    /** what the player does on one: '' (not following a track), 'jog' or 'ski' */
    mode: '' as Mode,
};

/** Dev, in any build: `?track=jog` or `?track=ski` holds the tracks in summer or winter whatever the weather. */
const forced = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('track');

let lookIn = 0, lastX = NaN, lastZ = NaN, since = 0, following: Follow = NOT_FOLLOWING;
/** Faster than this (m/s) between two looks is a jump, not a skier. */
const JUMPED = 20;
/** Five times a second: the weather, and whether the player at (x, z) follows a track. `free`: not
 *  flying, riding, sitting or in a game, so the player can jog or ski at all. */
export function trackTick(x: number, z: number, free: boolean, dt: number) {
    lookIn -= dt; since += dt;
    if (lookIn > 0) return;
    lookIn = 0.2;
    elljus.winter = forced === 'ski' ? true : forced === 'jog' ? false : skiSeason(environment.date);
    // the ski area has snow in the season, whatever the town has (sky/weather.ts)
    const near = elljus.winter ? nearest(x, z, TRACKS) : null;
    snowHere.on = !!near && near.d < SNOW_AREA;
    const vx = (x - lastX) / since, vz = (z - lastZ) / since, jumped = !(Math.hypot(vx, vz) < JUMPED);
    following = free && !jumped ? follow(following, nearest(x, z), vx, vz, since) : NOT_FOLLOWING;
    lastX = x; lastZ = z; since = 0;
    elljus.mode = modeOf(following, elljus.winter);
}
