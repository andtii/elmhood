// Whether the rinks are ice now and whether the player skates: looked at five times a second by the
// player (player/Player.tsx), read by the drawing and the sounds. The rinks are every tile's
// rinks.json (those with a problem left out).
import { environment } from '../sky/environment.ts';
import { iceWeather, onIce, rinkProblem, type Rink, type RinksFile } from './rink.ts';

const files = import.meta.glob<RinksFile>('../../../../town/tiles/*/rinks.json', { eager: true, import: 'default' });

/** `?rinks=off` leaves the rinks out (pnpm perf --off rinks). */
export const RINKS_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('rinks') === 'off';

/** Every rink in the town. */
export const RINKS: Rink[] = RINKS_OFF ? [] : Object.values(files).flatMap((f) => f.rinks ?? []).filter((r) => rinkProblem(r) === '');

export const skating = {
    /** the rinks are ice (a cold winter) */
    ice: false,
    /** the player is on the ice with skates on */
    on: false,
};

/** Dev, in any build: `?rink=ice` or `?rink=court` holds the rinks frozen or not whatever the weather. */
const forced = typeof location === 'undefined' ? null : new URLSearchParams(location.search).get('rink');

let lookIn = 0;
/** Five times a second: the weather, and whether the player at (x, z) is on the ice. `free`: not
 *  flying, riding, sitting or in a game, so the player can skate at all. */
export function skateTick(x: number, z: number, free: boolean, dt: number) {
    lookIn -= dt;
    if (lookIn > 0) return;
    lookIn = 0.2;
    const month = Number(environment.date.slice(5, 7));
    skating.ice = forced === 'ice' ? true : forced === 'court' ? false : iceWeather(environment.airTemperature, month, skating.ice);
    skating.on = skating.ice && free && onIce(x, z, RINKS, skating.on);
}
