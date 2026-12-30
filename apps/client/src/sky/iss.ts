// The space station over Älmhult: where it stands, whether one can see it (the sun on it, dark here, high enough), when it
// next comes, and what is said two minutes before. Pure, tested; asking for its orbit and showing it: Iss.tsx.
import { orbit, readElements, type Vec } from './sgp4.ts';
import { LAT, LON, siderealAt, sunAt, sunLongitude, OBLIQUITY, type SkyPos } from './sun.ts';

const RAD = Math.PI / 180, MIN = 60_000, HOUR = 60 * MIN;
/** From this high up (degrees) one sees it over houses and trees; and the sun is at least this far down. */
export const ISS_UP = 10, ISS_DARK = -6;
/** How long before it comes one is told (ms), and how old its elements may be: it is steered now and then. */
export const ISS_LEAD = 2 * MIN, ISS_OLD = 14 * 24 * HOUR;

/** Here, on the flattened Earth, km from its middle: out from the axis, and up along it. */
const E2 = 0.00669437999014, N = 6378.137 / Math.sqrt(1 - E2 * Math.sin(LAT * RAD) ** 2);
const OUT = (N + 0.15) * Math.cos(LAT * RAD), ALONG = (N * (1 - E2) + 0.15) * Math.sin(LAT * RAD);

export type IssAt = SkyPos & { /** km */ far: number; /** does the sun reach it? */ sunlit: boolean };
export type Pass = { start: number; end: number; /** the highest of what one sees of it (degrees) */ top: number; /** where it comes into view */ azimuth: number };

export class Station {
    private readonly at: (ms: number, out?: Vec) => Vec | null;
    readonly epoch: number;
    private readonly old: number;
    private readonly r: Vec = { x: 0, y: 0, z: 0 };
    private readonly sun: SkyPos = { elevation: 0, azimuth: 0 };
    private constructor(at: (ms: number, out?: Vec) => Vec | null, epoch: number, old: number) { this.at = at; this.epoch = epoch; this.old = old; }

    /** `old`: how far from its elements' moment it is still told of (ms). */
    static from(line1: string, line2: string, old = ISS_OLD): Station | null {
        const e = readElements(line1, line2);
        return e && new Station(orbit(e), e.epoch, old);
    }

    /** Where it is at a moment, or null when its elements are too old (or too new) for that. */
    look(ms: number, out: IssAt = { elevation: 0, azimuth: 0, far: 0, sunlit: false }): IssAt | null {
        const r = Math.abs(ms - this.epoch) < this.old ? this.at(ms, this.r) : null;
        if (!r) return null;
        // turned with the Earth, so that x is straight out under our meridian
        const th = siderealAt(ms) + LON * RAD, c = Math.cos(th), s = Math.sin(th), la = LAT * RAD;
        const x = c * r.x + s * r.y - OUT, east = c * r.y - s * r.x, z = r.z - ALONG;
        const up = Math.cos(la) * x + Math.sin(la) * z, north = Math.cos(la) * z - Math.sin(la) * x;
        out.far = Math.hypot(x, east, z);
        out.elevation = Math.asin(up / out.far) / RAD;
        out.azimuth = (Math.atan2(east, north) / RAD + 360) % 360;
        // the Earth's shadow, as a tube away from the sun
        const l = sunLongitude(ms), sx = Math.cos(l), sy = Math.sin(l) * Math.cos(OBLIQUITY), sz = Math.sin(l) * Math.sin(OBLIQUITY);
        const p = r.x * sx + r.y * sy + r.z * sz;
        out.sunlit = p > 0 || Math.hypot(r.x - p * sx, r.y - p * sy, r.z - p * sz) > 6371;
        return out;
    }

    /** Can one see it from here at `ms`, if there are no clouds? `out` is where it is. */
    seen(ms: number, out?: IssAt): boolean {
        const p = this.look(ms, out);
        return !!p && p.elevation >= ISS_UP && p.sunlit && sunAt(ms, this.sun).elevation < ISS_DARK;
    }

    /** The first time one sees it that ends after `from` and begins before `to`. */
    next(from: number, to: number): Pass | null {
        const p: IssAt = { elevation: 0, azimuth: 0, far: 0, sunlit: false };
        // it is over the horizon for some ten minutes: a look every minute finds it, and every five seconds then
        for (let t = from; t < to; t += MIN) {
            if (!this.look(t, p)) return null;
            if (p.elevation < 0) continue;
            let q = t - MIN, pass: Pass | null = null;
            for (; this.look(q, p) && (p.elevation >= 0 || q <= t); q += 5000) {
                if (!this.seen(q, p)) { if (pass) break; continue; }
                pass ??= { start: q, end: q, top: 0, azimuth: p.azimuth };
                pass.end = q; pass.top = Math.max(pass.top, p.elevation);
            }
            if (pass && pass.end > from && pass.start < to) return pass;
            t = Math.max(t, q);
        }
        return null;
    }
}

const WAYS = ['norr', 'nordost', 'öster', 'sydost', 'söder', 'sydväst', 'väster', 'nordväst'];
/** "ISS syns om 2 min, max 34°, titta mot sydväst" */
export function issLine(p: Pass, now: number): string {
    return `ISS syns om ${Math.max(1, Math.round((p.start - now) / MIN))} min, max ${Math.round(p.top)}°, titta mot ${WAYS[Math.round(p.azimuth / 45) % 8]}`;
}

/** How bright it is so far off, as the stars are told: -2 at 1000 km. */
export const issMagnitude = (far: number) => Math.max(-4, Math.min(1, -2 + 5 * Math.log10(far / 1000)));
