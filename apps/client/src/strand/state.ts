// What the town knows of the secret portal and its beach (place.ts): the prompt, the press that takes one through, and
// where one is as the town's maps and lists have it. No three.js: the map and the friends' list read it too.
import { signal } from 'sigx';
import { me } from '../state.ts';
import { load, save } from '../storage.ts';
import { onStrand, through, Walked, WOOD_BACK } from './place.ts';

export const strand = signal({
    /** before a portal, the way it leads: "Gå in i portalen", "Flyg hem till Möcklanda" */
    prompt: '' as '' | 'there' | 'home',
    /** on the way through: the light one steps into */
    going: false,
    /** just arrived on the beach: the greeting */
    welcome: false,
});
/** `refused`: it led nowhere this time; who still stands in it isn't taken again until they have stepped out (X still tries). */
export const strandPress = { pressed: false, refused: false };

const KEY = 'elmhood:strand';
let kept = load(KEY) === '1';
// (a link to a place is a jump)
export const walked = new Walked(kept && !/[?&](pos|at)=/.test(typeof location === 'undefined' ? '' : location.search));

/** Five times a second, from the player: where they stand, on the ground or in the air, and whether they can go through (`free`). */
export function strandLook(x: number, z: number, ground: boolean, free: boolean): void {
    walked.look(x, z, ground);
    const keep = walked.keep() || onStrand(x, z);
    if (keep !== kept) { kept = keep; save(KEY, keep ? '1' : null); }
    const at = free ? through('at', x, z, walked.shown) : '';
    if (strand.prompt !== at) strand.prompt = at;
    const inside = !!through('inside', x, z, walked.shown);
    if (!inside) strandPress.refused = false;
    else if (free && !strandPress.refused) strandPress.pressed = true;
}

/** Where the player is as the town's map and lists show it: on the beach, the spot in the wood where they left. */
export const mapSpot = (): { x: number; z: number } => (onStrand(me.position.x, me.position.z) ? { x: WOOD_BACK.x, z: WOOD_BACK.z } : { x: me.position.x, z: me.position.z });
