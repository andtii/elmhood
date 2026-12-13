// A place to sit (seats/): plain data in world metres, the same shape town-kit's furniture hands over
// (a hall's `seats`, parts/pub-furniture.ts) and Lokstallarna's guests' places give.
export type Seat = {
    x: number; z: number;
    /** the floor under the sitter's feet */
    y: number;
    /** the seat's top above that floor (m) */
    h: number;
    /** where the sitter faces: forward (−sin, −cos), like me.yaw */
    yaw: number;
    /** a wall or a booth's back close behind */
    back?: true;
};

/** A seat with its name: the key the server's seat table knows it by ('room/<hall>/<n>'). */
export type NamedSeat = Seat & { key: string };

/** A sitting figure's seat is this far above its feet (m): the arcade's guests sit the same way. */
export const SIT_TOP = 0.42;
