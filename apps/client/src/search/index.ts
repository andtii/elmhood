// Address / street / place search over town/addresses.gen.json and town/places.gen.json (loaded
// lazily). Places are found by name and by what they are ("frisör"). The region's towns are found by
// name from anywhere (town/region.json); a town's own addresses (town/areas/<key>/addresses.gen.json)
// only near it (world/stream/towns.ts), so a player in Älmhult never downloads them.
import { placeWord, type TownPlace } from '@elmhood/protocol';
import { allTownPlaces, loadPlaces, loadTownPlaces } from '../places/store.ts';
import region from '../../../../town/region.json';
import { areaKey, nearTown, type TownBox } from '../world/stream/towns.ts';

type Address = { a: string; x: number; z: number; sx: number; sz: number; yaw: number; b?: string };
type Street = { s: string; x: number; z: number; yaw: number; len: number };
type Place = { n: string; kind: string; x: number; z: number };
type Index = { addresses: Address[]; streets: Street[]; places: Place[] };

export type Hit = { label: string; kind: 'address' | 'street' | 'place'; detail: string; x: number; z: number; yaw: number; key: string;
    /** what else finds it (what kind of place it is) */
    also?: string;
    place?: TownPlace };

let index: Promise<Hit[]> | null = null;

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** A shop, café … in the search: you land in front of its door, facing it. `town`: a town of the
 *  region's, said after what it is ("Pizzeria · Killeberg"). */
export function placeHit(p: TownPlace, town = ''): Hit {
    const word = placeWord(p), d = p.door;
    const at = d ? { x: d.x + 3 * d.nx, z: d.z + 3 * d.nz, yaw: Math.atan2(d.nx, d.nz) } : { x: p.x, z: p.z + 3, yaw: 0 };
    return { label: p.name, kind: 'place', detail: town ? `${word} · ${town}` : word, ...at, key: norm(p.name), also: norm(word), place: p };
}

/** The hits of an addresses.gen.json: its addresses, streets and named places (`town`: the town's
 *  name, said after what each is, for a town of the region). */
export function addressHits(d: Index, town = '', skip: Set<string> = new Set()): Hit[] {
    const hits: Hit[] = [], of = town ? ` · ${town}` : '';
    for (const a of d.addresses) hits.push({ label: a.a, kind: 'address', detail: 'address' + of, x: a.sx, z: a.sz, yaw: a.yaw, key: norm(a.a) });
    for (const s of d.streets) hits.push({ label: s.s, kind: 'street', detail: 'street' + of, x: s.x, z: s.z, yaw: s.yaw, key: norm(s.s) });
    for (const p of d.places) if (!skip.has(norm(p.n))) hits.push({ label: p.n, kind: 'place', detail: p.kind.replace(/_/g, ' ') + of, x: p.x, z: p.z + 12, yaw: 0, key: norm(p.n) });
    return hits;
}

const towns = region.towns as (TownBox & { x: number; z: number })[];
/** the towns' addresses, each its own chunk, fetched only near the town */
const townAddresses = import.meta.glob<{ default: Index }>('../../../../town/areas/*/addresses.gen.json');
const addressesOf = (key: string) => townAddresses[`../../../../town/areas/${key}/addresses.gen.json`];

/** The region's towns themselves, found by name from anywhere: you land at the town's middle (its
 *  station). Only those built (with data in town/areas/<key>/: `has`), so nobody lands where there is no ground. */
export const townHits = (list = towns, has: (key: string) => boolean = (k) => addressesOf(k) !== undefined, home = 'Älmhult'): Hit[] =>
    list.filter((t) => t.name !== home && has(areaKey(t.name)))
        .map((t) => ({ label: t.name, kind: 'place' as const, detail: 'ort', x: t.x, z: t.z, yaw: 0, key: norm(t.name) }));

const near = new Map<string, Promise<Hit[]>>();
let nearKey = '';

/** Everything the search finds for a player at (x, z): Älmhult's addresses and places, the towns of the
 *  region by name and their places (fetched the first time the search is used), and the addresses of
 *  the town the player is at. */
export function loadIndex(x = 0, z = 0): Promise<Hit[]> {
    index ??= Promise.all([import('../../../../town/addresses.gen.json'), loadPlaces(), allTownPlaces()]).then(([m, places, inTowns]) => {
        // in the order they always were: addresses, streets, places, then the towns, then their places
        const d = (m.default ?? m) as unknown as Index, named = new Set(places.map((p) => norm(p.name)));
        const own = addressHits({ ...d, places: [] }), extra = addressHits({ addresses: [], streets: [], places: d.places }, '', named);
        return [...own, ...places.map((p) => placeHit(p)), ...extra, ...townHits(), ...inTowns.flatMap((t) => t.list.map((p) => placeHit(p, t.town)))];
    });
    nearKey = nearTown(towns, (k) => addressesOf(k) !== undefined, x, z, nearKey);
    const key = nearKey;
    if (!key) return index;
    if (!near.has(key)) {
        const name = towns.find((t) => areaKey(t.name) === key)?.name ?? key;
        // its named places once: as places (with their doors and hours) when it has them
        near.set(key, Promise.all([addressesOf(key)!(), loadTownPlaces(key)]).then(([m, list]) => addressHits(m.default, name, new Set(list.map((p) => norm(p.name))))));
    }
    return Promise.all([index, near.get(key)!]).then(([a, b]) => [...a, ...b]);
}

const RANK = { address: 0, street: 1, place: 2 };

export function search(hits: Hit[], query: string, limit = 8): Hit[] {
    const q = norm(query.trim());
    if (!q) return [];
    const run = (tokens: string[], streetsFirst = false) => hits
        .filter((h) => tokens.every((t) => h.key.includes(t) || h.also?.includes(t)))
        .map((h) => ({ h, score: (h.key.startsWith(tokens[0]) ? 0 : 10) + (h.key === q ? -20 : 0) + (streetsFirst && h.kind === 'street' ? -5 : RANK[h.kind]) + h.key.length / 100 }))
        .sort((a, b) => a.score - b.score)
        .slice(0, limit)
        .map((x) => x.h);
    const tokens = q.split(/\s+/);
    const found = run(tokens);
    if (found.length) return found;
    // "Storgatan 99" with no mapped number 99: offer the street itself
    const words = tokens.filter((t) => !/\d/.test(t));
    return words.length ? run(words, true).map((h) => ({ ...h, detail: `${h.detail} · number not mapped` })) : [];
}

/** Resolves ?at=<address|street|place> from the page URL. */
export async function fromUrl(): Promise<Hit | null> {
    const params = new URLSearchParams(location.search);
    const pos = params.get('pos')?.split(',').map(Number); // ?pos=x,z[,yaw] in world metres
    if (pos && pos.length >= 2 && pos.every(Number.isFinite))
        return { label: 'position', kind: 'place', detail: '', x: pos[0], z: pos[1], yaw: pos[2] ?? 0, key: '' };
    const at = params.get('at');
    if (!at) return null;
    return search(await loadIndex(), at, 1)[0] ?? null;
}
