// Whether the sledding hills have snow, and whether the player sits on a pulka: the weather is
// looked at five times a second, the pulka is the player's (player/Player.tsx runs it each tick).
import { environment } from '../sky/environment.ts';
import { sledWeather, type Sled } from './sled.ts';

export const sledding = {
    /** the sledding hills have snow on them */
    snow: false,
    /** the player's pulka while they sit on it */
    sled: null as Sled | null,
};

/** Dev, in any build: `?sled=on` or `?sled=off` holds the hills snowy or bare whatever the weather. */
const forced = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('sled');

let lookIn = 0;
/** Five times a second: is there snow to sled on. */
export function sledTick(dt: number) {
    lookIn -= dt;
    if (lookIn > 0) return;
    lookIn = 0.2;
    sledding.snow = forced === 'on' ? true : forced === 'off' ? false : sledWeather(environment.snowCover, sledding.snow);
}
