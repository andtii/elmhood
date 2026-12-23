// Where am I: the line under your name in the corner (Corner.tsx). A game's place if you stand at
// one, a station if you stand on its platform, else the street you are on (the nearest address's), with a place you stand by, else the
// nearest street a little way off; between the towns nothing. Each town's own addresses and places
// (Älmhult's, and town/areas/<key>/ for the towns of the region), fetched only for the town the
// player is at. Pure but for that loading.
import { segDist } from '@elmhood/protocol';
import region from '../../../../town/region.json';
import { GAME_SPOTS } from '../games/spots.ts';
import { STATIC_POIS } from '../map/marks.ts';
import { loadPlaces, loadTownPlaces } from '../places/store.ts';
import { nearTown, type TownBox } from '../world/stream/towns.ts';
import { watched } from '../version/watch.ts';

export type Pt = { x: number; z: number };
export type Named = Pt & { name: string };
export type Town = { streets: Named[]; places: Named[] };

/** At a game's place within this (m). */
export const AT_GAME = 30;
/** On a street: its nearest address within this (m); near one within FAR. */
export const ON_STREET = 70, FAR = 350;
/** By a shop, café or school: within this (m) of its point. */
export const BY_PLACE = 25;

/** The game's own places: where a game is played, and the map's skateparks, bathing places, moose park and tower (not the stations, squares and
 *  jetties of the boat, which stand by a street or a bathing place of the same name). */
export const OWN_PLACES: readonly Named[] = [...GAME_SPOTS, ...STATIC_POIS.filter((p) => /^(skate:|bath:|moosepark$|extra:vattentornet$)/.test(p.id))];

function nearest<T extends Pt>(list: readonly T[], x: number, z: number, within: number): T | null {
    let best: T | null = null, bd = within * within;
    for (const p of list) {
        const d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < bd) { bd = d; best = p; }
    }
    return best;
}

/** On a platform: within this (m) of its edge, the line a train stops along. */
export const ON_PLATFORM = 4;
/** A station's platform edge, from `a` to `b`; Älmhult's own (town/rail.gen.json) name no station. */
export type Platform = { station?: string; a: readonly [number, number]; b: readonly [number, number] };

/** The station whose platform (x, z) is on, or ''. */
export function platformAt(x: number, z: number, platforms: readonly Platform[]): string {
    for (const p of platforms) if (segDist(x, z, p.a, p.b) < ON_PLATFORM) return p.station ?? 'Älmhult';
    return '';
}

/** What the corner says at (x, z): '' far from every street of the town (between the towns). */
export function whereAt(x: number, z: number, streets: Named[], places: Named[], games: readonly Named[] = OWN_PLACES, platforms: readonly Platform[] = []): string {
    const g = nearest(games, x, z, AT_GAME);
    if (g) return `Vid ${g.name}`;
    const st = platformAt(x, z, platforms);
    if (st) return `${st} station`;
    const s = nearest(streets, x, z, ON_STREET), p = nearest(places, x, z, BY_PLACE);
    if (s && p) return `${s.name} · vid ${p.name}`;
    if (s) return s.name;
    if (p) return `Vid ${p.name}`;
    const far = nearest(streets, x, z, FAR);
    return far ? `Nära ${far.name}` : '';
}

type AddressFile = { addresses: { street?: string; x: number; z: number }[]; streets?: { s: string; x: number; z: number; yaw: number; len: number }[] };

/** Along a street every this (m), a point with its name (a town's few addresses leave most streets without one). */
export const ALONG = 25;

/** A town's addresses file (addresses.gen.json) as points named by their street (its addresses, and
 *  points along each street's line: middle, direction (sin yaw, cos yaw), length), and its named places. */
export function townOf(file: AddressFile, places: { name?: string; x: number; z: number }[]): Town {
    const streets: Named[] = file.addresses.filter((q) => q.street).map((q) => ({ x: q.x, z: q.z, name: q.street! }));
    for (const st of file.streets ?? []) {
        const dx = Math.sin(st.yaw), dz = Math.cos(st.yaw), n = Math.floor(st.len / 2 / ALONG);
        for (let i = -n; i <= n; i++) streets.push({ x: st.x + dx * i * ALONG, z: st.z + dz * i * ALONG, name: st.s });
    }
    return { streets, places: places.filter((q) => q.name).map((q) => ({ x: q.x, z: q.z, name: q.name! })) };
}

const TOWNS = region.towns as TownBox[];
const areaAddresses = import.meta.glob<{ default: AddressFile }>('../../../../town/areas/*/addresses.gen.json');
const addressesOf = (key: string) => areaAddresses[`../../../../town/areas/${key}/addresses.gen.json`];

/** The town whose streets the player at (x, z) is among ('' Älmhult), as the search and the map choose it. */
let current = '';
export const townAt = (x: number, z: number) => (current = nearTown(TOWNS, (k) => addressesOf(k) !== undefined, x, z, current));

const loaded = new Map<string, Town>(), asked = new Map<string, Promise<void>>();
/** The town's streets and places, or null while they are being fetched (asked for the first time now). */
export function townData(key: string): Town | null {
    const had = loaded.get(key);
    if (had) return had;
    if (!asked.has(key)) {
        const a = key ? addressesOf(key)!() : watched(() => import('../../../../town/addresses.gen.json'))();
        asked.set(key, Promise.all([a, key ? loadTownPlaces(key) : loadPlaces()]).then(([m, p]) => {
            loaded.set(key, townOf((m.default ?? m) as unknown as AddressFile, p));
        }, () => { asked.delete(key); }));
    }
    return null;
}
