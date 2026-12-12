// Inviting a friend into a game's lobby: any game (kurragömma, a game at a board, whatever comes
// next). The games part draws the invite (the lobby's "+ Bjud in", the friends list in a game's own
// lobby screen) and calls these hooks; the friends lane sets them, so nothing in the games part
// imports the friends part. Unset (no friends part, a guest): the invite buttons are disabled.
import type { GameInfo } from '@elmhood/protocol';

/** A friend who can be invited now: online, in town. */
export type Invitable = { pid: string; name: string; id: number; busy: string };

export const inviteFriend: {
    /** open the friends panel to pick friends for `game` */
    fn: ((game: GameInfo) => void) | null;
    /** the friends online now ([] for a guest), and why there are none ('' when there are) */
    here: (() => { list: Invitable[]; why: string }) | null;
    /** invite friend `pid` to `game` */
    send: ((pid: string, game: GameInfo) => void) | null;
} = { fn: null, here: null, send: null };
