// Who has the music: a game with music of its own (Paradisfjället) takes it while it is open, and the
// radio and the music player wait. The radio goes on where its station then is, the player where it was.
const holders = new Set<symbol>();

/** Take the music; the returned function gives it back (once, however often it is called). */
export function takeMusic(): () => void {
    const k = Symbol('music');
    holders.add(k);
    return () => { holders.delete(k); };
}

/** Whether a game plays its own music now. */
export const musicTaken = (): boolean => holders.size > 0;
