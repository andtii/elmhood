// CharacterLook (Look v1): what a Kuller figure looks like. The options, checks and the look code
// live in packages/protocol/src/look.ts, shared with the Worker that signs looks into join tokens;
// this file keeps the player's own look in localStorage.
import { sanitizeLook, type CharacterLook } from '@elmhood/protocol';

export {
    KULLER, SKIN, STYLES, HAIR, TOPS, JACKET, BOTTOMS, TROUSERS, HATS, KNIT, ACCESSORIES, DEFAULT_LOOK,
    sanitizeLook, validLook, randomLook, lookFromSeed,
} from '@elmhood/protocol';
export type { CharacterLook, HairStyle, TopKind, BottomKind, HatKind, Accessory, Opt } from '@elmhood/protocol';

const KEY = 'elmhood:look';

/** The saved look, or null when the player hasn't made a figure yet. A look saved before hats,
 *  tops and bottoms existed reads as the same figure (sanitizeLook). */
export function savedLook(): CharacterLook | null {
    try {
        const s = localStorage.getItem(KEY);
        return s ? sanitizeLook(JSON.parse(s)) : null;
    } catch { return null; }
}

export function saveLook(look: CharacterLook) {
    localStorage.setItem(KEY, JSON.stringify(sanitizeLook(look)));
}
