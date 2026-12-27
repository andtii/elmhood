// A car's body from a few numbers: the line of its bonnet, waist and boot, its roof, its windows.
// The lower body is a tube of rings from nose to tail, cut away over the wheels; the cabin stands
// on it. Built twice: in full, and in few triangles for far off.
// `d` is metres back from the nose, so z = d - len / 2; the body is the same on both sides.
import type { V3 } from '@elmhood/town-kit';
import { type Cut, GLASS, HEAD, LEFT_LAMP, MIRRORS, PAINT, PLATE, RIGHT_LAMP, SEAM, SIGN, TAIL, VehicleBuilder, archEdge, surface, type Surface, type WheelSpec } from './builder.ts';

type Line = readonly (readonly [d: number, y: number])[];

export type CarSpec = {
    len: number; width: number;
    /** how high the body's underside is */
    sill: number;
    /** the top of the lower body: bonnet, waistline, boot */
    deck: Line;
    /** windscreen's foot, the roof's front, middle and rear [d, y], the rear window's foot */
    cabin: { foot: number; front: [number, number]; top: [number, number]; rear: [number, number]; end: number; inset: number };
    /** side windows, from and to along the waist */
    panes: [number, number][];
    /** the doors' edges along the side, and whose have handles (d of the handle) */
    doors: number[]; handles: number[];
    wheel: WheelSpec; axles: [number, number];
    /** dark plastic round the wheels and sills; a dark roof; roof rails; tall tail lamps up the rear pillars */
    cladding?: boolean; darkRoof?: boolean; rails?: boolean; tallLamps?: boolean;
    /** a pickup's load bed, from and to */
    bed?: [number, number];
    /** a van: no window in the tailgate but two small ones */
    van?: boolean;
    taxi?: boolean;
    /** a dark mouth all the way down to the bumper, where others have a narrow grille over a painted one */
    mouth?: boolean;
    /** no lamps, grille or fog lamps of the usual kind near by: it has its own (rare.ts); the nose and the tail are painted, or dark from side to side */
    face?: { nose?: 'dark'; tail?: 'dark'; /** its headlamps' middle: to the side and up */ lamp: [number, number]; /** how high its front plate hangs, and the one behind */ plate?: number; back?: number };
    /** no rear window: the body goes on up to the roof */
    blind?: boolean;
    /** its own number plate, a stretch of its picture (material.ts `pictured`) */
    plate?: Cut;
    /** a roof in a colour of its own */
    roof?: string;
};

const BODY = surface('#ffffff', 0.3, 0.2, PAINT);
/** paint in the shade: a hollow, and lighter a crease */
const SHADED = surface('#6a6a6a', 0.5, 0.1, PAINT), CREASE = surface('#b0b0b0', 0.5, 0.1, PAINT);
const FOG = surface('#aab2b8', 0.15, 0.4), REFLECTOR = surface('#8a1512', 0.3);
const WINDOW = surface('#12181c', 0.08, 0, GLASS);
/** A door mirror's glass, told from the windows by how smooth it is (material.ts). */
const MIRROR = surface('#12181c', MIRRORS, 0, GLASS);
const GLOSS = surface('#0c0d0e', 0.25);
const PLASTIC = surface('#2b2c2e', 0.8);
const UNDER = surface('#111213', 0.95);
const GRILLE = surface('#131416', 0.45, 0.3);
const CHROME = surface('#c9ced1', 0.18, 0.9);
const HEADLAMP = surface('#dfe6ea', 0.12, 0.2, HEAD);
const TAILLAMP = surface('#7c0f0d', 0.15, 0, TAIL);
const AMBER = [surface('#d07a26', 0.2, 0, LEFT_LAMP), surface('#d07a26', 0.2, 0, RIGHT_LAMP)] as const;
/** ... and beside the headlamp, darker while it is out. */
const CORNER = [surface('#7a431c', 0.2, 0, LEFT_LAMP), surface('#7a431c', 0.2, 0, RIGHT_LAMP)] as const;
const WHITE_PLATE = surface('#eef0ee', 0.5, 0, PLATE), TAXI_PLATE = surface('#f2c53a', 0.5, 0, PLATE);
const OWN_PLATE = surface('#ffffff', 0.5);
const TAXI_SIGN = surface('#f4cf4a', 0.5, 0, SIGN);

const at = (l: Line, d: number): number => {
    let i = 0;
    while (i < l.length - 2 && l[i + 1]![0] <= d) i++;
    const [a, p] = l[i]!, [b, q] = l[i + 1]!;
    return p + (q - p) * Math.min(1, Math.max(0, (d - a) / (b - a)));
};
const mid = (a: V3, b: V3, k: number): V3 => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
/** the ring's corners: how far up the body each is, and in from its side (a share of the half width) */
const UP = [0, 0.27, 0.63, 0.87, 0.97, 1.015, 1.03], IN = [0.035, 0, 0, 0.012, 0.075, 0.45, 1];

/** How high the middle of the headlamps is, at the nose (m). */
export const lampHeight = (s: CarSpec) => {
    if (s.face) return s.face.lamp[1];
    const y0 = s.sill + 0.06;
    return y0 + (at(s.deck, 0) - y0) * (UP[2]! + (UP[3]! - UP[2]!) * 0.58);
};

/** The middle of the right tail lamp, on the tail: to the side and up (m). */
export const tailLamp = (s: CarSpec): [number, number] => {
    const y0 = s.sill + 0.06;
    return [s.width * 0.35, y0 + (at(s.deck, s.len) - y0) * (UP[2]! + UP[3]!) / 2];
};

/** The body from above, `d` metres back from the nose: half its width there, and how far back of its middle its sides are. */
export function planOf(s: CarSpec) {
    const L = s.len, hw = s.width / 2;
    const width = (d: number) => {
        const nose = Math.max(0, 1 - d / 0.6), tail = Math.max(0, 1 - (L - d) / 0.5);
        return hw * (1 - 0.2 * nose ** 2.2 - 0.12 * tail ** 2);
    };
    /** Seen from above the car's corners are round: so far back (m) the body's sides lie at the nose, and forwards at the tail, of what its middle does. */
    const back = (d: number) => 0.13 * Math.max(0, 1 - d / 0.34) ** 2 - 0.1 * Math.max(0, 1 - (L - d) / 0.3) ** 2;
    return { width, back };
}

export function carBody(b: VehicleBuilder, s: CarSpec) {
    const L = s.len, hw = s.width / 2, z = (d: number) => d - L / 2, { width, back } = planOf(s);
    /** how much of that a corner of the ring has: none in the car's middle */
    const ROUND = [1, 1, 1, 1, 0.95, 0.35, 0];
    const R = s.wheel.r + (s.cladding ? 0.075 : 0.055);
    const ends = (d: number) => s.sill + 0.06 * Math.max(0, 1 - d / 0.4) + 0.1 * Math.max(0, 1 - (L - d) / 0.4);
    const ring = (d: number, low: number): V3[] => {
        const w = width(d), y0 = ends(d), h = at(s.deck, d) - y0;
        let was = low;
        return UP.map((u, k) => {
            const y = k ? Math.max(was + 0.015, y0 + h * u) : low;
            was = y;
            return [w * (1 - IN[k]!), y, z(d + back(d) * ROUND[k]!)];
        });
    };
    /** both sides of it */
    const sides = (f: (sx: 1 | -1, m: (p: V3) => V3) => void) => { f(1, (p) => p); f(-1, ([x, y, q]) => [-x, y, q]); };
    const paintAt = (k: number, d: number, sx: number): Surface => {
        if (k === 0 && b.into === 'near' && (s.cladding || d < s.axles[0] - R || d > s.axles[1] + R)) return PLASTIC;
        if (k === 2 && s.face && b.into === 'near') return BODY;
        if (k === 2 && d < 0.2) return HEADLAMP;
        if (k === 2 && d < 0.28) return CORNER[sx < 0 ? 0 : 1];
        if (k === 2 && d > L - 0.17) return TAILLAMP;
        if (k > 3 && s.bed && d > s.bed[0] && d < s.bed[1]) return PLASTIC;
        return BODY;
    };
    const tube = (cut: [number, number][], corners: number[], floor: boolean) => {
        const rings = cut.map(([d, y]) => ring(d, y));
        for (let i = 0; i + 1 < cut.length; i++) {
            const d0 = cut[i]![0], d1 = cut[i + 1]![0];
            if (d1 - d0 < 1e-4) continue;
            if (floor) { const p = rings[i]![0]!, q = rings[i + 1]![0]!; b.quad([-p[0], p[1], p[2]], p, q, [-q[0], q[1], q[2]], UNDER, [0, -1, 0]); }
            sides((sx, m) => {
                for (let c = 0; c + 1 < corners.length; c++) {
                    const k = corners[c]!, n = corners[c + 1]!, up = k > 3 ? 1 : 0;
                    const s0 = paintAt(k, (d0 + d1) / 2, sx), out: V3 = [sx * (1 - up), up + 0.01, 0];
                    const face: [V3, V3, V3, V3] = [m(rings[i]![k]!), m(rings[i + 1]![k]!), m(rings[i + 1]![n]!), m(rings[i]![n]!)];
                    // (the lamps go on round the corners)
                    if (b.into === 'near' && (s0 === HEADLAMP || s0 === TAILLAMP || s0 === CORNER[0] || s0 === CORNER[1])) b.lens(face, s0 !== TAILLAMP ? [1 + d0 * 1.6, 1 + d1 * 1.6] : [1 + (L - d0) * 1.6, 1 + (L - d1) * 1.6], s0, out, true);
                    else if (s0 === TAILLAMP) b.farTail(() => b.quad(...face, s0, out));
                    else b.quad(...face, s0, out);
                }
            });
        }
        // nose and tail: across, with the lamps at the sides of it
        for (const tail of [false, true]) {
            const q = rings[tail ? rings.length - 1 : 0]!, out: V3 = [0, 0.2, tail ? 1 : -1];
            for (let c = 0; c + 1 < corners.length; c++) {
                const k = corners[c]!, lo = q[k]!, hi = q[corners[c + 1]!]!;
                const own = s.face && b.into === 'near', dark = own && (k === 1 || k === 2) && (tail ? s.face!.tail : s.face!.nose), lamp = k === 2 && !own, inner = tail ? 0.6 : 0.5;
                const centre = k === 0 ? PLASTIC : own ? (dark ? GRILLE : BODY) : tail ? BODY : k === 2 || (k === 1 && (s.mouth || b.into === 'far')) ? GRILLE : BODY;
                const front = z(tail ? L : 0), l1: V3 = [lo[0] * inner, lo[1], front], h1: V3 = [hi[0] * inner, hi[1], front];
                b.quad([-l1[0], l1[1], l1[2]], l1, h1, [-h1[0], h1[1], h1[2]], centre, out);
                sides((_, m) => {
                    if (lamp && b.into === 'near') b.lens([m(l1), m(lo), m(hi), m(h1)], [0, 1], tail ? TAILLAMP : HEADLAMP, out, true);
                    else if (lamp && tail) b.farTail(() => b.quad(m(l1), m(lo), m(hi), m(h1), TAILLAMP, out));
                    else b.quad(m(l1), m(lo), m(hi), m(h1), lamp ? HEADLAMP : k === 0 ? PLASTIC : dark ? GRILLE : BODY, out);
                });
            }
        }
    };

    // the lower body
    const [af, ar] = s.axles;
    const arches = archEdge(s.sill, 0, L, s.axles, s.wheel.r, R, 10).slice(1, -1);
    const stations: [number, number][] = [0, 0.07, 0.2, 0.28, L - 0.17, L - 0.05, L, ...s.deck.map(([d]) => d), af + R + 0.14, ar - R - 0.14, ...(s.bed ?? [])].filter((d) => Math.abs(d - af) > R + 0.01 && Math.abs(d - ar) > R + 0.01).map((d): [number, number] => [d, ends(d)]);
    // an arch starts and ends square on the body's lower edge
    const edge = [...stations, ...arches].sort((p, q) => p[0] - q[0]).filter(([d], i, l) => i === 0 || d - l[i - 1]![0] > 1e-4);
    b.into = 'near';
    tube(edge, [0, 1, 2, 3, 4, 5, 6], false);
    b.into = 'far';
    tube([0, 0.2, 0.6, s.cabin.foot, s.cabin.end - 0.1, L].map((d) => [d, ends(d)]), [0, 2, 3, 6], true);
    b.into = 'near';
    // underneath, and the wells over the wheels
    const deep = hw - 0.32;
    b.quad([-deep, s.sill, z(0.05)], [deep, s.sill, z(0.05)], [deep, s.sill, z(L - 0.05)], [-deep, s.sill, z(L - 0.05)], UNDER, [0, -1, 0]);
    sides((sx, m) => {
        for (let i = 0; i + 1 < edge.length; i++) {
            const [d0, y0] = edge[i]!, [d1, y1] = edge[i + 1]!;
            const a: V3 = [width(d0) * 0.965, y0, z(d0 + back(d0))], c: V3 = [width(d1) * 0.965, y1, z(d1 + back(d1))];
            const i0: V3 = [deep, y0, z(d0)], i1: V3 = [deep, y1, z(d1)], axle = Math.abs((d0 + d1) / 2 - af) < Math.abs((d0 + d1) / 2 - ar) ? af : ar;
            const arch = Math.abs((d0 + d1) / 2 - axle) < R;
            b.quad(m(a), m(c), m(i1), m(i0), UNDER, arch ? [0, s.wheel.r - (y0 + y1) / 2, axle - (d0 + d1) / 2] : [0, -1, 0]);
            if (!arch) continue;
            b.quad(m([deep, s.sill, z(d0)]), m([deep, s.sill, z(d1)]), m(i1), m(i0), UNDER, [sx, 0, 0]);
            if (s.cladding) {
                // the dark edge of the arch
                b.lip(sx * (hw + 0.012), [z(d0), y0], [z(d1), y1], [z(axle), s.wheel.r], 0.16, PLASTIC);
                b.quad(m(a), m(c), m([hw + 0.012, y1, z(d1)]), m([hw + 0.012, y0, z(d0)]), PLASTIC, [0, s.wheel.r - (y0 + y1) / 2, axle - (d0 + d1) / 2]);
            }
        }
    });

    // the cabin: its line from the windscreen's foot over the roof to the rear window's
    const c = s.cabin, foot = (d: number) => at(s.deck, d) - 0.02, tw = hw - c.inset;
    /** `drop`: how much lower its very edges are, so that the roof bends down to the sides */
    type Rib = { d: number; y: number; w: number; bow: number; crown: number; drop?: number };
    const DROP = 0.028;
    const screen: Rib = { d: c.foot, y: foot(c.foot), w: hw - 0.1, bow: 0.16, crown: 0.02 };
    const front: Rib = { d: c.front[0], y: c.front[1], w: tw, bow: 0.07, crown: 0.04, drop: DROP };
    const top: Rib = { d: c.top[0], y: c.top[1] - 0.04, w: tw + 0.01, bow: 0, crown: 0.04, drop: DROP };
    const rear: Rib = { d: c.rear[0], y: c.rear[1], w: tw - 0.02, bow: -0.04, crown: 0.035, drop: DROP };
    const end: Rib = { d: c.end, y: foot(c.end), w: hw - 0.13, bow: -0.06, crown: 0.02 };
    const between = (p: Rib, q: Rib, k: number): Rib => ({ d: p.d + (q.d - p.d) * k, y: p.y + (q.y - p.y) * k, w: p.w + (q.w - p.w) * k, bow: p.bow + (q.bow - p.bow) * k, crown: p.crown + (q.crown - p.crown) * k, drop: (p.drop ?? 0) + ((q.drop ?? 0) - (p.drop ?? 0)) * k });
    /** The line's corner at `q`, on the way from `p` to `r`, rounded: from `a` of the way to it, by one between, to `e` of the way on. */
    const bend = (p: Rib, q: Rib, r: Rib, a: number, e: number): [Rib, Rib, Rib] => { const u = between(p, q, a), v = between(q, r, e); return [u, between(between(u, q, 0.5), between(q, v, 0.5), 0.5), v]; };
    const fore = bend(screen, front, top, 0.94, Math.min(0.4, 0.13 / (top.d - front.d))), aft = bend(top, rear, end, 1 - Math.min(0.4, 0.13 / (rear.d - top.d)), s.van ? 0.05 : 0.1);
    const point = (r: Rib, t: number): V3 => [t * r.w, r.y + r.crown * (1 - t * t) - (Math.abs(t) === 1 && b.into !== 'far' ? r.drop ?? 0 : 0), z(r.d - r.bow * (1 - t * t))];
    const roof = s.roof ? surface(s.roof, 0.3, 0.2) : s.darkRoof ? GLOSS : BODY;
    /** a strip of it, `across` columns: its middle columns `inner`, its edges `outer` */
    const strip = (p: Rib, q: Rib, across: number[], inner: Surface, outer: Surface, out: V3) => {
        for (let i = 0; i + 1 < across.length; i++) {
            const t0 = across[i]!, t1 = across[i + 1]!, edge = i === 0 || i === across.length - 2;
            b.quad(point(p, t0), point(p, t1), point(q, t1), point(q, t0), edge ? outer : inner, out);
        }
    };
    const fine = [-1, -0.91, -0.5, 0, 0.5, 0.91, 1], ahead: V3 = [0, 0.5, -1], behind: V3 = [0, 0.5, 1], above: V3 = [0, 1, 0];
    /** windows, with what is behind them */
    const glass = (draw: () => void, foot = 0) => b.glazed(z(s.panes[0]![1] - 0.12), c.top[1] - 0.2, hw * 0.42, draw, foot);
    /** where the wipers sit: so far up the windscreen */
    const WIPERS = 0.09;
    b.into = 'near';
    strip(screen, between(screen, front, 0.1), fine, GLOSS, BODY, ahead);
    glass(() => strip(between(screen, front, 0.1), fore[0], fine, WINDOW, BODY, ahead), point(between(screen, front, WIPERS), 0.3)[1]);
    strip(fore[0], fore[1], fine, roof, roof, [0, 1, -1]);
    strip(fore[1], fore[2], fine, roof, roof, above);
    strip(fore[2], top, fine, roof, roof, above);
    strip(top, aft[0], fine, roof, roof, above);
    if (s.van) {
        const van = [-1, -0.82, -0.15, 0.15, 0.82, 1];
        strip(aft[0], aft[1], van, roof, roof, above);
        strip(aft[1], aft[2], van, roof, roof, [0, 1, 1]);
        strip(aft[2], end, van, BODY, BODY, behind);
        sides((_, m) => {
            const p = between(rear, end, 0.14), q = between(rear, end, 0.6);
            const out = (v: V3): V3 => [v[0], v[1], v[2] + 0.012];
            b.quad(m(out(point(p, 0.14))), m(out(point(p, 0.84))), m(out(point(q, 0.84))), m(out(point(q, 0.14))), WINDOW, behind);
        });
        b.quad([-0.006, rear.y - 0.05, z(end.d) + 0.085], [0.006, rear.y - 0.05, z(end.d) + 0.085], [0.006, foot(L) - 0.5, z(L) + 0.006], [-0.006, foot(L) - 0.5, z(L) + 0.006], SEAM, behind);
    } else {
        const wide = s.panes.length > 2 || c.end > L - 0.5 ? [-1, -0.86, -0.45, 0, 0.45, 0.86, 1] : fine;
        strip(aft[0], aft[1], wide, roof, roof, above);
        strip(aft[1], aft[2], wide, roof, roof, [0, 1, 1]);
        glass(() => strip(aft[2], between(rear, end, 0.86), wide, s.blind ? BODY : WINDOW, BODY, behind));
        strip(between(rear, end, 0.86), end, wide, BODY, BODY, behind);
    }
    b.into = 'far';
    strip(screen, front, [-1, 1], WINDOW, WINDOW, ahead);
    strip(front, rear, [-1, 1], roof, roof, above);
    strip(rear, end, [-1, 1], s.van || s.blind ? BODY : WINDOW, s.van || s.blind ? BODY : WINDOW, behind);

    // its sides, from the waist up to that line
    const plain = [screen, front, top, rear, end], bent = [screen, ...fore, top, ...aft, end];
    const upper = (d: number): V3 => {
        const near = b.into !== 'far', line = near ? bent : plain;
        let i = 0;
        while (i < line.length - 2 && line[i + 1]!.d <= d) i++;
        const p = line[i]!, q = line[i + 1]!, k = Math.min(1, Math.max(0, (d - p.d) / (q.d - p.d)));
        return mid([p.w, p.y - (near ? p.drop ?? 0 : 0), z(p.d)], [q.w, q.y - (near ? q.drop ?? 0 : 0), z(q.d)], k);
    };
    const lower = (d: number): V3 => [width(d) * (1 - 0.08), at(s.deck, d) - 0.035, z(d)];
    /** on the side, `k` of the way up, `out` off it */
    const onSide = (d: number, k: number, out: number): V3 => { const p = mid(lower(d), upper(d), k); return [p[0] + out, p[1], p[2]]; };
    const wall = (ds: number[], k0: number, k1: number, out: number, surf: Surface) => sides((sx, m) => {
        for (let i = 0; i + 1 < ds.length; i++) b.quad(m(onSide(ds[i]!, k0, out)), m(onSide(ds[i + 1]!, k0, out)), m(onSide(ds[i + 1]!, k1, out)), m(onSide(ds[i]!, k1, out)), surf, [sx, 0.1, 0]);
    });
    const span = (a: number, e: number, n: number) => [a, ...(b.into === 'far' ? plain : bent).map((r) => r.d).filter((d) => d > a + 0.05 && d < e - 0.05), ...Array.from({ length: Math.max(0, n - 1) }, (_, i) => a + ((e - a) * (i + 1)) / n), e].sort((p, q) => p - q);
    const first = s.panes[0]![0], last = s.panes[s.panes.length - 1]![1];
    b.into = 'near';
    wall([...new Set([...span(c.foot, c.end, 4), first - 0.07, ...s.panes.flat(), last + 0.07])].sort((p, q) => p - q), 0, 1, 0, BODY);
    if (!s.van) wall([...new Set([...span(first - 0.07, last + 0.07, 1), ...s.panes.flat()])].sort((p, q) => p - q), 0.06, 0.92, 0.006, GLOSS);
    for (const [p, q] of s.panes) glass(() => wall(span(p, q, 2), 0.1, 0.88, 0.013, WINDOW));
    b.into = 'far';
    wall([c.foot, c.front[0], c.rear[0], c.end], 0, 1, 0, BODY);
    wall(span(first, last, 1), 0.1, 0.88, 0.02, WINDOW);

    // what hangs on it
    b.into = 'near';
    // wipers, lying along the windscreen's foot
    {
        const low = between(screen, front, WIPERS), p0 = point(screen, 0), p1 = point(front, 0), dy = p1[1] - p0[1], dz = p1[2] - p0[2], l = Math.hypot(dy, dz);
        const out: V3 = [0, dz / l, -dy / l], up: V3 = [0, dy / l, dz / l];
        for (const t of [-0.64, 0.08]) {
            const a = point(low, t), q: V3 = [a[0], a[1] + out[1] * 0.035, a[2] + out[2] * 0.035], long = low.w * 0.58, w = 0.009;
            b.wiper(q, () => b.quad([q[0], q[1], q[2]], [q[0] + long, q[1], q[2]], [q[0] + long, q[1] + up[1] * w * 2, q[2] + up[2] * w * 2], [q[0], q[1] + up[1] * w * 2, q[2] + up[2] * w * 2], SEAM, out));
        }
    }
    sides((sx, m) => {
        // door edges and handles
        for (const d of s.doors) {
            const q = ring(d, ends(d));
            for (let k = 0; k < 4; k++) {
                const p0 = q[k]!, p1 = q[k + 1]!;
                b.quad(m([p0[0] + 0.004, p0[1], z(d)]), m([p0[0] + 0.004, p0[1], z(d) + 0.012]), m([p1[0] + 0.004, p1[1], z(d) + 0.012]), m([p1[0] + 0.004, p1[1], z(d)]), SEAM, [sx, 0, 0]);
            }
        }
        for (const d of s.handles) {
            // a hollow in the door, and the bar over it
            const y = at(s.deck, d) - 0.15, x = width(d), z0 = z(d), z1 = z0 + 0.2, o = x + 0.03;
            b.quad(m([x + 0.003, y - 0.035, z0 + 0.03]), m([x + 0.003, y - 0.035, z1 - 0.03]), m([x + 0.001, y + 0.03, z1 - 0.01]), m([x + 0.001, y + 0.03, z0 + 0.01]), SHADED, [sx, 0.2, 0]);
            b.quad(m([o, y - 0.005, z0]), m([o, y - 0.005, z1]), m([o - 0.004, y + 0.022, z1]), m([o - 0.004, y + 0.022, z0]), BODY, [sx, 0.2, 0]);
            b.quad(m([o - 0.004, y + 0.022, z0]), m([o - 0.004, y + 0.022, z1]), m([x, y + 0.024, z1]), m([x, y + 0.024, z0]), BODY, [0, 1, 0]);
            for (const e of [z0, z1]) b.tri(m([o, y - 0.005, e]), m([o - 0.004, y + 0.022, e]), m([x, y + 0.02, e]), BODY, [0, 0, e === z0 ? -1 : 1]);
        }
        // a crease low along the doors, between the wheels
        {
            const d0 = af + R + 0.03, d1 = ar - R - 0.03, low = (d: number): V3 => { const q = ring(d, ends(d))[1]!; return m([q[0] + 0.004, q[1] + 0.05, z(d)]); };
            b.seam(low(d0), low((d0 + d1) / 2), 0.02, [sx, 0, 0], CREASE); b.seam(low((d0 + d1) / 2), low(d1), 0.02, [sx, 0, 0], CREASE);
        }
        // the bonnet's side edges
        // (over a wheel that comes up near it, on a low car, the body is lifted)
        const low = (d: number) => Math.abs(d - af) < R ? Math.max(ends(d), s.wheel.r + Math.sqrt(R * R - (d - af) ** 2)) : ends(d);
        const wing = low(af) + 0.06 > at(s.deck, af) - 0.03 ? arches.map(([d]) => d).filter((d) => d < af + R) : [];
        const edge = [0.3, ...[...s.deck.map(([d]) => d), ...wing].filter((d) => d > 0.32 && d < c.foot - 0.05).sort((p, q) => p - q), c.foot - 0.02];
        const lid = (d: number): V3 => { const q = ring(d, low(d)), p = mid(q[4]!, q[5]!, 0.12); return m([p[0], p[1] + 0.005, p[2]]); };
        for (let i = 0; i + 1 < edge.length; i++) b.seam(lid(edge[i]!), lid(edge[i + 1]!), 0.012, [0, 1, 0]);
        // ... and its front one, half of it a side, over the nose
        { const q = ring(0.3, low(0.3)), on = (p: V3): V3 => m([p[0], p[1] + 0.005, p[2]]); b.seam(lid(0.3), on(q[5]!), 0.012, [0, 1, 0]); b.seam(on(q[5]!), on(q[6]!), 0.012, [0, 1, 0]); }
        // the nose and the tail below the lamps: a fog lamp in a dark hollow; the lid's side edge, a reflector
        {
            const q = ring(0, ends(0)), p = (k: number, t: number, off: number): V3 => { const e = mid(q[1]!, q[2]!, k), v = mid([e[0] * 0.5, e[1], z(0)], e, t); return [v[0], v[1], v[2] - off]; };
            if (!s.mouth && !s.face) {
                b.quad(m(p(0.12, 0.3, 0.005)), m(p(0.12, 0.8, 0.005)), m(p(0.75, 0.72, 0.005)), m(p(0.75, 0.38, 0.005)), GRILLE, [0, 0, -1]);
                const high = q[2]![1] - q[1]![1], f = Math.min(0.036, high * 0.26), wide = q[2]![0] * 0.5;
                const g = (n: number): V3 => m(p(0.42 + Math.sin(n / 3 * Math.PI) * f / high, 0.55 + Math.cos(n / 3 * Math.PI) * f / wide, 0.01));
                for (let i = 1; i < 5; i++) b.tri(g(0), g(i), g(i + 1), FOG, [0, 0, -1]);
            }
            const t = ring(L, ends(L)), low = t[1]![1] + 0.02, x = t[2]![0] * 0.6 - 0.01, zt = z(L) + 0.006;
            b.seam(m([x, low, zt]), m([x, t[3]![1], zt]), 0.012, [0, 0, 1]);
            b.seam(m([0, low, zt]), m([x, low, zt]), 0.012, [0, 0, 1]);
            const rx = t[1]![0], ry = t[1]![1], from = mid([rx * 0.6, ry, z(L)], t[1]!, 0.25), to = mid([rx * 0.6, ry, z(L)], t[1]!, 0.75);
            b.quad(m([from[0], ry + 0.012, from[2] + 0.008]), m([to[0], ry + 0.012, to[2] + 0.008]), m([to[0], ry + 0.042, to[2] + 0.008]), m([from[0], ry + 0.042, from[2] + 0.008]), REFLECTOR, [0, 0, 1]);
        }
        // mirrors: a rounded case on a dark foot, its glass sunk in behind a rim, and the indicator at its outer end
        const dm = first - 0.02, ym = at(s.deck, dm) + 0.02, xm = width(dm) * 0.93, hi = s.van ? 0.24 : 0.14, z0 = z(dm), shell = s.cladding || s.van ? PLASTIC : BODY;
        // (in full only while the wheels are: a plain one of four corners farther off)
        for (const [into, n] of [['wheels', 10], ['mid', 4]] as const) {
            b.into = into;
            /** Corner `i` of the case's outline, `k` of its size, at `zz`; swept back towards its outer end. */
            const rim = (i: number, k: number, zz: number, sweep = 0): V3 => {
                const a = ((i + 0.5) / n) * Math.PI * 2, square = (v: number) => Math.sign(v) * Math.abs(v) ** 0.6, x = square(Math.cos(a)) * k;
                return [xm + 0.155 + x * 0.1, ym + 0.01 + hi / 2 + (square(Math.sin(a)) * k * hi) / 2, z0 + zz + sweep * (x + 1)];
            };
            const full = into === 'wheels', nose: V3 = [xm + 0.145, ym + 0.01 + hi / 2, z0 - 0.005], glass = full ? 0.116 : 0.122;
            for (let i = 0; i < n; i++) {
                const a = ((i + 1) / n) * Math.PI * 2, o: V3 = [sx * Math.cos(a), Math.sin(a), 0], b0 = rim(i, 1, 0.12), b1 = rim(i + 1, 1, 0.12), f0 = rim(i, 0.78, 0.02, 0.012), f1 = rim(i + 1, 0.78, 0.02, 0.012), g0 = rim(i, 0.88, glass), g1 = rim(i + 1, 0.88, glass);
                b.quad(m(b0), m(b1), m(f1), m(f0), shell, o);
                b.tri(m(f0), m(f1), m(nose), shell, [o[0] * 0.5, o[1] * 0.5, -1]);
                if (full) b.quad(m(b0), m(b1), m(rim(i + 1, 0.88, 0.12)), m(rim(i, 0.88, 0.12)), shell, behind);
                b.tri(m(g0), m(g1), m([nose[0] + 0.01, nose[1], z0 + glass]), MIRROR, behind);
            }
            if (!full) continue;
            const out = (i: number, k: number): V3 => { const q = mid(rim(i, 0.79, 0.02, 0.012), rim(i, 1, 0.12), k); return m([q[0] + 0.003, q[1], q[2] - 0.002]); }, x = [sx * (xm - 0.03), sx * (xm + 0.12)];
            b.quad(out(n - 1, 0.1), out(0, 0.1), out(0, 0.5), out(n - 1, 0.5), AMBER[sx > 0 ? 1 : 0], [sx, 0, -0.5]);
            b.box(Math.min(...x), Math.max(...x), ym - 0.012, ym + 0.025, z0 + 0.03, z0 + 0.09, PLASTIC, true);
        }
        b.into = 'near';
        // lamps up the rear pillars
        if (s.tallLamps) {
            const p = between(rear, end, 0.25), q = between(rear, end, 1);
            const o = (v: V3): V3 => [v[0], v[1], v[2] + 0.015];
            b.quad(m(o(point(p, 0.87))), m(o(point(p, 1))), m(o(point(q, 1))), m(o(point(q, 0.87))), TAILLAMP, behind);
            b.quad(m(o(point(p, 1))), m(o(point(q, 1))), m([point(q, 1)[0], point(q, 1)[1], point(q, 1)[2] - 0.1]), m([point(p, 1)[0], point(p, 1)[1], point(p, 1)[2] - 0.1]), TAILLAMP, [sx, 0, 0]);
        }
        if (s.rails) {
            const p = mid([front.w, front.y, z(front.d)], [top.w, top.y, z(top.d)], 0.4), q: V3 = [rear.w, rear.y, z(rear.d)];
            const bar = (v: V3, x: number, y: number): V3 => [v[0] + x, v[1] + y, v[2]];
            b.quad(m(bar(p, -0.02, 0.045)), m(bar(p, -0.06, 0.045)), m(bar(q, -0.06, 0.045)), m(bar(q, -0.02, 0.045)), PLASTIC, [0, 1, 0]);
            for (const x of [-0.02, -0.06]) b.quad(m(bar(p, x, 0.045)), m(bar(q, x, 0.045)), m(bar(q, x, 0)), m(bar(p, x, 0)), PLASTIC, [x > -0.04 ? sx : -sx, 0, 0]);
        }
    });
    // number plates: 520 × 110 mm
    const plate = (y: number, zz: number, out: number) => {
        const x = 0.26 * out; // u runs to the right as you look at it
        const at: [V3, V3, V3, V3] = [[-x, y, zz], [x, y, zz], [x, y + 0.11, zz], [-x, y + 0.11, zz]];
        if (s.plate) b.drawnOn(at, s.plate, OWN_PLATE, [0, 0, out]);
        else b.sheet(at, s.taxi ? TAXI_PLATE : WHITE_PLATE, [0, 0, out]);
    };
    plate(s.face?.plate ?? ends(0) + 0.13, z(0) - (s.face ? 0.035 : 0.02), -1);
    plate(s.face?.back ?? (s.van || c.end > L - 0.5 ? at(s.deck, L) - 0.3 : ends(L) + 0.28), z(L) + (s.face?.back ? 0.035 : 0.012), 1);
    // the grille's slats
    if (!s.face) {
        const q = ring(0, ends(0)), y0 = q[s.mouth ? 1 : 2]![1], y1 = q[3]![1] - 0.03, n = s.mouth ? 4 : 2, x = q[2]![0] * 0.5;
        for (let i = 1; i <= n; i++) { const y = y0 + (y1 - y0) * i / (n + 1); b.quad([-x, y - 0.005, z(0) - 0.006], [x, y - 0.005, z(0) - 0.006], [x, y + 0.006, z(0) - 0.006], [-x, y + 0.006, z(0) - 0.006], PLASTIC, [0, 0.4, -1]); }
    }
    {
        // the fuel filler's flap, over the right rear wheel
        const d = Math.min(ar + 0.1, L - 0.75), g = (e: number, up: number): V3 => [width(e) + 0.004, at(s.deck, e) - up, z(e)], a = [g(d, 0.27), g(d + 0.16, 0.27), g(d + 0.16, 0.12), g(d, 0.12)];
        if (!s.bed) for (let i = 0; i < 4; i++) b.seam(a[i]!, a[(i + 1) % 4]!, 0.007, [1, 0, 0]);
    }
    // the grille's bright strip
    const strip0 = ring(0, ends(0)), y3 = strip0[3]![1] - 0.03, x3 = strip0[3]![0] * 0.5;
    if (!s.face) b.quad([-x3, y3, z(0) - 0.006], [x3, y3, z(0) - 0.006], [x3, y3 + 0.014, z(0) - 0.006], [-x3, y3 + 0.014, z(0) - 0.006], CHROME, [0, 0, -1]);
    if (!s.van && !s.bed) {
        // the aerial's fin, high over the rear window
        const p = point(rear, 0), x = 0.02;
        for (const sx of [-1, 1]) b.tri([0, p[1] + 0.045, p[2] - 0.07], [sx * x, p[1] - 0.005, p[2] - 0.2], [sx * x, p[1] - 0.005, p[2] - 0.03], GLOSS, [sx, 0.2, 0]);
        b.tri([0, p[1] + 0.045, p[2] - 0.07], [-x, p[1], p[2] - 0.03], [x, p[1], p[2] - 0.03], GLOSS, behind);
    }
    if (s.taxi) {
        const y = c.top[1], zt = z(c.top[0] - 0.15);
        for (const out of [-1, 1]) {
            const x = 0.23 * out, f = zt + out * 0.07;
            b.sheet([[-x, y - 0.01, f], [x, y - 0.01, f], [x * 0.9, y + 0.13, f - out * 0.04], [-x * 0.9, y + 0.13, f - out * 0.04]], TAXI_SIGN, [0, 0.3, out]);
            b.quad([0.23 * out, y - 0.01, zt - 0.07], [0.23 * out, y - 0.01, zt + 0.07], [0.207 * out, y + 0.13, zt + 0.03], [0.207 * out, y + 0.13, zt - 0.03], PLASTIC, [out, 0, 0]);
        }
        b.quad([-0.207, y + 0.13, zt - 0.03], [0.207, y + 0.13, zt - 0.03], [0.207, y + 0.13, zt + 0.03], [-0.207, y + 0.13, zt + 0.03], PLASTIC, above);
    }
    for (const sx of [-1, 1]) for (const d of s.axles) b.wheel(sx * (hw - 0.012 - s.wheel.w / 2), z(d), s.wheel, d === af);
    b.into = 'both';
}
