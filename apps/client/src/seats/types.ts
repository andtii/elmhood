// A place to sit (seats/): town-kit's Seat (parts/pub-furniture.ts: x, z, y the floor under the feet,
// h the seat's top above it, yaw where the sitter faces, back when a wall is close behind), as a
// hall's `seats` give it and Lokstallarna's guests' places are made into.
export type { Seat } from '@elmhood/town-kit';
import type { Seat } from '@elmhood/town-kit';

/** A seat with its name: the key the server's seat table knows it by ('room/<hall>/<n>'). */
export type NamedSeat = Seat & { key: string };

/** A sitting figure's seat is this far above its feet (m): the arcade's guests sit the same way. */
export const SIT_TOP = 0.42;
