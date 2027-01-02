// Notes from the notice boards as requests in Dev (the admin page's develop board): a note put up in
// the game no longer becomes a GitHub issue by itself. It waits in Dev under "Nya önskemål" until an
// admin approves it (Godkänn: its issue is made, as notes-issues.yml used to make it) or turns it down
// (Avslå: it leaves the list; the note stays on its board). The workflow only closes the issues of
// notes taken down now. GitHub stays the state of what was approved (the issue's hidden marker, as
// before); only what was turned down is kept by the game (D1 `develop_notes`). Pure, tested.
import type { Note } from './notes.ts';
import { noteIdOf } from './noteIssues.ts';

/** A note waiting for an admin in Dev. */
export type NoteRequest = { id: string; board: string; text: string; author: string; at: number };

/** Where the board finds the notes, and keeps which were turned down. */
export interface NoteRequests {
    notes(): Promise<Note[]>;
    rejected(): Promise<Set<string>>;
    reject(id: string, by: string, at: number): Promise<void>;
}

/** The notes that have an issue (open or closed), from the issues with the note label. */
export function issuedNotes(rows: { body: string | null; pull_request?: unknown }[]): Set<string> {
    const out = new Set<string>();
    for (const r of rows) {
        const id = r.pull_request ? null : noteIdOf(r.body);
        if (id) out.add(id);
    }
    return out;
}

/** What waits: notes without an issue that nobody turned down, oldest first. */
export function waitingNotes(notes: Note[], issued: Set<string>, rejected: Set<string>): NoteRequest[] {
    return notes
        .filter((n) => !issued.has(n.id) && !rejected.has(n.id))
        .sort((a, b) => a.at - b.at)
        .map(({ id, board, text, author, at }) => ({ id, board, text, author, at }));
}

/** A note's id as the board sends it back. */
export const noteId = (x: unknown): string | null => (typeof x === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(x) ? x : null);

/** Turned down in memory (tests, and the dev middleware). */
export function memoryRejects(start: { id: string; by: string; at: number }[] = []): Pick<NoteRequests, 'rejected' | 'reject'> & { rows: { id: string; by: string; at: number }[] } {
    const rows = start.map((r) => ({ ...r }));
    return {
        rows,
        rejected: async () => new Set(rows.map((r) => r.id)),
        reject: async (id, by, at) => { if (!rows.some((r) => r.id === id)) rows.push({ id, by, at }); },
    };
}
