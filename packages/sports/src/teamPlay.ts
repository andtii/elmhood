// Innebandy, football and ice hockey as the game engine plays them (docs/design/game-engine.md):
// team.ts behind the engine's interface, and what a match is on the wire and in a save.
import { r2 } from '../../protocol/src/num.ts';
import type { GameDef, Happening, Pad, Play } from '../../gamekit/src/types.ts';
import { FOTBOLL, HOCKEY, INNEBANDY, lead, newMatch, step, type Match, type Phase, type SportRules, type TeamRules } from './team.ts';

/** Phases and happenings by number, as a pack and a frame have them. (Made anew each time: the
 *  server plays under a lock, where Velt lets nothing read what a module keeps.) */
function phases(): Phase[] {
  return ['face', 'play', 'goal', 'over'];
}
export function events(): string[] {
  return ['shot', 'pass', 'take', 'tackle', 'save', 'post', 'board', 'goal', 'whistle', 'ot', 'end'];
}
/** Numbers in a pack: the match's own, a seat's, a player's. */
const HEAD = 21, SEAT = 2, EACH = 9;

export class TeamPlay implements Play {
  m: Match;

  constructor(rules: TeamRules, seats: number, seed: number) {
    this.m = newMatch(rules, seats, seed);
  }

  step(pads: (Pad | null)[], dt: number): Happening[] {
    step(this.m, pads, dt);
    const out: Happening[] = [];
    if (this.m.events.length == 0) {
      return out;
    }
    const names = events();
    for (const e of this.m.events) {
      out.push({ k: names.indexOf(e.k), side: e.team ?? -1, who: e.who ?? -1 });
    }
    return out;
  }

  lead(seat: number, pad: Pad, dt: number) {
    lead(this.m, seat, pad, dt);
  }

  /** Not in it: what the computer's players were about to do, and how soon a player may take the
   *  ball or tackle again. */
  pack(): number[] {
    const m = this.m, b = m.ball;
    const out: number[] = [
      phases().indexOf(m.phase), r2(m.wait), r2(m.clock), m.ot ? 1 : 0, m.score[0], m.score[1], m.scorer,
      r2(b.x), r2(b.y), r2(b.h), r2(b.vx), r2(b.vy), r2(b.vh), b.owner, b.last, b.keep, b.by,
      r2(m.k[0].y), r2(m.k[0].hold), r2(m.k[1].y), r2(m.k[1].hold),
    ];
    for (let s = 0; s < m.ctl.length; s++) {
      out.push(m.ctl[s]);
      out.push((m.on[s] ? 1 : 0) + (m.prevA[s] ? 2 : 0) + (m.prevB[s] ? 4 : 0));
    }
    for (const p of m.p) {
      out.push(r2(p.x));
      out.push(r2(p.y));
      out.push(r2(p.vx));
      out.push(r2(p.vy));
      out.push(r2(p.face));
      out.push(p.charge < 0 ? -1 : r2(p.charge));
      out.push(r2(p.stun));
      out.push(r2(p.stamina));
      out.push(r2(p.cool));
    }
    return out;
  }

  unpack(n: number[]): boolean {
    const m = this.m, seats = m.ctl.length, men = m.p.length;
    if (n.length != HEAD + seats * SEAT + men * EACH) {
      return false;
    }
    const one = (v: number, lo: number, hi: number): boolean => Math.floor(v) == v && v >= lo && v < hi;
    if (!(one(n[0], 0, 4) && one(n[13], -1, men) && one(n[14], -1, men) && one(n[15], -1, 2) && one(n[16], -1, seats))) {
      return false;
    }
    let o = HEAD;
    for (let s = 0; s < seats; s++) {
      if (!(one(n[o], 0, men) && one(n[o + 1], 0, 8))) {
        return false;
      }
      o += SEAT;
    }
    m.curl = 0; // a restored ball continues on its instantaneous tangent
    m.phase = phases()[n[0]];
    m.wait = n[1];
    m.clock = n[2];
    m.ot = n[3] == 1;
    m.score = [n[4], n[5]];
    m.scorer = n[6];
    const b = m.ball;
    b.x = n[7]; b.y = n[8]; b.h = n[9];
    b.vx = n[10]; b.vy = n[11]; b.vh = n[12];
    b.owner = n[13]; b.last = n[14]; b.keep = n[15]; b.by = n[16];
    m.k[0].y = n[17]; m.k[0].hold = n[18];
    m.k[1].y = n[19]; m.k[1].hold = n[20];
    o = HEAD;
    for (let s = 0; s < seats; s++) {
      m.ctl[s] = n[o];
      const bits = n[o + 1];
      m.on[s] = bits % 2 == 1;
      m.prevA[s] = Math.floor(bits / 2) % 2 == 1;
      m.prevB[s] = bits >= 4;
      o += SEAT;
    }
    for (const p of m.p) {
      p.x = n[o]; p.y = n[o + 1]; p.vx = n[o + 2]; p.vy = n[o + 3]; p.face = n[o + 4];
      p.charge = n[o + 5]; p.stun = n[o + 6]; p.stamina = n[o + 7]; p.cool = n[o + 8];
      o += EACH;
    }
    return true;
  }

  score(): number[] {
    return [this.m.score[0], this.m.score[1]];
  }

  over(): boolean {
    return this.m.phase == 'over';
  }
}

/** A game's rules on a court `len` × `wid` m. */
export function sized(r: SportRules, len: number, wid: number): TeamRules {
  return { ...r, len, wid };
}

/** A team game for the engine; its numbers are the court's length and width. A seat for every
 *  outfield player: seat s plays side s % 2 (the computer plays the seats nobody sits on, and the keepers). */
function teamGame(kind: string, rules: SportRules): GameDef {
  return {
    kind, seats: rules.team * 2, sides: 2, hz: 60, frames: 30, longest: 900000,
    make: (opts: number[], seed: number) => new TeamPlay(sized(rules, opts[0], opts[1]), rules.team * 2, seed),
  };
}

export const TEAM_GAMES: GameDef[] = [teamGame('innebandy', INNEBANDY), teamGame('fotboll', FOTBOLL), teamGame('hockey', HOCKEY)];
