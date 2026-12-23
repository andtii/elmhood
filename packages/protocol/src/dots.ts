// Dots on the planned wishes (Planeras in Idéverkstan, AGENTS.md section 41): "I want this too". One
// per account and wish; guests see them only. Kept by the Worker in D1 (deploy/cloudflare/src/
// dots.ts) and in dev in a file (vite.config.ts `devAccounts`). Pure but for its store, tested.
import { jsonReply } from './api.ts';
import { isBanned, type PlayerStore } from './accounts.ts';
import { bodyOf, BROKEN, memberOf, whoAsks } from './member.ts';

export const DOTS_PATH = '/api/dots';
/** A dot is forgotten after this long (s): by then the wish is built or nobody will. */
export const DOT_KEEP_S = 365 * 24 * 3600;

/** `counts`: wish -> how many dots; `mine`: where this player's are; `can`: whether they may put one. */
export type DotsReply = { counts: Record<string, number>; mine: number[]; can: boolean };
export type DotRequest = { wish: number; on: boolean };

/** Where the dots are: `pid` is a player's public id. */
export interface DotStore {
    counts(): Promise<Record<string, number>>;
    mine(pid: string): Promise<number[]>;
    put(pid: string, wish: number, at: number): Promise<void>;
    remove(pid: string, wish: number): Promise<void>;
}

export type DotsConfig = {
    /** the wishes that are on Planeras now: only they can get a dot */
    planned: () => Promise<number[]>;
    contact?: string;
    /** false when this session changes too much too fast */
    allow?: (sessionHash: string) => Promise<boolean>;
};

const json: (body: DotsReply | { error: string; code?: 'guest' | 'signin' }, status?: number) => Response = jsonReply;

/** The whole of GET and POST /api/dots. `now` in ms. */
export async function handleDots(req: Request, players: PlayerStore, store: DotStore, cfg: DotsConfig, now = Date.now()): Promise<Response> {
    if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'Fel metod.' }, 405);
    const sec = Math.floor(now / 1000);
    if (req.method === 'POST') {
        const m = await memberOf(req, players, 'Skapa ett konto för att sätta prickar.', sec, cfg.contact);
        if (m instanceof Response) return m;
        const b = await bodyOf<DotRequest>(req, 200);
        if (b instanceof Response) return b;
        const { wish, on } = b;
        if (typeof wish !== 'number' || !Number.isInteger(wish) || typeof on !== 'boolean') return BROKEN();
        if (cfg.allow && !(await cfg.allow(m.hash))) return json({ error: 'För många ändringar. Vänta en stund.' }, 429);
        if (!on) await store.remove(m.p.pid, wish);
        else if ((await cfg.planned()).includes(wish)) await store.put(m.p.pid, wish, sec);
        else return json({ error: 'Den önskan sitter inte på tavlan längre.' }, 409);
    }
    const { p } = await whoAsks(req, players);
    const can = p?.kind === 'account' && !isBanned(p, sec);
    return json({ counts: await store.counts(), mine: can ? await store.mine(p!.pid) : [], can });
}

export type DotRows = { pid: string; wish: number; at: number }[];

/** In memory, for dev and the tests. `known`: the players there are (a player who is gone has no dots). */
export function memoryDotStore(known: () => { pid: string }[], rows: DotRows = []): DotStore & { rows: DotRows } {
    const live = () => { const ids = new Set(known().map((p) => p.pid)); return s.rows.filter((r) => ids.has(r.pid)); };
    const s = {
        rows,
        counts: async () => { const n: Record<string, number> = {}; for (const r of live()) n[r.wish] = (n[r.wish] ?? 0) + 1; return n; },
        mine: async (pid: string) => live().filter((r) => r.pid === pid).map((r) => r.wish).sort((a, b) => a - b),
        put: async (pid: string, wish: number, at: number) => { if (!s.rows.some((r) => r.pid === pid && r.wish === wish)) s.rows.push({ pid, wish, at }); },
        remove: async (pid: string, wish: number) => { s.rows = s.rows.filter((r) => !(r.pid === pid && r.wish === wish)); },
    };
    return s;
}
