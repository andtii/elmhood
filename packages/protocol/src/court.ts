// Games on a court (AGENTS.md section 45): innebandy, football, ice hockey and badminton. A court is a board with
// a `court` (games.json): where its playing area lies, which way, how big and whether it is
// indoors, so one game can be put on any hall floor or outdoor pitch in town.
//
// One page runs the match (the game's `host`). The other player's page sends what
// it holds (`pad`), the host's page sends what the court shows (`frame`), and the server only
// keeps who plays and passes those on to the other player of the same game; it never runs a match.
// When the host leaves or goes quiet (COURT_QUIET_MS), the next player is the host and goes on from
// the last frame it had; the computer plays for whoever is away. The host says how it ended (`end`).
// As the arcade's machines (arcade.ts).
//
// Written as plain TypeScript that the Velt server compiles too (like games.ts).

/** Where a court's playing area lies: its middle (x, z, world metres), which way its length runs
 *  (`yaw`: the court's +x is the world's (cos yaw, -sin yaw) on x, z, as three.js turns a thing by
 *  `rotation.y`), its length and width inside the boards (m), and whether it is in a hall. */
export type Court = { x: number; z: number; yaw: number; len: number; wid: number; indoor?: boolean; camera?: CourtCamera; y?: number; gates?: CourtGate[] };

/** A gate in the boards' straight side `side` (−1: the court's −y side, 1: +y), `w` metres wide with
 *  its middle at `x` along the court: where a players' bench opens onto it. Drawn open; a match
 *  plays as if it were shut. */
export type CourtGate = { x: number; w: number; side: number };

// `y`: the court's floor (world metres above sea level) when it lies on a hall's floor; left out,
// it lies a little above the highest ground under it.

/** Where the match's camera may stand in a hall: at most `up` metres above the floor (under the
 *  roof's beams) and at most `back` metres out from the court's middle across it (inside the wall). */
export type CourtCamera = { up: number; back: number };

/** Most players on one court game (people; the computer plays the rest). */
export const COURT_PLAYERS = 2;
/** A message's `data` at most (characters): a frame of six players and a ball fits easily. */
export const COURT_DATA_MAX = 1500;
/** Messages a second per player (a burst of this many, then this many a second). */
export const COURT_RATE = 40;
/** A match whose host sends no frame for this long (ms) ends: the page went away. */
export const COURT_IDLE_MS = 30000;
/** A match ends after this long (ms) whatever its pages say: 5 minutes, sudden death and pauses fit. */
export const COURT_LONGEST_MS = 900000;
/** A host that sends no frame for this long (ms) while another player's pad comes is away (its tab
 *  is hidden, its phone asleep, its line gone): the other one's page runs the match from there. */
export const COURT_QUIET_MS = 2000;
/** A player whose pad hasn't come for this long (ms) is away: a page sends it twice a second at least. */
export const COURT_PAD_MS = 1200;
/** A court's size (m) is between these: a full ice rink (60 × 30) fits. */
export const COURT_LEN_MIN = 8, COURT_LEN_MAX = 61, COURT_WID_MIN = 4, COURT_WID_MAX = 30;

/** pad: what the other player holds (to the host); frame: what the court shows (from the host, to
 *  the others); end: the host's word that the match is over, `a` and `b` the two sides' scores. */
export type CourtAction = 'pad' | 'frame' | 'end';

/** Client -> server. */
export type CourtMsg = { type: 'court'; action: CourtAction; data?: string; a?: number; b?: number };
/** Server -> client: a pad or a frame from player `from` of your game `game`. */
export type CourtOutMsg = { type: 'court'; game: number; from: number; action: CourtAction; data: string };

/** A court read from a board, or why it is refused. */
export function courtProblem(c: Court): string {
  if (!(c.x == c.x && c.x > -1e6 && c.x < 1e6 && c.z == c.z && c.z > -1e6 && c.z < 1e6 && c.yaw == c.yaw && c.yaw > -10 && c.yaw < 10)) {
    return 'court: x, z, yaw: numbers';
  }
  if (!(c.len >= COURT_LEN_MIN && c.len <= COURT_LEN_MAX && c.wid >= COURT_WID_MIN && c.wid <= COURT_WID_MAX && c.len >= c.wid)) {
    return `court: len ${COURT_LEN_MIN}..${COURT_LEN_MAX}, wid ${COURT_WID_MIN}..${COURT_WID_MAX}, len >= wid`;
  }
  if (c.y != null && !(c.y == c.y && c.y > -100 && c.y < 2000)) {
    return 'court: y: a height';
  }
  const gates = c.gates;
  if (gates != null) {
    if (gates.length > 8) {
      return 'court: gates: at most 8';
    }
    for (const g of gates) {
      if (!(g.x == g.x && g.x > -c.len / 2 && g.x < c.len / 2 && g.w >= 0.5 && g.w <= 4 && (g.side == 1 || g.side == -1))) {
        return 'court: gates: x inside the court, w 0.5..4, side 1 or -1';
      }
    }
  }
  const cam = c.camera;
  if (cam != null && !(cam.up >= 2 && cam.up <= 40 && cam.back >= c.wid / 2 && cam.back <= 80)) {
    return 'court: camera up 2..40, back from wid/2 to 80';
  }
  return '';
}
