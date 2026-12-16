// What the townsfolk wear: LOOKS figures, each worn by some of the people.
import { hashString } from '@elmhood/protocol';
import { JACKET, TROUSERS, randomLook, type CharacterLook } from '../kuller/look.ts';
import { rng } from '../world/nature/rand.ts';

export const LOOKS = 72;
const cache: CharacterLook[] = [];

export function lookOf(i: number): CharacterLook {
    return cache[i] ??= makeLook(i);
}
/** A child's: no beard, often a hat. */
export function childLook(i: number): CharacterLook {
    const r = rng(hashString(`townsfolk-child:${i}`)), look = { ...lookOf(i % LOOKS) };
    look.accessories = look.accessories.filter((a) => a !== 'beard');
    if (r() < 0.4) look.hat = 'beanie';
    return look;
}
function makeLook(i: number): CharacterLook {
    const r = rng(hashString(`townsfolk-look:${i}`));
    const look = randomLook(r);
    look.jacket = JACKET[Math.floor(r() * JACKET.length)].value;
    look.trousers = TROUSERS[Math.floor(r() * TROUSERS.length)].value;
    if (r() < 0.15) look.style = 'buzz';
    if (r() < 0.2) { look.bottom = 'skirt'; look.accessories = look.accessories.filter((a) => a !== 'beard'); }
    else if (r() < 0.4) look.top = 'hoodie';
    return look;
}
