// Heights in Älmhult that weren't measured above the sea but read off pictures against the top of the rail:
// Hallandsvägen's bridge and the cycle tunnel under it (bridge.ts), Köpmantunneln (tunnel.ts), the station
// forecourt (tools/pipeline ground-fixes.ts) and the footbridge at the station (its tile). The rail's own
// height there is the game's (Copernicus, smoothed: rail.ts), so when Älmhult's ground changes and its rail
// moves, all of them must move with it, by the same amount, or the bridge stands too high over the tracks
// (docs/design/lm-ground.md). Each is written as it was read and goes through `onRail`; the move is one number.
// Pure; no browser or Node API (the server compiles this package too).

/** The top of the rail at Älmhult's station that they were read against (m above the sea). */
export const RAIL_TOP_READ = 142.3;
/** The top of the rail there now: when it changes, every height read against the rail moves with it. */
export const RAIL_TOP = 142.3;

/** A height read against the rail (m above the sea, as written down), where it is now: to the centimetre, as
 *  written, so that while the rail hasn't moved it is the very number written. */
export function onRail(h: number, top: number = RAIL_TOP): number {
    return Math.round((h + top - RAIL_TOP_READ) * 100) / 100;
}

/** The same for the heights of a list of [x, height]. */
export function railAlong(P: [number, number][], top: number = RAIL_TOP): [number, number][] {
    return P.map(([x, h]) => [x, onRail(h, top)] as [number, number]);
}

/** The same for the heights of a line of [x, z, height]. */
export function railLine(P: [number, number, number][], top: number = RAIL_TOP): [number, number, number][] {
    return P.map(([x, z, h]) => [x, z, onRail(h, top)] as [number, number, number]);
}
