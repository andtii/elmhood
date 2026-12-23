// The line's track graph (town/line.gen.json) on this client: fetched only once the player is out of
// Älmhult's tracks (beyond its box and the 400 m its rail graph reaches past it), so a player in
// Älmhult never downloads it; trains then run on beyond Älmhult's tracks (line.ts).
import { farAt } from '../world/light/state.ts';
import region from '../../../../town/region.json';
import { areaKey, boxDistance, type TownBox } from '../world/stream/towns.ts';
import type { StationBoard } from '@elmhood/protocol';
import { catenaryParts } from '../world/rail/catenary.ts';
import type { RailData } from '../world/rail/railData.ts';
import type { LineStop } from './line.ts';
import grid from '../../../../town/grid.json';
import { railTownOf } from '../world/rail/towns.ts';
import { roundLine } from './roundLine.ts';
import { watched } from '../version/watch.ts';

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
    void watched(() => import('../../../../town/line.gen.json'))().then(async (m) => {
        // rounded at its corners outside the towns' tracks: the trains and the light ground's drawing
        // both read this one (roundLine.ts)
        const data = roundLine(m.default as unknown as RailData & { stops: LineStop[] }, drawnAt);
        // its overhead line in short pieces before anybody has it (70 ms at once), as the signals and the first ground ask for it at once
        let t = performance.now();
        for (const parts = catenaryParts(data); !parts.next().done;) if (performance.now() - t > 5) { await new Promise((next) => { setTimeout(next); }); t = performance.now(); }
        lineGraph.data = data;
        lineGraph.version++;
    }).catch(() => { asked = false; });
}

/** How near a station's town (m from its box) the board is that station's own. */
export const BOARD_HERE = 400;

/** Whose departures the board (key T) shows at (x, z) (pure): the station of the town the player is
 *  in (Älmhult, or a town of the line with its own: Diö), `here`; elsewhere (Liatorp, the country
 *  between) the nearest station's, `m` metres from its town's middle.
 *  `station` '' is Älmhult's. */
export function boardAt(others: StationBoard[], x: number, z: number): { station: string; here: boolean; m: number } {
    let best = { station: '', here: false, m: Infinity };
    for (const t of region.towns as (TownBox & { x: number; z: number })[]) {
        const station = t.name === almhult.name ? '' : others.find((b) => areaKey(b.station) === areaKey(t.name))?.station;
        if (station === undefined) continue;
        if (boxDistance(t, x, z) <= BOARD_HERE) return { station, here: true, m: Math.hypot(t.x - x, t.z - z) };
        const m = Math.hypot(t.x - x, t.z - z);
        if (m < best.m) best = { station, here: false, m };
    }
    return best;
}

const area = { minX: grid.area.txMin * 250, maxX: (grid.area.txMax + 1) * 250, minZ: -(grid.area.tyMax + 1) * 250, maxZ: -grid.area.tyMin * 250 };
/** Is a train drawn at (x, z)? Where there are tiles with tracks: Älmhult's, and the line's towns'. */
export function drawnAt(x: number, z: number): boolean {
    if (x >= area.minX && x <= area.maxX && z >= area.minZ && z <= area.maxZ) return true;
    return railTownOf(Math.floor(x / 250), Math.floor(-z / 250)) !== '';
}

/** Is a train's car drawn at (x, z)? Where there are tiles with tracks (Älmhult's, the line's towns') and on the land
 *  between and past the border, the far ground too: with the light ground alone a train was gone car by car where
 *  that ends, in plain sight. */
export const carShown = (x: number, z: number): boolean => drawnAt(x, z) || farAt(x, z);
