// Paradisbackens linbana: a chairlift from the hill's east foot to near its top, in the gap between
// the blue and the red trail. The rope runs straight between towers; the chairs go round a loop
// (up on the right as one looks up the hill, down on the left) and anyone may get on at the foot,
// or at the top to ride down again: on foot (in the snow with a pulka hung on), on a bicycle or a board, which hang on the chair with
// their rider. Pure, tested; drawn by Linbana.tsx, ridden by player/Player.tsx.
import { LANDFORMS, type Landform } from '@elmhood/protocol';
import type { Clearing } from '../world/nature/clearings.ts';

/** The rope's speed (m/s), the chairs' spacing along the loop (m), how far the up and the down rope
 *  are apart (m), how far below the rope a chair's seat hangs (m). */
export const LIFT = { v: 4.2, spacing: 11, gauge: 3, hang: 1.9 };
/** Seat over the ground at the stations (where one sits down on it) and the least between (m). */
const AT_STATION = 0.5, CLEAR = 2.6;
/** The towers between the stations: about this far apart (m). */
const SPAN = 24;
/** Where the rope comes in to the stations: the way from the top (angle, world atan2(z, x)), from
 *  the hill's middle out to the foot station and in to the top station (m). */
const SIDE = 0.04, FOOT = 1, TOP = 16;

export type LiftLine = {
    hill: Landform;
    /** the foot station's and the top station's middle (between the ropes), and the way up from the foot */
    foot: { x: number; z: number }; top: { x: number; z: number };
    ux: number; uz: number;
    /** horizontal length of the up rope, foot to top (m) */
    len: number;
    /** the way up as a yaw (one faces (-sin yaw, -cos yaw)) */
    yaw: number;
};

/** The line of the lift on hill `f`. */
export function liftLine(f: Landform): LiftLine {
    const at = (d: number) => ({ x: f.x + d * Math.cos(SIDE), z: f.z + d * Math.sin(SIDE) });
    const foot = at(f.r * FOOT), top = at(TOP);
    const dx = top.x - foot.x, dz = top.z - foot.z, len = Math.hypot(dx, dz);
    return { hill: f, foot, top, ux: dx / len, uz: dz / len, len, yaw: Math.atan2(-dx, -dz) };
}

/** Every sledding hill's lift (today Paradisbacken's). */
export const LIFTS: LiftLine[] = LANDFORMS.filter((f) => f.sled).map(liftLine);

/** A point `s` m up the line from the foot, `side` m to the right of the middle (looking up). */
export function onLine(l: LiftLine, s: number, side: number): { x: number; z: number } {
    return { x: l.foot.x + l.ux * s - l.uz * side, z: l.foot.z + l.uz * s + l.ux * side };
}
/** How far up the line (s) and to its right (side) a point is. */
export function lineLocal(l: LiftLine, x: number, z: number): { s: number; side: number } {
    const dx = x - l.foot.x, dz = z - l.foot.z;
    return { s: dx * l.ux + dz * l.uz, side: -dx * l.uz + dz * l.ux };
}

export type Ground = (x: number, z: number) => number | null;
/** A tower: `s` up the line, the rope's height over it (y, above sea level), its ground. */
export type Tower = { s: number; x: number; z: number; ground: number; top: number };

/** The towers, the stations first and last: null while the ground isn't there yet. The rope over each
 *  is high enough that no seat between two comes nearer the ground than CLEAR. */
export function towers(l: LiftLine, ground: Ground): Tower[] | null {
    const n = Math.max(1, Math.round(l.len / SPAN));
    const out: Tower[] = [];
    for (let i = 0; i <= n; i++) {
        const s = (l.len * i) / n, p = onLine(l, s, 0), g = ground(p.x, p.z);
        if (g == null) return null;
        const station = i === 0 || i === n;
        out.push({ s, x: p.x, z: p.z, ground: g, top: g + LIFT.hang + (station ? AT_STATION : CLEAR) });
    }
    // lift a tower where the span to its neighbours would bring a seat too near the ground
    for (let pass = 0; pass < 3; pass++) for (let i = 1; i < n; i++) {
        for (const j of [i - 1, i + 1]) {
            const a = out[Math.min(i, j)]!, b = out[Math.max(i, j)]!;
            for (let k = 1; k < 8; k++) {
                const t = k / 8, s = a.s + (b.s - a.s) * t, p = onLine(l, s, 0), g = ground(p.x, p.z);
                const seat = a.top + (b.top - a.top) * t - LIFT.hang;
                if (g != null && seat < g + CLEAR * 0.6 && (j === i - 1 ? t > 0.5 : t < 0.5)) out[i]!.top += g + CLEAR * 0.6 - seat;
            }
        }
    }
    return out;
}

/** The rope's height `s` m up the line. */
export function ropeAt(ts: readonly Tower[], s: number): number {
    if (s <= ts[0]!.s) return ts[0]!.top;
    for (let i = 1; i < ts.length; i++) {
        const a = ts[i - 1]!, b = ts[i]!;
        if (s <= b.s) return a.top + ((b.top - a.top) * (s - a.s)) / (b.s - a.s);
    }
    return ts[ts.length - 1]!.top;
}

/** Round the loop: up, round the top wheel, down, round the foot's. Its length (m). */
export const loopLength = (l: LiftLine) => 2 * l.len + Math.PI * LIFT.gauge;

/** Where a chair `p` m round the loop is: its seat (x, y, z) and the way it faces. */
export function chairAt(l: LiftLine, ts: readonly Tower[], p: number): { x: number; y: number; z: number; yaw: number } {
    const L = loopLength(l), half = LIFT.gauge / 2, arc = (Math.PI * LIFT.gauge) / 2;
    p = ((p % L) + L) % L;
    let s: number, side: number, yaw: number;
    if (p < l.len) { s = p; side = half; yaw = l.yaw; }
    else if (p < l.len + arc) { const a = (p - l.len) / half; s = l.len + Math.sin(a) * half * 0.6; side = Math.cos(a) * half; yaw = l.yaw - a; }
    else if (p < 2 * l.len + arc) { s = l.len - (p - l.len - arc); side = -half; yaw = l.yaw + Math.PI; }
    else { const a = (p - 2 * l.len - arc) / half; s = -Math.sin(a) * half * 0.6; side = -Math.cos(a) * half; yaw = l.yaw + Math.PI - a; }
    const at = onLine(l, s, side);
    return { x: at.x, y: ropeAt(ts, Math.max(0, Math.min(l.len, s))) - LIFT.hang, z: at.z, yaw };
}

/** Getting on: at the foot, by the up rope's chairs, within reach (m). */
export const BOARD_REACH = 2.6;
/** Is (x, y, z), feet, where one gets on: just before the up rope at the foot station. */
export function atBoarding(l: LiftLine, ts: readonly Tower[], x: number, y: number, z: number): boolean {
    const o = lineLocal(l, x, z);
    return o.s > -BOARD_REACH - 1 && o.s < 1.5 && Math.abs(o.side - LIFT.gauge / 2) < BOARD_REACH && Math.abs(y - ts[0]!.ground) < 2;
}

/** Is (x, y, z), feet, where one gets on to ride down: past the top wheel, by the down rope's chairs. */
export function atTopBoarding(l: LiftLine, ts: readonly Tower[], x: number, y: number, z: number): boolean {
    const o = lineLocal(l, x, z), s = o.s - l.len;
    return s > -1.5 && s < BOARD_REACH + 1 && Math.abs(o.side + LIFT.gauge / 2) < BOARD_REACH && Math.abs(y - ts[ts.length - 1]!.ground) < 2;
}

/** One ride: `s` m along the rope from where one got on, up it or `down` it. Its seat, and whether it has reached the end. */
export type LiftRide = { line: LiftLine; s: number; down?: boolean };
export function rideStep(r: LiftRide, dt: number): boolean {
    r.s = Math.min(r.line.len, r.s + LIFT.v * dt);
    return r.s >= r.line.len;
}
/** Where a ride's seat is now. */
export const rideSeat = (r: LiftRide, ts: readonly Tower[]) => chairAt(r.line, ts, r.down ? r.line.len + (Math.PI * LIFT.gauge) / 2 + r.s : r.s);

/** Off at the top: on the ground past the top station, beside the rope's end, turned round to face
 *  back down the hill (walk on and one is off on the pulka, or the bicycle rolls down). */
export function getOffAt(l: LiftLine): { x: number; z: number; yaw: number } {
    const p = onLine(l, l.len + 3.5, LIFT.gauge / 2 + 2.5);
    return { ...p, yaw: l.yaw + Math.PI };
}

/** Off at the foot, having ridden down: past the wheel, between the hut and the way in to the up rope, facing away from the hill. */
export function getOffBelow(l: LiftLine): { x: number; z: number; yaw: number } {
    return { ...onLine(l, -6.5, -1.8), yaw: l.yaw + Math.PI };
}

/** The attendants' huts, left of the line: by the foot station, and at the top across the red trail from it. */
export const hutAt = (l: LiftLine, top: boolean) => (top ? onLine(l, l.len + 2.5, -9.8) : onLine(l, -2.5, -LIFT.gauge / 2 - 3));

/** The bicycles and the BMXes stand this far up the line from the foot (behind it), on either side of a wide way in (m): room
 *  to take one, turn round and roll on to the lift, and for those who queue for it. */
export const RACKS = -14;

/** Where no tree may stand: under both ropes and a few metres beside them, from behind the foot
 *  station to past the top one (points every 8 m, so each tile it crosses finds it). */
export const LIFT_CLEARINGS: Clearing[] = [
    ...LIFTS.map((l) => {
        const pts: [number, number][] = [];
        for (let s = -9; s <= l.len + 7; s += 8) { const p = onLine(l, s, 0); pts.push([p.x, p.z]); }
        return { pts, r: LIFT.gauge / 2 + 4.5 };
    }),
    // round the bicycles and the BMXes beside the foot station (a spruce's branches reach some 4 m)
    ...LIFTS.map((l): Clearing => ({ pts: [-8, -2, 4, 11].map((side) => { const p = onLine(l, RACKS, side); return [p.x, p.z]; }), r: 7 })),
];

/** The bicycle hoops at the foot, some way behind where one gets on and to its left: their middle and the way their bicycles
 *  stand (along the line, the row across it). One takes a bicycle and rolls straight ahead onto the lift. */
export const BIKE_HOOPS = LIFTS.map((l) => ({ ...onLine(l, RACKS, -5), ux: l.ux, uz: l.uz }));
/** The BMX rack to the right of the same way in, its front towards the lift. */
export const BMX_RACK = LIFTS.map((l) => ({ ...onLine(l, RACKS, 10), yaw: l.yaw }))[0]!;
