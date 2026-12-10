// The town's places on this client: which there are, and what time of the week it is for them.
// The data is town/places.gen.json (pipeline), read once when the game starts.
import { isOpen, type TownPlace, type TownTime } from '@elmhood/protocol';
import { environment } from '../sky/environment.ts';

export const PLACES_OFF = typeof location !== 'undefined' && new URLSearchParams(location.search).get('places') === 'off';

export const places: { list: TownPlace[] } = { list: [] };
let loading: Promise<TownPlace[]> | null = null;

export function loadPlaces(): Promise<TownPlace[]> {
    loading ??= import('../../../../town/places.gen.json').then((m) => {
        places.list = ((m.default ?? m) as unknown as { places: TownPlace[] }).places;
        return places.list;
    });
    return loading;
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
