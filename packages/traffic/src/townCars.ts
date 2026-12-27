// The town's own cars: three that there is one each of, for everybody, and that drive in the middle of Älmhult only
// (docs/agents/70-special-cars.md; what they look like: apps/client/src/traffic/townCars.ts). Each has an id of its own,
// and the id decides its route: where other cars choose among all the ways on, these choose among those that stay
// in (motion.ts pick), on the server and on every client alike, so nothing more is sent. Pure; Velt compiles it.
import type { Path } from './graph.ts';

export const TOWN_CARS = 3;
/** Their ids, the last of Älmhult's own (links.ts idLast ends before them): no other car ever gets one. */
export const TOWN_FIRST = 2097149;
/** Their `kind`: as long as a saloon (motion.ts carLength). */
export const TOWN_KIND = 32;

export function isTownCar(id: number): boolean { return id >= TOWN_FIRST && id < TOWN_FIRST + TOWN_CARS; }

/**
 * Where they drive: east of the railway from the station and Stortorget to Östra Esplanaden, from Köpmangatan in the
 * north to Södra Parkgatan and Södra Torggatan in the south (world metres; z is south). Hallandsvägen, Haganäsleden and their roundabout lie outside.
 * Of the streets in it they keep to those one can drive round and round on: Stationsplan, Stortorget, Drottninggatan, Norra
 * and Södra Torggatan, Örtengrensgränd, Köpmangatan, and the parts within it of Eriksgatan, Handverksgatan, Norra Esplanaden,
 * Norra and Södra Parkgatan and Prinsgatan (tested).
 */
export const TOWN_X0 = 30, TOWN_X1 = 385, TOWN_Z0 = -300, TOWN_Z1 = 140;

function within(p: Path): boolean {
  for (let i = 0; i < p.xs.length; i++) {
    if (p.xs[i] < TOWN_X0 || p.xs[i] > TOWN_X1 || p.zs[i] < TOWN_Z0 || p.zs[i] > TOWN_Z1) return false;
  }
  return true;
}

/** What one gets to from `start` by `ways`, marked `mark` in `out`. */
function reach(ways: number[][], start: number, mark: number, out: number[]) {
  const todo: number[] = [start];
  out[start] = mark;
  while (todo.length > 0) {
    const at = todo.pop()!;
    for (const n of ways[at]) if (out[n] != mark) { out[n] = mark; todo.push(n); }
  }
}

/** By path: whether the town's cars drive there: the largest part of the middle where every path leads on to every other, so none is ever at its end.
 *  Who moves cars (sim.ts, view.ts) works it out once and gives it to `pick`; it isn't in the graph, whose code the streets' data is stamped with (tools/pipeline streets-made.ts). */
export function townPaths(paths: Path[]): boolean[] {
  // the few paths within it, numbered among themselves (`at`: a path's number, or -1)
  const town: boolean[] = [], some: number[] = [], at: number[] = [];
  for (let i = 0; i < paths.length; i++) {
    const is = within(paths[i]);
    town.push(false);
    at.push(is ? some.length : -1);
    if (is) some.push(i);
  }
  const on: number[][] = [], back: number[][] = [], to: number[] = [], from: number[] = [], done: boolean[] = [];
  for (let i = 0; i < some.length; i++) { on.push([]); back.push([]); to.push(-1); from.push(-1); done.push(false); }
  for (let i = 0; i < some.length; i++) {
    for (const n of paths[some[i]].next) if (at[n] >= 0) { on[i].push(at[n]); back[at[n]].push(i); }
  }
  let best: number[] = [];
  for (let i = 0; i < some.length; i++) {
    if (done[i]) continue;
    reach(on, i, i, to);
    reach(back, i, i, from);
    const all: number[] = [];
    for (let k = 0; k < some.length; k++) if (to[k] == i && from[k] == i) { all.push(some[k]); done[k] = true; }
    if (all.length > best.length) best = all;
  }
  if (best.length > 1) for (const k of best) town[k] = true;
  return town;
}
