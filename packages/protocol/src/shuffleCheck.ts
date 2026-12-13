// The same throws, run by the client's TypeScript (shuffle.test.ts) and by the Velt server
// (server/tests/shuffle.test.velt): both must give every number of SHUF_FIXTURE exactly.
import { shufThrow, shufLen, type ShufCue, type ShufPuck } from './shuffleSim.ts';

/** Eight throws on a 14 ft table, each from the table the last left, pucks knocking each other. */
export function shufSummary(): number[] {
  const out: number[] = [];
  const len = shufLen(4.3);
  const cues: ShufCue[] = [
    { x: 0, dx: 0, dy: 1, power: 0.71 },
    { x: 0.01, dx: -0.004, dy: 1, power: 0.83 },
    { x: -0.1, dx: 0.05, dy: 1, power: 0.68 },
    { x: 0.05, dx: -0.01, dy: 1, power: 0.9 },
    { x: 0.2, dx: -0.06, dy: 1, power: 0.75 },
    { x: -0.02, dx: 0.002, dy: 1, power: 0.73 },
    { x: 0, dx: 0.03, dy: 1, power: 0.95 },
    { x: 0.12, dx: -0.02, dy: 1, power: 0.7 },
  ];
  let pucks: ShufPuck[] = [];
  for (let i = 0; i < cues.length; i++) {
    const r = shufThrow(pucks, len, i % 2, cues[i]);
    out.push(r.steps);
    const kept: ShufPuck[] = [];
    for (const p of r.pucks) {
      out.push(p.side);
      out.push(p.x);
      out.push(p.y);
      out.push(p.on ? 1 : 0);
      if (p.on) {
        kept.push(p);
      }
    }
    pucks = kept;
  }
  return out;
}
