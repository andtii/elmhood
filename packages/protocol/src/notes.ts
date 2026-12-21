// Sticky notes on a notice board (the waiting hall's idea wall): the `/notes` API, its limits,
// and @mentions. Shared by the Worker that stores them (deploy/cloudflare, Durable Object storage),
// the dev middleware (apps/client/vite.config.ts) and the client.

import { jsonReply } from './api.ts';
import { GUEST_CODE, NOTES_MEMBERS } from './members.ts';

export const NOTES_PATH = '/notes';

/** The boards notes may go up on (a tile's halls.ts names them; Idéväggen's id is still the
 *  waiting hall's). Any other board is refused, so nobody fills made-up boards. */
export const NOTE_BOARDS: readonly string[] = ['vanthallen'];

/** Who puts a note up, as the Worker found them by their session (a header only it sets: it takes
 *  away one a page sends, `posterOf`). */
export type Poster = { pid: string; name: string; kind: 'guest' | 'account'; banned?: string };
export const NOTE_POSTER_HEADER = 'x-elmhood-poster';

/** How the API treats who posts: `poster` undefined where there are no accounts (anybody, as
 *  before), null for somebody without a session; `members` where only accounts may post; `blocked`
 *  the private word list. */
export type NotesConfig = { poster?: Poster | null; members?: boolean; blocked?: (text: string) => boolean };

/** The poster the Worker put in a request: `undefined` with no header, `null` for "nobody". */
export function posterOf(req: Request): Poster | null | undefined {
    const h = req.headers.get(NOTE_POSTER_HEADER);
    if (h == null) return undefined;
    try {
        const p = JSON.parse(h) as Poster | null;
        return p && typeof p.pid === 'string' && typeof p.name === 'string' ? p : null;
    } catch { return null; }
}

export const NOTE = {
    /** longest note text, in characters */
    maxText: 280,
    maxLines: 10,
    maxAuthor: 20,
    /** notes one board holds; a full board refuses new notes until one is taken down */
    perBoard: 100,
    /** one address may put up a note this often... */
    minGapMs: 10_000,
    /** ...and at most this many an hour */
    perHour: 30,
    maxMentions: 10,
} as const;

export const NOTE_COLOURS = ['#ffe873', '#ffb3c7', '#a8e6a1', '#9fd3ff', '#ffc98a', '#d9b8ff'] as const;

export type Note = {
    id: string;
    /** which board (a tile's notes.ts names its boards) */
    board: string;
    text: string;
    author: string;
    colour: string;
    /** place on the board, 0..1 from its left and bottom edge */
    u: number;
    v: number;
    /** a slight twist, radians, so the wall looks hand-made */
    tilt: number;
    /** names mentioned with @, normalised (see mentionKey) */
    mentions: string[];
    /** ms since epoch */
    at: number;
};

export type NotesReply = { now: number; notes: Note[] };
/** POST /notes */
export type NewNote = { board: string; text: string; author: string; colour: string; u: number; v: number; token: string };
/** DELETE /notes: only the note's own author (the token their browser keeps) may take it down */
export type TakeDown = { id: string; token: string };

/** PATCH /notes: moves a note on its board; its author only, like taking it down */
export type MoveNote = { id: string; token: string; u: number; v: number };

/** A name as mentions compare it: lower case, spaces as underscores. */
export const mentionKey = (name: string) => name.trim().toLowerCase().replace(/\s+/g, '_');

const MENTION = /(^|[^\p{L}\p{N}_])@([\p{L}\p{N}_.-]{1,20})/gu;

/** The @names in a text, normalised, each once, in order. */
export function mentionsIn(text: string): string[] {
    const out: string[] = [];
    for (const m of text.matchAll(MENTION)) {
        const k = mentionKey(m[2]!.replace(/[.-]+$/, ''));
        if (k && !out.includes(k)) out.push(k);
        if (out.length >= NOTE.maxMentions) break;
    }
    return out;
}

/** Splits text into plain runs and @mentions, for drawing them in another colour. */
export function mentionRuns(text: string): { text: string; mention: boolean }[] {
    const runs: { text: string; mention: boolean }[] = [];
    let last = 0;
    for (const m of text.matchAll(MENTION)) {
        const start = m.index! + m[1]!.length;
        if (start > last) runs.push({ text: text.slice(last, start), mention: false });
        runs.push({ text: '@' + m[2], mention: true });
        last = start + 1 + m[2]!.length;
    }
    if (last < text.length) runs.push({ text: text.slice(last), mention: false });
    return runs;
}

/** Tidies a note's text: no control characters, at most maxLines lines and maxText characters. */
export function cleanText(s: string): string {
    const t = String(s ?? '')
        .replace(/\r\n?/g, '\n')
        .replace(/[\u0000-\u0009\u000b-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '')
        .split('\n').map((l) => l.replace(/\s+$/, '')).slice(0, NOTE.maxLines).join('\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();
    return [...t].slice(0, NOTE.maxText).join('');
}

export const cleanAuthor = (s: string) =>
    [...String(s ?? '').replace(/[\u0000-\u001f\u007f​-‏‪-‮⁦-⁩]/g, '').replace(/\s+/g, ' ').trim()].slice(0, NOTE.maxAuthor).join('') || 'Anonym';

const clamp01 = (x: unknown) => (typeof x === 'number' && Number.isFinite(x) ? Math.min(1, Math.max(0, x)) : 0.5);

/** Checks a POST body. Returns the note to store, or the reason it is refused (Swedish, shown to the player). */
export function makeNote(body: unknown, now: number, id: string, rand: () => number): Note | string {
    const b = (body ?? {}) as Partial<NewNote>;
    if (typeof b.board !== 'string' || !NOTE_BOARDS.includes(b.board)) return 'Okänd anslagstavla.';
    if (typeof b.token !== 'string' || !/^[A-Za-z0-9_-]{16,64}$/.test(b.token)) return 'Saknar nyckel.';
    const text = cleanText(b.text ?? '');
    if (!text) return 'Lappen är tom.';
    const colour = (NOTE_COLOURS as readonly string[]).includes(b.colour as string) ? (b.colour as string) : NOTE_COLOURS[0];
    return {
        id, board: b.board, text, author: cleanAuthor(b.author ?? ''), colour,
        u: clamp01(b.u), v: clamp01(b.v), tilt: Math.round((rand() - 0.5) * 0.16 * 1000) / 1000,
        mentions: mentionsIn(text), at: now,
    };
}

/** Where the notes live: Durable Object storage in production, a JSON file in dev. */
export interface NoteStore {
    /** every note, with the token of its author (never sent to clients) */
    all(): Promise<{ note: Note; token: string }[]>;
    put(note: Note, token: string): Promise<void>;
    remove(id: string): Promise<void>;
}

/** Recent posts per player (or address, where there are no accounts), for the rate limit (kept in memory: a restart forgets it, which is fine). */
export class PostLimiter {
    private seen = new Map<string, number[]>();
    /** true if `who` may post now (and counts it) */
    take(who: string, now: number): boolean {
        const list = (this.seen.get(who) ?? []).filter((t) => now - t < 3_600_000);
        if (list.length >= NOTE.perHour || (list.length && now - list[list.length - 1]! < NOTE.minGapMs)) {
            this.seen.set(who, list);
            return false;
        }
        list.push(now);
        this.seen.set(who, list);
        if (this.seen.size > 5000) for (const k of [...this.seen.keys()].slice(0, 1000)) this.seen.delete(k);
        return true;
    }
}


/**
 * The whole `/notes` API: GET lists the notes, POST puts one up, PATCH moves one and DELETE takes one
 * down (both its author only). `who` is the caller's address, for the rate limit where there are no
 * accounts. Where there are (`cfg.poster` set), a note needs a session, is signed with the player's own
 * name, goes by the player for the rate limit, and with `members` needs an account.
 * No check of which page asks (notOurs): the session cookie only says who, and moving or taking down
 * needs the note's token in the body, which another site can't read.
 */
export async function handleNotes(req: Request, store: NoteStore, limiter: PostLimiter, who: string, now = Date.now(), cfg: NotesConfig = {}): Promise<Response> {
    if (req.method === 'GET') {
        const notes = (await store.all()).map((x) => x.note).sort((a, b) => a.at - b.at);
        return jsonReply({ now, notes } satisfies NotesReply);
    }
    if (req.method !== 'POST' && req.method !== 'DELETE' && req.method !== 'PATCH') return jsonReply({ error: 'Fel metod.' }, 405);
    const raw = await req.text();
    if (raw.length > 4096) return jsonReply({ error: 'För stor.' }, 413);
    let body: unknown;
    try { body = JSON.parse(raw); } catch { return jsonReply({ error: 'Trasig förfrågan.' }, 400); }

    if (req.method === 'PATCH') {
        const b = body as Partial<MoveNote>;
        const mine = (await store.all()).find((x) => x.note.id === b.id);
        if (!mine) return jsonReply({ error: 'Lappen finns inte.' }, 404);
        if (typeof b.token !== 'string' || b.token !== mine.token) return jsonReply({ error: 'Bara den som satte upp lappen kan flytta den.' }, 403);
        const u = Number(b.u), v = Number(b.v);
        if (!Number.isFinite(u) || !Number.isFinite(v)) return jsonReply({ error: 'Trasig plats.' }, 400);
        const note: Note = { ...mine.note, u: Math.min(1, Math.max(0, u)), v: Math.min(1, Math.max(0, v)) };
        await store.put(note, mine.token);
        return jsonReply({ note });
    }
    if (req.method === 'DELETE') {
        const b = body as Partial<TakeDown>;
        const mine = (await store.all()).find((x) => x.note.id === b.id);
        if (!mine) return jsonReply({ error: 'Lappen finns inte.' }, 404);
        if (typeof b.token !== 'string' || b.token !== mine.token) return jsonReply({ error: 'Bara den som satte upp lappen kan ta ner den.' }, 403);
        await store.remove(mine.note.id);
        return jsonReply({ ok: true });
    }

    const p = cfg.poster;
    if (p === null) return jsonReply({ error: 'Inte inloggad. Ladda om sidan.' }, 401);
    if (p?.banned) return jsonReply({ error: p.banned }, 403);
    if (p && cfg.members && p.kind !== 'account') return jsonReply({ error: NOTES_MEMBERS, code: GUEST_CODE }, 403);
    const id = now.toString(36) + Math.random().toString(36).slice(2, 8);
    const note = makeNote(body, now, id, Math.random);
    if (typeof note === 'string') return jsonReply({ error: note }, 400);
    if (cfg.blocked?.(note.text)) return jsonReply({ error: 'Det där går inte att skriva här.' }, 400);
    // signed with the name the player walks in with, never one the page made up
    if (p) note.author = cleanAuthor(p.name);
    const onBoard = (await store.all()).filter((x) => x.note.board === note.board).length;
    if (onBoard >= NOTE.perBoard) return jsonReply({ error: 'Tavlan är full. Ta ner en gammal lapp först.' }, 409);
    if (!limiter.take(p ? p.pid : who, now)) return jsonReply({ error: 'Vänta en stund innan nästa lapp.' }, 429);
    await store.put(note, (body as NewNote).token);
    return jsonReply({ note });
}
