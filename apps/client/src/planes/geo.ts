// Pure helpers for the planes (tested): WGS84 -> world, dead reckoning, how big and how loud.
import { type Plane } from '@elmhood/protocol';

// The world frame (town/grid.json): SWEREF 99 TM metres around the station, x east, z = -north.
const LAT0 = 56.5509334, LON0 = 14.1369001;
const RAD = Math.PI / 180;
const M_LAT = 111132.92 - 559.82 * Math.cos(2 * LAT0 * RAD);
const M_LON = 111412.84 * Math.cos(LAT0 * RAD);
/** Grid north is turned from true north by the meridian convergence (central meridian 15° E). */
export const CONVERGENCE = (LON0 - 15) * Math.sin(LAT0 * RAD) * RAD;   // radians, about -0.72°
const CA = Math.cos(-CONVERGENCE), SA = Math.sin(-CONVERGENCE);
const EARTH_R = 6371000 / 0.87;    // with the usual refraction

/** WGS84 -> world x/z (a local tangent plane turned onto the grid; metres off over 50 km, fine for the sky). */
export function toWorld(lat: number, lon: number): { x: number; z: number } {
    const e = (lon - LON0) * M_LON, n = (lat - LAT0) * M_LAT;
    return { x: e * CA + n * SA, z: -(-e * SA + n * CA) };
}

export type Place = { x: number; y: number; z: number; yaw: number };

/** Longest we move a plane on from its last report (after that it is left where it was; the server lets a list this old go). */
export const MAX_GUESS_S = 300;
/** One that climbs or descends is taken no higher and no lower than this (m) by our guess alone: it levels out, or lands somewhere. */
const HIGHEST = 13000, LOWEST = 600;

/** Where a plane is at server time `t` (ms): its last report moved on along its track. */
export function placeAt(p: Plane, t: number, out: Place): Place {
    const dt = Math.max(0, Math.min(MAX_GUESS_S, (t - p.at) / 1000));
    const w = toWorld(p.lat, p.lon);
    const az = p.trk * RAD - CONVERGENCE;          // track on the grid, clockwise from grid north
    out.x = w.x + Math.sin(az) * p.gs * dt;
    out.z = w.z - Math.cos(az) * p.gs * dt;
    out.y = Math.max(Math.min(p.alt, LOWEST), Math.min(Math.max(p.alt, HIGHEST), p.alt + p.vs * dt));
    out.yaw = -az;                                  // a model with its nose along -z
    return out;
}

/** How far the ground curves away below a straight line `d` metres long. */
export const curveDrop = (d: number) => (d * d) / (2 * EARTH_R);

/** Rough length in metres from the ADS-B category (and helicopters). */
export function lengthOf(p: Pick<Plane, 'cat'>): number {
    switch (p.cat) {
        case 'A1': return 10;
        case 'A2': return 18;
        case 'A3': return 38;
        case 'A4': return 47;
        case 'A5': return 65;
        case 'A6': return 20;
        case 'A7': return 13;
        default: return 35;
    }
}

/** Contrails behind fast planes high up. */
export const hasContrail = (p: Pick<Plane, 'alt' | 'gs'>) => p.alt > 7500 && p.gs > 150;

/**
 * How loud a plane is, 0..1, from its slant distance: a quiet rumble even from cruise height
 * (11 km about 0.12), louder as it gets close. Light planes and helicopters a bit quieter.
 */
export function loudness(slant: number, cat = ''): number {
    const l = 1 / (1 + (slant / 4000) ** 2);
    return cat === 'A1' || cat === 'A7' ? l * 0.6 : l;
}

/** Great-circle distance in km. */
export function km(lat1: number, lon1: number, lat2: number, lon2: number): number {
    const a = Math.sin(((lat2 - lat1) * RAD) / 2) ** 2 + Math.cos(lat1 * RAD) * Math.cos(lat2 * RAD) * Math.sin(((lon2 - lon1) * RAD) / 2) ** 2;
    return 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(a)));
}

/**
 * Whether a route is believable for a plane here: the way from `from` past the plane to `to` is
 * at most a fifth (plus 300 km) longer than flying straight. Route databases go stale (a flight
 * number reused on another route), and a wrong destination is worse than none.
 */
export function routeFits(p: Pick<Plane, 'lat' | 'lon' | 'route'>): boolean {
    const r = p.route;
    if (!r || !r.from || !r.to) return false;
    const direct = km(r.fromLat, r.fromLon, r.toLat, r.toLon);
    return km(r.fromLat, r.fromLon, p.lat, p.lon) + km(p.lat, p.lon, r.toLat, r.toLon) <= direct * 1.2 + 300;
}
