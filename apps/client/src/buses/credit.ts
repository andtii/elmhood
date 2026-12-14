// Whose timetable a town's bus board shows: the operator whose feed it comes from (BusTimetable.op;
// none: Länstrafiken Kronoberg's). Pure, tested.

/** The board's credit for timetable operator `op`. */
export function creditOf(op: string | undefined): string {
    return op === 'skane' ? 'Skånetrafiken' : 'Länstrafiken Kronoberg';
}
