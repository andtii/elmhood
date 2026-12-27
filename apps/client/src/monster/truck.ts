// The monster truck as one drives it: the taxi's car (taxi/car.ts) with a monster truck's numbers. Big
// wheels and high: it climbs what a taxi can't, goes over grass and gravel as fast as on a street
// (there never more than the street allows), and over a crest it flies.
import { TOP } from '../taxi/ahead.ts';
import { CAR, type CarSpec } from '../taxi/car.ts';

/** Off the streets it may go this fast (m/s): on the track, the gravel, a field. */
export const ROUGH = 40 / 3.6;
export const TRUCK: CarSpec = {
    kind: { ...CAR, accel: 4.2, brake: 8, turn: 1.25, round: 5 },
    top: TOP,
    halfLen: 2.7, halfWid: 1.4, axle: 1.75,
    // (what it feels ahead with stands high, from 1.6 m up: under it the jumps and a crushed car, which its wheels climb;
    // anything higher than its step stops it at its nose, as a taxi)
    boxH: 0.6, boxUp: 2.2,
    step: 0.8, drop: 99, bend: 6.5, rough: ROUGH, air: true,
};
