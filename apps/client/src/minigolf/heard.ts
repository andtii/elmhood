// A putt on the card: is it to be rolled here, and is its end ours to tell? Pure, tested.
import type { MiniShot } from '@elmhood/protocol';

/** So long (ms) the server may take to answer where a ball stopped. */
export const ANSWER = 4000;

/** `rolling`: we are rolling a putt of our own; `seen`: the last putt heard of. Everybody rolls another's. Ours is on the card only
 *  until we have told where it stopped: when it is there and we aren't rolling it, that never got through (the connection
 *  broke, the page was loaded anew). Then it is rolled again, the same way, and told. On a new connection we have a new id, so the
 *  putt is another `key`; one just told isn't, while its answer is on the way. */
export function heard(game: number, shot: Pick<MiniShot, 'id' | 'at'>, me: number, rolling: boolean, seen: string): { key: string; roll: boolean; mine: boolean } {
    const key = `${game}:${shot.id}:${shot.at}`, mine = shot.id === me;
    return { key, roll: key !== seen && !(mine && rolling), mine };
}
