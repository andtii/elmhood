// When each train comes in in the game (`came` in TrainCall), settled by the game server shortly before.
// Until then it follows the GPS, the estimates and the reports; after that nothing moves it: a train held at
// a signal outside the town is reported some minutes later than the game had it, and by that report it
// was out on the line again, with people standing in it. Pure; the Velt server compiles it too.
import { arrives, type TrainCall } from './trains.ts';

/** `came` is settled this long before it (ms), as `go` is: the train is in sight of the station, or soon. */
export const CAME_TOLD = 75000;

/** What the server keeps of a run: when it was first on the board, when it comes in (0: not settled), and when it was last there. */
export type CameKept = { first: number; came: number; seen: number };

/**
 * Gives each train that stops here its `came`, before settleGo. `watched`: somebody asks for the trains; what
 * nobody sees isn't settled, so whoever enters the town gets what is known then. Nor is one that the server
 * first hears of when it should be here already (it has just started): that one may be late. `kept` holds
 * them between calls.
 */
export function settleCame(calls: TrainCall[], kept: Map<string, CameKept>, now: number, watched: boolean): void {
  for (const c of calls) {
    if (c.arr == null || (c.pass ?? false)) continue;
    let k = kept.get(c.id);
    if (k == null) {
      k = { first: now, came: 0, seen: now };
      kept.set(c.id, k);
    }
    k.seen = now;
    const a = arrives(c);
    if (k.came === 0 && watched && !(c.canceled ?? false) && now >= a - CAME_TOLD && k.first < a - CAME_TOLD) k.came = a;
    if (k.came > 0) c.came = k.came;
  }
  const old: string[] = [];
  for (const [id, k] of kept) {
    if (now - k.seen > 3600000) old.push(id);
  }
  for (const id of old) kept.delete(id);
}
