// A timetable made ready for the page. It is made again when a line between the towns is laid over it (line.ts): the
// shapes it had already keep their lines.
import type { BusShape, BusTimetable } from '@elmhood/protocol';
import { lineOf, prepare, type Line, type Prepared } from '@elmhood/buses';

const made = new WeakMap<BusShape, Line>();

export function ready(tt: BusTimetable): Prepared {
    return prepare(tt, tt.shapes.map((sh) => {
        let l = made.get(sh);
        if (!l) made.set(sh, l = lineOf(sh));
        return l;
    }));
}
