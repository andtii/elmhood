// What the townsfolk wear: LOOKS figures, each worn by some of the people.
import { hashString } from '@elmhood/protocol';
import { HAIR, JACKET, KULLER, TROUSERS, randomLook, type CharacterLook } from '../kuller/look.ts';
import { rng } from '../world/nature/rand.ts';

export const LOOKS = 72;
const cache: CharacterLook[] = [];

export function lookOf(i: number): CharacterLook {
    return cache[i] ??= i < LOOKS ? makeLook(i) : postLook(i);
}
const GREY = HAIR.find((h) => h.label === 'Grå')!.value, YOUNG = HAIR.filter((h) => h.value !== GREY).map((h) => h.value);
/** A child's: no beard, no grey hair, no shoulder bag, often a hat. */
export function childLook(i: number): CharacterLook {
    const r = rng(hashString(`townsfolk-child:${i}`)), look = { ...lookOf(i % LOOKS) };
    look.accessories = look.accessories.filter((a) => a !== 'beard' && a !== 'bag');   // (a school bag: carry.ts)
    if (r() < 0.4) look.hat = 'beanie';
    if (look.hair === GREY) look.hair = YOUNG[Math.floor(r() * YOUNG.length)]!;
    return look;
}
/** The post's (post.ts): a yellow jacket and dark trousers, no mark on them. */
function postLook(i: number): CharacterLook {
    const l = makeLook(i);
    return { ...l, top: 'jacket', jacket: KULLER.smorgul, bottom: 'trousers', trousers: '#4a4d55', hat: i % 2 ? 'cap' : 'none', knit: '#5d6b4a', accessories: l.accessories.filter((a) => a !== 'bag') };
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
