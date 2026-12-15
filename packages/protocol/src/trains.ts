// Train timetable for Älmhult station, served by the game server over HTTP (GET /trains) and
// turned into moving trains by every client the same way (deterministic: timetable + server
// clock), so all players see the same train at the same place without streaming positions.
//
// The Velt server compiles these types too.

/** HTTP path on the game server (same host and port as the WebSocket). */
export const TRAINS_PATH = '/trains';

/** Which procedural train model to draw. */
export type TrainKind = 'oresund' | 'sj' | 'pagatag' | 'krosatag' | 'regional' | 'freight';

/** One train calling at (or passing) Älmhult. Times are epoch milliseconds. */
export type TrainCall = {
  id: string;            // unique per run: ident + scheduled date + operational number
  ident: string;         // advertised train number, e.g. "1049"
  kind: TrainKind;
  product: string;       // shown to people: "Öresundståg", "SJ Snabbtåg", "Godståg" ...
  operator: string;
  from: string;          // origin station name
  to: string;            // destination station name
  dir: string;           // 'N' (towards Alvesta / Stockholm) or 'S' (towards Hässleholm / Malmö)
  track: string;         // track at Älmhult as announced ("1", "2", "3", ...); "" unknown
  arr?: number;          // advertised arrival
  arrEst?: number;       // estimated arrival (delays)
  arrAct?: number;       // actual arrival (once it happened)
  arrGps?: number;       // when it gets here by its GPS, to the second: moves the train, not the boards' times
  dep?: number;          // advertised departure
  depEst?: number;
  depAct?: number;
  came?: number;         // when it comes in in the game: settled by the server shortly before, and then never changed (trainCame.ts)
  go?: number;           // when it leaves in the game: settled by the server in good time, and then never changed (trainGo.ts)
  turns?: number;        // when the set that came in as this train is the one it goes back as: settled like `go` (trainTurn.ts)
  pass?: boolean;        // passes without stopping (then arr/dep hold the passing time)
  speed?: number;        // m/s a passing train runs at, by its GPS
  canceled?: boolean;
  cars?: number;         // vehicles / units if known
  order?: string;        // its cars from the front, as Trafikverket numbers them: "Lok-2-3-4" (composition.ts)
  info?: string;         // deviation text, e.g. "Inställt", "Spårändrat"
  lineArr?: number;      // its time at Älmhult (lineArrAt) as the line before Älmhult is planned: settled by the server (settleLine)
  lineDep?: number;      // the same for the line after Älmhult (lineDepAt)
  lineSpeed?: number;    // a passing train's speed (m/s) as the line is planned: settled with lineArr
};

const firstOf = (xs: (number | undefined)[]): number => {
  for (const x of xs) {
    if (x != null && x > 0) return x;
  }
  return 0;
};

/** The moment the line before Älmhult is planned from: a passing train's time there, else its
 *  arrival (0: it starts at Älmhult). The client's plan (trains/plan.ts) goes by the same. */
export function lineArrAt(c: TrainCall): number {
  if (c.pass ?? false) return firstOf([c.arrGps, c.arrAct, c.depAct, c.arrEst, c.depEst, c.arr, c.dep]);
  return arrives(c);
}
/** The moment the line after Älmhult is planned from: its departure (0: it ends at Älmhult). */
export function lineDepAt(c: TrainCall): number {
  if (c.pass ?? false) return lineArrAt(c);
  return leaves(c);
}

/** When a train leaves Älmhult in the game: as the server settled it, else by its times (0: it ends there). */
export function leaves(c: TrainCall): number {
  return firstOf([c.go, c.depAct, c.depEst, c.dep]);
}

/** Does it run? A cancelled train doesn't, unless it was already leaving (`go`, trainGo.ts). */
export function runs(c: TrainCall): boolean {
  return !(c.canceled ?? false) || (c.go ?? 0) > 0;
}

/** The line's own times are settled this long before the train is at Älmhult: before it can be
 *  seen on the line (the kommun's border, 28 km out, is some 13 minutes away for a train that stops in Diö). */
export const LINE_SETTLE = 14 * 60000;

/** A departure with no actual time yet settles this long after its estimate (a train needs longer to Diö). */
export const LINE_DEP_WAIT = 3 * 60000;

/** What the server has settled for a run: 0 not yet. */
export type LineKept = { arr: number; dep: number; speed: number; seen: number };

/**
 * Gives each call the times its run on the line is planned from (lineArr, lineDep, and a passing
 * train's lineSpeed): what they are until LINE_SETTLE before it is at Älmhult (lineArr, lineSpeed) or
 * until it has left (lineDep: its actual departure, or LINE_DEP_WAIT after the estimate), and from
 * then on what they were then, whatever Älmhult's times do after; so a train in a town of the line never
 * jumps, and every client (one that joins later too) has the same. `kept` holds them between calls.
 */
export function settleLine(calls: TrainCall[], kept: Map<string, LineKept>, now: number): void {
  for (const c of calls) {
    const a = lineArrAt(c), d = lineDepAt(c);
    let k = kept.get(c.id);
    if (k == null) {
      k = { arr: 0, dep: 0, speed: 0, seen: now };
      kept.set(c.id, k);
    }
    k.seen = now;
    const pass = c.pass ?? false;
    if (k.arr == 0 && a > 0 && now >= a - LINE_SETTLE) {
      k.arr = a;
      k.speed = c.speed ?? 0;
      if (pass) k.dep = a;
    }
    // a departure settles once it has happened: `go`, else its actual time, or a while after the estimate
    const gone = c.go != null ? now >= d : c.depAct != null || now >= d + LINE_DEP_WAIT;
    if (k.dep == 0 && d > 0 && gone) k.dep = d;
    const la = k.arr > 0 ? k.arr : a, ld = k.dep > 0 ? k.dep : d, sp = k.arr > 0 ? k.speed : c.speed ?? 0;
    if (la > 0) c.lineArr = la;
    if (ld > 0) c.lineDep = ld;
    if (pass && sp > 0) c.lineSpeed = sp;
  }
  const old: string[] = [];
  for (const [id, k] of kept) {
    if (now - k.seen > 3600000) old.push(id);
  }
  for (const id of old) kept.delete(id);
}

/** When a train gets here: as the server settled it, else by its GPS, unless it was then reported at another time. 0: it starts here. */
export function arrives(c: TrainCall): number {
  if (c.came != null) return c.came;
  const gps = c.arrGps ?? 0;
  const act = c.arrAct ?? 0;
  if (gps > 0 && (act === 0 || Math.abs(gps - act) < 120000)) {
    return gps;
  }
  return c.arrAct ?? c.arrEst ?? c.arr ?? 0;
}

/** A train near Älmhult as its GPS last saw it. */
export type TrainNear = {
  ident: string;
  product: string;       // "" unknown
  at: number;            // when it was seen there (epoch ms)
  s: number;             // metres from the station along the main line, north positive
  v: number;             // m/s, below 0 unknown
  dir: number;           // 1 northbound, -1 southbound, 0 not known
};

/** A player's `anim` while riding a train between the towns (apps/client/src/trains/riding.ts): the
 *  server's traffic never stops for them; others don't draw them or bump into them. */
export const RIDE_ANIM = 'train';

/** The other stations on the line through the region where trains call, and how far each is from
 *  Älmhult's along the line (m, north positive; the line's graph, town/line.gen.json). Liatorp has
 *  none: no train stops there. Southwards there is none: the next one, Killeberg, lies outside Älmhults kommun, where
 *  the game's world ends (town/kommun.gen.json). */
export const LINE_STATIONS: { name: string; s: number }[] = [
  { name: 'Diö', s: 10300 },
];

/** The trains calling at one of the other stations: `trains` as Älmhult's are, at that station. */
export type StationBoard = { station: string; trains: TrainCall[] };

/** A freight train running past Älmhult. Their times are made up (freight.ts): there are none in the open data. */
export type FreightRun = {
  id: string;
  dir: string;       // 'N' or 'S'
  at: number;        // when its front passes the station (epoch ms)
  load: string;      // 'coil', 'box' or 'timber': its wagons
  wagons: number;
  off?: number;      // gone from here on (epoch ms): it gave way to a real train, where nobody sees it (yieldFreight)
  on?: number;       // not there before this (epoch ms)
  branch?: boolean;  // to or from Olofström, on the branch (branchFreight.ts)
};

/** The `track` of a train that runs on the branch to Olofström. */
export const BRANCH = 'branch';

export type TrainBoard = {
  source: string;        // 'live' (Trafikverket), 'sample' (made-up pattern, no API key) or 'loading' (the server has just started: no trains yet)
  station: string;       // "Älmhult"
  now: number;           // server clock when sent (epoch ms): clients sync to it
  updated: number;       // when the timetable was last fetched / made
  note: string;          // human-readable status ("Trafikverket open API", "sample: set TRAFIKVERKET_API_KEY", errors)
  trains: TrainCall[];
  near?: TrainNear[];    // where the trains within 20 km are (read only while somebody plays)
  others?: StationBoard[]; // the other stations on the line (LINE_STATIONS); a page from before them reads none
  freight?: FreightRun[];  // the freight trains, made up: drawn, and in no list of trains
  branch?: FreightRun[];   // those of the branch to Olofström: a list of their own, as a page from before them would draw them on the main line
};
