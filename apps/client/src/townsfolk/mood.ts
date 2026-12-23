// How the weather and the player change what people do and wear. Pure, tested.
import { hashString } from '@elmhood/protocol';
import type { CharacterLook } from '../kuller/look.ts';
import { KNIT } from '../kuller/look.ts';
import type { Weather } from '../sky/weather.ts';
import { rng } from '../world/nature/rand.ts';
import type { Walk } from './plan.ts';

/** A number 0..1 that stays the same for `key`. */
export const chance = (key: string) => rng(hashString(key))();

/** Does somebody stay in (or take the car) rather than take walk `w` in this weather? Whoever does, does so all day. */
export function staysIn(w: Pick<Walk, 'p' | 'day' | 'must' | 'bike'>, a: Weather): boolean {
    let bad = 0.55 * a.rain + 0.3 * a.snowfall + (a.airTemperature < -8 ? 0.2 : 0) + (a.wind > 12 ? 0.15 : 0);
    // work, school and the dog don't wait
    if (w.must) bad *= 0.4;
    if (w.bike) bad += 0.3 * a.rain + 0.5 * Math.max(a.snowCover, a.ice * 0.7);
    return bad > 0 && chance(`in:${w.p.id}:${w.day}`) < bad;
}

/**
 * Does somebody sit out on a bench (walk `w`, to one) in this weather? Only when nothing falls and
 * the wind is light; all who would at 12 °C or more, a fifth of them at freezing, none below -3 °C.
 */
export function sitsOut(w: Pick<Walk, 'id'>, a: Weather): boolean {
    if (a.rain > 0.05 || a.snowfall > 0.05 || a.wind > 9) return false;
    return chance(`sit:${w.id}`) < Math.max(0, Math.min(1, (a.airTemperature + 3) / 15));
}

/** How much quicker than usual people walk. */
export function hurry(w: Pick<Walk, 'bike'>, a: Weather): number {
    return w.bike ? 1 : 1 + 0.18 * Math.max(a.rain, a.snowfall) + (a.airTemperature < -5 ? 0.05 : 0);
}

/** Does this person put an umbrella up? */
export function umbrella(id: number, w: Pick<Walk, 'bike' | 'along' | 'p' | 'speed'>, rain: number, snowfall: number): boolean {
    if (w.bike || w.along === 'pram' || w.along === 'post' || w.along === 'child' || w.p.role === 'child' || w.speed > 2.2) return false;
    return chance(`umbrella:${id}`) < (rain > 0.12 ? 0.65 : snowfall > 0.3 ? 0.12 : 0);
}

export type Wear = 'cold' | 'mild' | 'warm';
export const wearAt = (celsius: number): Wear => (celsius < 5 ? 'cold' : celsius < 17 ? 'mild' : 'warm');

/** Look `l` dressed for the temperature; `key`: whose it is. */
export function dressed(l: CharacterLook, wear: Wear, key: string): CharacterLook {
    const r = rng(hashString(`wear:${key}`)), look = { ...l, accessories: [...l.accessories] };
    const u = r(), v = r(), w = r();
    const scarf = (on: boolean) => {
        look.accessories = look.accessories.filter((a) => a !== 'scarf');
        if (on) look.accessories.push('scarf');
    };
    if (wear === 'cold') {
        look.top = 'jacket';
        look.bottom = 'trousers';
        if (look.hat !== 'none' || u < 0.6) look.hat = 'beanie';
        scarf(v < 0.55);
        look.knit = KNIT[Math.floor(w * KNIT.length)].value;
    } else if (wear === 'mild') {
        if (look.bottom === 'shorts') look.bottom = 'trousers';
        if (look.hat === 'sunhat' || (look.hat === 'beanie' && u < 0.6)) look.hat = 'none';
        scarf(look.accessories.includes('scarf') && v < 0.4);
    } else {
        look.top = u < 0.75 ? 'tshirt' : 'hoodie';
        if (look.bottom === 'trousers' && v < 0.5) look.bottom = 'shorts';
        look.hat = w < 0.2 ? 'sunhat' : w < 0.4 ? 'cap' : 'none';
        scarf(false);
    }
    return look;
}
