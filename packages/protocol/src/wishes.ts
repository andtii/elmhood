// Where the players' wishes are on their way (AGENTS.md section 41): a note on Idéväggen becomes an
// issue on GitHub (noteIssues.ts); the owner plans it with the label "planerad"; an agent that starts
// on it says so in its claim (`pnpm wt new <lane> --wish 217`); its pull request makes it "being
// tested"; a release marks it done. GitHub is the state and nobody reports anything.
//
// `.github/workflows/wishes.yml` works the state out (tools/scripts/wishes.ts, with the workflow's
// own token) and puts it as one file on the branch `wishes`. The game's Worker reads that file, at
// most once a minute and only while somebody asks (WishesFeed below), and answers GET /wishes. So
// there is no key and no webhook, and the game never asks GitHub's API.
//
// Pure: GitHub's answers come in, the state goes out.
import { HIDDEN_LABEL, NOTE_LABEL, noteIdOf, PLANNED_LABEL } from './noteIssues.ts';

export { HIDDEN_LABEL, PLANNED_LABEL };

export const WISHES_PATH = '/wishes';
/** The branch the state is on, its file there, and where the game reads it. */
export const WISHES_BRANCH = 'wishes', WISHES_FILE = 'wishes.json';
export const WISHES_URL = `https://raw.githubusercontent.com/andtii/elmhood/${WISHES_BRANCH}/${WISHES_FILE}`;

/** A release puts this on the issue of a wish that is live. */
export const DONE_LABEL = 'klar';

/** Work nobody has touched for this long is left out of Byggs nu (ms). */
export const IDLE_MS = 24 * 3600_000;

/** A planned wish. */
export type Wish = {
    /** the issue's number: the wish's ticket */
    n: number;
    title: string;
    /** who wished it, as their note says ('' for one from elsewhere) */
    by: string;
    /** the ticket of the note it is a part of, when a note held several wishes */
    of?: number;
    /** when it was planned or made (ms) */
    at: number;
};

/** Something being built. */
export type Work = {
    /** the wish's ticket; none: not from a wish */
    n?: number;
    title: string;
    /** building: somebody is at it; testing: its pull request is open */
    state: 'building' | 'testing';
    /** which lane: a tile id or a core area */
    lane: string;
    /** when it was started (ms), and when somebody last did something (ms) */
    since: number;
    active: number;
};

export type WishBoard = {
    /** when this was worked out (ms) */
    at: number;
    planned: Wish[];
    building: Work[];
    /** the ticket of each note that hangs on a wall: note id -> issue number */
    notes: Record<string, number>;
    /** the ids of the notes that aren't to be shown: their issue has the label `dold` */
    hidden: string[];
    /** who wished what is in the news, and when (ms): issue number -> */
    told: Record<string, { by: string; at: number }>;
};

export const NO_WISHES: WishBoard = { at: 0, planned: [], building: [], notes: {}, hidden: [], told: {} };

// ---- what GitHub says ------------------------------------------------------------------------

export type GhIssue = {
    number: number; title: string; state: string; body: string | null; created_at: string;
    labels: ({ name?: string } | string)[]; pull_request?: unknown;
};
export type GhPull = { number: number; title: string; created_at: string; updated_at: string; draft?: boolean; head: { ref: string } };
/** A claim file on the claims branch, and when its lane's branch last got a commit (ms; null: no branch yet). */
export type ClaimText = { file: string; text: string; pushed: number | null };

const labelled = (i: GhIssue, label: string) => i.labels.some((l) => (typeof l === 'string' ? l : l.name) === label);

/** Undoes `defuse` (noteIssues.ts): its joiners are for GitHub only. */
const plain = (s: string) => s.replace(/⁠/g, '').replace(/\s+/g, ' ').trim();

/** An issue's title as a wish's: without "Lapp:", and no longer than a card has room for. */
export function wishTitle(title: string): string {
    const t = plain(title).replace(/^(Lapp|Önskan|Idé):\s*/i, '');
    const c = [...(t.charAt(0).toUpperCase() + t.slice(1))];
    return c.length > 80 ? `${c.slice(0, 79).join('').trimEnd()}…` : c.join('');
}

/** Who wrote the note an issue was made from (issueBody in noteIssues.ts). */
export function wishedBy(body: string | null): string {
    return plain(/^— \*\*(.+?)\*\* på anslagstavlan/m.exec(body ?? '')?.[1] ?? '');
}

/** "Önskat i #217" on a line of its own in an issue's text: it is a part of that note. */
export function partOf(body: string | null): number | undefined {
    const m = /^\s*Önskat i #(\d{1,7})\b/im.exec(body ?? '');
    return m ? Number(m[1]) : undefined;
}

/** A field of a claim file: `- wish: 217`, `- what: Minigolf`. */
export const claimField = (text: string, key: string) => new RegExp(`^- ${key}:[ \\t]*(.+)$`, 'm').exec(text)?.[1]?.trim();

/** A claim's lane as its branch: claims/+0_+0.md -> tile/+0_+0, claims/core-hall.md -> core/hall,
 *  claims/site-stenbrohult.md -> site/stenbrohult;
 *  a tile's claim whose `- branch:` has a word after the id (tile/-1_-2-darts) -> that branch. */
export function claimBranch(file: string, text = ''): string {
    const name = file.replace(/^claims\//, '').replace(/\.md$/, '');
    const lane = name.startsWith('core-') ? `core/${name.slice(5)}` : name.startsWith('site-') ? `site/${name.slice(5)}` : `tile/${name}`;
    const b = claimField(text, 'branch');
    return b && lane.startsWith('tile/') && b.startsWith(`${lane}-`) ? b : lane;
}

/** The state of everything, from GitHub's answers. `news`: the wishes the news tells of. */
export function wishBoard(now: number, issues: GhIssue[], pulls: GhPull[], claims: ClaimText[], news: number[] = []): WishBoard {
    const list = issues.filter((i) => !i.pull_request), byNumber = new Map(list.map((i) => [i.number, i]));
    const building: Work[] = [];
    const title = (n: number | undefined, what: string | undefined) => {
        const i = n === undefined ? undefined : byNumber.get(n);
        return i ? wishTitle(i.title) : what ? wishTitle(what) : '';
    };
    for (const c of claims) {
        const n = Number(claimField(c.text, 'wish')) || undefined, what = claimField(c.text, 'what'), t = title(n, what);
        // a claim that names neither isn't for the board
        if (!t) continue;
        const branch = claimBranch(c.file, c.text), pull = pulls.find((p) => p.head.ref === branch && !p.draft);
        const since = Date.parse(claimField(c.text, 'claimed') ?? '') || now;
        const active = Math.max(since, c.pushed ?? 0, pull ? Date.parse(pull.updated_at) : 0);
        building.push({ ...(n ? { n } : {}), title: t, state: pull ? 'testing' : 'building', lane: branch.slice(branch.indexOf('/') + 1), since, active });
    }
    // what is nearest to done first, then what was touched last
    building.sort((a, b) => Number(b.state === 'testing') - Number(a.state === 'testing') || b.active - a.active || a.lane.localeCompare(b.lane));

    const taken = new Set(building.filter((w) => now - w.active < IDLE_MS || w.state === 'testing').map((w) => w.n));
    /** who wished it: on the note it was, or the note it is a part of */
    const by = (i: GhIssue) => { const of = partOf(i.body); return wishedBy(i.body) || wishedBy((of === undefined ? undefined : byNumber.get(of))?.body ?? null); };
    const planned = list.filter((i) => i.state === 'open' && labelled(i, PLANNED_LABEL) && !labelled(i, DONE_LABEL) && !taken.has(i.number))
        .map((i): Wish => {
            const of = partOf(i.body);
            return { n: i.number, title: wishTitle(i.title), by: by(i), ...(of ? { of } : {}), at: Date.parse(i.created_at) || 0 };
        })
        .sort((a, b) => a.at - b.at || a.n - b.n);

    const notes: Record<string, number> = {}, hidden: string[] = [];
    for (const i of list) {
        const id = labelled(i, NOTE_LABEL) ? noteIdOf(i.body) : null;
        if (id && (i.state === 'open' || labelled(i, DONE_LABEL))) notes[id] = i.number;
        if (id && labelled(i, HIDDEN_LABEL)) hidden.push(id);
    }
    const told: WishBoard['told'] = {};
    for (const n of news) { const i = byNumber.get(n); if (i) told[n] = { by: by(i), at: Date.parse(i.created_at) || 0 }; }
    return { at: now, planned, building, notes, hidden, told };
}

/** Is it the same but for when it was worked out? */
export const sameBoard = (a: WishBoard, b: WishBoard) => JSON.stringify({ ...a, at: 0 }) === JSON.stringify({ ...b, at: 0 });

// ---- reading it in the game ------------------------------------------------------------------

const text = (v: unknown, max: number) => (typeof v === 'string' ? [...v].slice(0, max).join('') : '');
const num = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
const ticket = (v: unknown) => (Number.isInteger(v) && (v as number) > 0 ? (v as number) : undefined);

/** The file as the game may use it: what isn't as it should be is left out. Null: not such a file. */
export function readBoard(o: unknown): WishBoard | null {
    if (typeof o !== 'object' || o === null) return null;
    const b = o as Record<string, unknown>;
    if (!Array.isArray(b.planned) || !Array.isArray(b.building)) return null;
    const rows = (v: unknown[]) => v.filter((x): x is Record<string, unknown> => typeof x === 'object' && x !== null).slice(0, 100);
    const notes: Record<string, number> = {}, isId = (id: unknown): id is string => typeof id === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(id);
    for (const [id, n] of Object.entries((b.notes ?? {}) as Record<string, unknown>).slice(0, 2000)) if (isId(id) && ticket(n)) notes[id] = n as number;
    return {
        at: num(b.at),
        planned: rows(b.planned).flatMap((w) => {
            const n = ticket(w.n), of = ticket(w.of), title = text(w.title, 80);
            return n && title ? [{ n, title, by: text(w.by, 24), ...(of ? { of } : {}), at: num(w.at) }] : [];
        }),
        building: rows(b.building).flatMap((w) => {
            const n = ticket(w.n), title = text(w.title, 80);
            return title ? [{ ...(n ? { n } : {}), title, state: w.state === 'testing' ? 'testing' as const : 'building' as const, lane: text(w.lane, 40), since: num(w.since), active: num(w.active) }] : [];
        }),
        notes,
        hidden: Array.isArray(b.hidden) ? b.hidden.filter(isId).slice(0, 2000) : [],
        told: Object.fromEntries(Object.entries((b.told ?? {}) as Record<string, { by?: unknown; at?: unknown } | null>).slice(0, 500)
            .flatMap(([n, t]) => (/^\d{1,7}$/.test(n) && t ? [[n, { by: text(t.by, 24), at: num(t.at) }]] : []))),
    };
}

/** What is really being built at `now`: work left lying for a day is left out, unless it waits to be let in. */
export const activeWork = (b: WishBoard, now: number) => b.building.filter((w) => w.state === 'testing' || now - w.active < IDLE_MS);

/** `get` and `put`: a copy of the board that outlives the feed. */
export type WishesIo = { fetch: typeof fetch; url?: string; get?: () => Promise<unknown>; put?: (b: WishBoard) => Promise<unknown> };

/** The Worker's (and dev's) copy of the file: read again when somebody asks and it is older than a minute. */
export class WishesFeed {
    private board: WishBoard | null = null;
    private readAt = 0;
    private reading: Promise<void> | null = null;
    private fails = 0;
    private io: WishesIo;
    constructor(io: WishesIo) { this.io = io; }

    /** The notes that aren't to be shown (handleNotes in notes.ts). */
    async hidden(now = Date.now()): Promise<Set<string>> { return new Set((await this.newest(now)).hidden); }

    async reply(now = Date.now()): Promise<Response> {
        return new Response(JSON.stringify(await this.newest(now)), { headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': '*' } });
    }

    private async newest(now: number): Promise<WishBoard> {
        // a minute; after failures longer, up to a quarter of an hour
        if (now - this.readAt >= 60_000 * Math.min(15, 2 ** this.fails)) await (this.reading ??= this.read(now).finally(() => { this.reading = null; }));
        return this.board ?? NO_WISHES;
    }

    private async read(now: number) {
        this.readAt = now;
        if (!this.board && this.io.get) this.board = readBoard(await this.io.get());
        try {
            const r = await this.io.fetch(this.io.url ?? WISHES_URL, { headers: { 'user-agent': 'elmhood-wishes' }, signal: AbortSignal.timeout(8000) });
            if (!r.ok) throw new Error(String(r.status));
            const b = readBoard(await r.json());
            if (!b) throw new Error('not a board');
            if (!this.board || !sameBoard(b, this.board)) await this.io.put?.(b);
            this.board = b;
            this.fails = 0;
        } catch (e) {
            this.fails++;
            console.warn(`wishes: ${(e as Error).message}`);
        }
    }
}
