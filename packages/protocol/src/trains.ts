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
  id: string;            // unique per run: ident + scheduled date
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
  pass?: boolean;        // passes without stopping (then arr/dep hold the passing time)
  speed?: number;        // m/s a passing train runs at, by its GPS
  canceled?: boolean;
  cars?: number;         // vehicles / units if known
  info?: string;         // deviation text, e.g. "Inställt", "Spårändrat"
};

/** When a train really gets here: by its GPS, unless it was then reported at another time. 0: it starts here. */
export function arrives(c: TrainCall): number {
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

/** The other stations on the line through the region where trains call, and how far each is from
 *  Älmhult's along the line (m, north positive; the line's graph, town/line.gen.json). Liatorp has
 *  none: no train stops there. */
export const LINE_STATIONS: { name: string; s: number }[] = [
  { name: 'Diö', s: 10300 },
  { name: 'Killeberg', s: -8800 },
  { name: 'Osby', s: -21200 },
];

/** The trains calling at one of the other stations: `trains` as Älmhult's are, at that station. */
export type StationBoard = { station: string; trains: TrainCall[] };

export type TrainBoard = {
  source: string;        // 'live' (Trafikverket) or 'sample' (made-up pattern, no API key)
  station: string;       // "Älmhult"
  now: number;           // server clock when sent (epoch ms): clients sync to it
  updated: number;       // when the timetable was last fetched / made
  note: string;          // human-readable status ("Trafikverket open API", "sample: set TRAFIKVERKET_API_KEY", errors)
  trains: TrainCall[];
  near?: TrainNear[];    // where the trains within 20 km are (read only while somebody plays)
  others?: StationBoard[]; // the other stations on the line (LINE_STATIONS); a page from before them reads none
};
