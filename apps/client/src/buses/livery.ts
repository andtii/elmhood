// Which bus runs a line, by its operator's colours: Länstrafiken Kronoberg's town buses (light green)
// and regional buses (dark green), Skånetrafiken's regional buses (yellow). No operator's names or
// marks, only the colours. Pure.

/** Lines Skånetrafiken runs that Kronoberg's timetable lists as its own too (both feeds have 562,
 *  Älmhult–Lönsboda–Olofström; Skånetrafiken's calls it its regional bus, and its buses are theirs). */
export const SKANE_LINES = new Set(['562']);

export type Livery = 'town' | 'regional' | 'skane';

/** The bus a line is drawn as: `op` the timetable's operator (none: Kronoberg's), `short` the line, `town` a town line. */
export function liveryOf(op: string | undefined, short: string, town: boolean): Livery {
    if (op === 'skane' || SKANE_LINES.has(short)) return 'skane';
    return town ? 'town' : 'regional';
}
