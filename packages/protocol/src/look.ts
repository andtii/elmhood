// Look v1: what a player's Kuller figure looks like (docs/design/accounts-and-profiles.md, section 6).
// One field per row of the wardrobe; every value is one of the options below (palette entries,
// never free colours), so a look from storage, a token or another player can never break a figure.
// Shared by the client (figure, wardrobe), the Worker (it signs only valid looks into join tokens)
// and the dev middleware. On the wire a look is a short code (`encodeLook`); the game server only
// relays it.
//
// Options may be appended; an existing option never changes meaning (codes keep their index).

/** The Kuller palette. */
export const KULLER = {
    skymning: '#2E3A5C',
    falurott: '#C9503A',
    smorgul: '#F2C14E',
    mossa: '#6FA36B',
    mockeln: '#6FB3D2',
    fonsterglod: '#FFB85C',
    kind: '#F08F86',
    bjorkvit: '#F6EFE4',
} as const;

export type HairStyle = 'short' | 'bob' | 'bun' | 'curls' | 'buzz';
export type TopKind = 'jacket' | 'hoodie' | 'tshirt';
export type BottomKind = 'trousers' | 'shorts' | 'skirt';
export type HatKind = 'none' | 'beanie' | 'cap' | 'sunhat';
export type Accessory = 'glasses' | 'scarf' | 'beard' | 'bag';

/** An animal that follows the player (apps/client/src/pets/). */
export type PetKind = 'none' | 'dog' | 'cat' | 'moose' | 'squirrel';

export const LOOK_VERSION = 1;

export interface CharacterLook {
    skin: string;          // hex
    style: HairStyle;
    hair: string;          // hex
    top: TopKind;
    jacket: string;        // hex: the top's colour
    bottom: BottomKind;
    trousers: string;      // hex: the bottom's colour
    hat: HatKind;
    knit: string;          // hex: hat and scarf
    accessories: Accessory[];
    /** the animal along; left out: none */
    pet?: PetKind;
}
/** Look v1 (the design's name for it). */
export type Look = CharacterLook;

export type Opt<T> = { value: T; label: string };

export const SKIN: Opt<string>[] = [
    { value: '#F6D3B8', label: 'Ljus' }, { value: '#F3C9A5', label: 'Ljus beige' }, { value: '#E2A97E', label: 'Beige' },
    { value: '#D9A07A', label: 'Mellan' }, { value: '#B9805A', label: 'Brun' }, { value: '#7A4A32', label: 'Mörkbrun' },
];
/** Hair styles. Codes of the first version had beanie (4) and cap (5) here: they are hats now. */
export const STYLES: Opt<HairStyle>[] = [
    { value: 'short', label: 'Kort' }, { value: 'bob', label: 'Page' }, { value: 'bun', label: 'Knut' },
    { value: 'curls', label: 'Lockar' }, { value: 'buzz', label: 'Snaggad' },
];
export const HAIR: Opt<string>[] = [
    { value: '#1E1612', label: 'Svart' }, { value: '#5A3B2E', label: 'Brun' }, { value: '#C25A35', label: 'Röd' },
    { value: '#E8B04A', label: 'Blond' }, { value: '#BDB7B0', label: 'Grå' }, { value: '#6E4535', label: 'Kastanj' },
];
export const TOPS: Opt<TopKind>[] = [
    { value: 'jacket', label: 'Jacka' }, { value: 'hoodie', label: 'Luvtröja' }, { value: 'tshirt', label: 'T-shirt' },
];
export const JACKET: Opt<string>[] = [
    { value: KULLER.falurott, label: 'Falurött' }, { value: KULLER.smorgul, label: 'Smörgul' }, { value: KULLER.mossa, label: 'Mossgrön' },
    { value: KULLER.mockeln, label: 'Sjöblå' }, { value: '#3B4A6B', label: 'Marinblå' }, { value: KULLER.kind, label: 'Rosa' },
];
export const BOTTOMS: Opt<BottomKind>[] = [
    { value: 'trousers', label: 'Byxor' }, { value: 'shorts', label: 'Shorts' }, { value: 'skirt', label: 'Kjol' },
];
export const TROUSERS: Opt<string>[] = [
    { value: '#2E3A5C', label: 'Skymning' }, { value: '#3B4A6B', label: 'Marinblå' }, { value: '#8A5A44', label: 'Brun' },
    { value: '#C2AE8E', label: 'Sand' }, { value: '#6FA36B', label: 'Mossgrön' },
];
export const HATS: Opt<HatKind>[] = [
    { value: 'none', label: 'Ingen' }, { value: 'beanie', label: 'Mössa' }, { value: 'cap', label: 'Keps' }, { value: 'sunhat', label: 'Solhatt' },
];
export const KNIT: Opt<string>[] = [
    { value: KULLER.falurott, label: 'Röd' }, { value: KULLER.smorgul, label: 'Gul' }, { value: KULLER.mockeln, label: 'Blå' },
    { value: KULLER.mossa, label: 'Grön' }, { value: KULLER.bjorkvit, label: 'Vit' },
];
export const ACCESSORIES: Opt<Accessory>[] = [
    { value: 'glasses', label: 'Glasögon' }, { value: 'scarf', label: 'Halsduk' }, { value: 'beard', label: 'Skägg' }, { value: 'bag', label: 'Väska' },
];
export const PETS: Opt<PetKind>[] = [
    { value: 'none', label: 'Inget' }, { value: 'dog', label: 'Hund' }, { value: 'cat', label: 'Katt' }, { value: 'moose', label: 'Älgkalv' },
    { value: 'squirrel', label: 'Jätteekorre' },
];
/** Animals nobody can choose who hasn't been given it (`ownPet` of the player, deploy/cloudflare/set-pet.sh). */
export const GIVEN_PETS: readonly PetKind[] = ['squirrel'];
/** May somebody who has been given `own` ('' : nothing) have this animal along? */
export const mayHave = (pet: PetKind | undefined, own: string) => !pet || pet === own || !GIVEN_PETS.includes(pet);

export const DEFAULT_LOOK: CharacterLook = {
    skin: '#F3C9A5', style: 'short', hair: '#5A3B2E', top: 'jacket', jacket: KULLER.falurott, bottom: 'trousers', trousers: '#3B4A6B',
    hat: 'none', knit: KULLER.smorgul, accessories: ['scarf'],
};

const has = <T>(opts: Opt<T>[], v: unknown): v is T => opts.some((o) => o.value === v);
const norm = (v: unknown) => (typeof v === 'string' ? v.toUpperCase() : v);

/**
 * A valid look from anything: unknown values fall back to the default. A look saved before hats
 * existed (style 'beanie' or 'cap') keeps its figure: short hair under that hat.
 */
export function sanitizeLook(x: unknown): CharacterLook {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const pick = (opts: Opt<string>[], v: unknown, d: string) => { const n = norm(v); return has(opts, n) ? n : d; };
    const acc = Array.isArray(o.accessories) ? o.accessories : [];
    let style = o.style, hat = o.hat;
    if ((style === 'beanie' || style === 'cap') && hat === undefined) { hat = style; style = 'short'; }
    return {
        skin: pick(SKIN, o.skin, DEFAULT_LOOK.skin),
        style: has(STYLES, style) ? style : DEFAULT_LOOK.style,
        hair: pick(HAIR, o.hair, DEFAULT_LOOK.hair),
        top: has(TOPS, o.top) ? o.top : DEFAULT_LOOK.top,
        jacket: pick(JACKET, o.jacket, DEFAULT_LOOK.jacket),
        bottom: has(BOTTOMS, o.bottom) ? o.bottom : DEFAULT_LOOK.bottom,
        trousers: pick(TROUSERS, o.trousers, DEFAULT_LOOK.trousers),
        hat: has(HATS, hat) ? hat : DEFAULT_LOOK.hat,
        knit: pick(KNIT, o.knit, DEFAULT_LOOK.knit),
        accessories: ACCESSORIES.map((a) => a.value).filter((a) => acc.includes(a)),
        ...(has(PETS, o.pet) && o.pet !== 'none' ? { pet: o.pet } : {}),
    };
}

/** A look, or null when `x` is not a complete, valid look (what the Worker accepts in PUT /api/profile). */
export function validLook(x: unknown): CharacterLook | null {
    if (!x || typeof x !== 'object') return null;
    const l = sanitizeLook(x);
    const o = x as Record<string, unknown>;
    const same = (k: keyof CharacterLook) => k === 'accessories'
        ? Array.isArray(o.accessories) && o.accessories.length === l.accessories.length
        : norm(o[k]) === norm(l[k]);
    return (['skin', 'style', 'hair', 'top', 'jacket', 'bottom', 'trousers', 'hat', 'knit', 'accessories'] as const).every(same) && (o.pet ?? 'none') === (l.pet ?? 'none') ? l : null;
}

/** The first version's hair styles: a look code k1 and the seeded random looks index these. */
const STYLES_V0 = ['short', 'bob', 'bun', 'curls', 'beanie', 'cap'] as const;

/**
 * A random look; `r` returns 0..1 (Math.random, or a seeded generator for villagers and for
 * players without a figure). The draws are the first version's, in its order, so a seed gives the
 * figure it always gave (lookFromSeed). `wardrobe`: also pick a top, bottom and hat from the
 * newer options (drawn after the others; "Slumpa fram" in the wardrobe).
 */
export function randomLook(r: () => number = Math.random, wardrobe = false): CharacterLook {
    const p = <T>(opts: Opt<T>[]) => opts[Math.floor(r() * opts.length) % opts.length]!.value;
    // this order of draws is the first version's: accessories, then skin, style, hair, jacket, trousers, knit
    const accessories = ACCESSORIES.map((a) => a.value).filter((a) => r() < (a === 'scarf' ? 0.4 : a === 'beard' ? 0.2 : 0.25));
    const skin = p(SKIN);
    const s0 = STYLES_V0[Math.floor(r() * STYLES_V0.length) % STYLES_V0.length]!;
    const hair = p(HAIR), jacket = p(JACKET), trousers = p(TROUSERS), knit = p(KNIT);
    const hatV0 = s0 === 'beanie' || s0 === 'cap';
    const look: CharacterLook = {
        skin, style: hatV0 ? 'short' : s0, hair, top: 'jacket', jacket, bottom: 'trousers', trousers,
        hat: hatV0 ? s0 : 'none', knit, accessories,
    };
    if (wardrobe) {
        look.top = p(TOPS);
        look.bottom = p(BOTTOMS);
        if (r() < 0.2) look.style = 'buzz';
        if (!hatV0 && r() < 0.25) look.hat = 'sunhat';
    }
    return look;
}

/** 0..1 from a string or number, as the figures have always been seeded (kuller/avatar.ts). */
export function seedOf(s: string | number): number {
    let h = 0; for (const ch of String(s)) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    return (h % 1000) / 1000;
}

/** A seeded generator from a string (the player's name): the one players without a figure have
 *  always been drawn with, so their look doesn't change. */
export function seededRandom(seed: string): () => number {
    let s = Math.floor(seedOf(seed) * 2147483646) + 1;
    return () => ((s = (s * 16807) % 2147483647) / 2147483647);
}

// ---------------------------------------------------------------- the look code
//
// "k2" and one base-36 digit per choice: skin, style, hair, jacket, trousers, knit, accessory bits,
// top, bottom, hat (12 letters; the game server takes up to 16 letters and digits and relays them).
// With an animal along the code is "k3": the same and one digit more, the animal. Without one it stays
// "k2", so a page from before the animals draws everybody else as ever.
// "k1" codes (before hats, tops and bottoms) still decode: styles 4 and 5 were beanie and cap.

const LISTS = [SKIN, STYLES, HAIR, JACKET, TROUSERS, KNIT] as const;
const KEYS = ['skin', 'style', 'hair', 'jacket', 'trousers', 'knit'] as const;

export function encodeLook(look: CharacterLook): string {
    const l = sanitizeLook(look);
    let s = l.pet ? 'k3' : 'k2';
    KEYS.forEach((k, i) => { s += Math.max(0, (LISTS[i] as Opt<string>[]).findIndex((o) => o.value === l[k])).toString(36); });
    s += ACCESSORIES.reduce((b, a, i) => (l.accessories.includes(a.value) ? b | (1 << i) : b), 0).toString(36);
    s += TOPS.findIndex((o) => o.value === l.top).toString(36);
    s += BOTTOMS.findIndex((o) => o.value === l.bottom).toString(36);
    s += HATS.findIndex((o) => o.value === l.hat).toString(36);
    if (l.pet) s += PETS.findIndex((o) => o.value === l.pet).toString(36);
    return s;
}

/**
 * The look behind a code, or null for an empty or unknown code. Choices past a list's end become
 * the default (a newer client's code still draws); `strict` refuses them instead (what is stored).
 */
export function decodeLook(code: string | undefined | null, strict = false): CharacterLook | null {
    if (!code) return null;
    const v1 = code.startsWith('k1') && code.length === 9, v3 = code.startsWith('k3') && code.length === 13;
    const v2 = v3 || (code.startsWith('k2') && code.length === 12);
    if (!v1 && !v2) return null;
    const d = [...code.slice(2)].map((c) => parseInt(c, 36));
    if (d.some((n) => !Number.isFinite(n))) return null;
    if (strict) {
        const sizes = [...LISTS.map((l) => l.length), 1 << ACCESSORIES.length, TOPS.length, BOTTOMS.length, HATS.length, PETS.length];
        if (v1) sizes[1] = STYLES_V0.length;
        if (d.some((n, i) => n >= sizes[i]!)) return null;
    }
    const o: Record<string, unknown> = {};
    KEYS.forEach((k, i) => { o[k] = (LISTS[i] as Opt<string>[])[d[i]!]?.value; });
    if (v1) o.style = STYLES_V0[d[1]!];
    o.accessories = ACCESSORIES.filter((_, i) => d[6]! & (1 << i)).map((a) => a.value);
    if (v2) {
        o.top = TOPS[d[7]!]?.value;
        o.bottom = BOTTOMS[d[8]!]?.value;
        o.hat = HATS[d[9]!]?.value;
        if (v3) o.pet = PETS[d[10]!]?.value;
    }
    return sanitizeLook(o);
}

/** The look of a player who never made a figure: the random one their name always gave. */
export function lookFromSeed(seed: string): CharacterLook {
    return seed ? randomLook(seededRandom(seed)) : DEFAULT_LOOK;
}

/** A look code as somebody may wear it who has been given `own`: without the animal when that is another's. */
export function wornLook(code: string, own: string): string {
    const l = decodeLook(code);
    return !l || mayHave(l.pet, own) ? code : encodeLook({ ...l, pet: undefined });
}
