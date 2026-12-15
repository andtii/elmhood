// Walking routes for the IKEA commuters (drawn by the client's commuter layer, which finds this
// file by its path). Each route runs from where people get off the train (or from the square, for
// those who live in town) over the glazed footbridge to the offices on the IKEA side, west of the
// railway. Morning commuters walk them forwards, afternoon commuters backwards.
//
// The shape is plain data, so this file does not depend on the client code:
//   id        unique name
//   platform  the rail stop it serves (`stops[].platform` in town/rail.gen.json), or null: no train
//   wait      a line on the platform where people stand before and after the train (x, z)
//   pts       [x, y, z] feet positions from the platform (or town) end to the office end
//   weight    share of the people from the same start
import { footbridgePathsSoon } from './footbridge.ts';

type P3 = [number, number, number];
export type CommuterRoute = { id: string; platform: string | null; wait: [number, number][]; pts: P3[]; weight: number };

/** null until the footbridge is built (a part a call, footbridge.ts): ask again. */
export function commuterRoutes(h: (x: number, z: number) => number): CommuterRoute[] | null {
    const paths = footbridgePathsSoon(h);
    if (!paths) return null;
    const g = (x: number, z: number): P3 => [x, h(x, z), z];
    const rev = (p: P3[]) => [...p].reverse();
    // the IKEA side: from the foot of the west stair along the paths between the office blocks
    const fork: P3[] = [g(-59, -40), g(-62, -40)];
    const ends: [string, P3[], number][] = [
        ['ikea-ab', [...fork, g(-70, -42), g(-95, -46.2), g(-120, -50.5)], 0.45],   // west, between IKEA AB and IKEA1
        ['ikea1', [...fork, g(-58.5, -60), g(-54.8, -80)], 0.35],                    // north, along IKEA1
        ['south', [...fork, g(-65, -25), g(-68, -10)], 0.2],                         // south, Västergatan side
    ];
    const starts: [string, string | null, [number, number][], P3[]][] = [
        // up the stair tower from platform 1 (tracks 1, 20), then west along the deck
        ['p1', '1', [[11.5, -18], [5.8, 12]], rev(paths.platform1)],
        // up from the island platform (tracks 2, 3)
        ['p2', '2', [[-4.6, -9], [-8.8, 15]], rev(paths.island)],
        // from the square by the station building, up the covered stair and the tower's top flight
        ['town', null, [], rev(paths.square)],
    ];
    const out: CommuterRoute[] = [];
    for (const [sid, platform, wait, up] of starts) {
        // up onto the deck, along it to where the IKEA-side stair turns off, and down
        const deck = [...up, ...paths.west];
        for (const [eid, leg, weight] of ends) {
            out.push({ id: `${sid}-${eid}`, platform, wait, pts: [...deck, ...leg], weight });
        }
    }
    return out;
}

