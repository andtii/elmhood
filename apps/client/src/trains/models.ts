// Every railway car there is, by its measures. Their models: cars/all.ts, made in a worker
// (modelWorker.ts), so none of that is in the game's own script.

/** Over the couplers (m); x of the pivots it hangs on, the front's and the rear's. */
export type Measures = { len: number; front: number; rear: number };
const car = (len: number, front: number, rear: number): Measures => ({ len, front, rear });

export const CARS = {
    pagaEnd: car(20.75, 5.125, -10.375),
    pagaMid: car(16.4, 8.2, -8.2),
    pagaLow: car(16.4, 8.2, -8.2),
    x31First: car(26.65, 8.625, -9.425),
    x31Mid: car(25.6, 9.1, -9.1),
    x31Second: car(26.65, 8.625, -9.425),
    x11: car(24.934, 8.75, -8.75),
    x11Panto: car(24.934, 8.75, -8.75),
    x2Power: car(17.447, 4.475, -4.475),
    x2Coach: car(24.95, 8.85, -8.85),
    x2Bistro: car(24.95, 8.85, -8.85),
    x2Trailer: car(21.98, 7.125, -7.125),
    x55Panto: car(26.95, 9.325, -9.675),
    x55Mid: car(26.6, 9.5, -9.5),
    x55End: car(26.95, 9.325, -9.675),
    rc6: car(15.52, 3.85, -3.85),
    sjSeats: car(26.4, 9.25, -9.25),
    sjLift: car(26.4, 9.25, -9.25),
    sjSleeper: car(26.4, 9.25, -9.25),
    sjCouchette: car(26.4, 9.25, -9.25),
    snLoco: car(18.98, 4.75, -4.75),
    snNames: car(26.4, 9.5, -9.5),
    snTowns: car(26.4, 9.5, -9.5),
    snKrog: car(26.4, 9.5, -9.5),
    rd2: car(15.52, 3.85, -3.85),
    diesel: car(15.4, 4.2, -4.2),
    coilRed: car(12.04, 3.5, -3.5),
    coilBlue: car(12.04, 3.5, -3.5),
    boxRed: car(19.74, 7.1, -7.1),
    boxMixed: car(19.74, 7.1, -7.1),
    timber: car(19.74, 7.1, -7.1),
};
export type CarType = keyof typeof CARS;
export const CAR_TYPES = Object.keys(CARS) as CarType[];
