// A look as a short code for the network: "k1" and one base-36 digit per choice (skin, style,
// hair, jacket, trousers, knit, accessory bits). The server only relays it (≤ 16 letters/digits).
import { ACCESSORIES, HAIR, JACKET, KNIT, SKIN, STYLES, TROUSERS, sanitizeLook, type CharacterLook } from './look.ts';

const PREFIX = 'k1';
const LISTS = [SKIN, STYLES, HAIR, JACKET, TROUSERS, KNIT] as const;
const KEYS = ['skin', 'style', 'hair', 'jacket', 'trousers', 'knit'] as const;

export function encodeLook(look: CharacterLook): string {
    const l = sanitizeLook(look);
    let s = PREFIX;
    KEYS.forEach((k, i) => { s += Math.max(0, LISTS[i].findIndex((o) => o.value === l[k])).toString(36); });
    const bits = ACCESSORIES.reduce((b, a, i) => (l.accessories.includes(a.value) ? b | (1 << i) : b), 0);
    return s + bits.toString(36);
}

/** The look behind a code, or null for an empty or unknown code (old clients send none). */
export function decodeLook(code: string | undefined | null): CharacterLook | null {
    if (!code || code.length !== PREFIX.length + KEYS.length + 1 || !code.startsWith(PREFIX)) return null;
    const d = [...code.slice(PREFIX.length)].map((c) => parseInt(c, 36));
    if (d.some((n) => !Number.isFinite(n))) return null;
    const o: Record<string, unknown> = {};
    KEYS.forEach((k, i) => { o[k] = LISTS[i][d[i]]?.value; });
    o.accessories = ACCESSORIES.filter((_, i) => d[KEYS.length] & (1 << i)).map((a) => a.value);
    return sanitizeLook(o);
}
