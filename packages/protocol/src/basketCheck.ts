// The same shots, run by the client's TypeScript (basket.test.ts) and by the Velt server
// (server/tests/basket.test.velt): both must give every number of BK_FIXTURE exactly.
import { bkShoot, bkIdealPower, type BkCue } from './basketSim.ts';

/** Shots from every place: in, off the rim, off the board, short and long; where each was decided. */
export function bkSummary(): number[] {
  const out: number[] = [];
  const cues: BkCue[] = [];
  for (let s = 0; s < 10; s++) {
    const p = bkIdealPower(s);
    cues.push({ spot: s, aim: 0, power: p });
    cues.push({ spot: s, aim: 0.02, power: p + 0.06 });
    cues.push({ spot: s, aim: -0.09, power: p - 0.045 });
    cues.push({ spot: s, aim: 0.13, power: p + 0.11 });
  }
  for (const c of cues) {
    const r = bkShoot(c);
    out.push(r.made);
    out.push(r.at);
    out.push(r.rim ? 1 : 0);
    out.push(r.board ? 1 : 0);
    out.push(r.ball.x);
    out.push(r.ball.y);
    out.push(r.ball.z);
  }
  return out;
}
