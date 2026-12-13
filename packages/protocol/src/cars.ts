// Cars on the wire (docs/design/traffic.md "Wire"). The server simulates traffic and tells each
// client the motion segment of every car near it when the segment changes or the car comes into
// its area. Written as plain TypeScript the Velt server compiles too.
//
// A message carries the segments as one flat list of numbers, SEG_FIELDS per car, so a later
// binary encoding can quantise each field without changing the game code:
//
//   field  unit          range                         binary later
//   id     -             1 .. 2^24-1                   u24
//   dt     ms            segment start - message `t`   i32
//   lane   path index    0 .. 2^20                     u20 (lane graph, packages/traffic)
//   step   -             paths driven since it appeared u16
//   s      m             along the path, mm            u24 (mm)
//   v, vt  m/s           0 .. 40, mm/s                 u16 (cm/s)
//   a      m/s²          -8 .. 2, mm/s²                i16 (cm/s²)
//   kind   model*16+colour                             u8

/** One car's motion from time `t` (docs/design/traffic.md "Motion segments"). */
export type CarSeg = {
  id: number; t: number; lane: number; step: number;
  s: number; v: number; a: number; vt: number; kind: number;
};

/** Server -> client: changed or new segments, and cars to forget (left the area or gone). `area`:
 *  the town whose road graph the lanes are in (town/areas/<key>/roads.gen.json), left out for
 *  Älmhult's own (town/roads.gen.json). Each town's cars have ids of their own. */
export type CarsMsg = { type: 'cars'; t: number; c: number[]; gone: number[]; area?: string };

export const SEG_FIELDS = 9;

export function encodeCars(t: number, list: CarSeg[], gone: number[], area: string = ''): CarsMsg {
  const c: number[] = [];
  for (const s of list) c.push(s.id, s.t - t, s.lane, s.step, s.s, s.v, s.a, s.vt, s.kind);
  const m: CarsMsg = { type: 'cars', t, c, gone };
  if (area != '') m.area = area;
  return m;
}

/** A town's road graph as `welcome` names it: its key and its lane graph's hash. */
export type AreaRoads = { key: string; roads: number };

/** The segments in a message, or [] when it is malformed. */
export function decodeCars(m: CarsMsg): CarSeg[] {
  const out: CarSeg[] = [];
  if (!Array.isArray(m.c) || m.c.length % SEG_FIELDS != 0) return out;
  for (let i = 0; i < m.c.length; i += SEG_FIELDS) {
    const c = m.c;
    out.push({ id: c[i], t: m.t + c[i + 1], lane: c[i + 2], step: c[i + 3], s: c[i + 4], v: c[i + 5], a: c[i + 6], vt: c[i + 7], kind: c[i + 8] });
  }
  return out;
}
