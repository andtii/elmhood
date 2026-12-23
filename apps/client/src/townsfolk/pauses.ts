// Where people stop of their own accord on the way: before a shop's window, and to look at their phone; and who stops for a word with
// somebody they meet. The stops follow from the walk, so everybody sees the same ones; a meeting is each page's own, as a wave is, but goes by the
// two people's numbers, so it comes about on every page that sees them pass. Pure, tested.
import { hashString } from '@elmhood/protocol';
import { pathAt, type Net, type Path, type Spot } from '@elmhood/walk';
import { rng } from '../world/nature/rand.ts';
import { facing } from './gather.ts';
import type { Walk } from './plan.ts';
import type { Sniff } from './sniffs.ts';
import { byTracks, type Track } from './tracks.ts';

/** So many of those who pass a shop stop at its window, and so many look at their phone once on a walk. */
export const WINDOWS = 0.13, PHONES = 0.16;
/** At a window so far beside its door (m), when the way goes by so near the wall and no nearer (m); for so long, and at the phone (ms). */
const BESIDE = 1.9, BY = [0.9, 4.5] as const, LOOKS_IN = [5000, 13000] as const, READS = [7000, 17000] as const;
/** Never nearer than this to a street one goes over, to either end of the way or to another stop (m). */
const CLEAR = 1.5, ENDS = 9, APART = 12;

const doors = new WeakMap<Net, { x: number; z: number }[]>();
/** The town's shop doors. */
function shopDoors(net: Net): { x: number; z: number }[] {
    let l = doors.get(net);
    if (!l) doors.set(net, l = [...new Set(net.places.filter((p) => p.k === 'shop').map((p) => p.v))].map((v) => ({ x: net.x[v]!, z: net.z[v]! })));
    return l;
}

/** Whether somebody on walk `w` has time and hands for it. */
const free = (w: Walk) => !w.along && !w.bike && !w.bus && !w.post && !w.until && w.speed < 2.2;

/** Where walk `w` stops along `path`, in order; null: nowhere. `tracks`: the level crossings on it. */
export function pauses(w: Walk, path: Path, net: Net, tracks: readonly Track[] = []): Sniff[] | null {
    if (!free(w) || path.len < 2 * ENDS + 4) return null;
    const r = rng(hashString(`pause:${w.id}`)), reads = r() < PHONES && w.holds !== 'cup', at = r(), long = r(), out: Sniff[] = [], o: Spot = { x: 0, z: 0, yaw: 0, lift: 0, y: NaN };
    const ok = (s: number) => s > ENDS && s < path.len - ENDS && !byTracks(tracks, s) && !path.cross.some((c) => s > c.from - CLEAR && s < c.to + CLEAR) && !out.some((q) => Math.abs(q.s - s) < APART);
    for (const d of w.p.role === 'child' ? [] : shopDoors(net)) {
        if (rng(hashString(`window:${w.id}:${d.x.toFixed(1)}:${d.z.toFixed(1)}`))() > WINDOWS) continue;
        // where the way passes nearest its door
        let best: number = BY[1], on = -1;
        for (let i = 0; i + 1 < path.x.length; i++) {
            const dx = path.x[i + 1]! - path.x[i]!, dz = path.z[i + 1]! - path.z[i]!, l = dx * dx + dz * dz;
            if (l < 1e-6) continue;
            const u = Math.max(0, Math.min(1, ((d.x - path.x[i]!) * dx + (d.z - path.z[i]!) * dz) / l)), e = Math.hypot(path.x[i]! + dx * u - d.x, path.z[i]! + dz * u - d.z);
            if (e < best) { best = e; on = path.cum[i]! + u * Math.sqrt(l); }
        }
        if (on < 0 || best < BY[0]) continue;
        const s = on + (r() < 0.5 ? -1 : 1) * BESIDE;
        if (!ok(s)) continue;
        pathAt(path, on, o);
        const { x, z, y } = o;
        pathAt(path, s, o);
        // (straight at the wall: on as straight a way as the wall is)
        const yaw = facing(x, z, d.x, d.z);
        if (!Number.isNaN(y) || Math.abs(Math.hypot(o.x - x, o.z - z) - BESIDE) > 0.1 || Math.abs(Math.sin(yaw - o.yaw)) < 0.9) continue;
        out.push({ s, ms: LOOKS_IN[0] + r() * (LOOKS_IN[1] - LOOKS_IN[0]), yaw, does: 'window' });
    }
    if (reads) { const s = ENDS + at * (path.len - 2 * ENDS); if (ok(s)) out.push({ s, ms: READS[0] + long * (READS[1] - READS[0]), does: 'phone' }); }
    return out.length ? out.sort((a, b) => a.s - b.s) : null;
}

/** So many of those who meet stop for a word; so near each other (m), and for so long (ms). */
export const WORDS = 0.3, NEAR = 1.7, TALK = [9000, 21000] as const;
type One = { w: Walk; x: number; z: number; /** which way they walk */ yaw: number };
/** For how long two who come towards each other stop and talk (ms); 0: they walk on. */
export function meeting(a: One, b: One): number {
    if (!free(a.w) || !free(b.w) || a.w.p.role === 'child' || b.w.p.role === 'child' || Math.cos(a.yaw - b.yaw) > -0.5) return 0;
    const dx = b.x - a.x, dz = b.z - a.z, d = Math.hypot(dx, dz);
    // (not when they have passed each other already)
    if (d > NEAR || d < 0.7 || -Math.sin(a.yaw) * dx - Math.cos(a.yaw) * dz < 0.4) return 0;
    const r = rng(hashString(`meet:${Math.min(a.w.p.id, b.w.p.id)}:${Math.max(a.w.p.id, b.w.p.id)}:${a.w.day}`));
    return r() < WORDS ? TALK[0] + r() * (TALK[1] - TALK[0]) : 0;
}
