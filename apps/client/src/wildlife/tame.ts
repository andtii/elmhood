// Animals that are used to people (the moose park, park.ts): what this player offers them, and how the nearest comes for
// it. Each page's own, like every animal's reaction: only
// that somebody holds a twig out (`give` in their anim) is known to the others, whose pages let the nearest come to them too. The sums are pure, tested in tame.test.ts.
import { signal } from 'sigx';
import { wrapAngle } from '@elmhood/protocol';

/** So near one can be offered something (m), and when it gives up on somebody who walks off (m). */
export const ASK = 22, GONE = 28;
/** How long it eats (s), and how long anybody waits for one who can't come (s). */
export const EAT_S = 6, WAIT_S = 25;
/** How near it comes: from its middle to the player (m), for a grown one and for one `k` times as big. */
export const stopAt = (k: number) => 0.75 + 1.35 * k;
/** How fast it comes (m/s): the young are the eager ones. */
export const comes = (young: boolean) => (young ? 1.9 : 1.25);

/** The prompt "Bjud på löv". */
export const tameUi = signal({ prompt: false });
export const tamePress = { pressed: false };

/** What goes on: who comes (its key), eating or not, since when (s left). `near`: the nearest one now and how far off;
 *  `x`, `z`: where the one that comes is. */
export const offer = { on: false, key: '', eating: false, left: 0, near: '', nearD: Infinity, x: 0, z: 0 };

export function startOffer(): boolean {
    if (offer.on || !offer.near || offer.nearD > ASK) return false;
    Object.assign(offer, { on: true, key: offer.near, eating: false, left: WAIT_S, x: 0, z: 0 });
    return true;
}
export function endOffer() { offer.on = offer.eating = false; offer.key = ''; }

/** Another player who holds out a twig, by their connection, and the one that comes to them on this page: `key`, '' none yet. */
export type Giver = { x: number; z: number; key: string };
/** The nearest of `tame` (by key, where each is) for whoever stands at (x, z), but those already on their way to somebody. */
export function pickFor(x: number, z: number, tame: Iterable<readonly [string, { x: number; z: number }]>, taken: ReadonlySet<string>): string {
    let best = '', least = ASK;
    for (const [key, at] of tame) { const d = Math.hypot(at.x - x, at.z - z); if (d < least && !taken.has(key)) { least = d; best = key; } }
    return best;
}

/** One step of the one that comes, from (x, z) towards the player at (px, pz): where it is then, and whether it is there. */
export function step(x: number, z: number, px: number, pz: number, k: number, young: boolean, dt: number): { x: number; z: number; there: boolean } {
    const dx = x - px, dz = z - pz, d = Math.hypot(dx, dz) || 1e-6, stop = stopAt(k), left = d - stop;
    // (nearer than that already, the player having walked up: it stays where it is)
    if (left <= 0.05) return { x, z, there: true };
    const s = Math.min(left, comes(young) * dt * Math.min(1, 0.35 + left / 2));
    return { x: x - (dx / d) * s, z: z - (dz / d) * s, there: false };
}

/** The one that comes stands so far (rad) to the right of where the player faces: at the hand with the twig, and seen past them. */
export const ASIDE = 0.55;
/** The player's yaw a moment on, turning to the one that comes. */
export const turned = (yaw: number, px: number, pz: number, dt: number) => yaw + wrapAngle(Math.atan2(px - offer.x, pz - offer.z) + ASIDE - yaw) * Math.min(1, dt * 3);

/** The offer's clock: over when it has eaten, when nobody came, or when the player walked off (`d`: how far it is from them). */
export function offerTick(there: boolean, d: number, dt: number): 'eats' | '' {
    if (!offer.on) return '';
    offer.left -= dt;
    let said: 'eats' | '' = '';
    if (there && !offer.eating) { offer.eating = true; offer.left = EAT_S; said = 'eats'; }
    if (offer.left <= 0 || d > GONE) endOffer();
    return said;
}
