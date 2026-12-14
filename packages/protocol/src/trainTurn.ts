// A train that ends in Älmhult and goes back as another one: which two are the same set. Trafikverket
// announces an arrival and a departure that know nothing of each other (11902 in at 08:46, 11909 out at
// 08:58). Pure; the Velt server compiles it too.
import { runs, type TrainCall } from './trains.ts';

/** A set stands at most this long between coming in and going back (ms). */
const TURN = 90 * 60000;

/**
 * The trains that turn back: the arriving one's id -> the one it goes back as, the first of its kind to
 * start from its track after it. By the timetable's times alone, so a late arrival or a new estimate
 * never parts the two.
 */
export function turnsBack(calls: TrainCall[]): Map<string, TrainCall> {
  const out = new Map<string, TrainCall>();
  const used = new Set<string>();
  const ends: TrainCall[] = [];
  for (const c of calls) {
    if (runs(c) && !(c.pass ?? false) && c.dep == null && c.arr != null && c.track !== '') ends.push(c);
  }
  ends.sort((a, b) => (a.arr ?? 0) - (b.arr ?? 0));
  for (const c of ends) {
    let best: TrainCall | null = null;
    for (const d of calls) {
      if (!runs(d) || (d.pass ?? false) || d.arr != null || d.track !== c.track || d.kind !== c.kind || used.has(d.id)) continue;
      const stands = (d.dep ?? 0) - (c.arr ?? 0);
      if (stands <= 0 || stands >= TURN) continue;
      if (best == null || (d.dep ?? 0) < (best.dep ?? 0)) best = d;
    }
    if (best != null) {
      out.set(c.id, best);
      used.add(best.id);
    }
  }
  return out;
}

/** The arriving train is the departing one this long after it came in (ms), if that isn't leaving before. */
const CHANGE = 3 * 60000;

/**
 * When a set that came in at `came` and goes back at `go` stops being the train that arrived and is the
 * one that leaves: time to get off first, and a minute at the least to get on. It never moves once it has
 * passed: by `go` only where that is settled already (GO_TOLD in trainGo.ts is longer than the minute).
 */
export function changesAt(came: number, go: number): number {
  return Math.min(came + CHANGE, Math.max(came + 30000, go - 60000));
}

/** How long one that starts here has stood at its platform before it leaves, when nobody knows what it came as (ms). */
export const STOOD = 8 * 60000;

