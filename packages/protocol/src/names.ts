// Display names: the rules a name must follow, the folded "name key" that compares names, and the
// public reserved list. Used by the Worker (POST /api/join), the dev middleware and the client's
// join form (docs/design/accounts-and-profiles.md, section 7.1).
//
// The list of offensive words is not here on purpose: a public list is a cheat sheet. The Worker
// gets it from the NAME_BLOCKLIST secret (deploy/cloudflare/set-name-blocklist.sh), parsed with
// parseBlocklist below.

import { NAME_MAX } from './limits.ts';

export const NAME = {
    minLength: 2,
    maxLength: NAME_MAX,
    maxDigits: 4,
} as const;

/** Letters in Latin script (å, ä, ö, é, ü...), digits, space and - _ ' . */
const ALLOWED = /^[\p{Script=Latin}\p{N} \-_'.]+$/u;
const LETTER = /\p{L}/u;
const DIGIT = /\p{N}/gu;

/** Leetspeak folded into letters for the name key. */
const LEET: Record<string, string> = { '0': 'o', '1': 'l', '3': 'e', '4': 'a', '5': 's', '7': 't', '@': 'a', '$': 's' };

/**
 * The name key: lower case, accents removed (å -> a), leetspeak folded (0 -> o, 4 -> a...), and
 * separators dropped. Two names with the same key count as the same name.
 */
export function nameKey(name: string): string {
    return wordsOf(name).join('');
}

/** The folded words of a name (split at spaces and separators), each like nameKey. `one`: what
 *  1 folds into (l for the key; the reserved and blocked words are also checked with i). */
function wordsOf(name: string, one = 'l'): string[] {
    const folded = name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
        .replace(/[013457@$]/g, (c) => (c === '1' ? one : LEET[c] ?? c))
        .replace(/[^a-z0-9ßæøðþ\s\-_'.]/g, '');
    return folded.split(/[\s\-_'.]+/).filter(Boolean);
}

/**
 * Names nobody may take, compared by name key. A reserved name can still be given to an account by
 * hand (stage 5).
 *   - `names`: the whole name ("Älmhult", "IKEA"; "Åsa i Älmhult" is fine)
 *   - `words`: as a word anywhere in the name ("Bo Admin", "Mod Kalle"; "Modesty" is fine)
 *   - `inside`: anywhere, even run together ("AdminBo", "TheModerator")
 */
export const RESERVED = {
    names: ['almhult', 'elmhult', 'ikea', 'kommun', 'polis', 'polisen', 'server', 'system', 'guest', 'gast', 'anonym', 'anonymous', 'spelare', 'player'],
    words: ['admin', 'administrator', 'moderator', 'mod', 'staff', 'support', 'official', 'officiell', 'elmhood'],
    inside: ['admin', 'moderator', 'elmhood'],
} as const;

/** The words a name must not contain: `inside` anywhere in the key, `words` only as a whole word. */
export type Blocklist = { inside: string[]; words: string[] };

/**
 * The private list from the NAME_BLOCKLIST secret: words separated by commas or new lines; a word
 * that starts with `=` only counts as a whole word (milder words, so "Scunthorpe" passes), every
 * other word anywhere in the name. Words are folded like name keys.
 */
export function parseBlocklist(text: string | undefined): Blocklist {
    const out: Blocklist = { inside: [], words: [] };
    for (const raw of (text ?? '').split(/[,\n]/)) {
        const w = raw.trim();
        if (!w || w.startsWith('#')) continue;
        const whole = w.startsWith('=');
        const k = nameKey(whole ? w.slice(1) : w);
        if (k) (whole ? out.words : out.inside).push(k);
    }
    return out;
}

export type NameCheck = { ok: true; name: string; key: string } | { ok: false; error: string };

/**
 * Checks a display name the player typed. Returns the tidied name (NFC, single spaces, trimmed) and
 * its key, or why it is refused (Swedish, shown in the join form).
 */
export function checkName(input: unknown, blocklist: Blocklist = { inside: [], words: [] }): NameCheck {
    if (typeof input !== 'string') return { ok: false, error: 'Skriv ett namn.' };
    const name = input.normalize('NFC').replace(/\s+/g, ' ').trim();
    const len = [...name].length;
    if (len < NAME.minLength) return { ok: false, error: `Namnet behöver minst ${NAME.minLength} tecken.` };
    if (len > NAME.maxLength) return { ok: false, error: `Namnet får vara högst ${NAME.maxLength} tecken.` };
    if (!ALLOWED.test(name)) return { ok: false, error: 'Bara bokstäver, siffror, mellanslag och - _ \' . går att använda.' };
    if (!LETTER.test(name)) return { ok: false, error: 'Namnet behöver minst en bokstav.' };
    if ((name.match(DIGIT) ?? []).length > NAME.maxDigits) return { ok: false, error: `Högst ${NAME.maxDigits} siffror i namnet.` };
    for (const one of ['l', 'i']) {
        const words = wordsOf(name, one), k = words.join('');
        const reserved = (RESERVED.names as readonly string[]).includes(k) || RESERVED.words.some((r) => k === r || words.includes(r))
            || RESERVED.inside.some((r) => k.includes(r));
        if (reserved) return { ok: false, error: 'Det namnet är reserverat. Välj ett annat.' };
        const bad = blocklist.inside.some((w) => k.includes(w)) || blocklist.words.some((w) => k === w || words.includes(w));
        if (bad) return { ok: false, error: 'Det namnet går inte att använda. Välj ett annat.' };
    }
    return { ok: true, name, key: nameKey(name) };
}
