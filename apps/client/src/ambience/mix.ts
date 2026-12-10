// How loud each layer of the soundscape is, from the place (sense.ts) and the air (air.ts):
// pure, tested. Levels are 0..1 per layer; each layer's own gain is in engine.ts.
import { clamp01, ramp, type Air } from './air.ts';
import type { Place } from './sense.ts';

export const LAYERS = ['air', 'town', 'leaves', 'wind', 'water', 'rails', 'crickets', 'room', 'rain', 'roof'] as const;
export type Layer = typeof LAYERS[number];
export type Levels = Record<Layer, number>;
export const silence = (): Levels => ({ air: 0, town: 0, leaves: 0, wind: 0, water: 0, rails: 0, crickets: 0, room: 0, rain: 0, roof: 0 });

/** How much goes on in town at a Swedish hour, 0..1: quiet at night, a steady day. */
export function bustle(hour: number): number {
    return 0.15 + 0.85 * ramp(hour, 5, 8) * ramp(hour, 24, 18.5);
}

/** How much leaf there is on the broadleaves, 0..1, by the day of the year (none in winter). */
export const leafiness = (doy: number) => ramp(doy, 115, 145) * ramp(doy, 312, 275);

/** How much the bush crickets (vårtbitare) sing: warm dark evenings from July to mid-September. */
export function cricketing(a: Air): number {
    return ramp(a.doy, 180, 200) * ramp(a.doy, 268, 245) * ramp(a.sun, 4, -3) * ramp(a.temp, 8, 15) * (1 - clamp01(a.rain * 1.5)) * ramp(a.wind, 9, 4);
}

export function mix(p: Place, a: Air, out: Levels): Levels {
    const w = clamp01(a.wind / 14);
    const conifers = p.woods * 0.6; // spruces and pines sough all year
    const leaf = Math.max(p.trees * leafiness(a.doy), conifers, p.trees * 0.15);
    out.air = 0.35 + 0.4 * w;
    out.town = (0.15 + 0.85 * Math.max(p.town, p.homes * 0.35)) * (0.4 * bustle(a.hour) + 0.6 * p.traffic) * (1 - 0.6 * p.woods);
    out.leaves = leaf * (0.12 + 0.88 * Math.pow(w, 0.9));
    out.wind = w < 0.15 ? 0 : Math.pow(w, 1.6) * (1 - 0.4 * p.town);
    out.water = p.water * (0.45 + 0.55 * w) * (1 - 0.8 * ramp(a.temp, 0, -8)); // ice on the lake
    out.rails = p.rails;
    out.crickets = cricketing(a) * clamp01(0.25 + p.trees + p.homes * 0.5) * (1 - 0.7 * p.town);
    out.room = p.hall;
    const rain = Math.pow(clamp01(a.rain), 0.6);
    out.rain = rain * (1 - p.hall);
    out.roof = rain * p.hall;
    return out;
}

/** How still snow makes the town, 0..1: what lies on the ground soaks sound up, falling snow too. */
export const snowHush = (a: Air) => clamp01(Math.max(a.snow, a.snowfall * 0.6));
/** The gain of everything in that stillness. */
export const hushGain = (hush: number) => 1 - 0.35 * hush;
/** The highest pitch (Hz) heard outdoors: dull in snow, duller from inside a hall. */
export const brightness = (hall: number, hush: number) => (hall ? 700 : 20000 * Math.pow(0.22, hush));

/** How far down the soundscape goes for what must stay clear: a voice, the radio, your own mic. */
export function duck(voice: boolean, radio: boolean, talking: boolean): number {
    return Math.min(voice ? 0.35 : 1, radio ? 0.45 : 1, talking ? 0.5 : 1);
}

/** The gain of a sound `d` metres away that carries `reach` metres. */
export function carry(d: number, reach: number): number {
    if (!(d < reach)) return 0;
    const u = 1 - d / reach;
    return u * u;
}

/** Where a sound `dx, dz` metres off is heard, -1 (left) .. 1 (right), looking along (fx, fz). */
export function panOf(dx: number, dz: number, fx: number, fz: number): number {
    const d = Math.hypot(dx, dz), f = Math.hypot(fx, fz);
    if (d < 0.01 || f < 0.01) return 0;
    // right of (fx, fz) is (-fz, fx); softer close by, where a source fills both ears
    return ((-fz * dx + fx * dz) / (d * f)) * 0.85 * Math.min(1, d / 4);
}
