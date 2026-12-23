// People sitting in a vehicle, as still shapes: the townsfolk seen from afar (townsfolk/pawns.ts), sat down, with a face. One geometry for all
// who sit in it. And who sits where, from one stop to the next (pure, tested): the same for everyone, by the vehicle's own number.
import { BufferGeometry, Color, Float32BufferAttribute, SphereGeometry, TorusGeometry } from 'three';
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

/** Where somebody sits: their middle, the height of their feet, and who (townsfolk look). */
export type Sitter = { x: number; y: number; z: number; look: number; /** quarter turns to the left: 0 looks along -z, 1 along -x */ turn?: number };
/** cos of so many quarter turns */
const COS = [1, 0, -1, 0] as const;
/** All of them as one geometry, with the attribute `aKind` of the vehicles' insides (insideMaterial.ts). */
export function sittersGeometry(list: readonly Sitter[], kind = PLAIN): BufferGeometry {
    const shapes = list.map((s) => sittingFigure(s.look % LOOKS)), n = shapes.reduce((k, g) => k + g.attributes.position!.count, 0);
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
