// Dots on the planned wishes (Planeras in Idéverkstan, AGENTS.md section 41): "I want this too". One
// per account and wish; guests see them only. Kept by the Worker in D1 (deploy/cloudflare/src/
// dots.ts) and in dev in a file (vite.config.ts `devAccounts`). Pure but for its store, tested.
import { bannedText, cookieValue, isBanned, sameOrigin, SESSION_COOKIE, type PlayerStore } from './accounts.ts';
import { sha256Hex } from './jointoken.ts';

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

const json = (body: DotsReply | { error: string; code?: 'guest' | 'signin' }, status = 200) => new Response(JSON.stringify(body), {
    status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' },
});

/** The whole of GET and POST /api/dots. `now` in ms. */
export async function handleDots(req: Request, players: PlayerStore, store: DotStore, cfg: DotsConfig, now = Date.now()): Promise<Response> {
    if (req.method !== 'GET' && req.method !== 'POST') return json({ error: 'Fel metod.' }, 405);
    const secret = cookieValue(req.headers.get('cookie'), SESSION_COOKIE);
    const hash = secret ? await sha256Hex(secret) : '';
    const p = secret ? await players.bySession(hash) : null;
    const can = p?.kind === 'account' && !isBanned(p, Math.floor(now / 1000));
    if (req.method === 'POST') {
        if (!(req.headers.get('content-type') ?? '').startsWith('application/json')) return json({ error: 'Fel innehållstyp.' }, 415);
        if (!sameOrigin(req)) return json({ error: 'Fel ursprung.' }, 403);
        if (!p) return json({ error: 'Inte inloggad. Ladda om sidan.', code: 'signin' }, 401);
        if (p.kind !== 'account') return json({ error: 'Skapa ett konto för att sätta prickar.', code: 'guest' }, 403);
        if (!can) return json({ error: bannedText(p, cfg.contact) }, 403);
        const raw = await req.text();
        if (raw.length > 200) return json({ error: 'För stor.' }, 413);
        let b: DotRequest;
        try { b = JSON.parse(raw) as DotRequest; } catch { return json({ error: 'Trasig förfrågan.' }, 400); }
        if (!b || typeof b !== 'object' || !Number.isInteger(b.wish) || typeof b.on !== 'boolean') return json({ error: 'Trasig förfrågan.' }, 400);
        if (cfg.allow && !(await cfg.allow(hash))) return json({ error: 'För många ändringar. Vänta en stund.' }, 429);
        if (!b.on) await store.remove(p.pid, b.wish);
        else if ((await cfg.planned()).includes(b.wish)) await store.put(p.pid, b.wish, Math.floor(now / 1000));
        else return json({ error: 'Den önskan sitter inte på tavlan längre.' }, 409);
    }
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
