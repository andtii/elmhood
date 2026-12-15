// The kommun's hiking trails and running tracks for the town map (pure, tested in trails.test.ts).
// Two open sources: OpenStreetMap's route relations (ODbL) and Naturvårdsverket's trail register
// (Leder och friluftsanordningar, CC0). A trail in both is kept once, from OpenStreetMap.
import type { XZ } from './osm.ts';

export type Trail = {
  id: string;            // 'osm-r<relation>', 'osm-w<way>' or 'nv-<Led_ID>'
  name: string;
  kind: 'led' | 'spår';  // a hiking trail, or a running / lit track
  colour: string;        // the trail's marking, as drawn
  len: number;           // metres, to 10 m
  src: 'osm' | 'nv';
  lines: number[][];     // each line x0, z0, x1, z1 … in whole world metres
};

export type TrailsFile = { note: string; sources: string[]; trails: Trail[] };

// ------------------------------------------------------------------ colours
const MARKING: Record<string, string> = {
  blå: '#2f6fd6', blue: '#2f6fd6', ljusblå: '#5aa9e6', 'light-blue': '#5aa9e6', lightblue: '#5aa9e6',
  gul: '#d9a400', yellow: '#d9a400', orange: '#ef7d1a', röd: '#d23b3b', red: '#d23b3b',
  grön: '#2f9a50', green: '#2f9a50', vit: '#6e6e78', white: '#6e6e78', grå: '#8a8a94', gray: '#8a8a94', grey: '#8a8a94',
  svart: '#2c2c34', black: '#2c2c34', lila: '#8a3fb0', purple: '#8a3fb0', rosa: '#e05a9a', pink: '#e05a9a',
};
/** A trail with no marking we know. */
export const NO_MARK = '#b0368a';
export const colourOf = (mark: string | undefined) => {
  const m = (mark ?? '').trim().toLowerCase();
  if (/^#[0-9a-f]{6}$/.test(m)) return m;
  return MARKING[m] ?? NO_MARK;
};

// ------------------------------------------------------------------ geometry
const segDist = (p: XZ, a: XZ, b: XZ) => {
  const dx = b[0] - a[0], dz = b[1] - a[1], l = dx * dx + dz * dz;
  const t = l ? Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / l)) : 0;
  return Math.hypot(p[0] - a[0] - t * dx, p[1] - a[1] - t * dz);
};

/** Douglas–Peucker: the line with every point closer than `tol` metres to its neighbours' chord left out. */
export function simplify(pts: XZ[], tol: number): XZ[] {
  if (pts.length < 3) return pts.slice();
  const keep = new Uint8Array(pts.length);
  keep[0] = keep[pts.length - 1] = 1;
  const stack: [number, number][] = [[0, pts.length - 1]];
  while (stack.length) {
    const [i, j] = stack.pop()!;
    let far = -1, d = tol;
    for (let k = i + 1; k < j; k++) {
      const e = segDist(pts[k]!, pts[i]!, pts[j]!);
      if (e > d) { d = e; far = k; }
    }
    if (far >= 0) { keep[far] = 1; stack.push([i, far], [far, j]); }
  }
  return pts.filter((_, k) => keep[k]);
}

const lineLength = (pts: XZ[]) => pts.reduce((s, p, i) => (i ? s + Math.hypot(p[0] - pts[i - 1]![0], p[1] - pts[i - 1]![1]) : 0), 0);

/** Lines in whole metres, simplified, with no line shorter than two points. */
function pack(lines: XZ[][]): number[][] {
  const out: number[][] = [];
  for (const l of lines) {
    const s = simplify(l, 2);
    const flat: number[] = [];
    for (const [x, z] of s) {
      const rx = Math.round(x), rz = Math.round(z);
      if (flat.length && flat[flat.length - 2] === rx && flat[flat.length - 1] === rz) continue;
      flat.push(rx, rz);
    }
    if (flat.length >= 4) out.push(flat);
  }
  return out;
}

const trailOf = (t: Omit<Trail, 'len' | 'lines'>, lines: XZ[][]): Trail | null => {
  const packed = pack(lines);
  if (!packed.length) return null;
  return { ...t, len: Math.round(lines.reduce((s, l) => s + lineLength(l), 0) / 10) * 10, lines: packed };
};

/** The marking a name says ("Höö Nature Reserve Blue"), if any. */
export const colourWord = (name: string) => name.match(/\b(blue|yellow|orange|red|green|white|light-blue|blå|gul|röd|grön|vit|ljusblå)\b/i)?.[1];

const isTrack = (name: string) => /spår|elljus|motion|löpar/i.test(name);

// ------------------------------------------------------------------ OpenStreetMap
type OsmMember = { type: string; ref: number; role: string; geometry?: ({ lat: number; lon: number } | null)[] };
type OsmEl = { type: string; id: number; tags?: Record<string, string>; members?: OsmMember[]; geometry?: { lat: number; lon: number }[] };

/** OpenStreetMap's routes and paths with their lines (fetch-trails.ts) → trails: every route relation, and named tracks that are single ways. */
export function fromOsm(raw: { elements: OsmEl[] }, toWorld: (lon: number, lat: number) => XZ): Trail[] {
  const out: Trail[] = [];
  const line = (g: ({ lat: number; lon: number } | null)[]) => g.filter((p): p is { lat: number; lon: number } => !!p).map((p) => toWorld(p.lon, p.lat));
  for (const e of raw.elements) {
    const tags = e.tags ?? {};
    const name = (tags.name ?? '').trim();
    if (!name) continue;
    if (e.type === 'way' && !/(spår|spåret|rundan|slingan)$/i.test(name)) continue;   // a path fetched for lit.ts
    let lines: XZ[][] = [];
    if (e.type === 'relation') {
      const seen = new Set<number>();
      for (const m of e.members ?? []) {
        if (m.type !== 'way' || !m.geometry || seen.has(m.ref)) continue;
        seen.add(m.ref);
        lines.push(line(m.geometry));
      }
    } else if (e.type === 'way' && e.geometry) lines = [line(e.geometry)];
    lines = lines.filter((l) => l.length >= 2);
    const kind = tags.route === 'running' || tags.route === 'fitness_trail' || tags['piste:type'] || isTrack(name) ? 'spår' : 'led';
    const t = trailOf({ id: `osm-${e.type[0]}${e.id}`, name: tidyOsmName(name), kind, colour: colourOf(tags.colour ?? tags['osmc:symbol']?.split(':')[0] ?? colourWord(name)), src: 'osm' }, lines);
    if (t) out.push(t);
  }
  return out;
}

/** OpenStreetMap's English route names in the town's Swedish: "Höö Nature Reserve Blue" → "Höö naturreservat, blå". */
export function tidyOsmName(name: string): string {
  const sv: Record<string, string> = { blue: 'blå', yellow: 'gul', orange: 'orange', red: 'röd', green: 'grön', white: 'vit', 'light-blue': 'ljusblå' };
  let n = name.replace(/\s+Nature Reserve\s+/i, ' naturreservat ').replace(/\s+Trail\s*-\s*/i, ' ').replace(/\s+-\s+/g, ' – ');
  n = n.replace(/\b(main route|supplementing route)\b/gi, (m) => (/main/i.test(m) ? 'huvudled' : 'kompletterande led'));
  n = n.replace(/\b(Light-blue|Blue|Yellow|Orange|Red|Green|White)\b/g, (c) => sv[c.toLowerCase()] ?? c);
  n = n.replace(/([^,]) (blå|gul|orange|röd|grön|vit)$/i, (_, c: string, m: string) => `${c}, ${m.toLowerCase()}`);
  return n.replace(/\s+/g, ' ').trim();
}

// ------------------------------------------------------------------ Naturvårdsverket
export type NvLed = { ledId: string; name: string; marking: string; type: string; area: string; kommun: string; lines: XZ[][] };

/** The WFS answer (GML 3.2, EPSG:3006, posList "north east …") → one entry per feature. */
export function parseNv(gml: string, sweToWorld: (e: number, n: number) => XZ): NvLed[] {
  const out: NvLed[] = [];
  const field = (f: string, k: string) => {
    const m = f.match(new RegExp(`<Leder_friluftsliv_WFS:${k}>([^<]*)<`));
    return m ? decode(m[1]!).trim() : '';
  };
  for (const f of gml.match(/<Leder_friluftsliv_WFS:LED [\s\S]*?<\/Leder_friluftsliv_WFS:LED>/g) ?? []) {
    const lines: XZ[][] = [];
    for (const m of f.matchAll(/<gml:posList[^>]*>([^<]*)<\/gml:posList>/g)) {
      const v = m[1]!.trim().split(/\s+/).map(Number), l: XZ[] = [];
      for (let i = 0; i + 1 < v.length; i += 2) l.push(sweToWorld(v[i + 1]!, v[i]!));
      if (l.length >= 2) lines.push(l);
    }
    out.push({ ledId: field(f, 'Led_ID'), name: field(f, 'Lednamn'), marking: field(f, 'Ledmarkering'), type: field(f, 'Typ_av_led'), area: field(f, 'Skyddat_område'), kommun: field(f, 'Kommun'), lines });
  }
  return out;
}
const decode = (s: string) => s.replace(/&gt;/g, '>').replace(/&lt;/g, '<').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&amp;/g, '&');

/** "Centrala Möckeln (SE0320014), Taxås (2002360)" → "Taxås": the nature reserve, not the Natura 2000 site. */
export function reserveOf(area: string): string {
  const parts = area.split(/,\s*(?=[^,]*\()/).map((p) => p.trim()).filter(Boolean);
  const named = parts.map((p) => ({ name: p.replace(/\s*\([^)]*\)\s*$/, '').trim(), id: p.match(/\(([^)]*)\)\s*$/)?.[1] ?? '' }));
  return (named.find((p) => p.id && !p.id.startsWith('SE')) ?? named[0])?.name ?? '';
}

/** A name a person would say: the register's own when it is one, else the reserve and the marking. */
export function nvName(l: Pick<NvLed, 'name' | 'marking' | 'area'>): string {
  const own = l.name.replace(/\s*\((Längd:\s*)?[\d,.\s]+(k?m|kilometer|meter)\)\s*$/i, '').trim();
  const mark = (l.marking || colourWord(l.name) || '').toLowerCase();
  const generic = /^(vandringsled|genväg|naturstig|led|stig|slinga)(\s+(blå|gul|orange|röd|grön|vit))?$/i.test(own) || !own;
  const where = reserveOf(l.area);
  if (!generic) return own;
  const what = /^genväg/i.test(own) ? 'genväg' : 'led';
  return where ? `${where}, ${mark ? `${mark} ${what}` : what}` : own || 'Vandringsled';
}

/** The register's features of one kommun, one trail per Led_ID. */
export function fromNv(leds: NvLed[], kommun: string): Trail[] {
  const by = new Map<string, NvLed[]>();
  for (const l of leds) {
    if (!l.kommun.split(/,\s*/).includes(kommun) || !l.ledId) continue;
    by.set(l.ledId, [...(by.get(l.ledId) ?? []), l]);
  }
  const out: Trail[] = [];
  for (const [id, ls] of by) {
    const first = ls[0]!;
    // the same line may come twice (one per protected area it crosses)
    const seen = new Set<string>(), lines: XZ[][] = [];
    for (const l of ls) for (const line of l.lines) {
      const key = line.map(([x, z]) => `${Math.round(x)},${Math.round(z)}`).join(' ');
      if (!seen.has(key)) { seen.add(key); lines.push(line); }
    }
    const name = nvName(first);
    const t = trailOf({ id: `nv-${id}`, name, kind: isTrack(name) || /motion|elljus/i.test(first.type) ? 'spår' : 'led', colour: colourOf(first.marking || colourWord(first.name)), src: 'nv' }, lines);
    if (t) out.push(t);
  }
  return out;
}

// ------------------------------------------------------------------ both
const unpack = (flat: number[]): XZ[] => { const o: XZ[] = []; for (let i = 0; i + 1 < flat.length; i += 2) o.push([flat[i]!, flat[i + 1]!]); return o; };

/** How much of `t` (0..1, by points) lies within `near` metres of one of `others`' lines. */
export function overlap(t: Trail, others: Trail[], near = 30): number {
  const segs: [XZ, XZ][] = [];
  for (const o of others) for (const l of o.lines) { const p = unpack(l); for (let i = 1; i < p.length; i++) segs.push([p[i - 1]!, p[i]!]); }
  let n = 0, hit = 0;
  for (const l of t.lines) for (const p of unpack(l)) {
    n++;
    if (segs.some(([a, b]) => segDist(p, a, b) <= near)) hit++;
  }
  return n ? hit / n : 0;
}

/** Both sources: a register trail that mostly runs along an OpenStreetMap one is the same trail. Sorted by id. */
export function mergeTrails(osm: Trail[], nv: Trail[]): Trail[] {
  const kept = nv.filter((t) => overlap(t, osm) < 0.6);
  return [...osm, ...kept].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
}

/** The trails cut to the box the map shows (the region, town/region.json): a line leaving it ends at
 *  its edge (whole metres), a trail with nothing inside is left out. `len` stays the whole trail's. */
export function clipTrails(trails: Trail[], box: { minX: number; minZ: number; maxX: number; maxZ: number }): Trail[] {
  const inside = (x: number, z: number) => x >= box.minX && x <= box.maxX && z >= box.minZ && z <= box.maxZ;
  // Liang–Barsky: the part of a–b inside the box as [t0, t1], or null
  const clip = (ax: number, az: number, bx: number, bz: number): [number, number] | null => {
    let t0 = 0, t1 = 1;
    const dx = bx - ax, dz = bz - az;
    for (const [p, q] of [[-dx, ax - box.minX], [dx, box.maxX - ax], [-dz, az - box.minZ], [dz, box.maxZ - az]] as const) {
      if (p === 0) { if (q < 0) return null; continue; }
      const r = q / p;
      if (p < 0) { if (r > t1) return null; if (r > t0) t0 = r; } else { if (r < t0) return null; if (r < t1) t1 = r; }
    }
    return [t0, t1];
  };
  const out: Trail[] = [];
  for (const t of trails) {
    const lines: number[][] = [];
    for (const l of t.lines) {
      if (l.every((v, i) => i % 2 || inside(v, l[i + 1]!))) { lines.push(l); continue; }
      let run: number[] = [];
      const end = () => { if (run.some((v, i) => v !== run[i % 2])) lines.push(run); run = []; };
      for (let i = 2; i + 1 < l.length; i += 2) {
        const ax = l[i - 2]!, az = l[i - 1]!, bx = l[i]!, bz = l[i + 1]!;
        const c = clip(ax, az, bx, bz);
        if (!c) { end(); continue; }
        const p0 = [Math.round(ax + c[0] * (bx - ax)), Math.round(az + c[0] * (bz - az))];
        const p1 = [Math.round(ax + c[1] * (bx - ax)), Math.round(az + c[1] * (bz - az))];
        if (!run.length || run[run.length - 2] !== p0[0] || run[run.length - 1] !== p0[1]) { end(); run.push(p0[0]!, p0[1]!); }
        run.push(p1[0]!, p1[1]!);
        if (c[1] < 1) end();
      }
      end();
    }
    if (lines.length) out.push({ ...t, lines });
  }
  return out;
}

/** The file, one trail per line: small diffs when a trail changes. */
export const trailsJson = (f: TrailsFile): string => `{"note":${JSON.stringify(f.note)},"sources":${JSON.stringify(f.sources)},"trails":[\n${f.trails.map((t) => JSON.stringify(t)).join(',\n')}\n]}\n`;
