// Steps up to a door where there is no room for them straight out from it (a street or a neighbour's wall is too near):
// a landing before the door and a flight down along the wall, or a narrower flight straight out. Pure; whoever draws it
// has its own box and colour.

/** A block: along the wall from the door's middle, height, out from the wall (m). */
export type StepBlock = [a0: number, a1: number, y0: number, y1: number, o0: number, o1: number];

/** `way`: which side the flight goes down along the wall, 0 straight out; the landing reaches `hw` to each side and `deep` out. */
export interface SideSteps { hw: number; deep: number; way: -1 | 0 | 1; blocks: StepBlock[] }

/** A hand-made door (Wall.door) this much over what is before it needs a step (m); one more than BALCONY up isn't walked out of. */
export const SILL_UP = 0.3, BALCONY = 2.2;

const TREAD = 0.3, DEEP = [1, 0.85, 0.7], HALF = [0.95, 0.75, 0.5];

/**
 * The steps from the ground up to a door's sill at `y`, or null when nothing fits (or the ground is no more than a step, `least`, under it).
 * `free` and `ground`: at `a` along the wall and `o` out from it. `room`: how far the wall goes on to the left and right of the
 * door's middle: a flight along the wall rather than past its end, if both are free. `half`: how wide the landing may be to each side, the best first.
 */
export function sideSteps(y: number, free: (a: number, o: number) => boolean, ground: (a: number, o: number) => number, room: [number, number], half = HALF, least = 0.4): SideSteps | null {
  if (y - ground(0, 0.5) < least) return null;
  const open = (a0: number, a1: number, o1: number) => {
    const n = Math.ceil((a1 - a0) / 0.3);
    for (let i = 0; i <= n; i++) for (let o = o1; o > 0.1; o -= 0.3) if (!free(a0 + ((a1 - a0) * i) / n, o)) return false;
    return true;
  };
  /** How many steps under the landing, where they end at `foot(run)`. */
  const count = (foot: (run: number) => number) => {
    let n = 1;
    for (let k = 0; k < 3; k++) { const up = y - foot(n * TREAD); n = Math.max(1, Math.ceil(up / (up > 1.8 ? 0.25 : 0.19)) - 1); }
    return n;
  };
  for (const hw of half) for (const deep of DEEP) {
    if (!open(-hw, hw, deep)) continue;
    const ways = ([-1, 0, 1] as const).map((way) => {
      const n = count((run) => (way ? ground(way * (hw + run + 0.2), deep / 2) : ground(0, deep + run + 0.2))), run = n * TREAD;
      const fits = way < 0 ? open(-hw - run, -hw, deep) : way > 0 ? open(hw, hw + run, deep) : open(-hw, hw, deep + run);
      return { way, n, fits, cost: n + (way && room[way < 0 ? 0 : 1] < hw + run ? 100 : 0) + (way ? 0.5 : 0) };
    }).filter((w) => w.fits).sort((p, q) => p.cost - q.cost);
    const best = ways[0];
    if (!best) continue;
    const { way, n } = best, end = way ? ground(way * (hw + n * TREAD + 0.2), deep / 2) : ground(0, deep + n * TREAD + 0.2);
    const low = Math.min(ground(-hw, deep), ground(hw, deep), ground(0, 0.2), end) - 0.4, blocks: StepBlock[] = [[-hw, hw, low, y, 0, deep]];
    for (let i = 1; i <= n; i++) {
      const top = y - ((y - end) * i) / (n + 1), p = (i - 1) * TREAD, q = i * TREAD;
      blocks.push(way ? [way < 0 ? -hw - q : hw + p, way < 0 ? -hw - p : hw + q, low, top, 0, deep] : [-hw, hw, low, top, deep + p, deep + q]);
    }
    return { hw, deep, way, blocks };
  }
  return null;
}
