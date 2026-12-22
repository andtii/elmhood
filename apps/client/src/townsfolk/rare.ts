// The rare townsfolk (issue #676): one grown resident in a hundred and twenty is somebody out of the ordinary, one of
// four made up for the town. Who is follows from the resident's number, as with the snowmen, so everybody meets
// the same ones at the same places; they live and walk like the others. What they do when the player comes near is
// each page's own, like a wave. Pure, tested.
import { hashString } from '@elmhood/protocol';
import { COSTUMES, type Costume } from '../kuller/costume.ts';
import type { CharacterLook } from '../kuller/look.ts';
import type { Rare, Words } from '../sightings.ts';

/** One in so many: of Älmhult's some 6 000 about fifty, of whom one to five are out at a time. */
export const ONE_IN = 120;

export type RareFolk = Rare & {
    costume?: Costume;
    /** clothes of their own, whatever the weather */
    look?: Partial<CharacterLook>;
    /** how they go (kuller/animate.ts), else as anybody */
    goes?: string;
    /** what they do for a player who comes near */
    does: string;
};

export const RARE_FOLK: readonly RareFolk[] = [
    // a black bird with a yellow beak, who flaps
    { id: 'krakan', name: 'Kråkan', costume: COSTUMES.kraka, does: 'dance' },
    // always out jogging, with a headband
    { id: 'sportisen', name: 'Sportisen', look: { top: 'tshirt', jacket: '#C9503A', bottom: 'shorts', trousers: '#2E3A5C', hat: 'none', knit: '#F2C14E', accessories: [] }, goes: 'jog', does: 'wave' },
    // in gold from top to toe, and dances
    { id: 'glittret', name: 'Glittret', costume: COSTUMES.glitter, does: 'dance' },
    // in a space suit, on the way to somewhere
    { id: 'rymdis', name: 'Rymdis', costume: COSTUMES.rymd, does: 'wave' },
];
export const FOLK_WORDS: Words = { there: 'Där går', one: 'Ovanlig bybo', all: 'ovanliga bybor' };

/** How near they notice a player (m), for how long they do their thing (ms), and how long until the next time (ms). */
export const NOTICE = 7, SHOW = 3600, AGAIN = 40_000;
/** So near they are seen (m). */
export const SEEN_AT = 16;

/** Dev: `?rare=all`, as for the cars: every grown one on foot is. */
const ALL = typeof location !== 'undefined' && new URLSearchParams(location.search).get('rare') === 'all';

/** Which rare one resident `pid` is, or -1: never a child, nor anybody on a bicycle or with company. */
export function rareFolk(pid: number, child: boolean, bike: boolean, along: string | null | undefined): number {
    if (child || bike || along) return -1;
    const h = hashString(`rare ${pid}`);
    return ALL || h % ONE_IN === 0 ? Math.floor(h / ONE_IN) % RARE_FOLK.length : -1;
}
