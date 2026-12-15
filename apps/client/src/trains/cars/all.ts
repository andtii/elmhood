// What makes each railway car's model. Each kind of train has a file of its own here; its photos and
// what is guessed: refs.md. The game has them made in a worker (modelWorker.ts).
import type { CarType } from '../models.ts';
import type { CarModel } from './car.ts';
import { diesel } from './diesel.ts';
import { gods } from './gods.ts';
import { krosatag } from './krosatag.ts';
import { oresund } from './oresund.ts';
import { pagatag } from './pagatag.ts';
import { sj } from './sj.ts';
import { snalltaget } from './snalltaget.ts';
import { x2000 } from './x2000.ts';
import { x55 } from './x55.ts';

const MAKE: Record<CarType, () => CarModel> = {
    pagaEnd: pagatag.end,
    pagaMid: pagatag.mid,
    pagaLow: pagatag.low,
    x31First: oresund.first,
    x31Mid: oresund.mid,
    x31Second: oresund.second,
    x11: krosatag.plain,
    x11Panto: krosatag.panto,
    x2Power: x2000.power,
    x2Coach: x2000.coach,
    x2Bistro: x2000.bistro,
    x2Trailer: x2000.trailer,
    x55Panto: x55.panto,
    x55Mid: x55.mid,
    x55End: x55.end,
    rc6: sj.rc6,
    sjSeats: sj.seats,
    sjLift: sj.lift,
    sjSleeper: sj.sleeper,
    sjCouchette: sj.couchette,
    snLoco: snalltaget.vectron,
    snNames: snalltaget.names,
    snTowns: snalltaget.towns,
    snKrog: snalltaget.krog,
    rd2: gods.rd2,
    diesel,
    coilRed: gods.coilRed,
    coilBlue: gods.coilBlue,
    boxRed: gods.boxRed,
    boxMixed: gods.boxMixed,
    timber: gods.timber,
};

const made = new Map<CarType, CarModel>();
/** A car's model, made on the spot the first time. */
export function carModel(t: CarType): CarModel {
    let m = made.get(t);
    if (!m) made.set(t, (m = MAKE[t]()));
    return m;
}
