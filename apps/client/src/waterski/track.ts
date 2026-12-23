// The water skiers' way off Bökhult (docs/design/waterski.md), pure, tested on the real lake: a lead out from the jetty, then
// a loop round and round, clear of the shores and of the passenger boat's lanes. The skier's boat follows it on its own;
// its rope is always tight, so whoever sees the skier knows where the boat is (`boatOf`), and nobody sends it.
import { BOATS, boatAt, newBoatFrame } from '../boat/route.ts';
import { BATHS } from '../swim/places.ts';
import { onJetty } from '../swim/jetty.ts';
import { bendAt, rounded, sampled, type P } from '../vehicles/loop.ts';

/** The rope, and from the boat's middle back to where it is tied (m). */
export const ROPE = 12, TIED = 2.2;
const STEP = 2;

/** On the jetty, where one starts, and is put down again. */
const JETTY = BATHS.find((b) => b.id === 'bokhult')!.decks[2]!;
export const START: P = onJetty(JETTY, 9, 0);
/** In the water beside it, where the rope begins. */
export const WATER: P = [-463, -2024];
const JOIN: P = [-500, -2500];
const LOOP: P[] = [JOIN, [-500, -2745], [-170, -2745], [-170, -2545], [-370, -2400], [-500, -2300]];

/** Every STEP m, about: x, z and the way it points; the lead's samples first (`lead` of them), then the loop, whose last is its first. */
type Track = { x: Float64Array; z: Float64Array; yaw: Float64Array; lead: number; n: number };
let made: Track | null = null;
/** Made the first time anybody skis, or is by the jetty. */
export function track(): Track {
    if (made) return made;
    const ring = rounded(LOOP, STEP, 90), loop = sampled([...ring, ring[0]!], STEP);
    // the lead: off due north, and in along the loop's first side
    const [ax, az] = WATER, [bx, bz] = JOIN, pull = (az - bz) * 1.1, at = (t: number): P => {
        const h0 = 2 * t ** 3 - 3 * t ** 2 + 1, h1 = 1 - h0, m = t ** 3 - 2 * t ** 2 + t + (t ** 3 - t ** 2);
        return [ax * h0 + bx * h1, az * h0 + bz * h1 - pull * m];
    };
    const lead: P[] = [WATER];
    for (let i = 1, p = WATER, far = 0; i <= 4000; i++) { const q = at(i / 4000); far += Math.hypot(q[0] - p[0], q[1] - p[1]); p = q; if (far >= STEP) { lead.push(q); far -= STEP; } }
    if (Math.hypot(lead.at(-1)![0] - bx, lead.at(-1)![1] - bz) < STEP / 2) lead.pop();
    const n = lead.length, x = Float64Array.from([...lead.map((p) => p[0]), ...loop.x]), z = Float64Array.from([...lead.map((p) => p[1]), ...loop.z]);
    const yaw = Float64Array.from([...lead.map((p, i) => Math.atan2(-(x[i + 1]! - p[0]), -(z[i + 1]! - p[1]))), ...loop.yaw]);
    return (made = { x, z, yaw, lead: n, n: x.length });
}

/** `i`: how far along the way, in samples (with a fraction), wrapped round the loop. */
export function wrapped(i: number): number { const t = track(), last = t.n - 1; return i < last ? i : t.lead + ((i - t.lead) % (last - t.lead)); }
export type Tow = { /** the boat's middle, where the rope is tied, and its yaw */ x: number; z: number; tx: number; tz: number; yaw: number };
export const newTow = (): Tow => ({ x: 0, z: 0, tx: 0, tz: 0, yaw: 0 });
/** The bend under the tow boat, for its lean. */
export function towBend(i: number) {
    const t = track(), k = wrapped(Math.max(0, i)), a = Math.min(t.n - 2, Math.floor(k));
    return bendAt(t.yaw, STEP, a, k - a, t.lead);
}
export function towAt(i: number, out: Tow): Tow {
    const t = track(), k = wrapped(Math.max(0, i)), a = Math.min(t.n - 2, Math.floor(k)), u = k - a, d = t.yaw[a + 1]! - t.yaw[a]!;
    out.x = t.x[a]! + (t.x[a + 1]! - t.x[a]!) * u; out.z = t.z[a]! + (t.z[a + 1]! - t.z[a]!) * u;
    out.yaw = t.yaw[a]! + Math.atan2(Math.sin(d), Math.cos(d)) * u;
    out.tx = out.x + Math.sin(out.yaw) * TIED; out.tz = out.z + Math.cos(out.yaw) * TIED;
    return out;
}
/** Metres to samples, at `i`. */
export function along(i: number, m: number): number { const t = track(), a = Math.min(t.n - 2, Math.floor(wrapped(i))); return m / Math.max(0.5, Math.hypot(t.x[a + 1]! - t.x[a]!, t.z[a + 1]! - t.z[a]!)); }

const w = newTow();
/** Where on the way the boat of a skier at (x, z) is: as far ahead as the rope is long. `near`: where it was a moment ago
 *  (-1: anywhere). -1 when they aren't behind any boat here. */
export function boatOf(x: number, z: number, near = -1): number {
    const t = track();
    // the sample nearest them, then on along the way until the rope is tight
    let best = -1, d = 1e9;
    const look = (i: number) => { const e = Math.hypot(t.x[i]! - x, t.z[i]! - z); if (e < d) { d = e; best = i; } };
    if (near >= 0) for (let k = -22; k <= 14; k++) { const i = Math.floor(near) + k; look(i < 0 ? 0 : Math.floor(wrapped(i))); }
    if (d > ROPE) { d = 1e9; for (let i = 0; i < t.n; i++) look(i); }
    if (d > ROPE + 2) return -1;
    let lo = best, hi = best + along(best, ROPE + TIED + 4);
    for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; towAt(m, w); if (Math.hypot(w.tx - x, w.tz - z) < ROPE && m - best < along(best, ROPE + TIED + 3)) lo = m; else hi = m; }
    return wrapped(lo);
}

const f = newBoatFrame();
/** Is the lead free of the passenger boat for the next half minute (ms: the server's time)? It crosses its lanes. */
export function leadFree(ms: number): boolean {
    const t = track();
    for (let k = 0; k < BOATS; k++) for (let s = 0; s <= 30; s += 3) {
        boatAt(k, ms + s * 1000, 0, f);
        if (Math.hypot(f.x - WATER[0], f.z - WATER[1]) > 700) continue;
        const room = f.standing ? 14 : 45;
        for (let i = 0; i < t.lead; i += 4) if (Math.hypot(t.x[i]! - f.x, t.z[i]! - f.z) < room) return false;
    }
    return true;
}
