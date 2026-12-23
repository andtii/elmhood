// Who has the music: a game with music of its own (Paradisfjället) takes it while it is open, the concert
// in the park (konsert/) while one is by the stage, and the
// radio and the music player wait. The radio goes on where its station then is, the player where it was.
const holders = new Set<object>();

/** Take the music; the returned function gives it back (once, however often it is called). */
export function takeMusic(): () => void {
    const giveBack = () => { holders.delete(giveBack); };
    holders.add(giveBack);
    return giveBack;
}

/** Whether something plays its own music now; `but`: other than who holds this. */
export const musicTaken = (but?: (() => void) | null): boolean => holders.size > (but && holders.has(but) ? 1 : 0);
