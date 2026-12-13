// The line's track graph (town/line.gen.json) on this client: fetched only once the player is out of
// Älmhult's tracks (beyond its box and the 400 m its rail graph reaches past it), so a player in
// Älmhult never downloads it; trains then run on beyond Älmhult's tracks (line.ts).
import region from '../../../../town/region.json';
import { areaKey, boxDistance, nearTown, type TownBox } from '../world/stream/towns.ts';
import type { StationBoard } from '@elmhood/protocol';
import type { RailData } from '../world/rail/railData.ts';
import type { LineStop } from './line.ts';
import grid from '../../../../town/grid.json';
import { railTownOf } from '../world/rail/towns.ts';
import { roundLine } from './roundLine.ts';

/** Fetch the line when the player is this far out of Älmhult's box (m): its rail graph ends 400 m out. */
export const LINE_FROM = 300;

const almhult = (region.towns as TownBox[]).find((t) => t.name === 'Älmhult')!;
export const lineGraph = { data: null as (RailData & { stops: LineStop[] }) | null, version: 0 };
let asked = false;

/** Out of Älmhult's tracks at (x, z)? (Pure.) */
export const beyondAlmhult = (x: number, z: number) => boxDistance(almhult, x, z) > LINE_FROM;

/** Called now and then with the player's place: fetches the line the first time they are beyond Älmhult. */
export function followLine(x: number, z: number) {
    if (!beyondAlmhult(x, z)) return;
    loadLine();
}

/** Fetches the line now (once): before somebody rides a train out of Älmhult (riding.ts). */
export function loadLine() {
    if (asked) return;
    asked = true;
    void import('../../../../town/line.gen.json').then((m) => {
        // rounded at its corners outside the towns' tracks: the trains and the light ground's drawing
        // both read this one (roundLine.ts)
        lineGraph.data = roundLine(m.default as unknown as RailData & { stops: LineStop[] }, drawnAt);
        lineGraph.version++;
    }).catch(() => { asked = false; });
}

let boardKey = '';
/** Whose departures the board (key T) shows at (x, z): a town of the line with its own station that
 *  the player is at (by the shared rule, world/stream/towns.ts), else Älmhult's (''). */
export function boardAt(others: StationBoard[], x: number, z: number): string {
    const keys = new Map(others.map((b) => [areaKey(b.station), b.station]));
    boardKey = nearTown(region.towns as TownBox[], (k) => keys.has(k), x, z, boardKey);
    return keys.get(boardKey) ?? '';
}

const area = { minX: grid.area.txMin * 250, maxX: (grid.area.txMax + 1) * 250, minZ: -(grid.area.tyMax + 1) * 250, maxZ: -grid.area.tyMin * 250 };
/** Is a train drawn at (x, z)? Where there are tiles with tracks: Älmhult's, and the line's towns'. */
export function drawnAt(x: number, z: number): boolean {
    if (x >= area.minX && x <= area.maxX && z >= area.minZ && z <= area.maxZ) return true;
    return railTownOf(Math.floor(x / 250), Math.floor(-z / 250)) !== '';
}
