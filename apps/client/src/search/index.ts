// Address / street / place search over town/addresses.gen.json and town/places.gen.json (loaded
// lazily). Places are found by name and by what they are ("frisör"). The region's towns are found by
// name, and their own addresses (town/areas/<key>/addresses.gen.json, a chunk each), from anywhere:
// fetched only when the search is opened, never at the start. Each list comes on its own, so the
// search finds what has come while the rest are on their way, and one that fails stops no other.
import { placeWord, type TownPlace } from '@elmhood/protocol';
import { loadPlaces, loadTownPlaces } from '../places/store.ts';
import region from '../../../../town/region.json';
import { SLED_HILLS, footOf } from '../sledding/sled.ts';
import { TRACKS } from '../elljus/track.ts';
import { areaKey, nearTown, type TownBox } from '../world/stream/towns.ts';
import { watched } from '../version/watch.ts';

type Address = { a: string; x: number; z: number; sx: number; sz: number; yaw: number; b?: string };
type Street = { s: string; x: number; z: number; yaw: number; len: number };
type Place = { n: string; kind: string; x: number; z: number };
type Index = { addresses: Address[]; streets: Street[]; places: Place[] };

export type Hit = { label: string; kind: 'address' | 'street' | 'place'; detail: string; x: number; z: number; yaw: number; key: string;
    /** what else finds it (what kind of place it is) */
    also?: string;
    /** the key of the region's town it is in ('' or none: Älmhult) */
    town?: string;
    place?: TownPlace };

const norm = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

/** A shop, café … in the search: you land in front of its door, facing it. `town`: a town of the
 *  region's, said after what it is ("Pizzeria · Killeberg"). */
export function placeHit(p: TownPlace, town = ''): Hit {
    const word = placeWord(p), d = p.door;
    const at = d ? { x: d.x + 3 * d.nx, z: d.z + 3 * d.nz, yaw: Math.atan2(d.nx, d.nz) } : { x: p.x, z: p.z + 3, yaw: 0 };
    return { label: p.name, kind: 'place', detail: town ? `${word} · ${town}` : word, ...at, key: norm(p.name), place: p,
        ...(town ? { town: areaKey(town), also: `${norm(word)} ${norm(town)}` } : { also: norm(word) }) };
}

/** The hits of an addresses.gen.json: its addresses, streets and named places (`town`: the town's
 *  name, said after what each is, for a town of the region). */
export function addressHits(d: Index, town = '', skip: Set<string> = new Set()): Hit[] {
    const hits: Hit[] = [], of = town ? ` · ${town}` : '';
    // a town's hit is found by the town's name too ("storgatan 1 osby"), and says it: the link after a jump
    const t = town ? { town: areaKey(town), also: norm(town) } : {};
    for (const a of d.addresses) hits.push({ label: a.a, kind: 'address', detail: 'address' + of, x: a.sx, z: a.sz, yaw: a.yaw, key: norm(a.a), ...t });
    for (const s of d.streets) hits.push({ label: s.s, kind: 'street', detail: 'street' + of, x: s.x, z: s.z, yaw: s.yaw, key: norm(s.s), ...t });
    for (const p of d.places) if (!skip.has(norm(p.n))) hits.push({ label: p.n, kind: 'place', detail: p.kind.replace(/_/g, ' ') + of, x: p.x, z: p.z + 12, yaw: 0, key: norm(p.n), ...t });
    return hits;
}

/** The places to sled, ride and ski at, found by name and by what one does there: a sledding hill
 *  (at its foot, facing up) and a lit track (at its start, facing the way it runs). */
export function slopeHits(): Hit[] {
    const hit = (label: string, detail: string, also: string, at: { x: number; z: number; yaw: number }): Hit =>
        ({ label, kind: 'place', detail, x: at.x, z: at.z, yaw: at.yaw, key: norm(label), also: norm(`${detail} ${also}`) });
    return [
        ...SLED_HILLS.map((h) => hit(h.name, 'Pulka och MTB', 'pulkabacke kulle åka cykel cykla mountainbike led', footOf(h))),
        ...TRACKS.map((t) => { const [x, z, x1, z1] = t.pts; return hit(t.name, 'Skidor och löpning', 'elljusspår skidspår längdskidor åka jogga motionsspår', { x, z, yaw: Math.atan2(-(x1 - x), -(z1 - z)) }); }),
    ];
}

/** What ?at= says for a hit: a town's says the town too, so the link finds that one and not Älmhult's. */
export const atText = (h: Hit): string => {
    const name = h.town ? towns.find((t) => areaKey(t.name) === h.town)?.name : undefined;
    return name ? `${h.label} ${name}` : h.label;
};

const towns = region.towns as (TownBox & { x: number; z: number })[];
/** the towns' addresses, each its own chunk, fetched when the search opens */
const townAddresses = import.meta.glob<{ default: Index }>('../../../../town/areas/*/addresses.gen.json');
const addressesOf = (key: string) => townAddresses[`../../../../town/areas/${key}/addresses.gen.json`];

/** The region's towns themselves, found by name from anywhere: you land at the town's middle (its
 *  station). Only those built (with data in town/areas/<key>/: `has`), so nobody lands where there is no ground. */
export const townHits = (list = towns, has: (key: string) => boolean = (k) => addressesOf(k) !== undefined, home = 'Älmhult'): Hit[] =>
    list.filter((t) => t.name !== home && has(areaKey(t.name)))
        .map((t) => ({ label: t.name, kind: 'place' as const, detail: 'ort', x: t.x, z: t.z, yaw: 0, key: norm(t.name) }));

/** Fetches the lists the search finds things in, Älmhult's and every built town's, each on its own:
 *  `more` gets everything that has come, again after each list (a failed one is left out and fetched
 *  anew at the next open). Resolves with all of them once each has come or failed. */
export function loadIndex(more: (hits: Hit[]) => void = () => {}, lists = searchLists): Promise<Hit[]> {
    const parts: (Hit[] | null)[] = lists.map(() => null);
    const done = (i: number, hits: Hit[]) => { parts[i] = hits; const all = parts.flatMap((p) => p ?? []); more(all); return all; };
    return Promise.all(lists.map((l, i) => l.load().then((h) => done(i, h), (e) => {
        l.forget();
        console.warn(`search: the list of ${l.name} didn't come`, e);
        return done(i, []);
    }))).then(() => parts.flatMap((p) => p ?? []));
}

/** One list the search loads: kept once it has come with something in it, forgotten when it failed. */
export type List = { name: string; load: () => Promise<Hit[]>; forget: () => void };
export function searchList(name: string, fetch: () => Promise<Hit[]>): List {
    let p: Promise<Hit[]> | null = null;
    const forget = () => { p = null; };
    return { name, forget, load: () => (p ??= fetch().then((h) => { if (!h.length) forget(); return h; })) };
}

export const searchLists: List[] = [
    // in the order they always were: addresses, streets, places, then the towns, then each town's
    searchList('Älmhult', () => Promise.all([watched(() => import('../../../../town/addresses.gen.json'))(), loadPlaces()]).then(([m, places]) => {
        const d = (m.default ?? m) as unknown as Index, named = new Set(places.map((p) => norm(p.name)));
        const own = addressHits({ ...d, places: [] }), extra = addressHits({ addresses: [], streets: [], places: d.places }, '', named);
        return [...own, ...places.map((p) => placeHit(p)), ...slopeHits(), ...extra, ...townHits()];
    })),
    // a town's shops, cafés … (with their doors and hours) and its addresses, each a list of its own
    ...towns.filter((t) => t.name !== 'Älmhult').map((t) => searchList(`${t.name}: places`, () =>
        // (loadTownPlaces never fails: [] then, which isn't kept, so the next open asks again)
        loadTownPlaces(areaKey(t.name)).then((ps) => ps.map((p) => placeHit(p, t.name))))),
    ...towns.filter((t) => addressesOf(areaKey(t.name))).map((t) => searchList(t.name, () =>
        // its named places once: as places when it has them (loadTownPlaces never fails: [] then)
        Promise.all([addressesOf(areaKey(t.name))!(), loadTownPlaces(areaKey(t.name))])
            .then(([m, ps]) => addressHits(m.default, t.name, new Set(ps.map((p) => norm(p.name))))))),
];

/** The key of the town a player at (x, z) is in, or near ('': Älmhult, or between the towns): its hits come first. */
export const townAt = (x: number, z: number): string => nearTown(towns, (k) => addressesOf(k) !== undefined, x, z, '');

const RANK = { address: 0, street: 1, place: 2 };

/** `here`: the key of the town the player is in ('': Älmhult); its hits go before another town's alike. */
export function search(hits: Hit[], query: string, limit = 8, here = ''): Hit[] {
    const q = norm(query.trim());
    if (!q) return [];
    const run = (tokens: string[], streetsFirst = false) => hits
        .filter((h) => tokens.every((t) => h.key.includes(t) || h.also?.includes(t)))
        .map((h) => ({ h, score: (h.key.startsWith(tokens[0]) ? 0 : 10) + (h.key === q ? -20 : 0) + (streetsFirst && h.kind === 'street' ? -5 : RANK[h.kind]) + ((h.town ?? '') === here ? 0 : 3) + h.key.length / 100 }))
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

/** The page's link after a jump to `h`: ?at= says it, and a ?pos= from before goes (it wins over ?at=). */
export function linkAfter(href: string, h: Hit): string {
    const url = new URL(href);
    url.searchParams.delete('pos');
    url.searchParams.set('at', atText(h));
    return url.toString();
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
