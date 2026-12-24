// People sitting in a vehicle, as still shapes: the townsfolk seen from afar (townsfolk/pawns.ts), sat down, with a face; and from close by the very
// figures the townsfolk are (kuller/figure.ts), of fewer sides, with their hands in their lap or round a phone or a book. One geometry for all who sit in it. And who sits where, from one stop to the next (pure, tested): the same for everyone, by the vehicle's own number.
import { BoxGeometry, BufferGeometry, Color, Float32BufferAttribute, SphereGeometry, TorusGeometry } from 'three';
import { coarseFigure, FB } from '../kuller/figure.ts';
import { LITE } from '../device.ts';
import { KULLER } from '../kuller/look.ts';
import { SIT_TOP } from '../seats/types.ts';
import { LOOKS, lookOf } from '../townsfolk/looks.ts';
import { PARTS, pawnLeg } from '../townsfolk/pawns.ts';
import { PLAIN } from './insideMaterial.ts';
import { joined, painted } from '../world/painted.ts';

/** How large they are beside a player's figure: two on seats side by side have room. */
const SIZE = 0.86;
/** How high over their feet they sit (m). */
export const SITS = SIT_TOP * SIZE;

const made = new Map<number, BufferGeometry>();
/** Somebody with look `i` (townsfolk/looks.ts), sitting: feet at the origin's height, facing -z. Shared: not to be changed. */
export function sittingFigure(i: number): BufferGeometry {
    let g = made.get(i);
    if (g) return g;
    const l = lookOf(i), ink = KULLER.skymning;
    // (a part is white, or dark where it is dark in any colour)
    const dyed = (p: BufferGeometry, colour: string) => {
        const c = new Color(colour), a = p.attributes.color!;
        for (let k = 0; k < a.count; k++) a.setXYZ(k, a.getX(k) * c.r, a.getY(k) * c.g, a.getZ(k) * c.b);
        return p;
    };
    const leg = pawnLeg({ phase: 0, speed: 0, sat: 1 }, 1, false, { turn: 0, up: 0, back: 0 });
    const parts = [dyed(PARTS.body(), l.jacket), dyed(PARTS.head(), l.skin), dyed(PARTS.hair(), l.hat === 'none' ? l.hair : l.knit)];
    for (const s of [1, -1]) {
        parts.push(dyed(PARTS.leg(), l.bottom === 'trousers' ? l.trousers : l.skin).rotateX(leg.turn).translate(s * 0.1, 0.36, 0));
        parts.push(painted(new SphereGeometry(1, 6, 4).scale(0.026, 0.038, 0.014).rotateY(-s * 0.4).translate(s * 0.085, 1.475, -0.197), ink));
    }
    parts.push(painted(new TorusGeometry(0.03, 0.008, 3, 5, Math.PI).rotateZ(Math.PI).translate(0, 1.375, -0.213), ink));
    made.set(i, g = joined(parts).scale(SIZE, SIZE, SIZE));
    return g;
}

/** What somebody does who sits there, by their number: looks about, at a phone, or in a book. */
export const RESTS = 0, PHONE = 1, BOOK = 2;
export const doing = (who: number) => { const h = part(who * 7.13 + 0.5); return h < 0.38 ? PHONE : h < 0.5 ? BOOK : RESTS; };
/** How many sides the figures have, of a whole one's. */
const FINE = 0.4;
/** The last figures made, the longest unused first: at most so many are kept (some 90 kB each), but for those one vehicle needs at once. */
export const KEPT = 40;
const near = new Map<number, BufferGeometry>();
export const keptClose = () => near.size;
const keyOf = (who: number) => (who % LOOKS) + LOOKS * doing(who);
/** Person `who` sitting, as they are seen from a few metres: placed as `sittingFigure`'s are. Shared: not to be changed. */
export function sittingClose(who: number): BufferGeometry {
    const key = keyOf(who);
    let g = near.get(key);
    if (g) return g;
    const i = who % LOOKS, does = doing(who), own = lookOf(i), yaw = does === RESTS ? (part(i * 3.7) - 0.5) * 0.7 : (part(i * 3.7) - 0.5) * 0.16;
    // (nothing on them reaches into the wall, or into whoever sits beside them)
    const look = { ...own, hat: own.hat === 'sunhat' ? 'none' as const : own.hat, accessories: own.accessories.filter((a) => a !== 'bag') };
    const leg = pawnLeg({ phase: 0, speed: 0, sat: 1 }, 1, false, { turn: 0, up: 0, back: 0 });
    const upper: BufferGeometry[] = [], legs: BufferGeometry[] = [];
    for (const { geo, bone } of coarseFigure(look, FINE)) {
        const s = bone === FB.legL || bone === FB.handL ? -1 : 1;
        if (bone === FB.legR || bone === FB.legL) legs.push(geo.translate(-s * 0.1, -0.36, 0).rotateX(leg.turn).translate(s * 0.1, 0.36, 0));
        else if (bone === FB.handR || bone === FB.handL) {
            geo.computeBoundingSphere();
            const c = geo.boundingSphere!.center, [x, y, z] = does === BOOK ? [s * 0.13, 0.84, -0.37] : does === PHONE && s > 0 ? [0.085, 0.92, -0.345] : [s * 0.17, 0.5, -0.27];
            upper.push(geo.translate(x - c.x, y - c.y, z - c.z));
        } else upper.push(geo);
    }
    // (tilted up towards their eyes)
    if (does === PHONE) upper.push(...[painted(new BoxGeometry(0.09, 0.17, 0.014), '#22252a'), painted(new BoxGeometry(0.076, 0.15, 0.002).translate(0, 0, 0.008), '#BFE3F2')].map((p) => p.rotateX(-0.75).translate(0.03, 1.0, -0.37)));
    if (does === BOOK) {
        const cover = ['#8a3b34', '#33566b', '#5d6b3c', '#7a5a35'][i % 4]!;
        for (const s of [1, -1]) upper.push(...[painted(new BoxGeometry(0.13, 0.18, 0.012), cover), painted(new BoxGeometry(0.12, 0.17, 0.014).translate(-s * 0.003, 0, 0.008), '#efe9da')].map((p) => p.translate(s * 0.065, 0, 0).rotateY(-s * 0.32).rotateX(-0.75).translate(0, 0.93, -0.38)));
    }
    g = joined([joined(upper).translate(0, -0.33, 0).rotateX(does === RESTS ? 0 : -0.07).rotateY(yaw).translate(0, 0.33, 0), joined(legs)]).scale(SIZE, SIZE, SIZE);
    near.set(key, g);
    return g;
}
/** They are drawn so within this distance of the vehicle's wall (m), and until it is a little more. */
const CLOSE = LITE ? 5 : 7;
/** Whether those in a vehicle `away` metres off are to be seen from close by, when they are (`now`) or aren't yet. */
export const isClose = (away: number, now: boolean) => away < CLOSE + (now ? 1.5 : 0);
/** Are they all made, to be drawn close by? Makes one more of them if not: one takes a few milliseconds, so ask once a picture. */
export function closeBy(who: readonly number[]): boolean {
    let next: number | undefined;
    // (these are the last used now; the others go first)
    for (const w of who) { const k = keyOf(w), g = near.get(k); if (g) { near.delete(k); near.set(k, g); } else next ??= w; }
    if (next !== undefined) { sittingClose(next); return false; }
    // (let go only by one that has all of its own, and so asks no more: two that ask by turns would throw out each other's for ever)
    if (near.size > KEPT) { const theirs = new Set(who.map(keyOf)); for (const k of near.keys()) { if (near.size <= KEPT) break; if (!theirs.has(k)) near.delete(k); } }
    return true;
}
/** Those a vehicle shows: who (as text) and whether as seen from close by. */
export type Shown = { who: string; close: boolean };
/** Whether a vehicle `away` metres off has to be given its people anew, `who` they are now: then `s` says how. Until the figures of all of them are made it goes on with those it has. */
export function anew(s: Shown, who: readonly number[], text: string, away: number): boolean {
    const close = isClose(away, s.close);
    if (text === s.who && close === s.close) return false;
    if (close && !closeBy(who)) { if (s.close || text === s.who) return false; s.who = text; return true; }   // (from afar already: whoever gets on is shown at once)
    s.who = text; s.close = close;
    return true;
}

/** Where somebody sits: their middle, the height of their feet, and who (a number: their look and what they do). */
export type Sitter = { x: number; y: number; z: number; look: number; /** quarter turns to the left: 0 looks along -z, 1 along -x */ turn?: number };
/** cos of so many quarter turns */
const COS = [1, 0, -1, 0] as const;
/** All of them as one geometry, with the attribute `aKind` of the vehicles' insides (insideMaterial.ts); `close`: as seen from a few metres. */
export function sittersGeometry(list: readonly Sitter[], kind = PLAIN, close = false): BufferGeometry {
    const shapes = list.map((s) => (close ? sittingClose(s.look) : sittingFigure(s.look % LOOKS))), n = shapes.reduce((k, g) => k + g.attributes.position!.count, 0);
    const pos = new Float32Array(n * 3), nrm = new Float32Array(n * 3), col = new Float32Array(n * 3);
    let o = 0;
    for (const [i, g] of shapes.entries()) {
        const { x, y, z, turn = 0 } = list[i]!, p = g.attributes.position!.array, m = g.attributes.normal!.array, c = COS[turn & 3]!, s = COS[(turn + 3) & 3]!;
        for (let k = 0; k < p.length; k += 3) {
            pos[o + k] = p[k]! * c + p[k + 2]! * s + x; pos[o + k + 1] = p[k + 1]! + y; pos[o + k + 2] = p[k + 2]! * c - p[k]! * s + z;
            nrm[o + k] = m[k]! * c + m[k + 2]! * s; nrm[o + k + 1] = m[k + 1]!; nrm[o + k + 2] = m[k + 2]! * c - m[k]! * s;
        }
        col.set(g.attributes.color!.array, o);
        o += p.length;
    }
    const out = new BufferGeometry();
    out.setAttribute('position', new Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new Float32BufferAttribute(nrm, 3));
    out.setAttribute('color', new Float32BufferAttribute(col, 3));
    out.setAttribute('aKind', new Float32BufferAttribute(new Float32Array(n).fill(kind), 1));
    out.computeBoundingSphere();
    return out;
}

const part = (x: number) => { const v = Math.sin(x) * 43758.5453; return v - Math.floor(v); };
/** This share of the seats has somebody on it. */
const FULL = 0.3;
/** Who sits on seat `i` between one stop and the next, `leg` stops from the start: a number of theirs, or 0 for nobody. They stay 2 to 6 stops. */
export function onSeat(seed: number, i: number, leg: number, full = FULL): number {
    const own = part((i + 1) * 12.9898 + seed * 311.7), stay = 2 + Math.floor(own * 5), turn = Math.floor((leg + Math.floor(part(own * 917.3) * stay)) / stay);
    const h = part((i + 1) * 78.233 + turn * 37.719 + seed * 517.1);
    return h < full ? 1 + Math.floor((h / full) * 9973) : 0;
}
/** Where a vehicle is on its way: `leg` stops behind it, and at a stop with open doors how far into its stay there it is (0..1; -1: it drives).
 *  `starts`: it was empty before its first stop, `ends`: nobody goes on from here; `full`: the share of its seats that are taken (none: a third). */
export type OnWay = { leg: number; stay: number; starts: boolean; ends: boolean; full?: number };
/** Who sits on each of the seats `seats` now: [seat, their number]. At a stop those who get off go first, one after the other, and then those who get on sit down so too. */
export function whoSits(seats: readonly number[], seed: number, { leg, stay, starts, ends, full }: OnWay): [number, number][] {
    const out: [number, number][] = [];
    for (const i of seats) {
        const was = starts && leg === 0 ? 0 : onSeat(seed, i, leg, full);
        if (stay < 0) { if (was) out.push([i, was]); continue; }
        const next = ends ? 0 : onSeat(seed, i, leg + 1, full);
        if (was && was !== next && stay < 0.3 * part(was * 5.37 + i)) out.push([i, was]);
        else if (next && (next === was || stay > 0.3 + 0.6 * part(next * 3.71 + i))) out.push([i, next]);
    }
    return out;
}
