// Throwing (docs/design/games.md, "Throwing"): the disc leaves the hand where the player faces and
// the camera looks, as hard as the meter says, tilted as A and D (or the drag) set it. This client
// flies it (DiscGolf.tsx) and tells the server the throw now and where it came to rest later.
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { launch, release, type Basket, type Disc } from './flight.ts';
import { golf, holeOf, myCard, sendGolf, specOf } from './store.ts';
import { environment } from '../sky/environment.ts';

/** The camera's pitch is the view; a disc thrown "straight ahead" goes out this much higher (radians). */
const AIM_UP = 0.3;
/** Where the hand lets go: over the feet, ahead, to the right (m). */
const HAND_Y = 1.15, HAND_AHEAD = 0.35, HAND_RIGHT = 0.1;

/** My disc in the air (or lying where it came to rest until the card shows it), and the basket it flies at. */
export const local = { disc: null as Disc | null, basket: null as Basket | null, landedV: -1 };

/** The basket of the card's hole: the foot of its pole on the ground. */
export function basketNow(): Basket | null {
    const c = myCard(), h = c && holeOf(c);
    if (!h) return null;
    const y = heightAt(h.basket.x, h.basket.z);
    return y == null ? null : { x: h.basket.x, y, z: h.basket.z };
}

/** Lets the disc go, if it is mine to throw. */
export function throwNow() {
    if (!golf.ready || local.disc) return;
    const spec = specOf(golf.disc);
    const yaw = me.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    const x = me.position.x + fx * HAND_AHEAD - fz * HAND_RIGHT, y = me.position.y + HAND_Y, z = me.position.z + fz * HAND_AHEAD + fx * HAND_RIGHT;
    const style = golf.style, wind = myCard()?.wind ?? null;
    const v = release(style, yaw, me.pitch + AIM_UP, golf.power);
    local.disc = launch(spec, style, x, y, z, v.vx, v.vy, v.vz, golf.tilt, wind, heightAt(x, z) ?? y - HAND_Y);
    local.basket = basketNow();
    local.landedV = -1;
    golf.flying = true; golf.charging = false; golf.ready = false;
    sendGolf({ type: 'golf', action: 'throw', disc: spec.kind, style, x, y, z, vx: v.vx, vy: v.vy, vz: v.vz, tilt: local.disc.bank, basket: false, lost: false });
}

/** Tells the server the town's wind, for a hole that has none yet (the first report holds for everyone). */
export function reportWind() {
    sendGolf({ type: 'golf', action: 'wind', disc: golf.disc, style: golf.style, x: 0, y: 0, z: 0, vx: environment.wind, vy: 0, vz: environment.windDirection, tilt: 0, basket: false, lost: false });
}

/** Starts the meter, if it is mine to throw. */
export function charge() {
    if (!golf.ready || golf.charging) return;
    golf.charging = true; golf.power = 0; golf.tilt = 0;
}
