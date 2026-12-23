// The putt or the throw on the card, in the games whose server doesn't work out where it stops (bangolf, disc golf): is it
// to be played here, and is its end ours to tell? Pure, tested.

/** So long (ms) the server may take to answer where a ball stopped. */
export const ANSWER = 4000;

/** `rolling`: we are playing a stroke of our own; `as`: who we were when we last struck or told one (-1: never); `seen`: the last stroke
 *  heard of. Everybody plays another's. Ours is on the card only until we have told where it stopped: when it is there, we aren't
 *  playing it and are somebody else than when we struck (each connection has an id of its own), that never got through: the connection
 *  broke, or the page was loaded anew. Then it is played again, the same way, and told. */
export function heard(game: number, shot: { id: number; at: number }, me: number, own: { rolling: boolean; as: number }, seen: string): { key: string; roll: boolean; mine: boolean } {
    const key = `${game}:${shot.id}:${shot.at}`, mine = shot.id === me;
    return { key, roll: key !== seen && !(mine && (own.rolling || own.as === me)), mine };
}
