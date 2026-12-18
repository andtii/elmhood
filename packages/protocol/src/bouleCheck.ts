// The same throws, run by the client's TypeScript (boule.test.ts) and by the Velt server
// (server/tests/boule.test.velt): both must give every number of BOULE_FIXTURE exactly.
import { bouleThrow, type BouleBall, type BouleCue } from './bouleSim.ts';
import { bouleLen, bouleHw } from './boule.ts';

/** The jack, then eight boules on a 13 m court, each from the court the last left: rolled, lobbed,
 *  with skruv, one at the board and one a hard shot that knocks the jack. */
export function bouleSummary(): number[] {
  const out: number[] = [];
  const len = bouleLen(13.1), hw = bouleHw(3.7);
  const cues: BouleCue[] = [
    { dx: 0.02, dy: 1, power: 0.55, loft: 0.3, spin: 0 },
    { dx: 0, dy: 1, power: 0.52, loft: 0.1, spin: 0 },
    { dx: 0.01, dy: 1, power: 0.56, loft: 0.9, spin: 0.4 },
    { dx: -0.05, dy: 1, power: 0.5, loft: 0.5, spin: -0.8 },
    { dx: 0.3, dy: 1, power: 0.9, loft: 0.2, spin: 0 },
    { dx: 0.015, dy: 1, power: 0.6, loft: 0.08, spin: 0 },
    { dx: 0, dy: 1, power: 0.58, loft: 1, spin: 0 },
    { dx: -0.01, dy: 1, power: 0.54, loft: 0.45, spin: 1 },
    { dx: 0.02, dy: 1, power: 0.75, loft: 0.15, spin: 0 },
  ];
  let balls: BouleBall[] = [];
  for (let i = 0; i < cues.length; i++) {
    const r = bouleThrow(balls, len, hw, i == 0 ? 1 : 0, i % 2, cues[i]);
    out.push(r.steps);
    out.push(r.hits.length);
    const kept: BouleBall[] = [];
    for (const b of r.balls) {
      out.push(b.kind);
      out.push(b.x);
      out.push(b.y);
      out.push(b.on ? 1 : 0);
      if (b.on) {
        kept.push(b);
      }
    }
    balls = kept;
  }
  return out;
}
