// Where am I: the line under your name in the corner (Corner.tsx). A game's place if you stand at
// one, else the street you are on (the nearest address's), with a place you stand by, else the
// nearest street a little way off. Pure but for loading the town's addresses and places once.
import { GAME_SPOTS, type GameSpot } from '../games/spots.ts';

export type Pt = { x: number; z: number };
export type Named = Pt & { name: string };

/** At a game's place within this (m). */
export const AT_GAME = 30;
/** On a street: its nearest address within this (m); near one within FAR. */
export const ON_STREET = 70, FAR = 350;
/** By a shop, café or school: within this (m) of its point. */
export const BY_PLACE = 25;

function nearest<T extends Pt>(list: T[], x: number, z: number, within: number): T | null {
    let best: T | null = null, bd = within * within;
    for (const p of list) {
        const d = (p.x - x) ** 2 + (p.z - z) ** 2;
        if (d < bd) { bd = d; best = p; }
    }
    return best;
}

/** What the corner says at (x, z). `streets`: every address point with its street's name. */
export function whereAt(x: number, z: number, streets: Named[], places: Named[], games: GameSpot[] = GAME_SPOTS): string {
    const g = nearest(games, x, z, AT_GAME);
    if (g) return `Vid ${g.name}`;
    const s = nearest(streets, x, z, ON_STREET), p = nearest(places, x, z, BY_PLACE);
    if (s && p) return `${s.name} · vid ${p.name}`;
    if (s) return s.name;
    if (p) return `Vid ${p.name}`;
    const far = nearest(streets, x, z, FAR);
    return far ? `Nära ${far.name}` : 'Utanför stan';
}

/** The town's addresses (their street names) and named places, loaded once, after joining. */
export const town = { streets: [] as Named[], places: [] as Named[], loaded: false };
let loading: Promise<void> | null = null;
export function loadWhere(): Promise<void> {
    loading ??= Promise.all([import('../../../../town/addresses.gen.json'), import('../../../../town/places.gen.json')]).then(([a, p]) => {
        const ad = (a.default ?? a) as unknown as { addresses: { street?: string; x: number; z: number }[] };
        town.streets = ad.addresses.filter((q) => q.street).map((q) => ({ x: q.x, z: q.z, name: q.street! }));
        const pl = (p.default ?? p) as unknown as { places: { name?: string; x: number; z: number }[] };
        town.places = pl.places.filter((q) => q.name).map((q) => ({ x: q.x, z: q.z, name: q.name! }));
        town.loaded = true;
    }, () => { loading = null; });
    return loading;
}
