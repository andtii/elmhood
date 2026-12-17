// Basket as a game at a board (AGENTS.md sections 36 and 59): the games one plays at one hoop, the
// messages and the card. The server keeps the game (server/src/basket.velt): a player sends only the
// shot; the server runs it (basketSim.ts), says whether it went in and moves the game on with the
// rules here; every page plays the same shot from the same place.
//
// Four games, 1 to 4 players (or one against the computer):
//   0 Poängjakt: ten shots each, from any place; 2 or 3 points a basket; most points wins.
//   1 Runt världen: round the hoop from place to place; a basket takes you on; first round wins.
//   2 HÄST: the one leading shoots from where they like; in, the others must make the same shot or
//     get a letter; four letters (H-Ä-S-T) and you are out; the last one left wins.
//   3 Lagmatch: two teams (1 or 2 each: 1 mot 1, 2 mot 2), shooting in turn, first team to 21.
//
// Plain TypeScript the Velt server compiles too: the rules are pure functions on a `BkGame`.
import { BK_SPOT_COUNT, bkSpot, type BkCue } from './basketSim.ts';

/** Most players at one hoop. */
export const BK_PLAYERS = 4;
/** The games. */
export const BK_POANG = 0, BK_RUNT = 1, BK_HAST = 2, BK_LAG = 3;
/** Shots each in Poängjakt; the team score that wins a Lagmatch; letters that put you out of HÄST. */
export const BK_SHOTS = 10, BK_TO = 21, BK_LETTERS = 4;
/** How many places Runt världen goes round, and place `k` of it in order: round the key, then the top of the arc. */
export const BK_ROUND_N = 6;
export function bkRound(k: number): number {
  return k < 5 ? (k < 0 ? 0 : k) : 7;
}
/** The computer's seat (as pool's): never a connection, never anybody's score. */
export const BK_BOT = -1;
/** A shot must come within this long (ms), only this long while the shooter is away. */
export const BK_SHOT_MS = 40000, BK_AWAY_MS = 12000;
/** A game nobody shoots in for this long (ms) ends; one message per player per this many ms. */
export const BK_IDLE_MS = 300000, BK_MSG_MS = 400;
/** Cards go to whoever stands this near (m) the hoop too. */
export const BK_WATCH = 30;
/** Ms of a step as the pages play it (basketSim's BK_DT). */
export const BK_STEP_MS = 2;
/** The pause (ms) after a shot is decided on the pages, to see it: the next shot comes after. */
export const BK_PAUSE_MS = 1300;
/** At most this many shots in one game (a game that would go on for ever ends by the score). */
export const BK_MOST_SHOTS = 160;

/** A player: who, called what, which team (0 or 1; Lagmatch), away; points, shots, baskets; the
 *  place they are at in Runt världen; their letters in HÄST, and whether they are out. */
export type BkPlayer = { id: number; name: string; side: number; away: boolean; pts: number; shots: number; made: number; station: number; letters: number; out: boolean };

/** The game's state. `cur` the shooter (an index in `players`); `copy` the place everybody must
 *  shoot from in HÄST (-1: the leader picks) and `lead` who leads; `queue` who still has to copy;
 *  `team` both teams' points; `begun` once the first shot is taken. */
export type BkGame = {
  mode: number; level: number; players: BkPlayer[]; cur: number; copy: number; lead: number; queue: number[];
  team: number[]; turns: number[]; begun: boolean; over: boolean; winner: number; why: string; shots: number;
};

/** A shot as everybody plays it: by whom, the cue (as sent; bkEffective makes it the flight), when, how many steps until decided, in or not, points. */
export type BkShot = { by: number; cue: BkCue; at: number; steps: number; made: boolean; pts: number; swish: boolean; bank: boolean };

/** The card everybody at the hoop is sent. `turn` the shooter's id, `spot` where they must shoot
 *  from (-1: anywhere). `winner`: a player's id, or a team (Lagmatch), -1 none. */
export type BkCard = {
  game: number; board: string; mode: number; level: number; players: BkPlayer[]; turn: number; spot: number; lead: number;
  team: number[]; begun: boolean; shot: BkShot | null; clock: number; over: boolean; winner: number; why: string; v: number;
};

/** `shot`: from a place, the aim, the power; `mode`: which game (the first player, before the first
 *  shot); `level`: alone, the computer's strength; `side`: to the other team, before the first shot. */
export type BkMsg = { type: 'basket'; action: 'shot' | 'mode' | 'level' | 'side'; spot: number; aim: number; power: number; mode: number; level: number };
export type BkCardMsg = { type: 'basket'; card: BkCard };

function fin(v: number): boolean {
  return v == v && v > -1e6 && v < 1e6;
}

/** Whether a shot's numbers are sane. */
export function bkShotOk(m: BkMsg): boolean {
  if (!fin(m.spot) || !fin(m.aim) || !fin(m.power)) {
    return false;
  }
  return m.spot >= 0 && m.spot < BK_SPOT_COUNT && Math.floor(m.spot) == m.spot && m.aim >= -1 && m.aim <= 1 && m.power >= 0 && m.power <= 1;
}

export function bkPlayer(id: number, name: string, side: number): BkPlayer {
  return { id, name, side, away: false, pts: 0, shots: 0, made: 0, station: 0, letters: 0, out: false };
}

/** The game a group sits down to: who plays what, as many as they are. */
export function bkDefaultMode(n: number): number {
  return n == 1 ? BK_POANG : n == 2 || n == 4 ? BK_LAG : BK_POANG;
}

/** A new game for `ids` (in the order they came): teams alternate. */
export function bkNew(ids: number[], names: string[]): BkGame {
  const players: BkPlayer[] = [];
  for (let i = 0; i < ids.length && i < BK_PLAYERS; i++) {
    players.push(bkPlayer(ids[i], names[i], i % 2));
  }
  const g: BkGame = { mode: bkDefaultMode(players.length), level: 0, players, cur: 0, copy: -1, lead: 0, queue: [], team: [0, 0], turns: [0, 0], begun: false, over: false, winner: -1, why: '', shots: 0 };
  bkReset(g);
  return g;
}

/** Everybody back to the start of the chosen game. */
export function bkReset(g: BkGame) {
  for (const p of g.players) {
    p.pts = 0;
    p.shots = 0;
    p.made = 0;
    p.station = 0;
    p.letters = 0;
    p.out = false;
  }
  g.team = [0, 0];
  g.turns = [0, 0];
  g.copy = -1;
  g.lead = 0;
  g.queue = [];
  g.begun = false;
  g.over = false;
  g.winner = -1;
  g.why = '';
  g.shots = 0;
  g.cur = g.mode == BK_LAG ? bkTeamShooter(g, 0) : 0;
}

/** How many on each team. */
export function bkSides(g: BkGame): number[] {
  const n: number[] = [0, 0];
  for (const p of g.players) {
    n[p.side] = n[p.side] + 1;
  }
  return n;
}

/** Whether `mode` can be played by these players: HÄST and Lagmatch need two at least, Lagmatch someone on each team. */
export function bkModeOk(g: BkGame, mode: number): boolean {
  if (mode == BK_POANG || mode == BK_RUNT) {
    return true;
  }
  if (g.players.length < 2) {
    return false;
  }
  return mode == BK_HAST || mode == BK_LAG;
}

/** Makes the teams playable for a Lagmatch: nobody alone on one side with three on the other. */
function balance(g: BkGame) {
  const n = bkSides(g);
  if (n[0] == 0 || n[1] == 0) {
    for (let i = 0; i < g.players.length; i++) {
      g.players[i].side = i % 2;
    }
  }
}

/** Picks the game (before the first shot). Why not, or ''. */
export function bkSetMode(g: BkGame, mode: number): string {
  if (g.begun) {
    return 'spelet har redan börjat';
  }
  if (!(mode == BK_POANG || mode == BK_RUNT || mode == BK_HAST || mode == BK_LAG)) {
    return 'det finns inget sådant spel';
  }
  if (!bkModeOk(g, mode)) {
    return mode == BK_HAST ? 'HÄST spelas av två eller fler' : 'en lagmatch behöver två eller fler';
  }
  g.mode = mode;
  if (mode == BK_LAG) {
    balance(g);
  }
  bkReset(g);
  return '';
}

/** Moves player `id` to the other team (before the first shot; at most two a team). */
export function bkSwitch(g: BkGame, id: number): string {
  if (g.begun) {
    return 'spelet har redan börjat';
  }
  const i = bkIndex(g, id);
  if (i < 0) {
    return 'du är inte med';
  }
  const to = 1 - g.players[i].side;
  if (bkSides(g)[to] >= 2) {
    return 'det laget är fullt';
  }
  g.players[i].side = to;
  bkReset(g);
  return '';
}

export function bkIndex(g: BkGame, id: number): number {
  for (let i = 0; i < g.players.length; i++) {
    if (g.players[i].id == id) {
      return i;
    }
  }
  return -1;
}

/** Who shoots for team `side` now: its players take its shots in turn. */
export function bkTeamShooter(g: BkGame, side: number): number {
  const list: number[] = [];
  for (let i = 0; i < g.players.length; i++) {
    if (g.players[i].side == side) {
      list.push(i);
    }
  }
  if (list.length == 0) {
    return -1;
  }
  return list[g.turns[side] % list.length];
}

/** The place the shooter must shoot from: -1 when they pick. */
export function bkSpotNow(g: BkGame): number {
  if (g.over || g.cur < 0 || g.cur >= g.players.length) {
    return -1;
  }
  if (g.mode == BK_RUNT) {
    const st = g.players[g.cur].station;
    return bkRound(st < BK_ROUND_N ? st : BK_ROUND_N - 1);
  }
  if (g.mode == BK_HAST) {
    return g.copy;
  }
  return -1;
}

/** The shooter's id (-2: nobody). */
export function bkTurn(g: BkGame): number {
  return g.over || g.cur < 0 || g.cur >= g.players.length ? -2 : g.players[g.cur].id;
}

function alive(g: BkGame): number {
  let n = 0;
  for (const p of g.players) {
    if (!p.out) {
      n = n + 1;
    }
  }
  return n;
}

/** The next player still in after index `i` (round the table). */
function nextIn(g: BkGame, i: number): number {
  const n = g.players.length;
  for (let k = 1; k <= n; k++) {
    const j = (i + k) % n;
    if (!g.players[j].out) {
      return j;
    }
  }
  return -1;
}

function finish(g: BkGame, winner: number, why: string) {
  g.over = true;
  g.winner = winner;
  g.why = why;
}

/** Who has the most points (a player's id; -1 when shared). */
function best(g: BkGame): number {
  let top = -1, who = -1, shared = false;
  for (const p of g.players) {
    if (p.pts > top) {
      top = p.pts;
      who = p.id;
      shared = false;
    } else if (p.pts == top) {
      shared = true;
    }
  }
  return shared ? -1 : who;
}

/** A shot by the shooter from `spot`: `made` or not (`made` false and spot -1: the clock ran out).
 *  The game moves on to the next shooter, or ends. */
export function bkShot(g: BkGame, spot: number, made: boolean) {
  if (g.over || g.cur < 0) {
    return;
  }
  const p = g.players[g.cur];
  const pts = made && spot >= 0 ? bkSpot(spot).pts : 0;
  g.begun = true;
  g.shots = g.shots + 1;
  p.shots = p.shots + 1;
  if (made) {
    p.made = p.made + 1;
  }
  if (g.mode == BK_POANG) {
    p.pts = p.pts + pts;
    let left = false;
    for (const q of g.players) {
      if (q.shots < BK_SHOTS) {
        left = true;
      }
    }
    if (!left) {
      const w = best(g);
      finish(g, w, g.players.length == 1 ? `${p.pts} poäng på ${BK_SHOTS} skott` : w < 0 ? 'oavgjort' : 'flest poäng');
      return;
    }
    g.cur = (g.cur + 1) % g.players.length;
    return;
  }
  if (g.mode == BK_RUNT) {
    if (made) {
      p.station = p.station + 1;
      p.pts = p.station;
    }
    if (p.station >= BK_ROUND_N) {
      finish(g, p.id, g.players.length == 1 ? `runt på ${p.shots} skott` : `runt på ${p.shots} skott`);
      return;
    }
    if (g.shots >= BK_MOST_SHOTS) {
      finish(g, best(g), 'det tog för lång tid');
      return;
    }
    g.cur = (g.cur + 1) % g.players.length;
    return;
  }
  if (g.mode == BK_HAST) {
    if (g.copy < 0) {
      // the leader's shot: in, and the others must make it
      if (made) {
        g.copy = spot;
        g.queue = [];
        let j = nextIn(g, g.cur);
        while (j >= 0 && j != g.cur) {
          g.queue.push(j);
          j = nextIn(g, j);
        }
        if (g.queue.length > 0) {
          g.cur = g.queue[0];
          g.queue = g.queue.slice(1);
          return;
        }
        g.copy = -1;
      }
      g.lead = nextIn(g, g.lead);
      g.cur = g.lead;
    } else {
      if (!made) {
        p.letters = p.letters + 1;
        if (p.letters >= BK_LETTERS) {
          p.out = true;
        }
      }
      if (alive(g) <= 1) {
        const w = nextIn(g, g.cur);
        finish(g, w < 0 ? -1 : g.players[w].id, 'den sista kvar');
        return;
      }
      if (g.queue.length > 0) {
        g.cur = g.queue[0];
        g.queue = g.queue.slice(1);
        return;
      }
      g.copy = -1;
      g.lead = nextIn(g, g.lead);
      g.cur = g.lead;
    }
    if (g.shots >= BK_MOST_SHOTS) {
      let fewest = 99, who = -1, shared = false;
      for (const q of g.players) {
        if (q.letters < fewest) {
          fewest = q.letters;
          who = q.id;
          shared = false;
        } else if (q.letters == fewest) {
          shared = true;
        }
      }
      finish(g, shared ? -1 : who, 'det tog för lång tid');
    }
    return;
  }
  // Lagmatch
  g.team[p.side] = g.team[p.side] + pts;
  p.pts = p.pts + pts;
  g.turns[p.side] = g.turns[p.side] + 1;
  if (g.team[p.side] >= BK_TO) {
    finish(g, p.side, `${g.team[0]}–${g.team[1]}`);
    return;
  }
  if (g.shots >= BK_MOST_SHOTS) {
    finish(g, g.team[0] > g.team[1] ? 0 : g.team[1] > g.team[0] ? 1 : -1, `${g.team[0]}–${g.team[1]}`);
    return;
  }
  const other = 1 - p.side;
  g.cur = bkTeamShooter(g, bkSides(g)[other] > 0 ? other : p.side);
}

/** Player `id` leaves. A Lagmatch team with nobody left loses; HÄST with one left is won; nobody
 *  left (but the computer), it ends. */
export function bkRemove(g: BkGame, id: number, name: string) {
  const i = bkIndex(g, id);
  if (i < 0) {
    return;
  }
  const side = g.players[i].side;
  const shooter = g.cur;
  const rest: BkPlayer[] = [];
  for (const p of g.players) {
    if (p.id != id) {
      rest.push(p);
    }
  }
  g.players = rest;
  // indexes after i move down one
  const queue: number[] = [];
  for (const k of g.queue) {
    if (k != i) {
      queue.push(k > i ? k - 1 : k);
    }
  }
  g.queue = queue;
  g.lead = g.lead > i ? g.lead - 1 : g.lead;
  let humans = 0;
  for (const p of g.players) {
    if (p.id != BK_BOT) {
      humans = humans + 1;
    }
  }
  if (g.over) {
    return;
  }
  if (humans == 0) {
    finish(g, -1, `${name} gick`);
    return;
  }
  const n = g.players.length;
  if (g.mode == BK_LAG && bkSides(g)[side] == 0) {
    if (!g.begun) {
      // nobody has shot: play on as the ones who are left, the game they can
      g.mode = n >= 2 ? BK_LAG : BK_POANG;
      balance(g);
      bkReset(g);
      return;
    }
    finish(g, 1 - side, `${name} gick`);
    return;
  }
  if (g.mode == BK_HAST && (alive(g) <= 1 || n < 2)) {
    if (!g.begun || n < 2) {
      g.mode = BK_POANG;
      bkReset(g);
      return;
    }
    const w = nextIn(g, 0);
    finish(g, w < 0 ? -1 : g.players[w].id, `${name} gick`);
    return;
  }
  if (g.lead >= n) {
    g.lead = 0;
  }
  if (shooter == i) {
    if (g.mode == BK_LAG) {
      g.cur = bkTeamShooter(g, side);
    } else if (g.mode == BK_HAST && g.copy >= 0) {
      if (g.queue.length > 0) {
        g.cur = g.queue[0];
        g.queue = g.queue.slice(1);
      } else {
        g.copy = -1;
        g.cur = g.lead;
      }
    } else {
      g.cur = i % n;
    }
  } else {
    g.cur = shooter > i ? shooter - 1 : shooter;
  }
  if (g.mode == BK_POANG) {
    // a game of points that nobody has shots left in is over
    let left = false;
    for (const p of g.players) {
      if (p.shots < BK_SHOTS) {
        left = true;
      }
    }
    if (!left) {
      finish(g, best(g), 'flest poäng');
    }
  }
}

/** Player `id` joins before the first shot: on the team with fewer. */
export function bkJoin(g: BkGame, id: number, name: string) {
  const n = bkSides(g);
  g.players.push(bkPlayer(id, name, n[1] < n[0] ? 1 : n[1] > n[0] ? 0 : g.players.length % 2));
  if (!bkModeOk(g, g.mode)) {
    g.mode = BK_POANG;
  }
  bkReset(g);
}

// --- the computer ---

function hash(a: number, b: number): number {
  let h = (a % 1000003) * 7919 + (b % 1000003) * 104729 + 12345;
  h = h % 2147483647;
  h = (h * 48271) % 2147483647;
  h = (h * 48271) % 2147483647;
  return h;
}

/** -1..1, steady for a seed and a key. */
function spread(seed: number, k: number): number {
  return (hash(seed, k) % 2001) / 1000 - 1;
}

/** The place the computer shoots from (`forced` ≥ 0: there): near ones for the weaker, more threes for the stronger. */
export function bkBotSpot(level: number, forced: number, seed: number): number {
  if (forced >= 0) {
    return forced;
  }
  const three = level >= 3 ? hash(seed, 5) % 100 < (level == 4 ? 55 : 30) : false;
  const k = hash(seed, 7) % 5;
  return three ? 5 + k : k;
}

/** The computer's shot from `spot` (level 1..4: Nybörjare, Lätt, Medel, Svår): the right power
 *  and aim, give or take by its strength. */
export function bkBotCue(level: number, spot: number, seed: number, ideal: number): BkCue {
  const lv = level < 1 ? 1 : level > 4 ? 4 : level;
  const pe = lv == 1 ? 0.1 : lv == 2 ? 0.065 : lv == 3 ? 0.042 : 0.028;
  const ae = lv == 1 ? 0.09 : lv == 2 ? 0.06 : lv == 3 ? 0.04 : 0.02;
  let power = ideal + spread(seed, 11) * pe;
  power = power < 0.05 ? 0.05 : power > 1 ? 1 : power;
  return { spot, aim: spread(seed, 22) * ae, power };
}
