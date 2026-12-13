// Every railway car there is: its measures, known without making it, and its model, made the first
// time one is needed. Each kind of train has a file of its own in cars/; its photos and what is
// guessed: cars/refs.md.
import type { CarModel } from './cars/car.ts';
import { gods } from './cars/gods.ts';
import { krosatag } from './cars/krosatag.ts';
import { oresund } from './cars/oresund.ts';
import { pagatag } from './cars/pagatag.ts';
import { sj } from './cars/sj.ts';
import { snalltaget } from './cars/snalltaget.ts';
import { x2000 } from './cars/x2000.ts';

/** Over the couplers (m); x of the pivots it hangs on, the front's and the rear's. */
export type Measures = { len: number; front: number; rear: number };
const car = (len: number, front: number, rear: number, make: () => CarModel) => ({ len, front, rear, make });

export const CARS = {
    pagaEnd: car(20.75, 5.125, -10.375, pagatag.end),
    pagaMid: car(16.4, 8.2, -8.2, pagatag.mid),
    pagaLow: car(16.4, 8.2, -8.2, pagatag.low),
    x31First: car(26.65, 8.625, -9.425, oresund.first),
    x31Mid: car(25.6, 9.1, -9.1, oresund.mid),
    x31Second: car(26.65, 8.625, -9.425, oresund.second),
    x11: car(24.934, 8.75, -8.75, krosatag.plain),
    x11Panto: car(24.934, 8.75, -8.75, krosatag.panto),
    x2Power: car(17.447, 4.475, -4.475, x2000.power),
    x2Coach: car(24.95, 8.85, -8.85, x2000.coach),
    x2Bistro: car(24.95, 8.85, -8.85, x2000.bistro),
    x2Trailer: car(21.98, 7.125, -7.125, x2000.trailer),
    rc6: car(15.52, 3.85, -3.85, sj.rc6),
    sjSeats: car(26.4, 9.25, -9.25, sj.seats),
    sjLift: car(26.4, 9.25, -9.25, sj.lift),
    sjSleeper: car(26.4, 9.25, -9.25, sj.sleeper),
    sjCouchette: car(26.4, 9.25, -9.25, sj.couchette),
    snLoco: car(18.98, 4.75, -4.75, snalltaget.vectron),
    snNames: car(26.4, 9.5, -9.5, snalltaget.names),
    snTowns: car(26.4, 9.5, -9.5, snalltaget.towns),
    snKrog: car(26.4, 9.5, -9.5, snalltaget.krog),
    rd2: car(15.52, 3.85, -3.85, gods.rd2),
    coilRed: car(12.04, 3.5, -3.5, gods.coilRed),
    coilBlue: car(12.04, 3.5, -3.5, gods.coilBlue),
    boxRed: car(19.74, 7.1, -7.1, gods.boxRed),
    boxMixed: car(19.74, 7.1, -7.1, gods.boxMixed),
    timber: car(19.74, 7.1, -7.1, gods.timber),
};

export type CarType = keyof typeof CARS;
export const CAR_TYPES = Object.keys(CARS) as CarType[];

const made = new Map<CarType, CarModel>();
export function carModel(t: CarType): CarModel {
    let m = made.get(t);
    if (!m) made.set(t, (m = CARS[t].make()));
    return m;
}
