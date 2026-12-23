// Throwing (docs/design/games.md, "Throwing"): the disc leaves the hand where the player faces and
// the camera looks, as hard as the meter says, tilted as A and D (or the drag) set it. This client
// flies it (DiscGolf.tsx) and tells the server the throw now and where it came to rest later.
import { play } from '../games/state.ts';
import type { GolfThrow } from '@elmhood/protocol';
import { me } from '../state.ts';
import { heightAt } from '../world/terrain.ts';
import { chainsAt } from './Baskets.tsx';
import { launch, release, type Basket, type Disc } from './flight.ts';
import { golfSounds } from './sounds.ts';
import { golf, golfCards, holeOf, myCard, OVER_AIM, OVER_TILT, sendGolf, specOf, TILT_MAX } from './store.ts';
import { environment } from '../sky/environment.ts';

/** The camera's pitch is the view; a disc thrown "straight ahead" goes out this much higher (radians). */
const AIM_UP = 0.3;
/** Where the hand lets go: over the feet, ahead, to the right (m). */
const HAND_Y = 1.15, HAND_AHEAD = 0.35, HAND_RIGHT = 0.1;

/** My disc in the air (or lying where it came to rest until the card shows it), and the basket it flies at. */
export const local = { disc: null as Disc | null, basket: null as Basket | null, landedV: -1, /** who we were when we last threw one or told where one landed (games/heard.ts) */ as: -1, /** where it left the hand */ x: 0, z: 0 };

/** Back on a new connection, and the card has no disc of mine in the air: the server never got it, or
 *  is a new one that gave the throw back. It is thrown again. */
golfCards.back = (c) => {
    if (c.flight?.id === play.myId) return;
    local.disc = null; local.landedV = -1;
    golf.flying = false;
};

/** The basket of the card's hole: the foot of its pole on the ground, and its chains. */
export function basketNow(): Basket | null {
    const c = myCard(), h = c && holeOf(c);
    if (!h) return null;
    const y = heightAt(h.basket.x, h.basket.z);
    return y == null ? null : { x: h.basket.x, y, z: h.basket.z, chains: chainsAt(h.basket.x, h.basket.z) };
}

/** Where the hand lets go now, which way, and how high it aims. */
export function handNow() {
    const yaw = me.yaw, fx = -Math.sin(yaw), fz = -Math.cos(yaw);
    return { x: me.position.x + fx * HAND_AHEAD - fz * HAND_RIGHT, y: me.position.y + HAND_Y, z: me.position.z + fz * HAND_AHEAD + fx * HAND_RIGHT, yaw, pitch: me.pitch + AIM_UP };
}

/** Lets the disc go, if it is mine to throw. Past 100 % on the meter it goes off line, by chance (this
 *  client's: the others fly the throw as sent). */
export function throwNow() {
    if (!golf.ready || local.disc) return;
    const spec = specOf(golf.disc);
    const h = handNow(), { x, y, z } = h;
    const over = Math.max(0, Math.min(1, (golf.power - 1) / 0.1));
    const yaw = h.yaw + (Math.random() * 2 - 1) * over * OVER_AIM;
    const tilt = Math.max(-TILT_MAX, Math.min(TILT_MAX, golf.tilt + (Math.random() * 2 - 1) * over * OVER_TILT));
    const style = golf.style, wind = myCard()?.wind ?? null;
    const v = release(style, yaw, h.pitch, Math.min(1, golf.power));
    local.disc = launch(spec, style, x, y, z, v.vx, v.vy, v.vz, tilt, wind, heightAt(x, z) ?? y - HAND_Y);
    local.basket = basketNow();
    local.basket?.chains?.reset();                           // from rest, as on every other client
    local.landedV = -1; local.as = play.myId; local.x = x; local.z = z;
    golf.flying = true; golf.charging = false; golf.ready = false; golf.flown = 0;
    golfSounds.throw(x, z, Math.min(1, golf.power), true);
    sendGolf({ type: 'golf', action: 'throw', disc: spec.kind, style, x, y, z, vx: v.vx, vy: v.vy, vz: v.vz, tilt: local.disc.bank, basket: false, lost: false });
}

/** My throw `f` is still in the air on the card, but not here (a new connection, the page loaded anew): `disc`, where it has come to,
 *  is mine again, and its landing is told. */
export function flyMine(f: GolfThrow, disc: Disc) {
    local.disc = disc; local.basket = basketNow();
    local.landedV = -1; local.as = play.myId; local.x = f.x; local.z = f.z;
    golf.style = f.style; golf.flying = true; golf.charging = golf.ready = false; golf.flown = 0;
}

/** Tells the server the town's wind, for a hole that has none yet (the first report holds for everyone). */
export function reportWind() {
    sendGolf({ type: 'golf', action: 'wind', disc: golf.disc, style: golf.style, x: 0, y: 0, z: 0, vx: environment.wind, vy: 0, vz: environment.windDirection, tilt: 0, basket: false, lost: false });
}

/** Starts the meter, if it is mine to throw. */
export function charge() {
    if (!golf.ready || golf.charging) return;
    golf.charging = true; golf.power = 0;
}
