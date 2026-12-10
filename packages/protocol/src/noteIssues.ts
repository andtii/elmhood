// Sticky notes as GitHub issues: every note put up on a notice board in the game becomes an issue
// in the repository, in the milestone "Anslagstavlan" with the label "anslagstavlan"; when the note
// is taken down, its issue is closed. Used by the Worker's Durable Object (deploy/cloudflare), which
// keeps the note -> issue numbers in its storage. Without a token (GITHUB_TOKEN) nothing happens.
//
// `sync` reconciles instead of reacting to single events, so a note whose issue failed (GitHub down,
// a bad token) gets its issue on a later sync, and a note taken down meanwhile is closed then.
import type { Note } from './notes.ts';

export const NOTE_MILESTONE = 'Anslagstavlan';
export const NOTE_LABEL = 'anslagstavlan';
/** at most this many issues are opened or closed per sync, so one request never waits long */
export const SYNC_BATCH = 5;

export type IssueConfig = {
    /** a fine-grained token with Issues: read and write on `repo` */
    token: string;
    /** "owner/name" */
    repo: string;
    fetch: typeof fetch;
};

/** Where the sync keeps its state: note id -> issue number, and the milestone's number. */
export interface IssueStore {
    issues(): Promise<Map<string, number>>;
    setIssue(noteId: string, issue: number): Promise<void>;
    dropIssue(noteId: string): Promise<void>;
    milestone(): Promise<number | undefined>;
    setMilestone(n: number): Promise<void>;
}

export type SyncResult = { opened: number[]; closed: number[]; errors: string[] };

/**
 * Text from the game, safe to put in an issue: @names and #numbers can't ping GitHub users or
 * link other issues (a zero-width joiner after @ and before digits after #).
 */
export function defuse(s: string): string {
    return s.replace(/@/g, '@⁠').replace(/#(?=\d)/g, '#⁠');
}

export function issueTitle(note: Note): string {
    const first = note.text.split('\n').find((l) => l.trim()) ?? '';
    const t = [...first.trim()];
    return defuse(`Lapp: ${t.slice(0, 70).join('')}${t.length > 70 ? '…' : ''}`);
}

export function issueBody(note: Note): string {
    const when = new Date(note.at).toLocaleString('sv-SE', { timeZone: 'Europe/Stockholm', dateStyle: 'medium', timeStyle: 'short' });
    const quoted = defuse(note.text).split('\n').map((l) => `> ${l}`).join('\n');
    return [
        quoted,
        '',
        `— **${defuse(note.author).replace(/[*_`[\]<>]/g, '')}** på anslagstavlan \`${note.board}\` i Elmhood, ${when}`,
        '',
        '<sub>Skapad automatiskt från en lapp i spelet. När lappen tas ner stängs den här issuen.</sub>',
        `<!-- elmhood-note:${note.id} -->`,
    ].join('\n');
}

async function gh<T>(cfg: IssueConfig, method: string, path: string, body?: unknown): Promise<T> {
    const r = await cfg.fetch(`https://api.github.com/repos/${cfg.repo}${path}`, {
        method,
        headers: {
            authorization: `Bearer ${cfg.token}`,
            accept: 'application/vnd.github+json',
            'x-github-api-version': '2022-11-28',
            'user-agent': 'elmhood-notes',
            ...(body === undefined ? {} : { 'content-type': 'application/json' }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
    });
    if (!r.ok) throw new Error(`GitHub ${method} ${path}: ${r.status} ${(await r.text()).slice(0, 200)}`);
    return (await r.json()) as T;
}

/** The milestone's number: remembered, else found by title, else made. */
async function milestoneNumber(cfg: IssueConfig, store: IssueStore): Promise<number> {
    const known = await store.milestone();
    if (known) return known;
    const all = await gh<{ number: number; title: string }[]>(cfg, 'GET', '/milestones?state=all&per_page=100');
    const found = all.find((m) => m.title === NOTE_MILESTONE);
    const n = found?.number ?? (await gh<{ number: number }>(cfg, 'POST', '/milestones', {
        title: NOTE_MILESTONE,
        description: 'Lappar från anslagstavlorna i spelet. Varje lapp blir en issue; den stängs när lappen tas ner.',
    })).number;
    await store.setMilestone(n);
    return n;
}

/**
 * Opens an issue for each note that has none, and closes the issue of each note that is gone,
 * SYNC_BATCH of each at most. Errors are collected, not thrown: the notes work without GitHub.
 */
export async function syncIssues(notes: Note[], cfg: IssueConfig, store: IssueStore): Promise<SyncResult> {
    const res: SyncResult = { opened: [], closed: [], errors: [] };
    let map: Map<string, number>;
    try { map = await store.issues(); } catch (e) { res.errors.push((e as Error).message); return res; }
    const live = new Set(notes.map((n) => n.id));

    for (const [noteId, issue] of [...map].filter(([id]) => !live.has(id)).slice(0, SYNC_BATCH)) {
        try {
            await gh(cfg, 'POST', `/issues/${issue}/comments`, { body: 'Lappen togs ner i spelet.' });
            await gh(cfg, 'PATCH', `/issues/${issue}`, { state: 'closed' });
            await store.dropIssue(noteId);
            res.closed.push(issue);
        } catch (e) { res.errors.push((e as Error).message); }
    }

    const fresh = notes.filter((n) => !map.has(n.id)).sort((a, b) => a.at - b.at).slice(0, SYNC_BATCH);
    if (!fresh.length) return res;
    let milestone: number;
    try { milestone = await milestoneNumber(cfg, store); } catch (e) { res.errors.push((e as Error).message); return res; }
    for (const note of fresh) {
        try {
            const r = await gh<{ number: number }>(cfg, 'POST', '/issues', {
                title: issueTitle(note), body: issueBody(note), milestone, labels: [NOTE_LABEL],
            });
            await store.setIssue(note.id, r.number);
            res.opened.push(r.number);
        } catch (e) {
            const msg = (e as Error).message;
            res.errors.push(msg);
            // the milestone was deleted or renamed on GitHub: look it up again next time
            if (/milestone/i.test(msg)) await store.setMilestone(0);
        }
    }
    return res;
}
