// Who works in an arcade and who is out there (AGENTS.md "Arcade"): bartenders walking round the
// bar, the floor staff on their rounds looking in on the machines, the DJ in the evening, and
// guests on the stools, at the tables, in the sofas and at the machines, more of them in the
// evening and at the weekend. Pure: from the tile's crew data, the machines and the shared clock
// alone, so everyone sees the same people in the same places.
import type { Crew, GuestSpot, Machine, XZ } from './types.ts';

export type CrewAnim = 'idle' | 'walk' | 'sit' | 'beer' | 'dance';
export type Role = 'bar' | 'floor' | 'dj' | 'guest';
/** Somebody there now: feet at (x, y, z), facing `yaw` (forward is (−sin yaw, −cos yaw)), `look`
 *  their figure (a guest's: of the townsfolk's looks; staff: their number). `seat`: sitting, the
 *  seat's top at y. `spot`: a guest's place, by its index. */
export type Person = { key: string; role: Role; look: number; x: number; y: number; z: number; yaw: number; speed: number; anim: CrewAnim; seat: boolean; spot: number };

/** A visit at the bar (s), how fast a bartender walks round it (m/s). */
export const BAR_VISIT = 24, BAR_PACE = 0.9;
/** A round on the floor: one machine looked in on (s), the pace, how long at the least it stands there. */
export const FLOOR_VISIT = 50, FLOOR_PACE = 1.15, FLOOR_STAND = 12;
/** How long a guest stays at a place (s), at the most: the place's turn. */
export const GUEST_TURN = 420;
/** The townsfolk's looks (townsfolk/looks.ts). */
export const LOOKS = 72;

/** An integer hash of two numbers, the same everywhere. */
export function mix(a: number, b: number): number {
    let h = Math.imul((a | 0) ^ 0x2545f491, 0x9e3779b1) ^ (b | 0);
    h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    return (h ^ (h >>> 16)) >>> 0;
}
const u01 = (a: number, b: number) => mix(a, b) / 4294967296;
/** The yaw facing along (fx, fz). */
export const yawOf = (fx: number, fz: number) => Math.atan2(-fx, -fz);

/** Is the town hour `h` within from..to (past midnight when to < from)? */
export const inHours = (h: number, from: number, to: number) => (from <= to ? h >= from && h < to : h >= from || h < to);

/** About how many guests at this hour (weekday 0 Sunday .. 6 Saturday). */
export function guestsFor(hour: number, weekday: number): number {
    const late = (weekday === 5 || weekday === 6) && hour >= 17, night = (weekday === 6 || weekday === 0) && hour < 2;
    if (hour < 2) return night ? 13 : 8;
    if (hour < 10) return 1;
    if (hour < 15) return 4;
    if (hour < 18) return late ? 9 : 7;
    if (hour < 23) return late ? 16 : 11;
    return late ? 13 : 8;
}

/** Where a guest plays a machine: in front of it, facing it (in a racing seat, sitting). */
export function machineSpot(m: Machine): GuestSpot {
    const d = { upright: 0.74, quad: 0.88, pinball: 1.1, racer: 0.52, lane: 1.98, table: 1.48, dart: 2.4 }[m.kind];
    return { x: m.x + m.fx * d, z: m.z + m.fz * d, floor: m.y, fx: -m.fx, fz: -m.fz, kind: 'machine', y: m.kind === 'racer' ? 0.48 : 0 };
}

/** How likely a place is taken, relative: the bar's stools most. */
const WEIGHT: Record<GuestSpot['kind'], number> = { stool: 1.3, table: 1.1, sofa: 1, machine: 0.65 };

/** The guests: each place has its own turns, so they come and go one at a time. */
export function guestsAt(spots: GuestSpot[], t: number, hour: number, weekday: number): Person[] {
    if (!spots.length) return [];
    const total = spots.reduce((s, p) => s + WEIGHT[p.kind], 0), base = guestsFor(hour, weekday) / total;
    const out: Person[] = [];
    spots.forEach((s, i) => {
        const turn = GUEST_TURN * (0.6 + 0.4 * u01(i, 17)), k = Math.floor((t + u01(i, 29) * turn) / turn);
        if (u01(k, 1000 + i) >= Math.min(0.92, base * WEIGHT[s.kind])) return;
        out.push({
            key: `g${i}`, role: 'guest', look: mix(k, 2000 + i) % LOOKS, x: s.x, y: s.floor + s.y, z: s.z,
            yaw: yawOf(s.fx, s.fz), speed: 0, anim: s.y > 0 ? 'sit' : s.kind === 'table' ? 'beer' : 'idle', seat: s.y > 0, spot: i,
        });
    });
    return out;
}

/** Bartender b of the bar: walks round it to a place in their part, stands there facing out. */
export function bartender(bar: NonNullable<Crew['bar']>, b: number, t: number): Person {
    const sector = (Math.PI * 2) / Math.max(1, bar.staff);
    const angle = (i: number) => b * sector + (0.08 + 0.84 * u01(i, 101 + b)) * sector;
    const tt = t + b * 9.3, i = Math.floor(tt / BAR_VISIT), tau = tt - i * BAR_VISIT;
    const a0 = angle(i - 1), a1 = angle(i), walk = (Math.abs(a1 - a0) * bar.r) / BAR_PACE;
    const p: Person = { key: `bar${b}`, role: 'bar', look: b, x: 0, y: bar.floor, z: 0, yaw: 0, speed: 0, anim: 'idle', seat: false, spot: -1 };
    let a = a1;
    if (tau < walk) {
        a = a0 + ((a1 - a0) * tau) / walk;
        const s = Math.sign(a1 - a0);
        p.yaw = yawOf(-Math.sin(a) * s, Math.cos(a) * s);
        p.speed = BAR_PACE; p.anim = 'walk';
    } else p.yaw = yawOf(Math.cos(a), Math.sin(a));
    p.x = bar.x + Math.cos(a) * bar.r; p.z = bar.z + Math.sin(a) * bar.r;
    return p;
}

/** Which machine the floor staff member `s` looks in on, on visit i. */
function stopOf(n: number, s: number, i: number): number {
    const raw = (j: number) => mix(j, 211 + s * 31) % n;
    const r = raw(i);
    return r === raw(i - 1) ? (r + 1) % n : r;
}

/** The way from one stop to the next: out of the one, along the hall, into the other. */
export function route(fl: NonNullable<Crew['floor']>, from: number, to: number): XZ[] {
    const a = fl.spurs[from]!, b = fl.spurs[to]!, pts: XZ[] = [...a.pts].reverse();
    const step = b.at >= a.at ? 1 : -1;
    for (let j = a.at; ; j += step) { pts.push(fl.arc[j]!); if (j === b.at) break; }
    pts.push(...b.pts);
    // no steps of no length
    return pts.filter((p, k) => k === 0 || Math.hypot(p[0] - pts[k - 1]![0], p[1] - pts[k - 1]![1]) > 1e-6);
}

/** Floor staff member s: from machine to machine, standing a while at each. */
export function floorStaff(fl: NonNullable<Crew['floor']>, s: number, t: number): Person {
    const n = fl.spurs.length, tt = t + s * 23.7, i = Math.floor(tt / FLOOR_VISIT), tau = tt - i * FLOOR_VISIT;
    const from = stopOf(n, s, i - 1), to = stopOf(n, s, i), pts = route(fl, from, to), stop = fl.spurs[to]!;
    let L = 0;
    for (let k = 1; k < pts.length; k++) L += Math.hypot(pts[k]![0] - pts[k - 1]![0], pts[k]![1] - pts[k - 1]![1]);
    const pace = Math.max(FLOOR_PACE, L / (FLOOR_VISIT - FLOOR_STAND)), walk = L / pace;
    const p: Person = { key: `floor${s}`, role: 'floor', look: s, x: 0, y: fl.y, z: 0, yaw: yawOf(stop.fx, stop.fz), speed: 0, anim: 'idle', seat: false, spot: -1 };
    const end = pts[pts.length - 1]!;
    [p.x, p.z] = end;
    if (tau < walk && pts.length > 1) {
        let d = tau * pace;
        for (let k = 1; k < pts.length; k++) {
            const a = pts[k - 1]!, b = pts[k]!, l = Math.hypot(b[0] - a[0], b[1] - a[1]);
            if (d <= l || k === pts.length - 1) {
                const f = Math.min(1, d / l);
                p.x = a[0] + (b[0] - a[0]) * f; p.z = a[1] + (b[1] - a[1]) * f;
                p.yaw = yawOf(b[0] - a[0], b[1] - a[1]);
                break;
            }
            d -= l;
        }
        p.speed = pace; p.anim = 'walk';
    }
    return p;
}

/** Everybody in the arcade at server time t (seconds), the town's hour and weekday. */
export function crewAt(crew: Crew, machines: Machine[], t: number, hour: number, weekday: number): Person[] {
    const out: Person[] = [];
    if (crew.bar) for (let b = 0; b < crew.bar.staff; b++) out.push(bartender(crew.bar, b, t));
    if (crew.floor && crew.floor.spurs.length) for (let s = 0; s < crew.floor.staff; s++) out.push(floorStaff(crew.floor, s, t));
    const dj = crew.dj;
    if (dj && inHours(hour, dj.from, dj.to)) out.push({ key: 'dj', role: 'dj', look: 0, x: dj.x, y: dj.floor, z: dj.z, yaw: yawOf(dj.fx, dj.fz), speed: 0, anim: 'dance', seat: false, spot: -1 });
    out.push(...guestsAt(allSpots(crew, machines), t, hour, weekday));
    return out;
}

/** The guests' places: the tile's, then one at each machine. */
export const allSpots = (crew: Crew, machines: Machine[]) => crew.spots.concat(machines.map(machineSpot));
