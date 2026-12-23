// A place to sit (seats/): town-kit's Seat (parts/pub-furniture.ts: x, z, y the floor under the feet,
// h the seat's top above it, yaw where the sitter faces, back when a wall is close behind), as a
// hall's `seats` give it and Lokstallarna's guests' places are made into.
export type { Seat } from '@elmhood/town-kit';
import type { Seat } from '@elmhood/town-kit';
import type { PlayerBody } from '../physics/playerBody.ts';

/** A seat with its name: the key the server's seat table knows it by ('room/<hall>/<n>'). */
export type NamedSeat = Seat & { key: string; /** one that moves (a swing): begun as somebody sits down */ ride?: () => SeatRide; /** what its prompt says instead of "Sätt dig" */ says?: string };

/** How one leaves a seat that moves: not, by standing up, or in a leap. */
export type Leave = '' | 'up' | 'jump';
/** Somebody's time on a seat that moves: it puts the body where it is each tick and says how it goes: on (''), ready to be stood up beside
 *  the seat ('up'), or off it already, put down where they landed ('off'). `ahead`: the forward push, which doesn't get them up here. */
export type SeatRide = {
    /** no getting up on the way (a slide) */ quiet?: boolean; /** what the figure does now, when it isn't sitting */ anim?: string; /** how much of the to and fro the camera leaves out (0..1) */ sway?: number;
    tick(b: PlayerBody, ahead: number, leave: Leave, dt: number): '' | 'up' | 'off';
};

/** A sitting figure's seat is this far above its feet (m): the arcade's guests sit the same way. */
export const SIT_TOP = 0.42;
