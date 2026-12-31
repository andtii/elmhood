// Whether the player stands on their own feet (pure, tested): only then is there a bicycle or a board
// to take, a thing to pick up, a seat, a machine or a train to get on.

/** What else the player may be doing: flying, on a bicycle, on a board, at Vattentornet's lift or its
 *  gear, on a pulka, on a trampoline, in the water, on water skis, in a friend's taxi. */
export type Doing = { flying: boolean; bicycle: boolean; board: boolean; gear: boolean; pulka: boolean; trampoline: boolean; swimming: boolean; waterski?: boolean; /** along in a friend's taxi */ along?: boolean };

export const isAfoot = (d: Doing) => !d.flying && !d.bicycle && !d.board && !d.gear && !d.pulka && !d.trampoline && !d.swimming && !d.waterski && !d.along;
