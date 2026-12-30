// How many have found the secret place in the wood and gone in (docs/agents/87-strand.md), and which in the order one was. Each player
// counts once, a guest too. Kept by the Worker in D1 (deploy/cloudflare/src/found.ts) and in dev in a file (vite.config.ts
// `devAccounts`). Pure but for its store, tested.
import { jsonReply, notOurs } from './api.ts';
import { bannedText, isBanned, type PlayerStore } from './accounts.ts';
import { refusal, whoAsks } from './member.ts';

export const FOUND_PATH = '/api/found';

/** `count`: how many have; `mine`: which of them the one who asks was (1: the first), 0 not among them. */
export type FoundReply = { count: number; mine: number };

export interface FoundStore {
    count(): Promise<number>;
    mine(pid: string): Promise<number>;
    /** Once: later calls change nothing. */
    put(pid: string, at: number): Promise<void>;
}

export type FoundConfig = {
    contact?: string;
    /** false when this session asks too much too fast */
    allow?: (sessionHash: string) => Promise<boolean>;
};

/** The whole of POST /api/found: "I am there". There is nothing to read for who isn't. `now` in ms. */
export async function handleFound(req: Request, players: Pick<PlayerStore, 'bySession'>, store: FoundStore, cfg: FoundConfig = {}, now = Date.now()): Promise<Response> {
    if (req.method !== 'POST') return refusal(405, 'Fel metod.');
    const bad = notOurs(req);
    if (bad) return bad;
    const sec = Math.floor(now / 1000), { p, hash } = await whoAsks(req, players);
    if (!p) return refusal(401, 'Inte inloggad. Ladda om sidan.', 'signin');
    if (isBanned(p, sec)) return refusal(403, bannedText(p, cfg.contact));
    if (cfg.allow && !(await cfg.allow(hash))) return refusal(429, 'För många försök. Vänta en stund.');
    await store.put(p.pid, sec);
    return jsonReply({ count: await store.count(), mine: await store.mine(p.pid) } satisfies FoundReply);
}

export type FoundRows = { pid: string; at: number }[];

/** In memory, for dev and the tests: in the order they came. */
export function memoryFoundStore(rows: FoundRows = []): FoundStore & { rows: FoundRows } {
    return {
        rows,
        count: async () => rows.length,
        mine: async (pid) => rows.findIndex((r) => r.pid === pid) + 1,
        put: async (pid, at) => { if (!rows.some((r) => r.pid === pid)) rows.push({ pid, at }); },
    };
}
