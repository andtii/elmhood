// The same shots, run by the client's TypeScript (poolSim.test.ts) and by the Velt server
// (server/tests/pool.test.velt): both must give every number of POOL_FIXTURE exactly, so all
// pages and the server agree on where the balls lie, bit for bit. Plain TypeScript Velt compiles.
import { poolBall, poolRack, poolShoot, type PoolBall, type PoolCue } from './poolSim.ts';

function put(out: number[], balls: PoolBall[], steps: number) {
  out.push(steps);
  for (const b of balls) {
    out.push(b.n);
    out.push(b.x);
    out.push(b.y);
    out.push(b.hole);
  }
}

/** Three hard breaks with spin and a few ordinary shots, each from the table the last one left. */
export function poolSummary(): number[] {
  const out: number[] = [];
  const cues: PoolCue[] = [
    { dx: 0.013, dy: 1, power: 1, side: 0.2, spin: -0.3 },
    { dx: -0.4, dy: 0.7, power: 0.55, side: -0.6, spin: 0.8 },
    { dx: 0.9, dy: -0.2, power: 0.3, side: 0, spin: -1 },
    { dx: -0.02, dy: -1, power: 0.75, side: 1, spin: 0 },
  ];
  for (let seed = 1; seed <= 3; seed++) {
    let balls = poolRack(seed * 101);
    for (const c of cues) {
      const live: PoolBall[] = [];
      for (const b of balls) {
        if (b.hole < 0) {
          live.push(b);
        }
      }
      let cue = false;
      for (const b of live) {
        cue = cue || b.n == 0;
      }
      if (!cue) {
        live.push(poolBall(0, 0, -0.5));
      }
      const r = poolShoot(live, c);
      put(out, r.balls, r.steps);
      balls = r.balls;
    }
  }
  return out;
}
