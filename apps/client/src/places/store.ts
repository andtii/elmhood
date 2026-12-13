// The town's places on this client: which there are, and what time of the week it is for them.
// Älmhult's are town/places.gen.json (pipeline), read once when the game starts. A town of the
// region's (town/areas/<key>/places.gen.json) come with the first of its tiles (tileIndex.ts), so a
// player in Älmhult never downloads them; the search fetches them all the first time it is used.
import { isOpen, type TownPlace, type TownTime } from '@elmhood/protocol';
import region from '../../../../town/region.json';
import { environment } from '../sky/environment.ts';
import { areaKey, townOfTile, type TownBox } from '../world/stream/towns.ts';
import { mergePlaces } from './towns.ts';

export const PLACES_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('places') === 'off';

/** Every place this client has: Älmhult's, then those of the towns it has come near. */
export const places: { list: TownPlace[] } = { list: [] };
let loading: Promise<TownPlace[]> | null = null;
let own: TownPlace[] = [];
const towns = new Map<string, TownPlace[]>();
const listeners = new Set<(list: TownPlace[]) => void>();

function changed() {
    places.list = mergePlaces(own, towns);
    for (const f of listeners) f(places.list);
}

/** `f` with the places now (once Älmhult's are in) and again each time a town's come. */
export function onPlaces(f: (list: TownPlace[]) => void): () => void {
    listeners.add(f);
    void loadPlaces().then(() => { if (listeners.has(f)) f(places.list); });
    return () => { listeners.delete(f); };
}

/** Älmhult's places (town/places.gen.json), fetched once; `places.list` has them and the towns'. */
export function loadPlaces(): Promise<TownPlace[]> {
    loading ??= import('../../../../town/places.gen.json').then((m) => {
        own = ((m.default ?? m) as unknown as { places: TownPlace[] }).places;
        changed();
        return own;
    });
    return loading;
}

const townFiles = import.meta.glob<{ default: { places: TownPlace[] } }>('../../../../town/areas/*/places.gen.json');
const fileOf = (key: string) => townFiles[`../../../../town/areas/${key}/places.gen.json`];
const townLoads = new Map<string, Promise<TownPlace[]>>();
const boxes = region.towns as TownBox[];

/** A town's places (`key`: its folder in town/areas/), fetched once; [] for a town without any. */
export function loadTownPlaces(key: string): Promise<TownPlace[]> {
    const file = fileOf(key);
    if (!file) return Promise.resolve([]);
    let p = townLoads.get(key);
    if (!p) {
        p = file().then(async (m) => {
            const list = ((m.default ?? m) as { places: TownPlace[] }).places;
            await loadPlaces();                 // Älmhult's first, so the list keeps its order
            towns.set(key, list);
            changed();
            return list;
        }).catch(() => { townLoads.delete(key); return []; });
        townLoads.set(key, p);
    }
    return p;
}

/** The places of the town tile (tx, ty) lies in, if it has any (with its first tile: tileIndex.ts). */
export const loadPlacesOfTile = (tx: number, ty: number): Promise<TownPlace[]> => {
    const key = townOfTile(boxes, tx, ty);
    return key ? loadTownPlaces(key) : Promise.resolve([]);
};

/** Every town's places, by the town's name, for the search: fetched the first time it asks. */
export function allTownPlaces(): Promise<{ town: string; list: TownPlace[] }[]> {
    return Promise.all(boxes.filter((t) => fileOf(areaKey(t.name))).map((t) => loadTownPlaces(areaKey(t.name)).then((list) => ({ town: t.name, list }))));
}

/** For checks only (probe.ts): another time of the week for the places, not the town's. */
export const pretend: { time: TownTime | null } = { time: null };
const now: TownTime = { day: 0, min: 0 };

/** The time of the week the places go by: the town's (sky/environment.ts, so ?time= and ?date= too). */
export function placeTime(): TownTime {
    if (pretend.time) return pretend.time;
    now.day = environment.weekday - 1;
    now.min = Math.floor(environment.hour * 60);
    return now;
}

export const openNow = (p: TownPlace): boolean => isOpen(p, placeTime());
