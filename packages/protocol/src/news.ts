// News of what is new in the game, for the big screen in Idéverkstan (AGENTS.md section 41): one
// small file per pull request, `news/<slug>.json`, with a picture beside it. It is built into the
// client, so a piece of news shows exactly when what it tells of is live. Pure: the files are read by
// the build (apps/client/vite.config.ts) and by `pnpm news` (tools/scripts/news.ts).

/** One piece of news, as its file has it. Swedish, for the players. */
export type NewsFile = {
    /** what is new, a few words */
    title: string;
    /** one or two sentences: what one can do now */
    text: string;
    /** YYYY-MM-DD: the day it was written */
    date: string;
    /** the issue of the wish it came from, if it came from one */
    wish?: number;
    /** where in town it is, for "Ta mig dit": world x and z, and which way one looks there (yaw, radians) */
    at?: { x: number; z: number; yaw?: number };
    /** what it is about, for Historiken's filters (NEWS_KINDS) */
    kind?: NewsKind;
    /**
     * Told afterwards: a piece of the game's history written after it went live (the features from
     * before the news check). Only Historiken shows it: never Nytt, and `pnpm release` never tells
     * its wish. Its date is the day it went live.
     */
    history?: true;
};

/** What a piece of news can be about; Historiken's filters (apps/client/src/hall/history.ts) name them. */
export const NEWS_KINDS = ['game', 'place', 'vehicle', 'sound', 'voice', 'life', 'sky', 'play'] as const;
export type NewsKind = typeof NEWS_KINDS[number];

/** One piece as the game gets it. */
/** One piece as the game gets it; `small`: there is a small picture beside the large one. */
export type News = NewsFile & { id: string; picture: boolean; small?: boolean };

export const NEWS_PATH = '/news';
export const NEWS_TITLE_MAX = 48, NEWS_TEXT_MAX = 200;
/** Pictures are JPEGs, 16:9, no larger than this. */
export const NEWS_PICTURE = { w: 1280, h: 720, maxBytes: 250_000 };
/** And a small one beside it, `<slug>.small.jpg`, for Historiken's wall and lists (without one they show the large one). */
export const NEWS_THUMB = { w: 320, h: 180, maxBytes: 24_000 };
/** A slug: the file's name without its ending. */
export const NEWS_ID = /^[a-z0-9][a-z0-9-]{1,59}$/;

const KEYS = new Set(['title', 'text', 'date', 'wish', 'at', 'kind', 'history']);

/** What is wrong with a news file (empty: nothing). */
export function newsProblems(id: string, o: unknown): string[] {
    const bad: string[] = [];
    if (!NEWS_ID.test(id)) bad.push('the file name must be small letters a-z, digits and hyphens');
    if (typeof o !== 'object' || o === null || Array.isArray(o)) return [...bad, 'not a JSON object'];
    const n = o as Record<string, unknown>;
    for (const k of Object.keys(n)) if (!KEYS.has(k)) bad.push(`unknown field "${k}"`);
    const line = (k: 'title' | 'text', max: number) => {
        const v = n[k];
        if (typeof v !== 'string' || !v.trim()) bad.push(`"${k}" is missing`);
        else if (/[\n\r\t]/.test(v)) bad.push(`"${k}" must be one line`);
        else if ([...v].length > max) bad.push(`"${k}" is ${[...v].length} characters, at most ${max}`);
    };
    line('title', NEWS_TITLE_MAX);
    line('text', NEWS_TEXT_MAX);
    if (typeof n.date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(n.date) || Number.isNaN(Date.parse(n.date))) bad.push('"date" must be YYYY-MM-DD');
    if (n.wish !== undefined && !(Number.isInteger(n.wish) && (n.wish as number) > 0)) bad.push('"wish" must be an issue number');
    if (n.at !== undefined) {
        const at = n.at as Record<string, unknown> | null;
        const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v);
        if (typeof at !== 'object' || at === null || !num(at.x) || !num(at.z) || (at.yaw !== undefined && !num(at.yaw))) bad.push('"at" must be { "x": …, "z": …, "yaw": … } in world metres');
        // yaw is in radians: a number of degrees (340) would face somewhere else
        else if (at.yaw !== undefined && Math.abs(at.yaw as number) > 2 * Math.PI) bad.push('"at.yaw" is in radians, between -2π and 2π');
    }
    if (n.kind !== undefined && !(NEWS_KINDS as readonly unknown[]).includes(n.kind)) bad.push(`"kind" must be one of ${NEWS_KINDS.join(', ')}`);
    if (n.history !== undefined && n.history !== true) bad.push('"history" is true or left out');
    if (n.history === true && n.kind === undefined) bad.push('a piece of history needs a "kind"');
    if (n.history === true && n.at === undefined) bad.push('a piece of history needs an "at": where it is in town');
    return bad;
}

/** The newest first; two of a day by name, so every client has the same order. */
export function sortNews(list: News[]): News[] {
    return [...list].sort((a, b) => b.date.localeCompare(a.date) || a.id.localeCompare(b.id));
}

/** What Nytt and `pnpm release` go by: the news told when it went live, not the history told afterwards. */
export const freshNews = <T extends NewsFile>(list: readonly T[]): T[] => list.filter((n) => !n.history);

/** "Nyhet: ingen, <why>" on a line of its own in a pull request's text: a change players don't notice. The reason, or null. */
export function noNews(body: string | null | undefined): string | null {
    const m = /^\s*(?:[-*]\s*)?\**Nyhet:?\**:?\s*ingen\b[\s,.:;–—-]*(.*)$/im.exec(body ?? '');
    return m && m[1]!.replace(/\*/g, '').trim().length >= 3 ? m[1]!.replace(/\*/g, '').trim() : null;
}

/**
 * Does a pull request tell its news? `added`: the files it adds or changes, `body`: its text.
 * Null: yes (or it says why not); else what to do.
 */
export function newsMissing(added: readonly string[], body: string | null | undefined): string | null {
    const ids = added.map((f) => /^news\/([^/]+)\.json$/.exec(f)?.[1]).filter((x) => x !== undefined);
    if (ids.length || noNews(body)) return null;
    return 'This pull request has no news for the players. Run `pnpm news new <slug> --title "…" --text "…"` and commit the files it makes in news/, '
        + 'or, when players won\'t notice the change, write a line "Nyhet: ingen, <why>" in the pull request\'s text and run this job again.';
}
