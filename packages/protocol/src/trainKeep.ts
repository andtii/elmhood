// Keeping the trains while the game server restarts. What a train does is settled by the server in good
// time and then stands (trainCame.ts, trainGo.ts); a server that has forgotten it settles anew, and a train
// that was leaving jumped along the line with those who rode it. So the Worker's Durable Object asks the
// running server for its trains (the `trains` order) just before it stops it for a deploy, and hands them
// to the next one (`settled`, signed as the rounds are) before any connection reaches it. Pure but for its
// I/O, which the Worker passes in (deploy/cloudflare/src/worker.ts), tested on made-up I/O.
import { OWED_KEY, type KeeperIo } from './gameSave.ts';

/** The storage key the trains are kept under. */
export const TRAINS_KEY = 'trains';
/** Trains kept longer than this (ms) aren't handed on: a restart takes seconds. */
export const TRAINS_FRESH_MS = 3 * 60000;
/** Longest text kept: a value in the Durable Object's storage holds 128 KiB. */
const MAX = 120000;

/** When the trains in this text were kept (epoch ms), 0 when it can't be read. */
function keptAt(text: string): number {
    try {
        const s = JSON.parse(text) as { at?: unknown } | null;
        return s && typeof s.at === 'number' ? s.at : 0;
    } catch {
        return 0;
    }
}

/** Asks the running server for its trains and keeps them. Whether it had any (one that serves the sample has none). */
export async function keepTrains(io: KeeperIo): Promise<boolean> {
    // (a server that hasn't got its trains yet: those kept are the ones that ran)
    if ((await io.get(OWED_KEY)) !== undefined) return false;
    const r = await io.order({ act: 'trains' });
    if (!r || r.status !== 200 || !keptAt(r.text) || new TextEncoder().encode(r.text).length > MAX) return false;
    await io.put(TRAINS_KEY, r.text);
    return true;
}

/** Hands the kept trains to a server that has just started, if they are fresh; they are kept no longer
 *  either way. Whether it took them: one that can't read them asks Trafikverket, as any new one does. */
export async function handTrains(io: KeeperIo, now: number): Promise<boolean> {
    const text = await io.get(TRAINS_KEY);
    if (text === undefined) return false;
    await io.delete(TRAINS_KEY);
    if (now - keptAt(text) > TRAINS_FRESH_MS) return false;
    const r = await io.order({ act: 'settled', sum: await io.sign(text) }, text);
    return !!r && r.status === 200;
}
