// Keeping the disc golf rounds while the game server restarts (docs/design/games.md, "Rounds that
// outlive the server"). The Worker's Durable Object asks the running server for its rounds (the
// `games` order) every SAVE_EVERY_MS while anybody plays and once more just before it stops the
// server for a deploy, keeps the last answer in its storage, and hands it to the next server once
// that answers (`restore`, the text signed with the join key). The server holds every seat as after
// a reload, so players coming back are on the same hole with the same strokes. Pure but for its
// I/O, which the Worker passes in (deploy/cloudflare/src/worker.ts), tested on made-up I/O.
import { SAVE_FRESH_MS, type GameResult, type GamesSave } from './games.ts';
import type { Order } from './jointoken.ts';

/** How often (ms) the rounds are asked for while anybody plays. */
export const SAVE_EVERY_MS = 20000;
/** The storage key the last save is kept under. */
export const SAVE_KEY = 'games';
/** The storage key that says a server just started hasn't got what the one before knew yet (handOver.ts). */
export const OWED_KEY = 'handOver';

/** What the keeper needs: the game server's answer to an order (null: no answer), and storage. */
export type KeeperIo = {
    order: (o: Order, body?: string) => Promise<{ status: number; text: string } | null>;
    sign: (text: string) => Promise<string>;
    get: (key: string) => Promise<string | undefined>;
    put: (key: string, text: string) => Promise<void>;
    delete: (key: string) => Promise<void>;
};

/** A save's text read (null when it can't be), and how many games are in it. */
function roundsIn(text: string): GamesSave | null {
    try {
        const s = JSON.parse(text) as GamesSave;
        return s && Array.isArray(s.rounds) ? s : null;
    } catch {
        return null;
    }
}

const gamesIn = (s: GamesSave): number => s.rounds.length + (s.matches?.length ?? 0) + (s.games?.length ?? 0);

/** Asks the running server for its rounds and keeps them; with none, the old save goes. Whether
 *  any round is being played (then ask again in SAVE_EVERY_MS). An unanswered ask keeps the last save, and a server
 *  that hasn't got its rounds back yet isn't asked: it would say none, and they would go.
 *  `results` takes the scores that came with it, for the top lists (scores.ts), also with no round left. */
export async function keepRounds(io: KeeperIo, results?: (list: GameResult[]) => Promise<void>): Promise<boolean> {
    if ((await io.get(OWED_KEY)) !== undefined) return false;
    const r = await io.order({ act: 'games' });
    if (!r || r.status !== 200) return false;
    const s = roundsIn(r.text);
    if (!s) return false;
    if (results && Array.isArray(s.results) && s.results.length) await results(s.results).catch((e: Error) => console.error(`the top lists failed: ${e.message}`));
    if (gamesIn(s) === 0) {
        await io.delete(SAVE_KEY);
        return false;
    }
    await io.put(SAVE_KEY, r.text);
    return true;
}

/** Hands the kept rounds to a server that has just started, if they are fresh; they are kept no
 *  longer either way (a second server must not get them too). How many rounds it took back. */
export async function handBack(io: KeeperIo, now: number): Promise<number> {
    const text = await io.get(SAVE_KEY);
    if (text === undefined) return 0;
    await io.delete(SAVE_KEY);
    const s = roundsIn(text);
    if (!s || gamesIn(s) === 0 || now - s.at > SAVE_FRESH_MS) return 0;
    const r = await io.order({ act: 'restore', sum: await io.sign(text) }, text);
    if (!r || r.status !== 200) return 0;
    try {
        return (JSON.parse(r.text) as { rounds?: number }).rounds ?? 0;
    } catch {
        return 0;
    }
}
