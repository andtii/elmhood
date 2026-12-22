// Games on a court (AGENTS.md section 45): innebandy, football, ice hockey and badminton. A court is a board with
// a `court` (games.json): where its playing area lies, which way, how big and whether it is
// indoors, so one game can be put on any hall floor or outdoor pitch in town.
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

/** A court's size (m) is between these: a full ice rink (60 × 30) fits. */
export const COURT_LEN_MIN = 8, COURT_LEN_MAX = 61, COURT_WID_MIN = 4, COURT_WID_MAX = 30;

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
