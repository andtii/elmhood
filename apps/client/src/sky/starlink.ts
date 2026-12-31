// The newest Starlink satellites one sees over Älmhult: they go in a row for some weeks after their launch. The same rules as the
// space station's (iss.ts): high enough, the sun on them, dark here. Each has its name, but one of a
// few close together. Pure, tested.
import { Station, type IssAt } from './iss.ts';
import type { Seen } from './stars.ts';

/** How often it is looked for which ones are up (ms of the sky's clock): in between only those are moved. */
const LOOK = 1000;
/** They come and go in the Earth's shadow over some seconds. */
const FADE = 4;
/** Two names are no nearer each other than this (the cosine of 8 degrees). */
const APART = Math.cos(8 * Math.PI / 180);

type One = { at: Station; k: number; up: boolean; spot: Seen };

/** Which way something at `p` stands in the world (x east, y up, z south). */
export function wayTo(p: IssAt, out: { x: number; y: number; z: number }) {
    const h = p.elevation * Math.PI / 180, a = p.azimuth * Math.PI / 180;
    out.x = Math.cos(h) * Math.sin(a); out.y = Math.sin(h); out.z = -Math.cos(h) * Math.cos(a);
}

export class Trains {
    readonly all: One[] = [];
    private looked = NaN;
    private readonly p: IssAt = { elevation: 0, azimuth: 0, far: 0, sunlit: false };
    /** `old`: as Station.from's. */
    constructor(sats: readonly (readonly [string, string])[], old?: number) {
        for (const [l1, l2] of sats) {
            const at = Station.from(l1, l2, old);
            if (at) this.all.push({ at, k: 0, up: false, spot: { x: 0, y: 1, z: 0, kind: 1, k: 0, named: false } });
        }
    }

    /** Adds those one sees at `now` (ms) to `out`, `dt` s after the last time. */
    see(now: number, dt: number, out: Seen[]) {
        const look = !(Math.abs(now - this.looked) < LOOK);
        if (look) this.looked = now;
        const named: Seen[] = [];
        for (const o of this.all) {
            if (look) o.up = o.at.seen(now, this.p);
            if (!o.up && o.k <= 0) continue;
            if (!look && !o.at.look(now, this.p)) { o.up = false; o.k = 0; continue; }
            o.k = Math.max(0, Math.min(1, o.k + (o.up ? dt : -dt) / FADE));
            if (o.k <= 0) continue;
            const s = o.spot;
            wayTo(this.p, s);
            s.k = o.k;
            s.named = named.every((n) => n.x * s.x + n.y * s.y + n.z * s.z < APART);
            if (s.named) named.push(s);
            out.push(s);
        }
    }
}
