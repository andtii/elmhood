// The notes on every board, from /notes (the Worker keeps them; packages/protocol/src/notes.ts).
// Polled every 8 s near a hall and every minute elsewhere (for @mentions), only while the page
// is visible. Your own notes are known by a random token this browser keeps.
import { signal } from 'sigx';
import { mentionKey, NOTES_PATH, type NewNote, type Note, type NotesReply } from '@elmhood/protocol';
import { hud } from '../state.ts';
import { load, loadJson, save, saveJson } from '../storage.ts';

export const notes = signal({ list: [] as Note[], loaded: false });
/** bumped whenever the list changes, so the scene can rebuild its boards without watching signals */
export const notesRev = { v: 0 };
const setList = (list: Note[]) => { notes.list = list; notesRev.v++; };

/** What the hall HUD shows; written by Halls (the scene), read by HallHud (the DOM). */
export const hallUi = signal({
    /** the hall you are in, or '' */
    hall: '',
    /** the board you are aiming at or standing by, or '' */
    board: '',
    /** where on it you aim (0..1), or -1 */
    u: -1, v: -1,
    /** the note you are looking at, or '' */
    reading: '',
    /** the write panel is open */
    writing: false,
    /** the note you are moving (it follows your aim until you put it down), or '' */
    moving: '',
});

/** Where the note being moved is drawn now (the scene writes it from your aim). */
export const drag = { id: '', u: 0, v: 0 };
export const redraw = () => { notesRev.v++; };

const TOKEN_KEY = 'elmhood:notes:token', MINE_KEY = 'elmhood:notes:mine', SEEN_KEY = 'elmhood:notes:seen';

export function myToken(): string {
    let t = load(TOKEN_KEY);
    if (!t || !/^[A-Za-z0-9_-]{16,64}$/.test(t)) {
        const b = new Uint8Array(18);
        crypto.getRandomValues(b);
        t = btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
        save(TOKEN_KEY, t);
    }
    return t;
}

const readSet = (k: string) => { const l = loadJson(k); return new Set<string>(Array.isArray(l) ? l : []); };
const writeSet = (k: string, s: Set<string>) => saveJson(k, [...s].slice(-500));
export const isMine = (id: string) => readSet(MINE_KEY).has(id);

export async function refresh(): Promise<void> {
    try {
        const r = await fetch(NOTES_PATH, { cache: 'no-store' });
        if (!r.ok) return;
        const j = await r.json() as NotesReply;
        if (JSON.stringify(j.notes) !== JSON.stringify(notes.list)) setList(j.notes);
        notes.loaded = true;
        checkMentions();
    } catch { /* offline: keep what we have */ }
}

/** Puts up a note; resolves to an error message, or '' when it went up. */
export async function putUp(n: Omit<NewNote, 'token'>): Promise<string> {
    try {
        const r = await fetch(NOTES_PATH, { method: 'POST', body: JSON.stringify({ ...n, token: myToken() }) });
        const j = await r.json() as { note?: Note; error?: string };
        if (!r.ok || !j.note) return j.error ?? 'Det gick inte att sätta upp lappen.';
        const mine = readSet(MINE_KEY); mine.add(j.note.id); writeSet(MINE_KEY, mine);
        const seen = readSet(SEEN_KEY); seen.add(j.note.id); writeSet(SEEN_KEY, seen);
        setList([...notes.list, j.note]);
        return '';
    } catch { return 'Ingen kontakt med servern.'; }
}

export async function takeDown(id: string): Promise<string> {
    try {
        const r = await fetch(NOTES_PATH, { method: 'DELETE', body: JSON.stringify({ id, token: myToken() }) });
        if (!r.ok) return ((await r.json()) as { error?: string }).error ?? 'Det gick inte.';
        setList(notes.list.filter((n) => n.id !== id));
        return '';
    } catch { return 'Ingen kontakt med servern.'; }
}

/** Moves one of your notes; the board shows it there at once, back again if the server says no. */
export async function moveNote(id: string, u: number, v: number): Promise<string> {
    const was = notes.list.find((n) => n.id === id);
    if (!was) return 'Lappen finns inte.';
    setList(notes.list.map((n) => (n.id === id ? { ...n, u, v } : n)));
    try {
        const r = await fetch(NOTES_PATH, { method: 'PATCH', body: JSON.stringify({ id, token: myToken(), u, v }) });
        if (r.ok) return '';
        setList(notes.list.map((n) => (n.id === id ? was : n)));
        return ((await r.json()) as { error?: string }).error ?? 'Det gick inte.';
    } catch {
        setList(notes.list.map((n) => (n.id === id ? was : n)));
        return 'Ingen kontakt med servern.';
    }
}

/** Notes that mention you and that you haven't been told about: shown as a toast by HallHud. */
export const mentioned = signal({ list: [] as Note[] });

function checkMentions() {
    const me = mentionKey(hud.name);
    if (!me) return;
    const seen = readSet(SEEN_KEY);
    const fresh = notes.list.filter((n) => n.mentions.includes(me) && !seen.has(n.id));
    if (fresh.length) mentioned.list = fresh;
}

export function markSeen(ids: string[]) {
    const seen = readSet(SEEN_KEY);
    for (const id of ids) seen.add(id);
    writeSet(SEEN_KEY, seen);
    mentioned.list = mentioned.list.filter((n) => !ids.includes(n.id));
}

/** Starts polling; `near()` says whether the player is close to a hall. Returns a stop function. */
export function watchNotes(near: () => boolean): () => void {
    let last = 0, stopped = false;
    const tick = () => {
        if (stopped) return;
        const every = near() ? 8_000 : 60_000;
        if (document.visibilityState === 'visible' && Date.now() - last >= every) { last = Date.now(); void refresh(); }
    };
    const id = setInterval(tick, 1000);
    tick();
    return () => { stopped = true; clearInterval(id); };
}
