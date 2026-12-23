// The truck's day made ready to ask where it is: its way measured, how its bends slow it down, where it meets a level crossing. The longest
// is 76 km, 50 ms of a desktop's time and a fifth of a second of a phone's: so in a worker. Pure.
import { linesOn, prepare, schedOf, type Prepared } from '@elmhood/buses';
import { refuseTimetable, type CrossingFile, type RefuseWay } from '@elmhood/protocol';
import file from '../../../../town/crossings.json';

export type Ask = { way: RefuseWay; town: string; date: string };

export function planOf({ way, town, date }: Ask): Prepared {
    const p = prepare(refuseTimetable(way, town, date));
    linesOn(schedOf(p, 0), (file as unknown as CrossingFile).crossings);
    return p;
}
