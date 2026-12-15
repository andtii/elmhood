// When each train leaves Älmhult in the game (`go` in TrainCall), settled by the game server. The times
// Trafikverket gives go on changing after a train has left, above all when its departure is reported,
// and a train drawn by them jumps back along the line. So the server says when it leaves, in good time,
// and never changes it once the train may be moving on somebody's screen. Pure; the Velt server compiles it too.
import { arrives, type TrainCall } from './trains.ts';
import { turnsBack } from './trainTurn.ts';

/** `go` isn't changed any more this long before it (ms): a page asks every 30 s, so it may miss one answer and still know. */
export const GO_TOLD = 75000;
/** The real trains leave this long after the minute they are given (the middle one of 145, 11-14 December 2026). */
export const GO_AFTER = 30000;
/** A stop lasts at least this long. */
const STOP = 60000;
/** A train is gone this long before the next one comes on its track, if it can. */
const NEXT = 120000;

/** What the server keeps of a run: when it leaves, and when it was last on the board. */
export type GoKept = { go: number; seen: number };

const timeOf = (xs: (number | undefined)[]): number => {
  for (const x of xs) {
    if (x != null && x > 0) return x;
  }
  return 0;
};

/** The track a train is on: as announced, else (a passing one) the main track of its direction. */
const trackOf = (c: TrainCall): string => (c.track !== '' ? c.track : c.dir === 'N' ? '2' : '1');

/** When the next train after `c` comes on its track (0: none is known). `gone`: when `c` should have left. */
function nextOn(c: TrainCall, calls: TrainCall[], gone: number): number {
  let next = 0;
  for (const o of calls) {
    if (o.id === c.id || (o.canceled ?? false) || trackOf(o) !== trackOf(c)) continue;
    const t = arrives(o) > 0 ? arrives(o) : 0;
    if (t >= gone && (next === 0 || t < next)) next = t;
  }
  return next;
}

/** When `c`, whose set came in (or comes) at `came` (0: not known), should leave, by what is known now. */
function wanted(c: TrainCall, came: number, calls: TrainCall[]): number {
  if ((c.depAct ?? 0) > 0) return (c.depAct ?? 0) + GO_AFTER;
  const given = timeOf([c.depEst, c.dep]);
  const told = came > 0 && given < came + STOP ? came + STOP : given;
  const next = nextOn(c, calls, told);
  const go = told + GO_AFTER;
  return next > 0 && go > next - NEXT ? (next - NEXT > told ? next - NEXT : told) : go;
}

/**
 * Gives each train that stops here and goes on its `go`. Until GO_TOLD before it, `go` follows what is
 * known, but is never moved to a moment some page hasn't been told of in time; from then on it stands,
 * whatever is reported. Only a train that hasn't come when it should leave gets a new one.
 * One that starts here as a set that comes in as another train (turnsBack) waits for that.
 * One that is cancelled while its `go` stands still leaves then: it is at the platform, or on its way,
 * before people's eyes. Cancelled earlier it has none. `kept` holds them between calls.
 */
export function settleGo(calls: TrainCall[], kept: Map<string, GoKept>, now: number): void {
  const cameAs = new Map<string, TrainCall>();
  const turns = turnsBack(calls);
  for (const c of calls) {
    const back = turns.get(c.id);
    if (back != null) cameAs.set(back.id, c);
  }
  for (const c of calls) {
    if ((c.pass ?? false) || c.dep == null) continue;
    let k = kept.get(c.id);
    if (c.canceled ?? false) {
      if (k == null) continue;
      k.seen = now;
      if (now >= k.go - GO_TOLD) c.go = k.go;
      else kept.delete(c.id);
      continue;
    }
    const came = arrives(cameAs.get(c.id) ?? c);
    if (k == null) {
      // (first heard of: nobody has drawn it yet)
      k = { go: wanted(c, came, calls), seen: now };
      kept.set(c.id, k);
    } else {
      const hasntCome = now < k.go && came + STOP > k.go;
      if (now < k.go - GO_TOLD || hasntCome) {
        const w = wanted(c, came, calls);
        k.go = w > now + GO_TOLD ? w : now + GO_TOLD;
      }
    }
    k.seen = now;
    c.go = k.go;
  }
  const old: string[] = [];
  for (const [id, k] of kept) {
    if (now - k.seen > 3600000) old.push(id);
  }
  for (const id of old) kept.delete(id);
}
