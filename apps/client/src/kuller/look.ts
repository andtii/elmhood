// CharacterLook (Look v1): what a Kuller figure looks like. The options, checks and the look code
// live in packages/protocol/src/look.ts, shared with the Worker that signs looks into join tokens;
// this file keeps the player's own look on this device (storage.ts).
import { sanitizeLook, type CharacterLook } from '@elmhood/protocol';
import { load, loadJson, save, saveJson } from '../storage.ts';

export {
    KULLER, SKIN, STYLES, HAIR, TOPS, JACKET, BOTTOMS, TROUSERS, HATS, KNIT, ACCESSORIES, PETS, DEFAULT_LOOK,
    sanitizeLook, validLook, randomLook, lookFromSeed,
} from '@elmhood/protocol';
export type { CharacterLook, HairStyle, TopKind, BottomKind, HatKind, Accessory, PetKind, Opt } from '@elmhood/protocol';

const KEY = 'elmhood:look';

/** The saved look, or null when the player hasn't made a figure yet. A look saved before hats,
 *  tops and bottoms existed reads as the same figure (sanitizeLook). */
export function savedLook(): CharacterLook | null {
    const s = loadJson(KEY);
    return s && typeof s === 'object' ? sanitizeLook(s) : null;
}

export function saveLook(look: CharacterLook) {
    saveJson(KEY, sanitizeLook(look));
}

const DRAFT = 'elmhood:look-draft';

/** The first figure as far as it has come: a page that starts over in the middle of it goes on from there. */
export function draftLook(): CharacterLook | null {
    const s = loadJson(DRAFT);
    return s && typeof s === 'object' ? sanitizeLook(s) : null;
}
export function saveDraft(look: CharacterLook | null) { if (look) saveJson(DRAFT, sanitizeLook(look)); else save(DRAFT, null); }

const UNSAVED = 'elmhood:look-unsaved';

/** True while the wardrobe's last look hasn't reached the profile (PUT /api/profile failed or is
 *  still on its way): then this device's look is the newer one. */
export const lookUnsaved = () => load(UNSAVED) === '1';

export function setLookUnsaved(unsaved: boolean) { save(UNSAVED, unsaved ? '1' : null); }
