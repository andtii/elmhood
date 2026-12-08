// CharacterLook: what a Kuller figure looks like. A small JSON object with one field per row of
// the figure creator. Saved in localStorage; every value is checked against the allowed options
// (sanitizeLook), so a look from storage or from another player can never break the figure.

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

export type HairStyle = 'short' | 'bob' | 'bun' | 'curls' | 'beanie' | 'cap';
export type Accessory = 'glasses' | 'scarf' | 'beard' | 'bag';

export interface CharacterLook {
    skin: string;          // hex
    style: HairStyle;      // hair style or headwear
    hair: string;          // hex
    jacket: string;        // hex
    trousers: string;      // hex
    knit: string;          // hex: beanie, cap and scarf
    accessories: Accessory[];
}

type Opt<T> = { value: T; label: string };

export const SKIN: Opt<string>[] = [
    { value: '#F6D3B8', label: 'Ljus' }, { value: '#F3C9A5', label: 'Ljus beige' }, { value: '#E2A97E', label: 'Beige' },
    { value: '#D9A07A', label: 'Mellan' }, { value: '#B9805A', label: 'Brun' }, { value: '#7A4A32', label: 'Mörkbrun' },
];
export const STYLES: Opt<HairStyle>[] = [
    { value: 'short', label: 'Kort' }, { value: 'bob', label: 'Page' }, { value: 'bun', label: 'Knut' },
    { value: 'curls', label: 'Lockar' }, { value: 'beanie', label: 'Mössa' }, { value: 'cap', label: 'Keps' },
];
export const HAIR: Opt<string>[] = [
    { value: '#1E1612', label: 'Svart' }, { value: '#5A3B2E', label: 'Brun' }, { value: '#C25A35', label: 'Röd' },
    { value: '#E8B04A', label: 'Blond' }, { value: '#BDB7B0', label: 'Grå' }, { value: '#6E4535', label: 'Kastanj' },
];
export const JACKET: Opt<string>[] = [
    { value: KULLER.falurott, label: 'Falurött' }, { value: KULLER.smorgul, label: 'Smörgul' }, { value: KULLER.mossa, label: 'Mossgrön' },
    { value: KULLER.mockeln, label: 'Sjöblå' }, { value: '#3B4A6B', label: 'Marinblå' }, { value: KULLER.kind, label: 'Rosa' },
];
export const TROUSERS: Opt<string>[] = [
    { value: '#2E3A5C', label: 'Skymning' }, { value: '#3B4A6B', label: 'Marinblå' }, { value: '#8A5A44', label: 'Brun' },
    { value: '#C2AE8E', label: 'Sand' }, { value: '#6FA36B', label: 'Mossgrön' },
];
export const KNIT: Opt<string>[] = [
    { value: KULLER.falurott, label: 'Röd' }, { value: KULLER.smorgul, label: 'Gul' }, { value: KULLER.mockeln, label: 'Blå' },
    { value: KULLER.mossa, label: 'Grön' }, { value: KULLER.bjorkvit, label: 'Vit' },
];
export const ACCESSORIES: Opt<Accessory>[] = [
    { value: 'glasses', label: 'Glasögon' }, { value: 'scarf', label: 'Halsduk' }, { value: 'beard', label: 'Skägg' }, { value: 'bag', label: 'Väska' },
];

export const DEFAULT_LOOK: CharacterLook = {
    skin: '#F3C9A5', style: 'short', hair: '#5A3B2E', jacket: KULLER.falurott, trousers: '#3B4A6B', knit: KULLER.smorgul, accessories: ['scarf'],
};

const has = <T>(opts: Opt<T>[], v: unknown): v is T => opts.some((o) => o.value === v);
const norm = (v: unknown) => (typeof v === 'string' ? v.toUpperCase() : v);

/** A valid look from anything (unknown values fall back to the default). */
export function sanitizeLook(x: unknown): CharacterLook {
    const o = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>;
    const pick = (opts: Opt<string>[], v: unknown, d: string) => { const n = norm(v); return has(opts, n) ? n : d; };
    const acc = Array.isArray(o.accessories) ? o.accessories : [];
    return {
        skin: pick(SKIN, o.skin, DEFAULT_LOOK.skin),
        style: has(STYLES, o.style) ? o.style : DEFAULT_LOOK.style,
        hair: pick(HAIR, o.hair, DEFAULT_LOOK.hair),
        jacket: pick(JACKET, o.jacket, DEFAULT_LOOK.jacket),
        trousers: pick(TROUSERS, o.trousers, DEFAULT_LOOK.trousers),
        knit: pick(KNIT, o.knit, DEFAULT_LOOK.knit),
        accessories: ACCESSORIES.map((a) => a.value).filter((a) => acc.includes(a)),
    };
}

/** A random look; `r` returns 0..1 (Math.random, or a seeded generator for villagers). */
export function randomLook(r: () => number = Math.random): CharacterLook {
    const p = <T>(opts: Opt<T>[]) => opts[Math.floor(r() * opts.length) % opts.length].value;
    const accessories = ACCESSORIES.map((a) => a.value).filter((a) => r() < (a === 'scarf' ? 0.4 : a === 'beard' ? 0.2 : 0.25));
    return { skin: p(SKIN), style: p(STYLES), hair: p(HAIR), jacket: p(JACKET), trousers: p(TROUSERS), knit: p(KNIT), accessories };
}

const KEY = 'elmhood:look';

/** The saved look, or null when the player hasn't made a figure yet. */
export function savedLook(): CharacterLook | null {
    try {
        const s = localStorage.getItem(KEY);
        return s ? sanitizeLook(JSON.parse(s)) : null;
    } catch { return null; }
}

export function saveLook(look: CharacterLook) {
    localStorage.setItem(KEY, JSON.stringify(sanitizeLook(look)));
}
