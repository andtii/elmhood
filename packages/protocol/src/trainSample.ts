// A made-up but plausible Älmhult timetable, used when there is no Trafikverket API key (and by
// the client when the server cannot be reached). Deterministic: the same `now` gives the same
// trains on the server and every client. NOT real data: the HUD labels it "sample".
//
// Pattern (Swedish local time, CET; tracks: 1 = east main by the station building, 2 = west main
// at the island platform, 3 = the loop on the island platform's far side):
//   Öresundståg   hourly each way, northbound :13/:15 track 2, southbound :44/:46 track 1
//   SJ Snabbtåg   every 2 h each way, stopping; one extra non-stopping X2000 every 4 h
//   Pågatåg       every 2 h from Hässleholm, terminates on track 3 and turns back south
//   freight       every 90 min, alternating direction, passing at line speed
// Written as plain TypeScript that the Velt server compiles too (server/src/trains.velt).
import { LINE_STATIONS, type StationBoard, type TrainCall, type TrainKind } from './trains.ts';

const MIN = 60000;
const HOUR = 3600000;

function call(ident: string, day: number, kind: TrainKind, product: string, operator: string, from: string, to: string, dir: string, track: string): TrainCall {
  return { id: `${ident}:${day}`, ident, kind, product, operator, from, to, dir, track };
}

/** The sample trains calling at or passing Älmhult from about an hour before `now` to three hours after. */
export function sampleTrains(now: number): TrainCall[] {
  const out: TrainCall[] = [];
  const h0 = Math.floor(now / HOUR);
  for (let h = h0 - 1; h <= h0 + 3; h++) {
    const t = h * HOUR;
    const lh = (h + 1) % 24;                 // CET hour of day
    const day = Math.floor((h + 1) / 24);
    if (lh >= 5 && lh <= 22) {
      const n = call(`${1040 + lh * 2}`, day, 'oresund', 'Öresundståg', 'Transdev', lh % 2 == 0 ? 'Köpenhamn H' : 'Malmö C', lh % 2 == 0 ? 'Kalmar C' : 'Växjö', 'N', '2');
      n.arr = t + 13 * MIN; n.dep = t + 15 * MIN;
      if (lh % 5 == 2) { n.arrEst = t + 17 * MIN; n.depEst = t + 19 * MIN; }
      n.cars = lh % 3 == 0 ? 6 : 3;
      out.push(n);
      const s = call(`${1041 + lh * 2}`, day, 'oresund', 'Öresundståg', 'Transdev', lh % 2 == 0 ? 'Växjö' : 'Kalmar C', lh % 2 == 0 ? 'Köpenhamn H' : 'Malmö C', 'S', '1');
      s.arr = t + 44 * MIN; s.dep = t + 46 * MIN;
      s.cars = lh % 3 == 1 ? 6 : 3;
      out.push(s);
    }
    if (lh >= 6 && lh <= 20 && lh % 2 == 0) {
      const n = call(`${500 + lh * 2}`, day, 'sj', 'SJ Snabbtåg', 'SJ', 'Malmö C', 'Stockholm C', 'N', '2');
      n.arr = t + 28 * MIN; n.dep = t + 30 * MIN;
      out.push(n);
      const p = call(`${1700 + lh}`, day, 'pagatag', 'Pågatåg', 'Skånetrafiken', 'Hässleholm C', 'Älmhult', 'N', '3');
      p.arr = t + 36 * MIN;
      out.push(p);
      const q = call(`${1701 + lh}`, day, 'pagatag', 'Pågatåg', 'Skånetrafiken', 'Älmhult', 'Helsingborg C', 'S', '3');
      q.dep = t + HOUR + 22 * MIN;
      out.push(q);
    }
    if (lh >= 7 && lh <= 21 && lh % 2 == 1) {
      const s = call(`${501 + lh * 2}`, day, 'sj', 'SJ Snabbtåg', 'SJ', 'Stockholm C', 'Malmö C', 'S', '1');
      s.arr = t + 51 * MIN; s.dep = t + 53 * MIN;
      out.push(s);
    }
    if (lh >= 6 && lh <= 21 && lh % 2 == 1) {
      // Krösatåg Hässleholm - Växjö: stops at every station of the line (Diö, Killeberg, Osby too)
      const kn = call(`${8900 + lh * 2}`, day, 'krosatag', 'Krösatåg', 'SJ Krösa', 'Hässleholm C', 'Växjö', 'N', '2');
      kn.arr = t + 5 * MIN; kn.dep = t + 6 * MIN;
      out.push(kn);
      const ks = call(`${8901 + lh * 2}`, day, 'krosatag', 'Krösatåg', 'SJ Krösa', 'Växjö', 'Hässleholm C', 'S', '1');
      ks.arr = t + 38 * MIN; ks.dep = t + 39 * MIN;
      out.push(ks);
    }
    if (lh % 4 == 1 && lh >= 6) {
      const x = call(`${600 + lh}`, day, 'sj', 'SJ Snabbtåg', 'SJ', 'Stockholm C', 'Köpenhamn H', 'S', '');
      x.arr = t + 7 * MIN; x.dep = t + 7 * MIN; x.pass = true;
      out.push(x);
    }
  }
  const ops = ['Green Cargo', 'Hector Rail', 'CargoNet', 'TX Logistik'];
  const k0 = Math.floor(now / (90 * MIN));
  for (let k = k0 - 1; k <= k0 + 2; k++) {
    const north = k % 2 == 0;
    const f = call(`4${(k % 900) + 100}`, Math.floor(k / 16), 'freight', 'Godståg', ops[k % 4], north ? 'Malmö Godsbangård' : 'Hallsberg', north ? 'Hallsberg' : 'Malmö Godsbangård', north ? 'N' : 'S', '');
    f.arr = k * 90 * MIN + 23 * MIN; f.dep = k * 90 * MIN + 23 * MIN; f.pass = true;
    f.cars = 14 + (k % 9);
    out.push(f);
  }
  out.sort((a, b) => (a.dep ?? a.arr ?? 0) - (b.dep ?? b.arr ?? 0));
  return out;
}

/** Which made-up trains stop at the other stations of the line: the local ones everywhere, the
 *  Öresundståg at Osby, the rest pass. */
function stopsAt(kind: TrainKind, station: string): boolean {
  if (kind == 'krosatag' || kind == 'pagatag' || kind == 'regional') return true;
  return kind == 'oresund' && station == 'Osby';
}

/** The sample's trains at the other stations of the line (LINE_STATIONS), from their times at
 *  Älmhult: a train is at a station as long before or after Älmhult as the way there takes at
 *  30 m/s, and stands a minute; only where it runs (one that starts or ends at Älmhult runs on one
 *  side of it). */
export function sampleOthers(trains: TrainCall[]): StationBoard[] {
  const V = 30;
  const out: StationBoard[] = [];
  for (const st of LINE_STATIONS) {
    const list: TrainCall[] = [];
    for (const c of trains) {
      if (c.pass || c.canceled || !stopsAt(c.kind, st.name)) continue;
      const north = c.dir == 'N';
      // before Älmhult it comes from the south going north (from the north going south)
      const before = north ? st.s < 0 : st.s > 0;
      const at = before ? c.arr : c.dep;
      if (at == null) continue;
      const way = Math.round((Math.abs(st.s) / V) * 1000);
      const t = before ? at - way - MIN : at + way;
      const late = before ? (c.arrEst ?? c.arr ?? 0) - (c.arr ?? 0) : (c.depEst ?? c.dep ?? 0) - (c.dep ?? 0);
      const s: TrainCall = { id: c.id, ident: c.ident, kind: c.kind, product: c.product, operator: c.operator, from: c.from, to: c.to, dir: c.dir, track: north ? '2' : '1', arr: t, dep: t + MIN };
      if (late > 0) { s.arrEst = t + late; s.depEst = t + MIN + late; }
      if (c.cars != null) s.cars = c.cars;
      list.push(s);
    }
    list.sort((a, b) => (a.dep ?? 0) - (b.dep ?? 0));
    out.push({ station: st.name, trains: list });
  }
  return out;
}
