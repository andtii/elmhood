// The town as a load test's players know it: the walking and cycling networks with a height at every
// point, and the bicycles in their stands. Made by tools/scripts/loadtown.ts, read here. Pure.
import { prepNet, type Net, type NetJson } from '../../walk/src/net.ts';

/** A bicycle in its stand: its id, where, and the point of the cycling network beside it. */
export type StandingBike = [id: number, x: number, y: number, z: number, v: number];
/** `taxis`: those in the rank, as the bicycles (a file from before them has none). */
export type TownFile = { walk: NetJson; ride: NetJson; bikes: StandingBike[]; taxis?: StandingBike[] };
export type LoadTown = { walk: Net; ride: Net; bikes: StandingBike[]; taxis: StandingBike[]; /** the points of a network one gets on from: it isn't all in one piece */ main: { walk: number[]; ride: number[] } };

/** The vertices of the largest piece of `net`: from any of them there is a way to any other. */
export function mainPiece(net: Net): number[] {
    const seen = new Uint8Array(net.n);
    let best: number[] = [];
    for (let s = 0; s < net.n; s++) {
        if (seen[s]) continue;
        const piece = [s];
        seen[s] = 1;
        for (let i = 0; i < piece.length; i++) for (let k = net.first[piece[i]!]!; k < net.first[piece[i]! + 1]!; k++) {
            const t = net.to[k]!;
            if (!seen[t]) { seen[t] = 1; piece.push(t); }
        }
        if (piece.length > best.length) best = piece;
    }
    return best.sort((a, b) => a - b);
}

export function readTownFile(f: TownFile): LoadTown {
    const walk = prepNet(f.walk), ride = prepNet(f.ride), main = { walk: mainPiece(walk), ride: mainPiece(ride) };
    const on = new Set(main.ride);
    return { walk, ride, bikes: f.bikes.filter((b) => on.has(b[4])), taxis: (f.taxis ?? []).filter((b) => on.has(b[4])), main };
}

/** The vertices of `list` within `r` m of a place; at least the 20 nearest. */
export function round(net: Net, list: readonly number[], x: number, z: number, r: number): number[] {
    const d = (v: number) => Math.hypot(net.x[v]! - x, net.z[v]! - z);
    const near = list.filter((v) => d(v) <= r);
    return near.length >= 20 ? near : [...list].sort((a, b) => d(a) - d(b)).slice(0, 20);
}
