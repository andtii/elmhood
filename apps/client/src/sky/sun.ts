// Where the sun and the moon stand over Älmhult at a moment, and how much of the moon is lit.
// Low-precision almanac formulas (Meeus, "Astronomical Algorithms"): the sun within about 0.1°,
// the moon within about 1°, plenty for a sky. Pure, tested against the almanac in sky.test.ts.

export const LAT = 56.551, LON = 14.137;

const RAD = Math.PI / 180, DAY = 86_400_000;
export const OBLIQUITY = 23.4397 * RAD;
/** days since J2000 */
const days = (ms: number) => ms / DAY - 10957.5;
/** How far the Earth has turned under the stars (rad, at Greenwich). */
export const siderealAt = (ms: number) => (280.46061837 + 360.98564736629 * days(ms)) * RAD;

/** Degrees: height above the horizon, and the compass direction clockwise from north. */
export type SkyPos = { elevation: number; azimuth: number };

/** Ecliptic longitude and latitude (rad) -> where it stands, with refraction near the horizon. */
function horizontal(ms: number, l: number, b: number, out: SkyPos): SkyPos {
    const ra = Math.atan2(Math.sin(l) * Math.cos(OBLIQUITY) - Math.tan(b) * Math.sin(OBLIQUITY), Math.cos(l));
    const dec = Math.asin(Math.sin(b) * Math.cos(OBLIQUITY) + Math.cos(b) * Math.sin(OBLIQUITY) * Math.sin(l));
    const H = siderealAt(ms) + LON * RAD - ra, phi = LAT * RAD;
    const h = Math.asin(Math.sin(phi) * Math.sin(dec) + Math.cos(phi) * Math.cos(dec) * Math.cos(H)) / RAD;
    const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(phi) - Math.tan(dec) * Math.cos(phi)) / RAD + 180;
    // the air lifts what is near the horizon by about half a degree
    const lift = h > -1 ? 0.017 / Math.tan((h + 10.26 / (h + 5.1)) * RAD) : 0;
    out.elevation = h + lift;
    out.azimuth = ((az % 360) + 360) % 360;
    return out;
}

/** The sun's ecliptic longitude (rad). */
export function sunLongitude(ms: number): number {
    const d = days(ms), M = (357.5291 + 0.98560028 * d) * RAD;
    return M + (1.9148 * Math.sin(M) + 0.02 * Math.sin(2 * M) + 0.0003 * Math.sin(3 * M)) * RAD + (102.9372 + 180) * RAD;
}

export function sunAt(ms: number, out: SkyPos = { elevation: 0, azimuth: 0 }): SkyPos {
    return horizontal(ms, sunLongitude(ms), 0, out);
}

export type MoonPos = SkyPos & { /** lit share of the disc, 0 new .. 1 full */ lit: number };

export function moonAt(ms: number, out: MoonPos = { elevation: 0, azimuth: 0, lit: 0 }): MoonPos {
    const d = days(ms);
    const L = (218.316 + 13.176396 * d) * RAD, M = (134.963 + 13.064993 * d) * RAD, F = (93.272 + 13.22935 * d) * RAD;
    const Ms = (357.5291 + 0.98560028 * d) * RAD, D = (297.85 + 12.190749 * d) * RAD;
    const l = L + (6.289 * Math.sin(M) + 1.274 * Math.sin(2 * D - M) + 0.658 * Math.sin(2 * D) + 0.214 * Math.sin(2 * M) - 0.186 * Math.sin(Ms)) * RAD;
    const b = 5.128 * Math.sin(F) * RAD;
    horizontal(ms, l, b, out);
    out.lit = (1 - Math.cos(b) * Math.cos(l - sunLongitude(ms))) / 2;
    return out;
}

/** 0 at night .. 1 in full day, smoothly through dawn and dusk. */
export function daylightOf(elevation: number): number {
    const t = Math.max(0, Math.min(1, (elevation + 6) / 12));
    return t * t * (3 - 2 * t);
}
