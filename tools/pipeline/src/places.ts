// The town's places: which OSM objects are one, what kind, which building each sits in and where
// its door is. Pure; build-places.ts reads the files and writes town/places.gen.json.
import { hoursFor, tileId, tileOfWorld, type PlaceKind, type TownPlace } from '@elmhood/protocol';
import { centroid, pointInRing, signedArea, type Tags, type XZ } from './osm.ts';
import { OUTDOORS, PLACE_SAYS, PLACE_SKIP } from './places-fixes.ts';
import { WEBSITES } from './place-websites.ts';

/** An OSM object: where it is, and its outline when it is an area. */
export type PlaceSource = { id: string; tags: Tags; p: XZ; ring?: XZ[] };
export type PlaceBuilding = { id: string; kind: string; footprint: XZ[]; area: number; address?: string; tile: string };
export type Street = { pts: XZ[] };

const r2 = (v: number) => Math.round(v * 100) / 100;
const r3 = (v: number) => Math.round(v * 1000) / 1000 + 0; // + 0: never -0

const SHOP: Record<string, PlaceKind> = {
  supermarket: 'grocery', convenience: 'grocery', kiosk: 'grocery', bakery: 'cafe',
  hairdresser: 'hair', beauty: 'hair', cosmetics: 'hair', massage: 'hair', travel_agency: 'office', funeral_directors: 'office',
  car_repair: 'service', repair: 'service',
};
/** Not places to go to: closed down, unknown, or left out on purpose (fireworks, weapons). */
const SHOP_SKIP = new Set(['vacant', 'yes', 'pyrotechnics', 'weapons']);
const AMENITY: Record<string, PlaceKind> = {
  cafe: 'cafe', ice_cream: 'cafe', restaurant: 'restaurant', pub: 'restaurant', bar: 'restaurant', fast_food: 'fastfood',
  bank: 'bank', pharmacy: 'pharmacy', clinic: 'health', doctors: 'health', dentist: 'health', hospital: 'health', veterinary: 'health',
  library: 'library', cinema: 'culture', theatre: 'culture', arts_centre: 'culture', community_centre: 'culture',
  events_venue: 'culture', social_facility: 'culture', school: 'school', kindergarten: 'preschool', place_of_worship: 'church',
  fuel: 'fuel', townhall: 'public', police: 'public', fire_station: 'public', post_office: 'public',
  driving_school: 'service', car_rental: 'service', car_wash: 'service', vehicle_inspection: 'service', recycling: 'service',
};
const TOURISM: Record<string, PlaceKind> = { museum: 'museum', hotel: 'hotel', hostel: 'hotel', caravan_site: 'hotel' };
const LEISURE: Record<string, PlaceKind> = { sports_centre: 'sport', fitness_centre: 'sport', swimming_pool: 'sport' };

/** What kind of place an object's tags make it, or null. Only named ones are places. */
export function placeKind(t: Tags): { kind: PlaceKind; type: string } | null {
  if (!t.name) return null;
  const s = t.shop;
  if (t.amenity && AMENITY[t.amenity]) return { kind: AMENITY[t.amenity], type: t.amenity };
  if (s) return SHOP_SKIP.has(s) ? null : { kind: SHOP[s] ?? 'shop', type: s };
  if (t.tourism && TOURISM[t.tourism]) return { kind: TOURISM[t.tourism], type: t.tourism };
  if (t.leisure && LEISURE[t.leisure]) return { kind: LEISURE[t.leisure], type: t.leisure };
  if (t.healthcare && t.healthcare !== 'counselling') return { kind: 'health', type: t.healthcare };
  if (t.craft) return { kind: 'service', type: t.craft };
  if (t.office) return { kind: 'office', type: t.office };
  return null;
}

/** A website as OSM writes it (website, contact:website or url; maybe without the scheme, maybe
 *  several split by ;) made one http(s) address, or undefined when it is none. */
export function cleanWebsite(v: string | undefined): string | undefined {
  const first = v?.split(';')[0].trim();
  if (!first || /\s/.test(first)) return undefined;
  try {
    const u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(first) ? first : `https://${first}`);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.') || u.username || u.password) return undefined;
    return u.href;
  } catch {
    return undefined;
  }
}

/** A place's website: OSM's tags, else the hand list (place-websites.ts); null there drops OSM's. */
export function websiteOf(id: string, t: Tags, hand: Record<string, string | null> = WEBSITES): string | undefined {
  if (hand[id] === null) return undefined;
  return cleanWebsite(t.website) ?? cleanWebsite(t['contact:website']) ?? cleanWebsite(t.url) ?? cleanWebsite(hand[id]);
}

/** Nearest point of a segment to p, and how far along it is (0..1). */
function onSegment(p: XZ, a: XZ, b: XZ) {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = dx * dx + dz * dz || 1;
  const u = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L));
  const x = a[0] + u * dx, z = a[1] + u * dz;
  return { x, z, d: Math.hypot(p[0] - x, p[1] - z) };
}

function ringDistance(p: XZ, ring: XZ[]): number {
  let best = Infinity;
  for (let i = 0; i < ring.length; i++) best = Math.min(best, onSegment(p, ring[i], ring[(i + 1) % ring.length]).d);
  return best;
}

/** The building a place sits in: itself, the one round its point, the largest one on its grounds,
 *  or the nearest wall within 12 m. */
export function buildingOf(s: PlaceSource, buildings: PlaceBuilding[]): PlaceBuilding | undefined {
  const id = s.id.replace(/\.\d+$/, '');
  const self = buildings.find((b) => b.id === s.id || b.id.replace(/\.\d+$/, '') === id);
  if (self) return self;
  if (s.ring) {
    const all = buildings.filter((b) => pointInRing(centroid(b.footprint), s.ring!) && b.area > 60);
    // a school's door isn't its sports hall's, however large that is
    const classes = s.tags.amenity === 'school' || s.tags.amenity === 'kindergarten' ? all.filter((b) => b.kind !== 'sports_hall') : all, inside = classes.length ? classes : all;
    if (inside.length) return inside.reduce((m, b) => (b.area > m.area ? b : m));
  }
  const near = buildings.filter((b) => Math.abs(b.footprint[0][0] - s.p[0]) + Math.abs(b.footprint[0][1] - s.p[1]) < 400);
  const round = near.filter((b) => pointInRing(s.p, b.footprint));
  if (round.length) return round.reduce((m, b) => (b.area < m.area ? b : m));
  let best: PlaceBuilding | undefined, bd = 12;
  for (const b of near) { const d = ringDistance(s.p, b.footprint); if (d < bd) { bd = d; best = b; } }
  return best;
}

const DOOR_HALF = 0.8;

/**
 * Where a place's door is, on its building's wall: at a mapped entrance, else the wall that is
 * nearest the place's point and a street. A wall against another building gets none.
 */
export function doorOf(s: PlaceSource, b: PlaceBuilding, buildings: PlaceBuilding[], streets: Street[], entrances: XZ[]): TownPlace['door'] {
  const ring = b.footprint, sign = Math.sign(signedArea(ring));
  const near = buildings.filter((o) => o.id !== b.id && Math.abs(o.footprint[0][0] - s.p[0]) + Math.abs(o.footprint[0][1] - s.p[1]) < 400);
  const toStreet = (p: XZ) => {
    let best = 60;
    for (const st of streets) for (let i = 0; i < st.pts.length - 1; i++) {
      const d = onSegment(p, st.pts[i], st.pts[i + 1]).d;
      if (d < best) best = d;
    }
    return best;
  };
  // the whole building (or its grounds), not one spot in it
  const own = s.id === b.id || (s.ring !== undefined && pointInRing(centroid(ring), s.ring));
  let best: TownPlace['door'], bestCost = Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], c = ring[(i + 1) % ring.length];
    const len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (len < 2 * DOOR_HALF) continue;
    const ux = (c[0] - a[0]) / len, uz = (c[1] - a[1]) / len, nx = uz * sign, nz = -ux * sign;
    const along = (p: XZ) => Math.max(DOOR_HALF, Math.min(len - DOOR_HALF, (p[0] - a[0]) * ux + (p[1] - a[1]) * uz));
    const tries: { u: number; cost: number }[] = entrances
      .filter((e) => onSegment(e, a, c).d < 0.6)
      .map((e) => ({ u: along(e), cost: -8 }));
    tries.push({ u: own ? len / 2 : along(s.p), cost: own ? -Math.min(len, 12) * 0.2 : 0 });
    for (const t of tries) {
      const x = a[0] + ux * t.u, z = a[1] + uz * t.u, out: XZ = [x + nx * 1.5, z + nz * 1.5];
      if (near.some((o) => pointInRing(out, o.footprint) && o.kind !== 'roof')) continue;
      if (pointInRing(out, ring)) continue; // a notch in the wall
      const cost = t.cost + toStreet([x + nx * 3, z + nz * 3]) * 0.5 + (own ? 0 : Math.hypot(x - s.p[0], z - s.p[1]));
      if (cost < bestCost) { bestCost = cost; best = { x: r2(x), z: r2(z), nx: r3(nx), nz: r3(nz) }; }
    }
  }
  return best;
}

/** Doors nearer each other than this on one wall are moved apart, so every shop has a front of its own. */
const APART = 3.4;

/** Moves doors along their walls until the ones on a wall are APART from each other (as far as the wall goes). */
export function spreadDoors(places: TownPlace[], buildings: PlaceBuilding[]): void {
  const walls = new Map<string, { a: XZ; u: XZ; len: number; on: { p: TownPlace; d: number }[] }>();
  const byId = new Map(buildings.map((b) => [b.id, b]));
  for (const p of places) {
    const ring = p.b && p.door && !p.level ? byId.get(p.b)?.footprint : undefined;
    if (!ring) continue;
    const at: XZ = [p.door!.x, p.door!.z];
    let i = 0;
    for (let k = 1; k < ring.length; k++) if (onSegment(at, ring[k], ring[(k + 1) % ring.length]).d < onSegment(at, ring[i], ring[(i + 1) % ring.length]).d) i = k;
    const a = ring[i], c = ring[(i + 1) % ring.length], len = Math.hypot(c[0] - a[0], c[1] - a[1]);
    const key = `${p.b}:${i}`, u: XZ = [(c[0] - a[0]) / len, (c[1] - a[1]) / len];
    if (!walls.has(key)) walls.set(key, { a, u, len, on: [] });
    walls.get(key)!.on.push({ p, d: (at[0] - a[0]) * u[0] + (at[1] - a[1]) * u[1] });
  }
  for (const { a, u, len, on } of walls.values()) {
    if (on.length < 2) continue;
    on.sort((x, y) => x.d - y.d || (x.p.id < y.p.id ? -1 : 1));
    const end = Math.min(APART / 2, len / (2 * on.length)), gap = Math.min(APART, (len - 2 * end) / (on.length - 1));
    const before = on.map((o) => o.d);
    for (let round = 0; round < 500; round++) {
      for (let i = 1; i < on.length; i++) {
        const short = gap - (on[i].d - on[i - 1].d);
        if (short > 0) { on[i].d += short / 2; on[i - 1].d -= short / 2; }
      }
      for (const o of on) o.d = Math.max(end, Math.min(len - end, o.d));
    }
    on.forEach((o, i) => {
      if (Math.abs(o.d - before[i]) < 0.05) return;
      o.p.door = { ...o.p.door!, x: r2(a[0] + u[0] * o.d), z: r2(a[1] + u[1] * o.d) };
    });
  }
}

/** A door a hand-detailed building has (hand-doors.ts): the middle of it, the way out, how much of it is glass. */
export type RealDoor = { x: number; z: number; nx: number; nz: number; glazed: number; main?: boolean };
/** A place's door moves at most this far to a real one (m); one of wood is dearer by as many metres as WOOD. */
const SNAP = 9, WOOD = 2;
/** Doors closer than this (m) are one doorway. */
const SAME = 1;
/** How much nearer a main door counts (m): more than any building is long. */
const MAIN = 1000;

/** Gives the places in hand-detailed buildings real doors, one each: among those within SNAP of the
 *  door found for it, the one nearest the place's own point. The found door may be an entrance
 *  OSM maps for the whole building (a corner), so it can't decide between neighbouring shops.
 *  A building's main door (`main`: a church's under its tower) goes to the place nearest it however far
 *  that is, before any other: a side door nearer the place's point (a sacristy's) is not the way in. */
export function snapDoors(places: TownPlace[], doors: Map<string, RealDoor[]>): void {
  const byB = new Map<string, TownPlace[]>();
  for (const p of places) {
    if (!p.door || p.level || !p.b || !doors.get(p.b)?.length) continue;
    byB.set(p.b, [...(byB.get(p.b) ?? []), p]);
  }
  for (const [b, ps] of [...byB].sort((x, y) => (x[0] < y[0] ? -1 : 1))) {
    // one doorway recorded twice is one door
    const ds: RealDoor[] = [];
    for (const d of doors.get(b)!) if (!ds.some((o) => Math.hypot(o.x - d.x, o.z - d.z) < SAME)) ds.push(d);
    const wood = (d: RealDoor) => (d.glazed >= 0.4 || d.main ? 0 : WOOD);
    const may = (p: TownPlace, d: RealDoor) => !!d.main || Math.hypot(d.x - p.door!.x, d.z - p.door!.z) + wood(d) <= SNAP;
    // a main door counts MAIN m nearer: the place nearest it takes it first, and keeps it
    const cost = (p: TownPlace, d: RealDoor) => Math.hypot(d.x - p.x, d.z - p.z) + wood(d) - (d.main ? MAIN : 0);
    // first nearest-first, then swaps and moves while they bring the doors nearer the places in all
    const pairs = ps.flatMap((p) => ds.filter((d) => may(p, d)).map((d) => ({ p, d, c: cost(p, d) })));
    pairs.sort((x, y) => x.c - y.c || (x.p.id < y.p.id ? -1 : 1));
    const of = new Map<TownPlace, RealDoor>(), taken = new Set<RealDoor>();
    for (const { p, d } of pairs) if (!of.has(p) && !taken.has(d)) { of.set(p, d); taken.add(d); }
    for (let better = true, round = 0; better && round < 50; round++) {
      better = false;
      const has = [...of.keys()];
      for (let i = 0; i < has.length; i++) for (let j = i + 1; j < has.length; j++) {
        const p = has[i], q = has[j], a = of.get(p)!, c = of.get(q)!;
        if (may(p, c) && may(q, a) && cost(p, c) + cost(q, a) < cost(p, a) + cost(q, c) - 1e-9) { of.set(p, c); of.set(q, a); better = true; }
      }
      for (const p of has) for (const d of ds) {
        if (taken.has(d) || !may(p, d) || cost(p, d) >= cost(p, of.get(p)!) - 1e-9) continue;
        taken.delete(of.get(p)!); taken.add(d); of.set(p, d); better = true;
      }
    }
    for (const [p, d] of of) p.door = { x: r2(d.x), z: r2(d.z), nx: r3(d.nx), nz: r3(d.nz) };
  }
}

export function buildPlaces(sources: PlaceSource[], buildings: PlaceBuilding[], streets: Street[], entrances: XZ[], inArea: (p: XZ) => boolean, realDoors: Map<string, RealDoor[]> = new Map()): TownPlace[] {
  const out: TownPlace[] = [];
  for (const s of sources) {
    const k = placeKind(s.tags);
    if (!k || PLACE_SKIP[s.id] || !inArea(s.p)) continue;
    const t = s.tags, b = OUTDOORS[s.id] ? undefined : buildingOf(s, buildings);
    const tile = b?.tile ?? (() => { const c = tileOfWorld(s.p[0], s.p[1]); return tileId(c.tx, c.ty); })();
    const place: TownPlace = { id: s.id, name: t.name, ...k, x: s.p[0], z: s.p[1], tile, hours: '' };
    if (b) {
      place.b = b.id;
      const door = doorOf(s, b, buildings, streets, entrances);
      if (door) place.door = door;
    }
    const level = parseFloat(t.level ?? '');
    if (level > 0) place.level = level;
    if (t['addr:street'] && t['addr:street'] !== 'undefined' && t['addr:housenumber']) place.address = `${t['addr:street']} ${t['addr:housenumber']}`;
    else if (PLACE_SAYS[s.id]?.address ?? b?.address) place.address = PLACE_SAYS[s.id]?.address ?? b!.address;
    Object.assign(place, hoursFor(k.kind, k.type, t.opening_hours || PLACE_SAYS[s.id]?.hours));
    const website = websiteOf(s.id, t);
    if (website) place.website = website;
    out.push(place);
  }
  spreadDoors(out, buildings);
  snapDoors(out, realDoors);
  return out.sort((p, q) => (p.id < q.id ? -1 : p.id > q.id ? 1 : 0));
}
