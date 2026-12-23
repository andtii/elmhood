// What the game server before knew, handed to the one that has just started: the rounds being played (gameSave.ts), the
// trains as they run (trainKeep.ts) and the day's calls to the sources outside (callQuotaKeep.ts). It is owed from when a server is
// started until it is done, and that is written down: a server that is slow to answer is found running by the next request,
// and without the note it was taken for one that had got everything long ago. While it is owed the rounds and trains kept
// are the ones to hand over, so nothing asks the new server for its own. Pure but for its I/O, as gameSave.ts.
import { handQuota } from './callQuotaKeep.ts';
import { handBack, OWED_KEY, type KeeperIo } from './gameSave.ts';
import { handTrains } from './trainKeep.ts';

/** A server is being started: it gets what the one before knew. */
export const oweHandOver = (io: Pick<KeeperIo, 'put'>, now: number): Promise<void> => io.put(OWED_KEY, String(now));

/** To a server that answers, before anybody's connection reaches it: what is owed it, once. How many rounds it took back;
 *  null when nothing was owed. One part that fails doesn't stop the others. */
export async function handOver(io: KeeperIo, now: number): Promise<number | null> {
    if ((await io.get(OWED_KEY)) === undefined) return null;
    const failed = (what: string) => (e: Error) => { console.error(`handing the ${what} over failed: ${e.message}`); return 0; };
    const n = await handBack(io, now).catch(failed('rounds'));
    await handTrains(io, now).catch(failed('trains'));
    await handQuota(io, now).catch(failed('call quota'));
    await io.delete(OWED_KEY);
    return n;
}
