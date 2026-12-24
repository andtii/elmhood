// The parts the train models share: a car's hull with its windows and doorways, the doors' leaves,
// bogies, bellows, a pantograph.
import { INSIDE, FITTING, RIBS, STRIPES, surface, type CarBuilder, type Surface, type V3 } from './build.ts';

export const WHEEL_R = 0.43;
/** half the wheelbase of a bogie */
export const AXLE_HALF = 1.35;

export const DARK = surface('#1c1e22'), UNDER = surface('#2a2c30'), STEEL = surface('#6b6f73'), RUBBER = surface('#222327');
const TREAD = surface('#a4a39d'), WHEEL = surface('#3d3a37'), FRAME = surface('#303236'), SPRING = surface('#5a5d60'), COIL = surface('#6f7173', STRIPES);
const FLOOR = surface('#5d6166', INSIDE), WALL = surface('#c3c7c9', INSIDE), LIGHT = surface('#fff6e2', INSIDE), EDGE = surface('#e8c33a', INSIDE);
const LIP = surface('#d8b22e'), BUTTON = surface('#3fae5a');
/** How far a door's step stands out from the side (m): clear of a platform's edge. */
const STEP_OUT = 0.04;

/** A doorway: its middle, width, sill and head. */
export type Door = { x: number; w: number; sill: number; head: number; /** which way a single leaf slides */ slides?: 1 | -1 };
/** A window in the side. */
export type Win = { x: number; w: number; lo: number; hi: number };

export type Hull = {
    /** where the side walls begin and end */
    x0: number; x1: number;
    /** [half the width, height], from the bottom up to the middle of the roof */
    section: [number, number][];
    doors: Door[];
    wins: Win[];
    /** where the skirt is cut out over a bogie, up to y */
    wells?: { x0: number; x1: number; y: number }[];
    /** heights and places where the paint changes */
    rows?: number[]; cuts?: number[];
    /** the surface at a place on the side */
    paint: (x: number, y: number) => Surface;
    /** far away: the doors as painted, and the heights that matter */
    far: { door: (x: number, y: number) => Surface; rows: number[] };
};

/** The section's half width at a height (its side, below the roof's middle). */
export function widthAt(section: [number, number][], y: number): number {
    for (let i = 0; i + 1 < section.length; i++) {
        const [za, ya] = section[i]!, [zb, yb] = section[i + 1]!;
        if (y <= yb) return yb === ya ? zb : za + (zb - za) * Math.max(0, (y - ya) / (yb - ya));
    }
    return section.at(-1)![0];
}

/** The heights from y0 to y1, cut where the section bends, so that what lies on the side follows it. */
export function bends(section: [number, number][], y0: number, y1: number): number[] {
    return [y0, ...section.map((p) => p[1]).filter((y) => y > y0 + 1e-3 && y < y1 - 1e-3), y1];
}
/** A piece of the atlas on the side, from x0 to x1, y0 to y1, `up` proud of it. */
export function onSide(b: CarBuilder, section: [number, number][], side: number, x0: number, x1: number, y0: number, y1: number, up: number, s: Surface, uv?: [number, number, number, number]) {
    const l = side > 0 ? x0 : x1, r = side > 0 ? x1 : x0, ys = bends(section, y0, y1);
    for (let i = 0; i + 1 < ys.length; i++) {
        const a = ys[i]!, c = ys[i + 1]!, za = side * (widthAt(section, a) + up), zc = side * (widthAt(section, c) + up);
        const q: [V3, V3, V3, V3] = [[l, a, za], [r, a, za], [r, c, zc], [l, c, zc]], out: V3 = [0, Math.abs(za) - Math.abs(zc), side * (c - a)];
        if (uv) { const v = (y: number) => uv[1] + (uv[3] - uv[1]) * (y - y0) / (y1 - y0); b.sheet(q, [uv[0], v(a), uv[2], v(c)], s, out); }
        else b.quad(...q, s, out);
    }
}

/** Small things on a car's side, a quad each (what they look like: under.ts), with half their width and height (m). */
export const LID = 1, RELEASE = 2, LABEL = 3, /** a wagon's papers in their frame */ CARD = 6, /** the wheel its brake is set with */ BRAKE = 7;
const JOINT_OF = 4, HALF: Record<number, [number, number]> = { [CARD]: [0.14, 0.18], [BRAKE]: [0.17, 0.17], [LID]: [0.2, 0.11], [RELEASE]: [0.065, 0.085], [LABEL]: [0.055, 0.04] };
/** Those things, each at (x, y) on both sides, and the joints between the wall's sheets at `joints`, from y0 to y1. `s`: the paint they are on. */
export function fittings(b: CarBuilder, section: [number, number][], s: Surface, things: [number, number, number][], joints: { at: number[]; y0: number; y1: number }) {
    const was = b.into, on: Surface = { ...s, kind: FITTING };
    b.into = 'near';
    for (const side of [1, -1]) {
        for (const [what, x, y] of things) { const [w, h] = HALF[what]!; b.fit = what; onSide(b, section, side, x - w, x + w, y - h, y + h, 0.01, on, [-w, -h, w, h]); }
        b.fit = JOINT_OF;
        for (const x of joints.at) onSide(b, section, side, x - 0.02, x + 0.02, joints.y0, joints.y1, 0.006, on, [-0.02, 0, 0.02, 1]);
    }
    b.fit = 0; b.into = was;
}

const sorted = (v: number[]) => [...v].sort((a, b) => a - b).filter((x, i, l) => i === 0 || x - l[i - 1]! > 1e-3);

/** The sides and the roof: every window a pane, doorways left open (near) or painted shut (far). */
export function hull(b: CarBuilder, h: Hull) {
    const inside = (v: number, a: number, w: number) => v > a - w / 2 && v < a + w / 2;
    const one = (far: boolean) => {
        const base = h.section.map((p) => p[1]);
        const wells = h.wells ?? [], deep = wells.map((w) => w.y);
        const ys = sorted(far ? [...deep, base[0]!, ...h.far.rows, ...h.wins.flatMap((w) => [w.lo, w.hi]), base.at(-1)!]
            : [...base, ...deep, ...(h.rows ?? []), ...h.wins.flatMap((w) => [w.lo, w.hi]), ...h.doors.flatMap((d) => [d.sill, d.head])]);
        const xs = sorted([h.x0, h.x1, ...(h.cuts ?? []), ...wells.flatMap((w) => [w.x0, w.x1]), ...h.wins.flatMap((w) => [w.x - w.w / 2, w.x + w.w / 2]), ...h.doors.flatMap((d) => [d.x - d.w / 2, d.x + d.w / 2])]
            .filter((x) => x >= h.x0 && x <= h.x1));
        for (let i = 0; i + 1 < ys.length; i++) {
            const ya = ys[i]!, yb = ys[i + 1]!, y = (ya + yb) / 2, za = widthAt(h.section, ya), zb = widthAt(h.section, yb);
            for (let j = 0; j + 1 < xs.length; j++) {
                const xa = xs[j]!, xb = xs[j + 1]!, x = (xa + xb) / 2;
                if (wells.some((w) => x > w.x0 && x < w.x1 && y < w.y)) continue;
                const door = h.doors.find((d) => inside(x, d.x, d.w) && y > d.sill && y < d.head);
                if (door && !far) continue;
                const win = h.wins.find((w) => inside(x, w.x, w.w) && y > w.lo && y < w.hi);
                const s = door ? h.far.door(x, y) : h.paint(x, y);
                for (const side of [1, -1]) {
                    const q: [V3, V3, V3, V3] = [[xa, ya, side * za], [xb, ya, side * za], [xb, yb, side * zb], [xa, yb, side * zb]];
                    const out: V3 = [0, (za - zb) / Math.hypot(za - zb, yb - ya), side * (yb - ya) / Math.hypot(za - zb, yb - ya)];
                    if (win) b.glass(q, (p) => [p[0], p[1]], { u: win.x, v: (win.lo + win.hi) / 2, hw: win.w / 2, hh: (win.hi - win.lo) / 2 }, s, out);
                    else b.quad(...q, s, out);
                }
            }
        }
        // underneath
        const [z, y] = h.section[0]!;
        const edge = sorted([h.x0, h.x1, ...wells.flatMap((w) => [w.x0, w.x1])]);
        for (let i = 0; i + 1 < edge.length; i++) {
            const a = edge[i]!, c = edge[i + 1]!, w = wells.find((v) => v.x0 < (a + c) / 2 && v.x1 > (a + c) / 2), v = w ? w.y : y, k = w ? widthAt(h.section, v) : z;
            b.quad([a, v, -k], [c, v, -k], [c, v, k], [a, v, k], w ? DARK : UNDER, [0, -1, 0]);
            if (w) for (const [e, o] of [[a, 1], [c, -1]] as const) if (e > h.x0 && e < h.x1) b.quad([e, y, -z], [e, y, z], [e, v, k], [e, v, -k], DARK, [o, 0, 0]);
        }
    };
    const was = b.into;
    b.into = 'near'; one(false);
    b.into = 'far'; one(true);
    b.into = was;
}

/** A flat end wall at x, facing `dir`; `way`: an opening in it, half as wide as `z`, from lo to hi. */
export function endWall(b: CarBuilder, x: number, dir: 1 | -1, section: [number, number][], s: Surface, way?: { z: number; lo: number; hi: number }) {
    if (way && b.into === 'both') {   // (far off it needs no opening)
        b.into = 'far'; endWall(b, x, dir, section, s);
        b.into = 'near'; endWall(b, x, dir, section, s, way);
        b.into = 'both';
        return;
    }
    const ys = way ? sorted([...section.map((p) => p[1]), way.lo, way.hi]) : section.map((p) => p[1]);
    for (let i = 0; i + 1 < ys.length; i++) {
        const ya = ys[i]!, yb = ys[i + 1]!, za = way ? widthAt(section, ya) : section[i]![0], zb = way ? widthAt(section, yb) : section[i + 1]![0];
        if (way && ya >= way.lo - 1e-6 && yb <= way.hi + 1e-6) for (const e of [1, -1]) b.quad([x, ya, e * way.z], [x, ya, e * za], [x, yb, e * zb], [x, yb, e * way.z], s, [dir, 0, 0]);
        else b.quad([x, ya, -za], [x, ya, za], [x, yb, zb], [x, yb, -zb], s, [dir, 0, 0]);
    }
}

/** The bellows between two cars, from the end wall at x to the joint at `to`: ribs drawn by the shader. */
export function bellows(b: CarBuilder, x: number, to: number, z: number, lo: number, hi: number) {
    b.box(Math.min(x, to), Math.max(x, to), lo, hi, -z, z, surface('#26272b', RIBS), 'rf');
    // under them the cables and air hoses from car to car, which hang lowest at the joint
    const was = b.into, out = Math.sign(x - to);
    b.into = 'near';
    for (const [side, y] of [[-0.62, lo - 0.02], [-0.5, lo + 0.02], [0.5, lo - 0.02], [0.66, lo + 0.03]] as const) b.beam([x + out * 0.1, y, side], [to, y - 0.16, side], 0.024, RUBBER);
    b.into = was;
}

/** How a leaf of a door is painted, and its window. */
export type LeafLook = { paint: Surface; lo: number; hi: number; w: number; /** beside its window */ rim?: Surface; /** the walls one sees through the doorway */ wall?: Surface; stripe?: (b: CarBuilder, x0: number, z: (y: number) => number, side: number, dir: number) => void };

/** A doorway on both sides: what is seen through it, and its leaves (two, or one that slides back). */
export function doorway(b: CarBuilder, d: Door, section: [number, number][], look: LeafLook, leaves: 1 | 2 = 2) {
    const was = b.into;
    b.into = 'near';
    const x0 = d.x - d.w / 2, x1 = d.x + d.w / 2, PROUD = 0.014, wall = look.wall ?? WALL;
    for (const side of [1, -1]) {
        const z = (y: number) => side * (widthAt(section, y) + PROUD), zi = side * 0.28, zo = side * widthAt(section, d.sill);
        // the entrance: floor with a yellow edge, its walls, the ceiling's light
        const deep = zo - side * 0.1;
        b.quad([x0, d.sill, zo], [x1, d.sill, zo], [x1, d.sill, deep], [x0, d.sill, deep], EDGE, [0, 1, 0]);
        b.quad([x0, d.sill, deep], [x1, d.sill, deep], [x1, d.sill, zi], [x0, d.sill, zi], FLOOR, [0, 1, 0]);
        const top = side * widthAt(section, d.head);
        b.quad([x0, d.head, top], [x1, d.head, top], [x1, d.head, zi], [x0, d.head, zi], LIGHT, [0, -1, 0]);
        b.quad([x0, d.sill, zi], [x1, d.sill, zi], [x1, d.head, zi], [x0, d.head, zi], wall, [0, 0, side]);
        const jamb = bends(section, d.sill, d.head);
        for (const [x, o] of [[x0, 1], [x1, -1]] as const) for (let i = 0; i + 1 < jamb.length; i++) {
            const p = jamb[i]!, q = jamb[i + 1]!;
            b.quad([x, p, side * widthAt(section, p)], [x, p, zi], [x, q, zi], [x, q, side * widthAt(section, q)], wall, [o, 0, 0]);
        }
        // the rubber round the opening, and the step under it: a steel plate with a yellow edge, a hand's breadth out
        const seal = (xa: number, xb: number, ya: number, yb: number) => onSide(b, section, side, xa, xb, ya, yb, 0.006, RUBBER);
        seal(x0 - 0.035, x0, d.sill, d.head + 0.035); seal(x1, x1 + 0.035, d.sill, d.head + 0.035); seal(x0, x1, d.head, d.head + 0.035);
        const plate = side * Math.min(Math.abs(zo) + STEP_OUT, 1.74);
        b.quad([x0, d.sill - 0.012, zo], [x1, d.sill - 0.012, zo], [x1, d.sill - 0.012, plate], [x0, d.sill - 0.012, plate], STEEL, [0, 1, 0]);
        b.quad([x0, d.sill - 0.06, plate], [x1, d.sill - 0.06, plate], [x1, d.sill - 0.012, plate], [x0, d.sill - 0.012, plate], LIP, [0, 0, side]);
        // the leaves
        const n = leaves, w = d.w / n;
        for (let k = 0; k < n; k++) {
            const a = x0 + k * w, c = a + w, dir = n === 1 ? d.slides ?? -1 : k === 0 ? -1 : 1, m = (a + c) / 2;
            b.leaf(dir as 1 | -1, w * 0.96, () => {
                const ys = [d.sill, look.lo, look.hi, d.head], xs = [a, m - look.w / 2, m + look.w / 2, c];
                for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
                    const q: [V3, V3, V3, V3] = [[xs[j]!, ys[i]!, z(ys[i]!)], [xs[j + 1]!, ys[i]!, z(ys[i]!)], [xs[j + 1]!, ys[i + 1]!, z(ys[i + 1]!)], [xs[j]!, ys[i + 1]!, z(ys[i + 1]!)]];
                    if (i === 1 && j === 1) b.glass(q, (p) => [p[0], p[1]], { u: m, v: (look.lo + look.hi) / 2, hw: look.w / 2, hh: (look.hi - look.lo) / 2 }, look.paint, [0, 0, side]);
                    else b.quad(...q, look.paint, [0, 0, side]);
                    if (look.rim && i === 1 && j === (dir < 0 ? 0 : 2)) { const e = dir < 0 ? xs[1]! - 0.09 : xs[2]! + 0.02; b.quad([e, look.lo, z(look.lo) + side * 0.004], [e + 0.07, look.lo, z(look.lo) + side * 0.004], [e + 0.07, look.hi, z(look.hi) + side * 0.004], [e, look.hi, z(look.hi) + side * 0.004], look.rim, [0, 0, side]); }
                }
                // its rubber edges: the seam between the leaves
                const e = dir < 0 ? c : a, back = side * 0.05;
                for (let i = 0; i < 3; i++) b.quad([e, ys[i]!, z(ys[i]!)], [e, ys[i + 1]!, z(ys[i + 1]!)], [e, ys[i + 1]!, z(ys[i + 1]!) - back], [e, ys[i]!, z(ys[i]!) - back], RUBBER, [-dir, 0, 0]);
                const s0 = e, s1 = e + dir * 0.022, up = side * 0.003;
                for (let i = 0; i < 3; i++) { const p = ys[i]!, q = ys[i + 1]!; b.quad([s0, p, z(p) + up], [s1, p, z(p) + up], [s1, q, z(q) + up], [s0, q, z(q) + up], RUBBER, [0, 0, side]); }
                // the button one opens it with, in its ring
                const bx = e + dir * 0.085, by = d.sill + 1.1, zb = z(by) + side * 0.006;
                round(b, bx, by, zb, 0.042, 8, STEEL, side); round(b, bx, by, zb + side * 0.003, 0.028, 8, BUTTON, side);
                look.stripe?.(b, a, (y) => z(y) + up, side, dir);
            });
        }
    }
    b.into = was;
}

/** A flat round plate on a side, facing `side`. */
function round(b: CarBuilder, x: number, y: number, z: number, r: number, n: number, s: Surface, side: number) {
    const at = (i: number): V3 => [x + Math.cos((i / n) * Math.PI * 2) * r, y + Math.sin((i / n) * Math.PI * 2) * r, z];
    for (let i = 1; i + 1 < n; i++) b.tri(at(0), at(i), at(i + 1), s, [0, 0, side]);
}

/** A bogie at x: frame, springs and two wheelsets that turn, `half` from its middle. A loco's has larger wheels: half as large again. */
export function bogie(b: CarBuilder, x: number, rear: boolean, { r, frame: [lo, hi], half = AXLE_HALF }: { r: number; frame: [number, number]; half?: number } = { r: WHEEL_R, frame: [0.46, 0.74] }) {
    const was = b.into, k = r / WHEEL_R;
    b.bogie(x, rear, () => {
        b.into = 'near';
        for (const z of [-1, 1]) {
            // the frame: low in the middle, where the car rests on it, and up over the axles
            const zi = z * 1.02 - 0.08, zo = z * 1.02 + 0.08, a = half * 0.42, c = half * 0.68, e = half + 0.4, h = (hi - lo) * 0.62, up = (hi - lo) * 0.42;
            const under: [number, number][] = [[-e, lo + up], [-c, lo + up], [-a, lo - 0.04], [a, lo - 0.04], [c, lo + up], [e, lo + up]];
            for (let i = 0; i + 1 < under.length; i++) {
                const [xa, ya] = under[i]!, [xb, yb] = under[i + 1]!, ta = ya + h, tb = yb + h;
                b.quad([x + xa, ya, zi], [x + xb, yb, zi], [x + xb, tb, zi], [x + xa, ta, zi], FRAME, [0, 0, -1]);
                b.quad([x + xa, ya, zo], [x + xb, yb, zo], [x + xb, tb, zo], [x + xa, ta, zo], FRAME, [0, 0, 1]);
                b.quad([x + xa, ta, zi], [x + xb, tb, zi], [x + xb, tb, zo], [x + xa, ta, zo], FRAME, [0, 1, 0]);
            }
            // the bellows the car rests on, and a damper beside it
            b.cylinder('y', x, lo + h + 0.06, z, 0.22, 0.1, 8, RUBBER, null);
            b.beam([x + 0.3, lo + 0.02, z * 1.13], [x + 0.62, hi + 0.18, z * 1.13], 0.028, SPRING);
            b.beam([x + 0.38, lo + 0.13, z * 1.13], [x + 0.52, hi + 0.02, z * 1.13], 0.042, DARK);
            // each axle's box with its round lid, and the spring over it
            for (const s of [-1, 1]) {
                const cx = x + s * half;
                b.box(cx - 0.15, cx + 0.15, r - 0.15, r + 0.14, z * 1.06 - 0.1, z * 1.06 + 0.11, DARK, 'b');
                round(b, cx, r, z * 1.06 + z * 0.115, 0.1, 12, STEEL, z);
                // (coils: the stripes go aslant round them)
                for (const o of [-0.235, 0.235]) b.cylinder('y', cx + o, (r - 0.13 + lo + up) / 2, z * 1.05, 0.07, (lo + up - r + 0.13) / 2, 6, COIL, null);
            }
        }
        b.box(x - 0.35, x + 0.35, lo + 0.04, hi + 0.16, -1, 1, FRAME, 'RL');
        b.into = 'far';
        b.box(x - 1.8 * Math.sqrt(k), x + 1.8 * Math.sqrt(k), 0.2, hi + 0.06, -0.98, 0.98, FRAME, 't');
    });
    for (const s of [-1, 1]) b.wheels(x, rear, x + s * half, r, () => {
        b.into = 'near';
        for (const z of [-1, 1]) {
            const cx = x + s * half;
            // (the rim, the hub and the bolts on it are drawn: under.ts)
            b.cylinder('z', cx, r, z * 0.785, r, 0.065, 24, TREAD, null);
            round(b, cx, r, z * 0.85, r, 24, WHEEL, z);
            round(b, cx, r, z * 0.72, r, 8, WHEEL, -z);
        }
        b.cylinder('z', x + s * half, r, 0, 0.09, 0.72, 6, STEEL, null);
    }, 1 / k);
    b.into = was;
}

/** A pantograph with its middle at x, raised to the wire (5.5 m); its knee points along `dir`. */
export function pantograph(b: CarBuilder, x: number, y: number, dir: 1 | -1, colour = '#3a3d42') {
    const s = surface(colour), ins = surface('#7a4b3a'), was = b.into;
    const knee: V3 = [x + dir * 1.15, (y + 5.5) / 2 + 0.12, 0], top: V3 = [x - dir * 0.05, 5.44, 0];
    b.into = 'near';
    for (const dx of [-0.7, 0.7]) for (const z of [-0.5, 0.5]) b.box(x + dx - 0.07, x + dx + 0.07, y, y + 0.28, z - 0.07, z + 0.07, ins, 'b');
    b.box(x - 0.85, x + 0.85, y + 0.28, y + 0.36, -0.56, -0.46, s); b.box(x - 0.85, x + 0.85, y + 0.28, y + 0.36, 0.46, 0.56, s);
    b.beam([x - dir * 0.6, y + 0.36, 0], knee, 0.06, s);
    b.beam([x - dir * 0.6 + 0.1, y + 0.3, -0.5], [x - dir * 0.6 + 0.1, y + 0.3, 0.5], 0.04, s);
    for (const z of [-0.28, 0.28]) b.beam([knee[0], knee[1], z * 0.3], [top[0], top[1], z], 0.025, s);
    for (const dx of [-0.16, 0.16]) b.box(top[0] + dx - 0.04, top[0] + dx + 0.04, top[1], top[1] + 0.06, -0.62, 0.62, s);
    for (const z of [-1, 1]) b.beam([top[0], top[1] + 0.03, z * 0.62], [top[0], top[1] - 0.16, z * 0.9], 0.025, s);
    b.into = 'far';
    b.beam([x - dir * 0.6, y, 0], knee, 0.07, s); b.beam(knee, top, 0.05, s); b.box(top[0] - 0.15, top[0] + 0.15, top[1], top[1] + 0.06, -0.8, 0.8, s);
    b.into = was;
}
