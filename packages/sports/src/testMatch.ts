// A match of each sport with one person on a fixed plan, as a few numbers: the same on the page
// and on the server, or moving ahead of the server's answer would be wrong (tested in Node here
// and in Velt by server/tests/table.test.velt).
import { BADMINTON } from './badminton.ts';
import { BASKETBALL } from './basketball.ts';
import { Table } from '../../gamekit/src/table.ts';
import { TEAM_GAMES } from './teamPlay.ts';
import { PINGIS_GAMES } from './pingisPlay.ts';

/** Two minutes of sport `i`: the goals, then the sums of what a frame holds, to a thousandth. */
export function matchSummary(i: number): number[] {
  const t = new Table(TEAM_GAMES[i], [40, 22], 5);
  t.sit(0, 7, true);
  let sum = 0;
  let sent = 0;
  for (let k = 0; k < 7200; k++) {
    if (k % 25 == 0) {
      sent += 1;
      t.pad(0, sent, (sent % 5) / 2 - 1, (sent % 3) - 1, sent % 8);
    }
    t.step();
    if (k % 60 == 0) {
      for (const v of t.play.pack()) {
        sum += v;
      }
    }
  }
  const s = t.play.score();
  return [s[0], s[1], Math.round(sum * 1000)];
}

/** Two minutes of pingis's game `mode` (singel, dubbel, rundpingis) with one person on a fixed plan,
 *  as a few numbers, the same in Node and in Velt. */
export function pingisSummary(mode: number): number[] {
  return racketSummary(new Table(PINGIS_GAMES[mode], [mode], 5));
}

export function badmintonSummary(): number[] {
  return racketSummary(new Table(BADMINTON, [], 5));
}

export function basketballSummary(): number[] {
  return racketSummary(new Table(BASKETBALL, [28, 15], 5));
}

function racketSummary(t: Table): number[] {
  t.sit(0, 7, true);
  let sum = 0;
  let sent = 0;
  for (let k = 0; k < 7200; k++) {
    if (k % 20 == 0) {
      sent += 1;
      t.pad(0, sent, (sent % 9) / 4 - 1, (sent % 3) - 1, sent % 4 == 0 ? 1 : 0);
    }
    t.step();
    if (k % 60 == 0) {
      for (const v of t.play.pack()) {
        sum += v;
      }
    }
  }
  const s = t.play.score();
  return [s[0], s[1], Math.round(sum * 1000)];
}
