// The graffiti wall at the skatepark (docs/design/graffiti.md): a member makes a tag of a few stencils,
// one a day, which fades and is gone after a week. No free drawing, no letters and no digits: a tag is
// at most PARTS_MOST of the stencils named here, each in a colour, a size and a turn of these few, at a
// place on a coarse grid. Kept by the Worker in D1 (deploy/cloudflare/src/graffiti.ts) and in dev in a
// file (vite.config.ts `devAccounts`). Pure but for its store, tested. How a stencil looks is the
// page's (apps/client/src/graffiti/stencils.ts).
import { isBanned, type PlayerStore } from './accounts.ts';
import { jsonReply } from './api.ts';
import { swedishDay } from './civil.ts';
import { bodyOf, BROKEN, memberOf, refusal, whoAsks } from './member.ts';
import { TAG_MEMBERS } from './members.ts';

export const GRAFFITI_PATH = '/api/graffiti';
/** How often a page near the wall asks for its tags (ms). */
export const GRAFFITI_EVERY_MS = 30_000;

/** The stencils, by number: a new one goes last, and none is ever taken out or moved (kept tags name them). */
export const STENCILS = ['stjärna', 'hjärta', 'blomma', 'moln', 'fjäril', 'löv', 'krona', 'färgklick', 'älg', 'katt', 'fisk', 'groda'] as const;
export const TAG_COLOURS = ['#e4483c', '#f08a24', '#f7c93e', '#4faa58', '#2f9fc4', '#3a57b5', '#8d4fb0', '#ee7fae', '#f7f3ea', '#2b2f38'] as const;
export const COLOUR_NAMES = ['röd', 'orange', 'gul', 'grön', 'turkos', 'blå', 'lila', 'rosa', 'vit', 'svart'] as const;
/** How much of its tag's side a stencil takes. */
export const TAG_SIZES = [0.3, 0.45, 0.65] as const;
/** How a stencil leans (degrees, clockwise): a little either way, never on its side or upside down. */
export const TAG_TURNS = [-20, 0, 20] as const;
/** The places a stencil can have along a tag's side: from as far left (or up) as it fits, to as far right. */
export const TAG_GRID = 7;
export const PARTS_MOST = 5;

/** The tags' places on the wall: this many beside each other, in two rows. */
export const SLOT_COLS = 12, SLOT_ROWS = 2, SLOTS = SLOT_COLS * SLOT_ROWS;
/** A tag is gone after this long (s). */
export const TAG_KEEP_S = 7 * 24 * 3600;

/** A stencil of a tag: which, its colour, size and turn (numbers in the lists above), and its place on the grid from the top left. */
export type TagPart = { s: number; c: number; z: number; t: number; x: number; y: number };
/** A tag as everybody sees it: who made it (their name as it is now), when (unix s) and where on the wall. */
export type Tag = { id: number; pid: string; name: string; at: number; slot: number; parts: TagPart[] };
/** `can`: a member asks; `done`: they have made today's. */
export type GraffitiReply = { tags: Tag[]; can: boolean; done: boolean };
export type GraffitiRequest = { act: 'spray'; slot: number; parts: TagPart[] } | { act: 'remove'; id: number };

/** How strong a tag's colours still are, 1..0.2, and 0 once it is gone: fresh the first day, then paler day by day. */
export function tagStrength(at: number, sec: number): number {
    const age = sec - at, day = 24 * 3600;
    if (age >= TAG_KEEP_S) return 0;
    return age <= day ? 1 : 1 - 0.8 * (age - day) / (TAG_KEEP_S - day);
}

const inside = (x: unknown, n: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 0 && x < n;
/** What a page sent as a tag's stencils, or null when any of it isn't of these lists. */
export function readParts(x: unknown): TagPart[] | null {
    if (!Array.isArray(x) || !x.length || x.length > PARTS_MOST) return null;
    const out: TagPart[] = [];
    for (const p of x as Partial<Record<keyof TagPart, unknown>>[]) {
        if (!p || typeof p !== 'object') return null;
        const { s, c, z, t, x: px, y } = p;
        if (!inside(s, STENCILS.length) || !inside(c, TAG_COLOURS.length) || !inside(z, TAG_SIZES.length) || !inside(t, TAG_TURNS.length) || !inside(px, TAG_GRID) || !inside(y, TAG_GRID)) return null;
        out.push({ s, c, z, t, x: px, y });
    }
    return out;
}
/** The colours of an ett-word (ett rött hjärta), and which stencils are one. */
const ETT = ['rött', 'orange', 'gult', 'grönt', 'turkost', 'blått', 'lila', 'rosa', 'vitt', 'svart'], ETT_WORDS: readonly string[] = ['hjärta', 'moln', 'löv'];
/** A tag in words ("röd stjärna, blå älg"), for reports and the staff's log. */
export const tagWords = (parts: readonly TagPart[]) => parts.map((p) => { const n = STENCILS[p.s]!; return `${(ETT_WORDS.includes(n) ? ETT : COLOUR_NAMES)[p.c]} ${n}`; }).join(', ');

/** The first empty place at `want` or nearest it along the wall, or -1 when it is full. */
export function freeSlot(tags: readonly Pick<Tag, 'slot'>[], want: number): number {
    const taken = new Set(tags.map((t) => t.slot)), col = (s: number) => s % SLOT_COLS, row = (s: number) => Math.floor(s / SLOT_COLS);
    let best = -1, far = Infinity;
    for (let s = 0; s < SLOTS; s++) {
        const d = Math.abs(col(s) - col(want)) + (row(s) === row(want) ? 0 : 0.5);
        if (!taken.has(s) && d < far) { best = s; far = d; }
    }
    return best;
}

/** Where the tags are. A tag that is taken away leaves the wall but keeps its maker's day used, until it would have been gone. */
export interface TagStore {
    /** those on the wall at `sec` of players there still are */
    live(sec: number): Promise<Tag[]>;
    /** whether `pid` has made one on this Swedish day ("20261223") */
    made(pid: string, day: string): Promise<boolean>;
    /** false: the place is taken, or the day used (both can happen between asking and putting) */
    put(t: { pid: string; day: string; at: number; slot: number; parts: TagPart[] }): Promise<boolean>;
    wipe(id: number): Promise<void>;
    /** everything kept of one player's, and forgetting it */
    of(pid: string): Promise<{ at: number; parts: TagPart[] }[]>;
    forget(pid: string): Promise<void>;
}

export type GraffitiConfig = {
    contact?: string;
    /** false when this session changes too much too fast */
    allow?: (sessionHash: string) => Promise<boolean>;
};

/** The whole of GET and POST /api/graffiti. `now` in ms. */
export async function handleGraffiti(req: Request, players: PlayerStore, store: TagStore, cfg: GraffitiConfig = {}, now = Date.now()): Promise<Response> {
    if (req.method !== 'GET' && req.method !== 'POST') return refusal(405, 'Fel metod.');
    const sec = Math.floor(now / 1000), day = swedishDay(now);
    const reply = async (pid: string | null) => jsonReply({ tags: await store.live(sec), can: !!pid, done: !!pid && await store.made(pid, day) } satisfies GraffitiReply);
    if (req.method === 'GET') {
        const { p } = await whoAsks(req, players);
        return reply(p?.kind === 'account' && !isBanned(p, sec) ? p.pid : null);
    }
    const m = await memberOf(req, players, TAG_MEMBERS, sec, cfg.contact);
    if (m instanceof Response) return m;
    const pid = m.p.pid;
    const b = await bodyOf<{ act: 1; id: 1; slot: 1; parts: 1 }>(req, 1024);
    if (b instanceof Response) return b;
    if (cfg.allow && !(await cfg.allow(m.hash))) return refusal(429, 'För många ändringar. Vänta en stund.');
    const tags = await store.live(sec);
    if (b.act === 'remove') {
        const t = tags.find((x) => x.id === b.id);
        if (!t) return refusal(404, 'Den taggen finns inte längre.');
        if (t.pid !== pid) return refusal(403, 'Det är inte din tagg.');
        await store.wipe(t.id);
        return reply(pid);
    }
    const parts = readParts(b.parts);
    if (b.act !== 'spray' || !parts || !inside(b.slot, SLOTS)) return BROKEN();
    if (await store.made(pid, day)) return refusal(409, 'Du har redan gjort en tagg i dag. Kom tillbaka i morgon!');
    let slot = b.slot;
    if (tags.length >= SLOTS) {
        // a full wall: the oldest makes way, once it has been up a day
        const oldest = tags.reduce((a, t) => (t.at < a.at ? t : a));
        if (sec - oldest.at < 24 * 3600) return refusal(409, 'Väggen är full just nu. Kom tillbaka i morgon!');
        await store.wipe(oldest.id);
        slot = oldest.slot;
    }
    if (!(await store.put({ pid, day, at: sec, slot, parts }))) return refusal(409, 'Någon hann före på den platsen. Försök igen!', 'taken');
    return reply(pid);
}

/** `slot` null: taken off the wall, its stencils forgotten. */
export type TagRows = { id: number; pid: string; day: string; at: number; slot: number | null; parts: TagPart[] }[];

/** In memory, for dev and the tests. `known`: the players there are, with their names. */
export function memoryTagStore(known: () => { pid: string; name: string }[], rows: TagRows = []): TagStore & { rows: TagRows } {
    const s = {
        rows,
        live: async (sec: number) => {
            const names = new Map(known().map((p) => [p.pid, p.name]));
            return s.rows.flatMap((r) => (r.slot !== null && names.has(r.pid) && r.at > sec - TAG_KEEP_S ? [{ id: r.id, pid: r.pid, name: names.get(r.pid)!, at: r.at, slot: r.slot, parts: r.parts }] : []));
        },
        made: async (pid: string, day: string) => s.rows.some((r) => r.pid === pid && r.day === day),
        put: async (t: { pid: string; day: string; at: number; slot: number; parts: TagPart[] }) => {
            const there = new Set(known().map((p) => p.pid));
            s.rows = s.rows.filter((r) => r.at > t.at - TAG_KEEP_S && there.has(r.pid));
            if (s.rows.some((r) => r.slot === t.slot || (r.pid === t.pid && r.day === t.day))) return false;
            s.rows.push({ id: (s.rows.at(-1)?.id ?? 0) + 1, ...t });
            return true;
        },
        wipe: async (id: number) => { for (const r of s.rows) if (r.id === id) { r.slot = null; r.parts = []; } },
        of: async (pid: string) => s.rows.filter((r) => r.pid === pid).map((r) => ({ at: r.at, parts: r.parts })),
        forget: async (pid: string) => { s.rows = s.rows.filter((r) => r.pid !== pid); },
    };
    return s;
}
