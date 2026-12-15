// Pingis as the game engine plays it (docs/design/game-engine.md): pingis.ts behind the engine's
// interface, and what a match is on the wire and in a save. Three games: singel, dubbel, rundpingis.
import type { GameDef, Happening, Pad, Play } from '../../gamekit/src/types.ts';
import { DUBBEL, RUND, SINGEL, leadPingis, newPingis, pingisScore, pingisSeats, stepPingis, P_OVER, type PMatch } from './pingis.ts';

/** Numbers in a pack: the match's own, then each player's. */
export const PING_HEAD = 33, PING_EACH = 12;

function r3(v: number): number {
  return Math.round(v * 1000) / 1000;
}

export class PingisPlay implements Play {
  m: PMatch;

  constructor(mode: number, seed: number) {
    this.m = newPingis(mode, seed);
  }

  step(pads: (Pad | null)[], dt: number): Happening[] {
    stepPingis(this.m, pads, dt);
    const out: Happening[] = [];
    for (const e of this.m.events) {
      out.push({ k: e.k, side: e.side, who: e.who });
    }
    return out;
  }

  lead(seat: number, pad: Pad, dt: number) {
    leadPingis(this.m, seat, pad, dt);
  }

  /** Not in it: the chance's seed (a restart plays on with another). */
  pack(): number[] {
    const m = this.m, b = m.ball;
    const out: number[] = [
      m.phase, r3(m.wait), m.mode, m.score[0], m.score[1], m.held ? 1 : 0, m.server, m.serves, m.turn, m.last,
      m.part, m.bounced, m.netTouch ? 1 : 0, m.rally, m.shot, m.lost, m.why, m.winner, m.qn, m.serveAt,
      m.finalists.length == 2 ? m.finalists[0] : -1, m.finalists.length == 2 ? m.finalists[1] : -1,
      m.order.length == 4 ? m.order[0] : -1, m.order.length == 4 ? m.order[1] : -1, m.order.length == 4 ? m.order[2] : -1, m.order.length == 4 ? m.order[3] : -1,
      r3(b.x), r3(b.y), r3(b.h), r3(b.vx), r3(b.vy), r3(b.vh), r3(b.sp),
    ];
    for (const p of m.p) {
      out.push(r3(p.x));
      out.push(r3(p.y));
      out.push(r3(p.vy));
      out.push(p.end);
      out.push(p.st);
      out.push(r3(p.run));
      out.push(p.q);
      out.push(p.lives);
      out.push(r3(p.react));
      out.push(r3(p.aim));
      out.push(p.human ? 1 : 0);
      out.push(r3(p.swing));
    }
    return out;
  }

  unpack(n: number[]): boolean {
    const m = this.m, men = m.p.length;
    if (n.length != PING_HEAD + men * PING_EACH || n[2] != m.mode) {
      return false;
    }
    for (const v of n) {
      if (!(v == v && v > -1e9 && v < 1e9)) {
        return false;
      }
    }
    const whole = (v: number, lo: number, hi: number): boolean => Math.floor(v) == v && v >= lo && v <= hi;
    if (!(whole(n[0], 0, 3) && whole(n[6], 0, men - 1) && whole(n[8], -2 - men, men - 1) && whole(n[9], -1, men - 1))) {
      return false;
    }
    m.phase = n[0]; m.wait = n[1]; m.score = [n[3], n[4]]; m.held = n[5] == 1; m.server = n[6]; m.serves = n[7];
    m.turn = n[8]; m.last = n[9]; m.part = n[10]; m.bounced = n[11]; m.netTouch = n[12] == 1; m.rally = n[13];
    m.shot = n[14]; m.lost = n[15]; m.why = n[16]; m.winner = n[17]; m.qn = n[18]; m.serveAt = n[19];
    m.finalists = n[20] >= 0 && n[21] >= 0 ? [n[20], n[21]] : [];
    m.order = n[22] >= 0 ? [n[22], n[23], n[24], n[25]] : [];
    m.ball = { x: n[26], y: n[27], h: n[28], vx: n[29], vy: n[30], vh: n[31], sp: n[32] };
    for (let i = 0; i < men; i++) {
      const o = PING_HEAD + i * PING_EACH, p = m.p[i];
      p.x = n[o]; p.y = n[o + 1]; p.vy = n[o + 2]; p.end = n[o + 3]; p.st = n[o + 4]; p.run = n[o + 5];
      p.q = n[o + 6]; p.lives = n[o + 7]; p.react = n[o + 8]; p.aim = n[o + 9]; p.human = n[o + 10] == 1; p.swing = n[o + 11];
    }
    return true;
  }

  score(): number[] {
    return pingisScore(this.m);
  }

  over(): boolean {
    return this.m.phase == P_OVER;
  }
}

/** The kinds of match the server knows them by, by game (SINGEL, DUBBEL, RUND). */
export function pingisKinds(): string[] {
  return ['pingis', 'pingis2', 'rundpingis'];
}

function pingisGame(mode: number): GameDef {
  return {
    kind: pingisKinds()[mode], seats: pingisSeats(mode), sides: 2, hz: 60, frames: 30, longest: 1200000,
    make: (opts: number[], seed: number) => new PingisPlay(mode, seed),
  };
}

export const PINGIS_GAMES: GameDef[] = [pingisGame(SINGEL), pingisGame(DUBBEL), pingisGame(RUND)];
