// The same throws, run by the client's TypeScript (bowling.test.ts) and by the Velt server
// (server/tests/bowling.test.velt): both must give every number of BOWL_FIXTURE exactly.
import { bowlRack, bowlPinsAt, bowlStanding, bowlThrow, type BowlCue } from './bowlingSim.ts';

/** Six frames' first and second balls: straight, hooked, light, a bumper ball, a gutter ball. */
export function bowlSummary(): number[] {
  const out: number[] = [];
  const cues: BowlCue[] = [
    { x: 0, dx: 0.0035, dy: 1, power: 0.7, spin: 0, weight: 12, bumpers: 0 },
    { x: 0.1, dx: -0.004, dy: 1, power: 0.5, spin: 0, weight: 10, bumpers: 0 },
    { x: 0.3, dx: -0.004, dy: 1, power: 0.75, spin: -0.6, weight: 14, bumpers: 0 },
    { x: -0.2, dx: 0.02, dy: 1, power: 0.9, spin: 0.2, weight: 16, bumpers: 0 },
    { x: 0.4, dx: 0.05, dy: 1, power: 0.4, spin: 0, weight: 8, bumpers: 1 },
    { x: -0.1, dx: 0.001, dy: 1, power: 0.6, spin: -0.3, weight: 11, bumpers: 0 },
    { x: 0.44, dx: 0.1, dy: 1, power: 0.6, spin: 0, weight: 6, bumpers: 0 },
    { x: 0, dx: -0.002, dy: 1, power: 1, spin: -1, weight: 15, bumpers: 0 },
  ];
  for (let i = 0; i < cues.length; i++) {
    const first = bowlThrow(bowlRack(), cues[i]);
    out.push(first.steps);
    out.push(first.hits.length);
    out.push(first.ball.x);
    out.push(first.ball.y);
    const left = bowlStanding(first.pins);
    for (const p of first.pins) {
      out.push(p.x);
      out.push(p.y);
      out.push(p.down ? 1 : 0);
      out.push(p.on ? 1 : 0);
    }
    const second = bowlThrow(bowlPinsAt(left), cues[(i + 3) % cues.length]);
    out.push(second.steps);
    out.push(bowlStanding(second.pins).length);
  }
  return out;
}
