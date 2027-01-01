// Everything on the town map one can do something at, or travel from (pure, tested in pois.test.ts):
// every game's place (games/spots.ts: the boards, bangolf, the arcades, the lit tracks, the rinks, the
// skateparks), the stations, the bus terminal, Stortorget, the water tower, and a place with a room one
// can go into (a hall in its tile's halls.ts: kommunhuset's Idéverkstan and Historiken). Churches, schools,
// hotels, the library and the like are in the search, not on the map. Shops and offices are names with an
// open dot, shown with Affärer (Map.tsx).
//
// A place comes on the map by itself once its building has a hall (`withRooms`): nothing to list by hand.
// The places come from the towns' places.gen.json, the stations from the line (line.gen.json); a short
// list here only for what neither has, and the tower's door.
//
// A tap on one selects it; "Ta mig dit" jumps to just before its door or entrance, facing it
// (`land`; map/landing.ts finds a clear spot there). Nothing is opened or started from the map:
// one enters at the place, as one does walking there.
import type { Hall } from '../hall/types.ts';
import type { Bath } from '../swim/places.ts';
import type { Stop } from '../boat/route.ts';
import type { GameKind, TownPlace } from '@elmhood/protocol';
import type { GameSpot } from '../games/spots.ts';
import { world, type Rink } from '../skating/rink.ts';
import type { Park } from '../skateboard/park.ts';
import { footOf, type SledHill } from '../sledding/sled.ts';
import { stairFoot, towerAt, type Lookout } from '../world/lookout/places.ts';
import { inRing } from '../../../../packages/protocol/src/ring.ts';

export type PoiGroup = 'spel' | 'plats';
export type Poi = {
    id: string;
    group: PoiGroup;
    icon: string;
    name: string;
    /** what it is, a word ("Kyrka", "Bangolf") */
    what: string;
    /** where the mark stands */
    x: number; z: number;
    /** where "Ta mig dit" puts one: before the door, facing it (forward (−sin yaw, −cos yaw));
     *  `beside` for a board, a sign one can't stand on: beside it, facing it (map/landing.ts) */
    land: { x: number; z: number; yaw: number; beside?: boolean };
    /** Nearby course entrances share the space between their marks at town zoom. */
    pairedZ?: number;
    /** who wins where marks would meet: 3 the most important */
    prio: 1 | 2 | 3;
    /** the mark's colours: its ground and its sign */
    bg: string; ink: string;
};

/** What a game is called on its mark's card. */
/** Every kind of game a board can be (a new one doesn't typecheck without its word), the arcades and the lit tracks. */
const GAME_WORD: Record<GameKind | 'arcade' | 'elljus' | 'paradis' | 'flyg' | 'bmx' | 'utegym', string> = {
    discgolf: 'Discgolf', minigolf: 'Bangolf', innebandy: 'Innebandy', fotboll: 'Fotboll', hockey: 'Ishockey', badminton: 'Badminton',
    kurragomma: 'Kurragömma', pool: 'Biljard', shuffleboard: 'Shuffleboard', bowling: 'Bowling', boule: 'Boule', pingis: 'Pingis', basket: 'Basket', basketmatch: 'Basket 3 mot 3', arcade: 'Arkad', elljus: 'Elljusspår', paradis: 'Paradisbacken', flyg: 'Flygspel', bmx: 'BMX inomhus', utegym: 'Träningsspel',
};

/** The games' places: one mark each, at its entrance. */
export function gamePois(spots: readonly GameSpot[]): Poi[] {
    return spots.map((s) => ({
        pairedZ: s.kind === 'discgolf' ? spots.find((q) => q !== s && q.kind === s.kind && Math.hypot(s.x - q.x, s.z - q.z) < 30)?.z : undefined,
        id: `game:${s.id}`, group: 'spel', icon: s.icon, name: s.name, what: GAME_WORD[s.kind as keyof typeof GAME_WORD] ?? 'Spel',
        x: s.x, z: s.z, land: s.out ?? { x: s.x, z: s.z, yaw: s.yaw, ...(s.board ? { beside: true } : {}) }, prio: 3, bg: s.bg, ink: s.ink,
    }));
}

type Sight = { icon: string; what: string; prio: 1 | 2 | 3 };
const SIGHT_BG = '#2E3A5C', SIGHT_INK = '#ffffff';

/** Which places are sights, and how they are shown: by OSM's word for them (`type`). Shops,
 *  offices, cafés and the like are none. */
export function sightOf(p: Pick<TownPlace, 'kind' | 'type' | 'name'>): Sight | null {
    const n = p.name.toLowerCase();
    if (p.kind === 'public') {
        if (p.type === 'townhall') return { icon: '🏛️', what: 'Kommunhus', prio: 3 };
        if (p.type === 'fire_station') return { icon: '🚒', what: 'Räddningstjänst', prio: 2 };
        if (p.type === 'police') return { icon: '🚓', what: 'Polis', prio: 1 };
        return null;
    }
    if (p.kind === 'library') return { icon: '📚', what: 'Bibliotek', prio: 2 };
    if (p.kind === 'museum') return { icon: '🖼️', what: 'Museum', prio: 3 };
    if (p.kind === 'church') return { icon: '⛪', what: 'Kyrka', prio: 2 };
    if (p.kind === 'school') return { icon: '🏫', what: 'Skola', prio: 2 };
    if (p.kind === 'sport') {
        if (n.includes('ishall') || p.type === 'ice_rink') return { icon: '⛸️', what: 'Ishall', prio: 2 };
        if (p.type === 'swimming_pool') return { icon: '🏊', what: 'Badhus', prio: 2 };
        if (p.type === 'sports_centre' || p.type === 'sports_hall') return { icon: '🏟️', what: 'Sporthall', prio: 2 };
        return null;
    }
    if (p.kind === 'culture') {
        if (p.type === 'cinema') return { icon: '🎬', what: 'Bio', prio: 2 };
        if (p.type === 'community_centre' || p.type === 'arts_centre' || p.type === 'events_venue') return { icon: '🎭', what: 'Kulturhus', prio: n.includes('kulturhus') ? 2 : 1 };
        return null;
    }
    if (p.kind === 'hotel' && (p.type === 'hotel' || p.type === 'hostel')) return { icon: '🏨', what: p.type === 'hostel' ? 'Vandrarhem' : 'Hotell', prio: n.startsWith('ikea') ? 3 : 1 };
    if (p.kind === 'health' && p.type === 'clinic') return { icon: '🏥', what: 'Vårdcentral', prio: 2 };
    if (p.kind === 'shop' && p.type === 'furniture' && n.startsWith('ikea')) return { icon: '🛋️', what: 'Varuhus', prio: 3 };
    return null;
}

/** Whether we have made a place: its building has a building.tsx of its own (`hand(tile, building)`:
 *  world/tileIndex.ts's detailLoaders, without loading anything). The town map marks and names only
 *  those; a place drawn by OSM's data alone (a generated block) is in the search but not on the map. */
export const isMade = (p: Pick<TownPlace, 'tile' | 'b'>, hand: (tile: string, building: string) => boolean): boolean => !!p.b && hand(p.tile, p.b);

/** The buildings (OSM id) of a tile that have a room one can go into: a hall (hall/types.ts) whose floor's
 *  middle lies inside the building's footprint. */
export function withRooms(buildings: readonly { id: string; footprint: [number, number][] }[], floors: readonly [number, number][][]): Set<string> {
    const out = new Set<string>();
    for (const f of floors) {
        if (!f.length) continue;
        const x = f.reduce((a, p) => a + p[0], 0) / f.length, z = f.reduce((a, p) => a + p[1], 0) / f.length;
        const b = buildings.find((q) => inRing(q.footprint, x, z));
        if (b) out.add(b.id);
    }
    return out;
}
/** The places with a room one can go into (`room`: its building has one, withRooms) and a building we have made
 *  (`isMade`): a mark each, before its door, facing it. A church, a school, a hotel … without one is none. */
export function placePois(places: readonly TownPlace[], hand: (tile: string, building: string) => boolean, room: (p: TownPlace) => boolean = () => false): Poi[] {
    const out: Poi[] = [];
    for (const p of places) {
        const s = sightOf(p);
        if (!s || !isMade(p, hand) || !room(p)) continue;
        const d = p.door;
        const land = d ? { x: d.x + d.nx * 2.2, z: d.z + d.nz * 2.2, yaw: Math.atan2(d.nx, d.nz) } : { x: p.x, z: p.z, yaw: 0 };
        out.push({ id: `place:${p.id}`, group: 'plats', icon: s.icon, name: p.name, what: s.what, x: d ? d.x : p.x, z: d ? d.z : p.z, land, prio: s.prio, bg: SIGHT_BG, ink: SIGHT_INK });
    }
    return out;
}

type LineStop = { station?: string; a: [number, number]; b: [number, number] };

/** The line's stations but Älmhult's (which is in EXTRA, at its waiting hall's door), in a built
 *  town (`built`: there is ground to land on): a mark at the middle of each station's first
 *  platform, landing on it. (Liatorp has no stop: the trains pass it.) */
export function stationPois(stops: readonly LineStop[], built: (x: number, z: number) => boolean): Poi[] {
    const first = new Map<string, LineStop>();
    for (const s of stops) if (s.station && s.station !== 'Älmhult' && !first.has(s.station) && built((s.a[0] + s.b[0]) / 2, (s.a[1] + s.b[1]) / 2)) first.set(s.station, s);
    return [...first.entries()].map(([name, s]) => {
        const x = (s.a[0] + s.b[0]) / 2, z = (s.a[1] + s.b[1]) / 2;
        const yaw = Math.atan2(-(s.b[0] - s.a[0]), -(s.b[1] - s.a[1]));
        return { id: `station:${name}`, group: 'plats', icon: '🚉', name: `${name} station`, what: 'Tågstation', x, z, land: { x, z, yaw }, prio: 3, bg: SIGHT_BG, ink: SIGHT_INK };
    });
}

const extra = (id: string, icon: string, name: string, what: string, x: number, z: number, yaw: number, lx = x, lz = z): Poi =>
    ({ id: `extra:${id}`, group: 'plats', icon, name, what, x, z, land: { x: lx, z: lz, yaw }, prio: 3, bg: SIGHT_BG, ink: SIGHT_INK });

/** What neither the places nor the line have. `pois.test.ts` checks each against where its town has
 *  it (the waiting hall's door in tile +0_+0's halls.ts, the bus stop, the tower's door). */
export const EXTRA: Poi[] = [
    // the waiting hall's door on the station square; one lands 2.5 m out on the square, facing it
    extra('alm-station', '🚉', 'Älmhult station', 'Tågstation', 33.85, -43.97, 1.387, 36.3, -43.5),
    // the bus terminal: bay B, where most buses leave (town/buses.json)
    extra('bussterminal', '🚌', 'Bussterminalen', 'Bussar', 65.1, 11.3, 1.57),
    // Stortorget: the middle of its paving
    extra('stortorget', '🌳', 'Stortorget', 'Torg', 128.0, -48.0, 0),
];

/** The other built towns' stations, as `stationPois` finds them in line.gen.json (300 kB, too much to
 *  fetch for one mark: `pois.test.ts` checks these against it). */
export const STATIONS: Poi[] = [
    { id: 'station:Diö', group: 'plats', icon: '🚉', name: 'Diö station', what: 'Tågstation', x: 4880.4, z: -9100.3, land: { x: 4880.4, z: -9100.3, yaw: -0.864 }, prio: 3, bg: SIGHT_BG, ink: SIGHT_INK },
];

/** The school rinks (skating/, section 50), while they are ice: a mark at the gate in the middle of
 *  a long side, landing 2 m out from it, facing the ice. The rest of the year they are courts. */
export function rinkPois(rinks: readonly Rink[]): Poi[] {
    return rinks.map((r) => {
        const [x, z] = world(r, 0, r.wid / 2), [lx, lz] = world(r, 0, r.wid / 2 + 2);
        return { id: `rink:${r.id}`, group: 'spel', icon: '⛸️', name: r.name, what: 'Isbana', x, z,
            land: { x: lx, z: lz, yaw: Math.atan2(-(r.x - lx), -(r.z - lz)) }, prio: 3, bg: '#1d3f5e', ink: '#e8f6ff' };
    });
}

/** The skateparks (skateboard/, section 53): a mark at the rack where the boards are lent; one lands
 *  beside it, facing it, as at a board. */
export function parkPois(parks: readonly Park[]): Poi[] {
    // (a park whose place has a mark of its own, Paradisbacken's BMX rack, has none)
    return parks.filter((p) => p.mark !== false).map((p) => ({ id: `skate:${p.id}`, group: 'spel', icon: '🛹', name: p.name, what: 'Skatepark', x: p.rack.x, z: p.rack.z,
        land: { x: p.rack.x, z: p.rack.z, yaw: p.rack.yaw, beside: true }, prio: 3, bg: '#3b3b44', ink: '#ffd23f' }));
}

/** The sledding hills (sledding/, mtb/, section 54): a mark at the top, named by what one does there
 *  now (a pulka while there is `snow` to sled on, else the MTB trails); one lands at the foot, facing up. */
export function hillPois(hills: readonly SledHill[], snow: boolean): Poi[] {
    return hills.map((h) => ({ id: `hill:${h.name}`, group: 'spel', icon: snow ? '🛷' : '🚵', name: h.name, what: snow ? 'Pulka' : 'MTB', x: h.x, z: h.z,
        land: footOf(h), prio: 3, bg: snow ? '#1d3f5e' : '#d5ecb4', ink: snow ? '#e8f6ff' : '#27401b' }));
}

/** The monster truck track (monster/depot.ts): one lands by the trucks, facing along it. */
export const truckPoi = (t: { name: string; x: number; z: number; yaw: number }, at: { x: number; z: number }): Poi =>
    ({ id: 'monstertruck', group: 'plats', icon: '🛻', name: t.name, what: 'Kör monstertruck', x: t.x, z: t.z, land: { x: at.x, z: at.z, yaw: t.yaw }, prio: 3, bg: '#2f9e44', ink: '#ffffff' });

/** The taxi rank (taxi/rank.ts): one lands on the pavement beside it. */
export const taxiPoi = (r: { name: string; x: number; z: number; yaw: number }): Poi =>
    ({ id: 'taxi', group: 'plats', icon: '🚕', name: r.name, what: 'Kör taxi', x: r.x, z: r.z, land: { x: r.x, z: r.z, yaw: r.yaw - Math.PI / 2, beside: true }, prio: 3, bg: '#f2b705', ink: '#1d1d1f' });

/** The bathing places (swim/places.ts): a mark at the jetty; one lands at its foot, facing the water. */
export function bathPois(baths: readonly Bath[]): Poi[] {
    return baths.map(({ id, name, decks: [j] }) => ({ id: `bath:${id}`, group: 'spel', icon: '🏊', name, what: 'Bad', x: j!.x, z: j!.z,
        land: { x: j!.x + Math.sin(j!.yaw) * 1.5, z: j!.z + Math.cos(j!.yaw) * 1.5, yaw: j!.yaw }, prio: 3, bg: '#2f7ea6', ink: '#ffffff' }));
}

/** The dogs' bathing place (swim/dogBath.ts): one lands by the water. */
export const dogBathPoi = (name: string, land: { x: number; z: number; yaw: number }): Poi => ({ id: 'hundbad', group: 'plats', icon: '🐕', name, what: 'Hundbad', x: land.x, z: land.z, land, prio: 3, bg: '#2478e0', ink: '#ffffff' });

/** The halls with a pool (hall/types.ts `pool`): a mark at its way in, which stands for its building; one lands there, facing in. */
export const poolPois = (halls: readonly Hall[]): Poi[] => halls.flatMap(({ id, name, pool, out }) => (pool && out
    ? [{ id: `pool:${id}`, group: 'spel' as const, icon: '🏊', name, what: 'Simhall', x: out.x - Math.sin(out.yaw) * 2, z: out.z - Math.cos(out.yaw) * 2, land: out, prio: 3, bg: '#2f7ea6', ink: '#ffffff' }] : []));

/** The moose park (wildlife/park.ts): a mark at its glade; one lands on the path by the sign, facing in. */
export const mooseParkPoi = (at: { x: number; z: number }, land: Poi['land']): Poi =>
    ({ id: 'moosepark', group: 'spel', icon: '🦌', name: 'Älgparken', what: 'Älgar utan staket', x: at.x, z: at.z, land, prio: 3, bg: '#2f4a2c', ink: '#f6efe4' });

/** Where the boat over Möckeln calls (boat/route.ts): a mark at its place by the jetty; one lands by the sign at the jetty's foot. */
export function boatPois(stops: readonly Stop[], baths: readonly Bath[]): Poi[] {
    const foot = new Map(bathPois(baths).map((p) => [p.id, p.land]));
    return stops.map(({ id, name, at: [x, z] }) => ({ id: `boat:${id}`, group: 'plats', icon: '⛴️', name: `Båten, ${name}`, what: 'Båt över Möckeln', x, z, land: foot.get(`bath:${id}`)!, prio: 3, bg: SIGHT_BG, ink: SIGHT_INK }));
}

/** Water skiing (waterski/): a mark out on the lake where they go; one lands at the jetty's foot. */
export const waterskiPoi = (bath: Bath): Poi => ({ id: 'waterski', group: 'spel', icon: '🎿', name: 'Vattenskidor', what: 'Från bryggan i Bökhult', x: -480, z: -2150, land: bathPois([bath])[0]!.land, prio: 3, bg: '#2f7ea6', ink: '#ffffff' });
/** The jump plane's (airplane/): when it goes next; one lands on the grass before its door, facing it. */
export const planePoi = (h: { x: number; z: number }, when: string): Poi => ({ id: 'flygplan', group: 'plats', icon: '✈️', name: 'Flygplanet', what: when, x: h.x, z: h.z, land: { x: h.x, z: h.z - 3.3, yaw: 2.69 }, prio: 3, bg: SIGHT_BG, ink: SIGHT_INK });
/** The balloon's field (balloon/): when it flies next, all month long; one lands on the grass before its gate, facing it. */
export const balloonPoi = (f: { x: number; z: number }, when: string): Poi => ({ id: 'ballong', group: 'plats', icon: '🎈', name: 'Luftballongen', what: when, x: f.x, z: f.z, land: { x: f.x - 6, z: f.z, yaw: -Math.PI / 2 }, prio: 3, bg: SIGHT_BG, ink: SIGHT_INK });

/** The concert in the park (konsert/): on the day, until it is over; `when`: "I kväll 19:00", "Spelar nu". */
export const konsertPoi = (at: { x: number; z: number }, land: { x: number; z: number; yaw: number }, when: string): Poi => ({ id: 'konsert', group: 'plats', icon: '🎸', name: 'Konsert i parken', what: when, x: at.x, z: at.z, land, prio: 3, bg: SIGHT_BG, ink: SIGHT_INK });

/** The lookout towers by the railway (world/lookout/): a mark on each; one lands before its stairs. */
export const lookoutPois = (towers: Record<string, Lookout>): Poi[] => Object.entries(towers).map(([id, l]) => {
    const [x, z] = towerAt(l);
    return { id: `lookout:${id}`, group: 'plats', icon: '🔭', name: l.name, what: 'Se tågen gå förbi', x, z, land: stairFoot(l), prio: 3, bg: SIGHT_BG, ink: SIGHT_INK };
});

/** Taxås klint over Möckeln (taxas/places.ts): one lands at the railing. */
export const klintPoi = (land: { x: number; z: number; yaw: number }): Poi => ({ id: 'taxas', group: 'plats', icon: '🔭', name: 'Taxås klint', what: 'Utsikt över Möckeln', x: land.x, z: land.z, land, prio: 3, bg: SIGHT_BG, ink: SIGHT_INK });

/** Vattentornet: a mark at its door, where the lift goes up (glide/site.ts `DOOR`, facing in). */
export const towerPoi = (door: { x: number; z: number; yaw: number }): Poi =>
    extra('vattentornet', '🗼', 'Vattentornet', 'Utsikt', door.x, door.z, door.yaw);

/** A mark drawn: where on the screen, and whether its name fits beside it. */
export type Placed = { poi: Poi; sx: number; sy: number; labelBox?: [number, number, number, number] };

/** How big a mark is on the screen (px), and its name's height. */
export const MARK = 22, LABEL_H = 15;

/**
 * Which marks to draw and with which names: the most important first, none on top of another,
 * a name only where there is room for it (and from `namesFrom` px per metre). `taken` is drawn
 * already and nothing goes on it; `soft` (the towns' names) a mark may cover, its name not. `width` measures a
 * name in px; `onScreen` maps the world to the screen. Pure.
 */
export function layoutPois(pois: readonly Poi[], onScreen: (x: number, z: number) => [number, number], w: number, h: number,
    scale: number, width: (text: string) => number, opts: { namesFrom: number; selected?: string; taken?: [number, number, number, number][]; soft?: [number, number, number, number][] }): Placed[] {
    const boxes: [number, number, number, number][] = [...(opts.taken ?? [])], soft = opts.soft ?? [];
    const meets = (list: [number, number, number, number][], b: [number, number, number, number]) => list.some((o) => o[0] < b[2] && b[0] < o[2] && o[1] < b[3] && b[1] < o[3]);
    const hit = (b: [number, number, number, number]) => meets(boxes, b);
    const order = pois.toSorted((p, q) => Number(q.id === opts.selected) - Number(p.id === opts.selected) || q.prio - p.prio || p.id.localeCompare(q.id));
    const out: Placed[] = [];
    // far out only what matters most: the games and the main sights
    const minPrio = scale < 0.05 ? 3 : scale < 0.25 ? 2 : 1;
    for (const p of order) {
        if (p.prio < minPrio && p.id !== opts.selected) continue;
        const [sx, y] = onScreen(p.x, p.z);
        // Keep both courses tappable even when selected first. Only the screen positions move.
        const dz = p.pairedZ == null ? 0 : p.z - p.pairedZ;
        const shift = scale >= opts.namesFrom && dz ? Math.sign(dz) * Math.max(0, MARK + 6 - Math.abs(dz) * scale) / 2 : 0;
        const sy = y + shift;
        if (sx < -MARK || sx > w + MARK || sy < -MARK || sy > h + MARK) continue;
        const m = MARK / 2, mark: [number, number, number, number] = [sx - m, sy - m, sx + m, sy + m];
        if (hit(mark)) continue;
        boxes.push(mark);
        let labelBox: Placed['labelBox'];
        if (scale >= opts.namesFrom || p.id === opts.selected) {
            const tw = width(p.name) / 2 + 3, top = dz > 0 ? sy + m + 2 : sy - m - LABEL_H - 2;
            const lb: [number, number, number, number] = [sx - tw, top, sx + tw, top + LABEL_H];
            if (lb[0] >= 0 && lb[2] <= w && lb[1] >= 0 && lb[3] <= h && !hit(lb) && !meets(soft, lb)) { boxes.push(lb); labelBox = lb; }
        }
        out.push({ poi: p, sx, sy, labelBox });
    }
    return out;
}
