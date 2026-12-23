// The parts the insides share: the walls with their windows and doorways, floors, the ceiling, the
// racks, seats, screens and the way into the next car, all from the plan (plan.ts). They are drawn in
// the trains' one material (cars/material.ts: ROOM), in the light there is in the train.
import { CarBuilder, ROOM, surface, type Surface, type V3 } from '../cars/build.ts';
import { PLAIN } from './textures.ts';
import { widthAt } from '../cars/shapes.ts';
import { shadeCuts } from './shade.ts';
import { floorAt, type Box, type Inside, type Seat } from './plan.ts';

export const room = (c: string, texture = PLAIN): Surface => surface(c, ROOM, texture);

/** A car's section inside: [z, y] from the top of the wall to the middle of the ceiling, and what each piece is. */
export type Top = { at: [number, number]; s: Surface }[];
export type Shell = {
    plan: Inside;
    /** the outside's section, and the window in a door's leaf */
    skin: [number, number][]; leaf: { lo: number; hi: number; w: number };
    wall: (x: number, y: number) => Surface;
    /** heights and places where the wall's colour changes */
    rows: number[]; cuts?: number[];
    floor: Surface; mat: Surface; riser: Surface; podium: Surface; edge: Surface;
    /** round a window, round a door, the doors themselves */
    reveal: Surface; jamb: Surface; door: Surface;
    top: Top;
};

const sorted = (v: number[]) => [...v].sort((a, b) => a - b).filter((x, i, l) => i === 0 || x - l[i - 1]! > 1e-3);
/** How high the ceiling is so far out. */
export function topAt(top: Top, half: number, z: number): number {
    const p = [...top.map((t) => t.at), [0, top.at(-1)!.at[1]] as [number, number]];
    z = Math.min(Math.abs(z), half);
    for (let i = 0; i + 1 < p.length; i++) { const [za, ya] = p[i]!, [zb, yb] = p[i + 1]!; if (z >= zb - 1e-9) return za === zb ? yb : ya + (yb - ya) * (za - z) / (za - zb); }
    return p.at(-1)![1];
}

/** The walls with holes for windows and doorways, the reveals, the doors from within, the floor and the ceiling. */
export function shell(b: CarBuilder, k: Shell) {
    const { plan: p, skin } = k, half = p.half, low = Math.min(...p.floors.map((f) => f.y)), wallTop = k.top[0]!.at[1];
    const ys = sorted([low, wallTop, ...k.rows, ...p.wins.flatMap((w) => [w.lo, w.hi]), ...p.doors.flatMap((d) => [d.sill, d.head])].filter((y) => y <= wallTop && y >= low));
    const xs = sorted([p.x0, p.x1, ...(k.cuts ?? []), ...p.wins.flatMap((w) => [w.x - w.w / 2, w.x + w.w / 2]), ...p.doors.flatMap((d) => [d.x - d.w / 2, d.x + d.w / 2])].filter((x) => x >= p.x0 && x <= p.x1));
    const hole = (x: number, y: number) => p.doors.some((d) => Math.abs(x - d.x) < d.w / 2 && y > d.sill && y < d.head) || p.wins.some((w) => Math.abs(x - w.x) < w.w / 2 && y > w.lo && y < w.hi);
    for (const side of [1, -1]) {
        const z = side * half, into: V3 = [0, 0, -side];
        for (let i = 0; i + 1 < ys.length; i++) {
            const a = ys[i]!, c = ys[i + 1]!, y = (a + c) / 2;
            // (neighbours of one colour in one piece)
            for (let j = 0; j + 1 < xs.length; j++) {
                const x0 = xs[j]!, s = k.wall((x0 + xs[j + 1]!) / 2, y);
                if (hole((x0 + xs[j + 1]!) / 2, y)) continue;
                while (j + 2 < xs.length && !hole((xs[j + 1]! + xs[j + 2]!) / 2, y) && k.wall((xs[j + 1]! + xs[j + 2]!) / 2, y) === s) j++;
                b.quad([x0, a, z], [xs[j + 1]!, a, z], [xs[j + 1]!, c, z], [x0, c, z], s, into);
            }
        }
        const frame = (x0: number, x1: number, lo: number, hi: number, s: Surface, sill: boolean) => {
            const o = (y: number) => side * (widthAt(skin, y) - 0.004);
            if (sill) b.quad([x0, lo, z], [x1, lo, z], [x1, lo, o(lo)], [x0, lo, o(lo)], s, [0, 1, 0]);
            b.quad([x0, hi, z], [x1, hi, z], [x1, hi, o(hi)], [x0, hi, o(hi)], s, [0, -1, 0]);
            for (const [x, d] of [[x0, 1], [x1, -1]] as const) b.quad([x, lo, z], [x, lo, o(lo)], [x, hi, o(hi)], [x, hi, z], s, [d, 0, 0]);
        };
        for (const w of p.wins) frame(w.x - w.w / 2, w.x + w.w / 2, w.lo, w.hi, k.reveal, true);
        for (const d of p.doors) {
            const x0 = d.x - d.w / 2, x1 = d.x + d.w / 2, o = side * (widthAt(skin, d.sill) - 0.005);
            frame(x0, x1, d.sill, d.head, k.jamb, false);
            b.quad([x0, d.sill, z], [x1, d.sill, z], [x1, d.sill, o], [x0, d.sill, o], k.edge, [0, 1, 0]);
            // the leaves, seen from within: they slide with the outside's
            const w = d.w / 2, { leaf } = k;
            for (const dir of [-1, 1] as const) b.leaf(dir, w * 0.96, () => {
                const a = dir < 0 ? x0 : d.x, m = a + w / 2, zs = (y: number) => side * (widthAt(skin, y) - 0.03);
                const ly = [d.sill, leaf.lo, leaf.hi, d.head], lx = [a, m - leaf.w / 2, m + leaf.w / 2, a + w];
                for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
                    if (i === 1 && j === 1) continue;
                    if (i !== 1 && j) continue;
                    const r = i === 1 ? lx[j + 1]! : lx[3]!, y0 = ly[i]!, y1 = ly[i + 1]!;
                    b.quad([lx[j]!, y0, zs(y0)], [r, y0, zs(y0)], [r, y1, zs(y1)], [lx[j]!, y1, zs(y1)], k.door, into);
                }
            });
        }
    }
    // the floor, its steps, what the seats at a joint stand on
    let was: number | null = null;
    const across = sorted([-half, half, ...shadeCuts(p)]);
    for (const f of p.floors.filter((g) => g.z0 === undefined).sort((a, c) => a.x0 - c.x0)) {
        // (darker at the doors)
        const cut = sorted([f.x0, f.x1, ...p.doors.flatMap((d) => [d.x - d.w / 2, d.x + d.w / 2])].filter((x) => x >= f.x0 && x <= f.x1));
        for (let i = 0; i + 1 < cut.length; i++) {
            const m = (cut[i]! + cut[i + 1]!) / 2, s = p.doors.some((d) => Math.abs(m - d.x) < d.w / 2) ? k.mat : k.floor;
            // (in pieces, for the shade under the seats and along the walls: shade.ts)
            const n = Math.ceil((cut[i + 1]! - cut[i]!) / 0.6), at = (j: number) => cut[i]! + ((cut[i + 1]! - cut[i]!) * j) / n;
            for (let j = 0; j < n; j++) for (let e = 0; e + 1 < across.length; e++)
                b.quad([at(j), f.y, across[e]!], [at(j + 1), f.y, across[e]!], [at(j + 1), f.y, across[e + 1]!], [at(j), f.y, across[e + 1]!], s, [0, 1, 0]);
        }
        if (was !== null && Math.abs(was - f.y) > 1e-3) b.quad([f.x0, Math.min(was, f.y), -half], [f.x0, Math.min(was, f.y), half], [f.x0, Math.max(was, f.y), half], [f.x0, Math.max(was, f.y), -half], k.riser, [f.y > was ? -1 : 1, 0, 0]);
        was = f.y;
    }
    for (const f of p.floors) if (f.z0 !== undefined) {
        b.box(f.x0, f.x1, low, f.y, f.z0, f.z1!, k.podium, 'bt' + (f.z0 > 0 ? 'R' : 'L'));
        b.quad([f.x0, f.y, f.z0], [f.x1, f.y, f.z0], [f.x1, f.y, f.z1!], [f.x0, f.y, f.z1!], k.floor, [0, 1, 0]);
    }
    // the ceiling
    k.top.forEach((t, i) => {
        const [za, ya] = t.at, [zb, yb] = k.top[i + 1]?.at ?? [0, ya];
        for (const s of zb === 0 && ya === yb ? [0] : [1, -1]) {
            if (!s) b.quad([p.x0, ya, -za], [p.x1, ya, -za], [p.x1, ya, za], [p.x0, ya, za], t.s, [0, -1, 0]);
            else b.quad([p.x0, ya, s * za], [p.x1, ya, s * za], [p.x1, yb, s * zb], [p.x0, yb, s * zb], t.s, [0, -(za - zb) - 1e-4, -s * (yb - ya) - s * 1e-4]);
        }
    });
}

/** A wall across the car from x0 to x1 (its thickness), between z0 and z1, from y0 up to the ceiling or y1. */
export function across(b: CarBuilder, k: Shell, x0: number, x1: number, z0: number, z1: number, y0: number, s: Surface, opt: { y1?: number; back?: Surface; rim?: Surface; faces?: 'both' | 'front' | 'rear' } = {}) {
    const cut = sorted([z0, z1, ...k.top.flatMap((t) => [t.at[0], -t.at[0]]).filter((z) => z > z0 && z < z1)]);
    const top = (z: number) => Math.min(opt.y1 ?? 99, topAt(k.top, k.plan.half, z));
    for (let i = 0; i + 1 < cut.length; i++) {
        const a = cut[i]!, c = cut[i + 1]!;
        if (opt.faces !== 'rear') b.quad([x1, y0, a], [x1, y0, c], [x1, top(c), c], [x1, top(a), a], s, [1, 0, 0]);
        if (opt.faces !== 'front') b.quad([x0, y0, a], [x0, y0, c], [x0, top(c), c], [x0, top(a), a], opt.back ?? s, [-1, 0, 0]);
        if (opt.y1 !== undefined) b.quad([x0, top(a), a], [x1, top(a), a], [x1, top(c), c], [x0, top(c), c], opt.rim ?? s, [0, 1, 0]);
    }
    if (!opt.faces) for (const [z, o] of [[z0, -1], [z1, 1]] as const) if (Math.abs(z) < k.plan.half - 0.01) b.quad([x0, y0, z], [x1, y0, z], [x1, top(z), z], [x0, top(z), z], opt.rim ?? s, [0, 0, o]);
}

/** The wall at an end with the way into the next car: the opening up to `head`, and its tunnel as far as the joint at `to`. */
export function gangway(b: CarBuilder, k: Shell, x: number, to: number, head: number, s: Surface, folds: Surface) {
    const p = k.plan, g = p.gangway, dir = Math.sign(to - x), y = floorAt(p, x, 0), faces = dir > 0 ? 'rear' : 'front', end = to + dir * 0.04;
    across(b, k, x, x, g, p.half, y, s, { faces }); across(b, k, x, x, -p.half, -g, y, s, { faces }); across(b, k, x, x, -g, g, head, s, { faces });
    const a = Math.min(x, end), c = Math.max(x, end);
    b.quad([a, y, -g], [c, y, -g], [c, y, g], [a, y, g], k.mat, [0, 1, 0]);
    b.quad([a, head, -g], [c, head, -g], [c, head, g], [a, head, g], folds, [0, -1, 0]);
    for (const d of [1, -1]) b.quad([a, y, d * g], [c, y, d * g], [c, head, d * g], [a, head, d * g], folds, [0, 0, -d]);
}

/** Where a seat's points are: `f` metres ahead of who sits there, `y` over the floor, `w` to the side. */
export type Frame = (f: number, y: number, w: number) => V3;
export function seatFrame(s: Seat): Frame {
    switch (s.face) {
        case 'fwd': return (f, y, w) => [s.x + f, s.y + y, s.z + w];
        case 'back': return (f, y, w) => [s.x - f, s.y + y, s.z - w];
        case 'right': return (f, y, w) => [s.x - w, s.y + y, s.z + f];
        case 'left': return (f, y, w) => [s.x + w, s.y + y, s.z - f];
    }
}

/** One ring of a cushion: its front and its back (or its top and its underside), and half its width. */
export type Ring = { f: [number, number]; b: [number, number]; w: number; /** the piece from here to the next */ s?: Surface };
/** A cushion through those rings, its front written on by the shader (metres along it), `trim` along its sides as wide as that. */
export function cushion(b: CarBuilder, at: Frame, rings: Ring[], o: { back: Surface; side: Surface; trim?: { w: number; s: Surface }; ends?: 'both' | 'last' }) {
    const zero = at(0, 0, 0), way = (f: number, y: number, w: number): V3 => { const p = at(f, y, w); return [p[0] - zero[0], p[1] - zero[1], p[2] - zero[2]]; };
    let v = 0, s = rings[0]!.s!;
    for (let i = 0; i + 1 < rings.length; i++) {
        const p = rings[i]!, q = rings[i + 1]!, long = Math.hypot(q.f[0] - p.f[0], q.f[1] - p.f[1]);
        s = p.s ?? s;
        const mid = [(p.f[0] + q.f[0] - p.b[0] - q.b[0]) / 2, (p.f[1] + q.f[1] - p.b[1] - q.b[1]) / 2] as const, out = way(mid[0], mid[1], 0), own = s === rings[0]!.s, t = own ? o.trim?.w ?? 0 : 0;
        b.sheet([at(...p.f, -p.w + t), at(...p.f, p.w - t), at(...q.f, q.w - t), at(...q.f, -q.w + t)], [-p.w, v, p.w, v + long], s, out);
        if (t) for (const e of [1, -1]) b.quad(at(...p.f, e * (p.w - t)), at(...p.f, e * p.w), at(...q.f, e * q.w), at(...q.f, e * (q.w - t)), o.trim!.s, out);
        b.quad(at(...p.b, -p.w), at(...p.b, p.w), at(...q.b, q.w), at(...q.b, -q.w), o.back, [-out[0], -out[1], -out[2]]);
        for (const e of [1, -1]) b.quad(at(...p.f, e * p.w), at(...p.b, e * p.w), at(...q.b, e * q.w), at(...q.f, e * q.w), own ? o.side : s, way(0, 0, e));
        v += long;
    }
    const cap = (r: Ring, n: Ring, c: Surface) => b.quad(at(...r.f, -r.w), at(...r.f, r.w), at(...r.b, r.w), at(...r.b, -r.w), c, way(r.f[0] - n.f[0], r.f[1] - n.f[1], 0));
    cap(rings.at(-1)!, rings.at(-2)!, s);
    if (o.ends === 'both') cap(rings[0]!, rings[1]!, o.side);
}

/** A box in a seat's frame. */
export function boxAt(b: CarBuilder, at: Frame, f0: number, f1: number, y0: number, y1: number, w0: number, w1: number, s: Surface, skip = '') {
    const p = at(f0, y0, w0), q = at(f1, y1, w1);
    b.box(Math.min(p[0], q[0]), Math.max(p[0], q[0]), p[1], q[1], Math.min(p[2], q[2]), Math.max(p[2], q[2]), s, skip);
}

/** Where there are racks: over the seats, from screen to screen and door to door. */
export function spans(p: Inside, side: 1 | -1, also: Box[] = []): [number, number][] {
    const walls = [...p.boxes.filter((c) => (c.what !== 'table') && c.y1 > 2.6 && (c.z0 + c.z1) * side > 0), ...also];
    const cut = sorted([p.x0, p.x1, ...walls.flatMap((c) => [c.x0, c.x1]), ...p.doors.flatMap((d) => [d.x - d.w / 2 - 0.12, d.x + d.w / 2 + 0.12])]);
    const out: [number, number][] = [];
    for (let i = 0; i + 1 < cut.length; i++) {
        const a = cut[i]!, c = cut[i + 1]!;
        if (c - a > 0.8 && p.seats.some((s) => s.z * side > 0 && s.x > a && s.x < c)) out.push([a, c]);
    }
    return out;
}
