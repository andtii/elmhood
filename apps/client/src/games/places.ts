// The places to play that have no lobby of their own, for Alla spel: a row each that takes one there. They are the
// map's own marks (map/pois.ts), so each has its name, colours and landing from one place; only the line of
// words is written here. Pure, tested.
import { gamePois, parkPois, towerPoi, type Poi } from '../map/pois.ts';
import { GAME_SPOTS } from './spots.ts';
import { PARKS } from '../skateboard/parks.ts';
import { DOOR } from '../glide/site.ts';
import { wishGym } from '../gym/wish.ts';

/** `start`: it begins by itself once one is there; `list`: its top list (topLists.ts). */
export type PlayPlace = { poi: Poi; about: string; start?: () => void; list?: string };

const spots = (kind: string, id?: string) => gamePois(GAME_SPOTS.filter((s) => s.kind === kind && (!id || s.id === id)));
const rows = (about: string, pois: Poi[]): PlayPlace[] => pois.map((poi) => ({ poi, about }));

/** `snow`: whether the hills have any, as on the map. */
export const playPlaces = (snow: boolean): PlayPlace[] => [
    ...rows('Spelautomater, dart och mer', spots('arcade')),
    ...rows('Skidor när det är snö, löpning annars', spots('elljus')),
    // at the hill's foot, where the pulkor or the bicycles are: beside the lift
    ...rows(snow ? 'Pulka nerför backen, linbana upp' : 'Cykla och hoppa nerför backen, linbana upp',
        spots('paradis', snow ? 'paradis-pulkor' : 'paradis-cyklar').map((p) => ({ ...p, name: 'Paradisbacken' }))),
    ...rows('Snowboard och skidor genom portalen', spots('paradis', 'paradis-fjallet')),
    ...rows('Flyg över hela kommunen', spots('flyg')),
    ...rows('BMX inomhus på fyra våningar', spots('bmx')),
    ...rows('Ett pass på två minuter: häng, håll balansen och hoppa', spots('utegym')).map((p) => ({ ...p, start: wishGym, list: 'utegym' })),
    ...rows('Hiss upp, fallskärm eller vingar ner', [towerPoi(DOOR)]),
    ...rows('Skateboard, longboard och sparkcykel', parkPois(PARKS)),
];
