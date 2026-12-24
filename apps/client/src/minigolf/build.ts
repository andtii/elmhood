// Drawing a hole: the felt (raised a little off the floor, tilted where the hole has ramps and
// hills, coloured where it is sand, snow, ice, water or a conveyor), its walls, posts, cup, flag,
// tee mat and sign. Everything into one MeshBuilder in world coordinates.
import { Color, ShapeUtils, Vector2 } from 'three';
import { bar, lathe, LocalFrame, type MeshBuilder, type V3 } from '@elmhood/town-kit';
import type { Circle, Hole, HolePlace, P2, Zone } from './course.ts';
import { comesAndGoes, CUP_R, cupHeight, floorOf, heightOn, LEG_R, legsOf, lengthOf, lieHeight, postsOf, ready, SLAB, WALL_H, WALL_W, type Floor } from './sim.ts';
import { board, type Labels } from './labels.ts';
import { themeOf, type Theme } from './themes.ts';
import { side as part, type Poly } from '../world/ground/cut.ts';

/** How high the felt lies over the room's floor. */
export const LANE_UP = 0.1;

/** A hole's frame in the world: x right, y ahead, h up from the felt's floor. */
export class HoleFrame {
    readonly rx: number; readonly rz: number; readonly fx: number; readonly fz: number;
    readonly y0: number;
    constructor(readonly p: HolePlace) {
        this.fx = -Math.sin(p.yaw); this.fz = -Math.cos(p.yaw);
        this.rx = Math.cos(p.yaw); this.rz = -Math.sin(p.yaw);
        this.y0 = p.y + LANE_UP;
    }
    P = (x: number, y: number, h: number): V3 => [this.p.x + x * this.rx + y * this.fx, this.y0 + h, this.p.z + x * this.rz + y * this.fz];
    /** World (x, z) to the hole's (x, y). */
    local(wx: number, wz: number): P2 {
        const dx = wx - this.p.x, dz = wz - this.p.z;
        return [dx * this.rx + dz * this.rz, dx * this.fx + dz * this.fz];
    }
    /** A direction in the hole's frame, in the world. */
    N = (x: number, y: number, h: number): V3 => [x * this.rx + y * this.fx, h, x * this.rz + y * this.fz];
    /** A town-kit frame at (x, y) of the hole, u along its x, v along its −y (so lathes and boxes work). */
    kit(x = 0, y = 0, turn = 0): LocalFrame {
        const [wx, , wz] = this.P(x, y, 0);
        return new LocalFrame(wx, wz, Math.atan2(this.rz, this.rx) + turn, this.y0);
    }
    /** The aim (radians from the hole's +y towards +x) of a world heading `yaw` (the player's). */
    aimOf(yaw: number) {
        const wx = -Math.sin(yaw), wz = -Math.cos(yaw);
        return Math.atan2(wx * this.rx + wz * this.rz, wx * this.fx + wz * this.fz);
    }
}

const c = (s: string) => new Color(s);
const STRIPE = 0.16, SAND = c('#d9c38a'), SNOW = c('#f2f5f8'), ICE = c('#cfe6f3'), WATER = c('#2f78c4'), BELT = c('#4b4f57'), BELT2 = c('#f2c14e');
const CUP = c('#15181c'), RIM = c('#f4f4f0'), POLE = c('#e9e9e4'), MAT = c('#1f4d2c'), DOT = c('#f6f6f2'), FELT_EDGE = c('#163a22');

/** Cuts a triangle into smaller ones until no edge is longer than `most`. */
function split(a: P2, b: P2, cc: P2, most: number, out: P2[][], holes: readonly Circle[]) {
    const ab = Math.hypot(a[0] - b[0], a[1] - b[1]), bc = Math.hypot(b[0] - cc[0], b[1] - cc[1]), ca = Math.hypot(cc[0] - a[0], cc[1] - a[1]);
    const m = Math.max(ab, bc, ca);
    // round the cup and a drain finer: in a hollow the flat pieces would lie over it
    if (m <= most && (m <= 0.045 || holes.every(([x, y, r]) => Math.hypot((a[0] + b[0] + cc[0]) / 3 - x, (a[1] + b[1] + cc[1]) / 3 - y) > r + 0.03 + m))) { out.push([a, b, cc]); return; }
    const mid = (p: P2, q: P2): P2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
    if (m === ab) { const d = mid(a, b); split(a, d, cc, most, out, holes); split(d, b, cc, most, out, holes); }
    else if (m === bc) { const d = mid(b, cc); split(a, b, d, most, out, holes); split(a, d, cc, most, out, holes); }
    else { const d = mid(cc, a); split(a, b, d, most, out, holes); split(d, b, cc, most, out, holes); }
}

type Colours = Pick<Theme, 'felt' | 'felt2' | 'sand'>;

/** The edge of a zone that is another floor than the felt, or undefined. */
function edgeOf(z: Zone): P2[] | undefined {
    if (z.k !== 'boost' && z.k !== 'sand' && z.k !== 'snow' && z.k !== 'ice' && z.k !== 'water') return undefined;
    if (z.box) { const [x0, y0, x1, y1] = z.box; return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; }
    if (z.k === 'boost' || !z.c) return undefined;
    return ringed(z.c);
}
const ringed = ([x, y, r]: Circle): P2[] => Array.from({ length: 24 }, (_, i): P2 => [x + r * Math.cos((i * Math.PI) / 12), y + r * Math.sin((i * Math.PI) / 12)]);
const cut = (p: Poly, a: P2, b: P2): [Poly, Poly] => [part(p, a, b, 1), part(p, a, b, -1)];
/** What of `p` lies inside a zone's edge, and the rest of it, in pieces; whole where the two don't meet. */
function parted(p: Poly, edge: readonly P2[]): { inside: Poly; rest: Poly[] } {
    const rest: Poly[] = []; let inside = p;
    for (let i = 0; i < edge.length; i++) {
        const [on, off] = cut(inside, edge[i]!, edge[(i + 1) % edge.length]!);
        if (off.length > 2) rest.push(off);
        if (on.length < 3) return { inside: [], rest: [p] };
        inside = on;
    }
    return { inside, rest };
}

/** The felt's colour at (x, y). */
function feltAt(zones: readonly Zone[], x: number, y: number, { felt, felt2, sand }: Colours): Color {
    const s = floorOf(zones, x, y);
    if (s === 'sand') return sand ?? SAND;
    if (s === 'snow') return SNOW;
    if (s === 'ice') return ICE;
    if (s === 'water') return WATER;
    if (s === 'turn') for (const z of zones) if (z.k === 'turn' && Math.hypot(x - z.c[0], y - z.c[1]) <= z.c[2]) return Math.floor((Math.atan2(y - z.c[1], x - z.c[0]) / Math.PI + 1) * 6) % 2 === 0 ? felt : felt2;
    // a faint check in the felt, so the slope and the speed read
    return (Math.floor(x / 0.5) + Math.floor(y / 0.5)) % 2 === 0 ? felt : felt2;
}

/** A piece of a floor cut at the edges of its sand, snow, ice, water and conveyors, and at the arrows on those, which point the way they push. */
function belts(zones: readonly Zone[], tri: P2[], put: (piece: P2[], col: Color | null) => void) {
    let rest: Poly[] = [tri.map(([x, y]) => [x, 0, y])];
    const flat = (p: Poly) => p.map((q): P2 => [q[0]!, q[2]!]);
    for (const z of zones) {
        const edge = edgeOf(z), out: Poly[] = [];
        if (!edge) continue;
        const pieces = rest.map((p) => parted(p, edge));
        for (const q of pieces) out.push(...q.rest);
        if (z.k !== 'boost') { rest = [...out, ...pieces.map((q) => q.inside).filter((p) => p.length > 2)]; continue; }
        const [x0, y0, x1, y1] = z.box, l = Math.hypot(z.ax, z.ay) || 1, ux = z.ax / l, uy = z.ay / l, mx = (x0 + x1) / 2, my = (y0 + y1) / 2;
        for (const { inside: p } of pieces) {
            if (p.length < 3) continue;
            // each half of the belt, in stripes that lean back from the middle
            for (const half of cut(p, [mx, my], [mx + ux, my + uy])) {
                if (half.length < 3) continue;
                const far = half.reduce((n, q) => n + (q[0]! - mx) * -uy + (q[2]! - my) * ux, 0) < 0 ? -1 : 1, sx = -uy * far, sy = ux * far;
                const at = (q: number[]) => ((q[0]! - mx) * ux + (q[2]! - my) * uy + 0.8 * ((q[0]! - mx) * sx + (q[2]! - my) * sy)) / STRIPE;
                let left = half;
                for (let k = Math.floor(Math.min(...half.map(at)) + 1e-6); left.length > 2; k++) {
                    const o: P2 = [mx + ux * (k + 1) * STRIPE, my + uy * (k + 1) * STRIPE], two = cut(left, o, [o[0] + sx - 0.8 * ux, o[1] + sy - 0.8 * uy]);
                    const low = far > 0 ? 0 : 1;
                    if (two[low]!.length > 2) put(flat(two[low]!), k % 2 === 0 ? BELT2 : BELT);
                    left = two[1 - low]!;
                }
            }
        }
        rest = out;
    }
    for (const p of rest) put(flat(p), null);
}

/** A floor in triangles fine enough to follow its ramps, hills and banks, and none where its drain is. */
function fine(fl: Floor, cup?: P2): P2[][] {
    const shaped = fl.zones.some((z) => z.k === 'climb' || z.k === 'rise' || z.k === 'ridge' || z.k === 'trough' || z.k === 'funnel'), { drain } = fl.deck;
    const holes: Circle[] = [...(cup ? [[cup[0], cup[1], CUP_R] as Circle] : []), ...(drain ? [drain] : [])], small: P2[][] = [];
    for (const ring of fl.rings) for (const [i, j, k] of ShapeUtils.triangulateShape(ring.map(([x, y]) => new Vector2(x, y)), [])) split(ring[i]!, ring[j]!, ring[k]!, shaped ? 0.13 : 0.22, small, holes);
    if (!drain) return small;
    const edge = ringed(drain);
    return small.flatMap((t) => parted(t.map(([x, y]) => [x, 0, y]), edge).rest.flatMap((p) => p.slice(2).map((_, i) => [p[0]!, p[i + 1]!, p[i + 2]!].map((q): P2 => [q[0]!, q[2]!]))));
}

/** The felt of a floor. */
function felt(m: MeshBuilder, fl: Floor, f: HoleFrame, colours: Colours, cup?: P2) {
    for (const [a, b, d] of fine(fl, cup) as [P2, P2, P2][]) {
        belts(fl.zones, [a, b, d], (piece, belt) => {
            const cx = piece.reduce((n, p) => n + p[0], 0) / piece.length, cy = piece.reduce((n, p) => n + p[1], 0) / piece.length;
            const water = floorOf(fl.zones, cx, cy) === 'water' ? -0.025 : 0, own = belt ?? feltAt(fl.zones, cx, cy, colours);
            const P = (p: P2) => f.P(p[0], p[1], heightOn(fl, p[0], p[1]) + water);
            for (let i = 1; i + 1 < piece.length; i++) m.tri(P(piece[0]!), P(piece[i + 1]!), P(piece[i]!), own, [0, 1, 0]);
        });
    }
}

/** A wall along a segment, its top WALL_H over the felt, down to `low` (the ground) or, left out, to just under the felt. */
function wall(m: MeshBuilder, fl: Floor, f: HoleFrame, a: P2, b: P2, top: Color, side: Color, low?: number, slab = 0.01) {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 1e-4) return;
    const n = Math.max(1, Math.ceil(L / 0.3)), nx = -(b[1] - a[1]) / L * WALL_W, ny = (b[0] - a[0]) / L * WALL_W;
    for (let i = 0; i < n; i++) {
        const p: P2 = [a[0] + ((b[0] - a[0]) * i) / n, a[1] + ((b[1] - a[1]) * i) / n], q: P2 = [a[0] + ((b[0] - a[0]) * (i + 1)) / n, a[1] + ((b[1] - a[1]) * (i + 1)) / n];
        const hp = heightOn(fl, p[0], p[1]), hq = heightOn(fl, q[0], q[1]);
        const lp = low === undefined ? hp - slab : Math.min(low, hp - 0.01), lq = low === undefined ? hq - slab : Math.min(low, hq - 0.01);
        const pl: V3 = f.P(p[0] + nx, p[1] + ny, hp + WALL_H), ql: V3 = f.P(q[0] + nx, q[1] + ny, hq + WALL_H);
        const pr: V3 = f.P(p[0] - nx, p[1] - ny, hp + WALL_H), qr: V3 = f.P(q[0] - nx, q[1] - ny, hq + WALL_H);
        m.quad(pl, ql, qr, pr, top, [0, 1, 0]);
        m.quad(f.P(p[0] + nx, p[1] + ny, lp), f.P(q[0] + nx, q[1] + ny, lq), ql, pl, side, f.N(nx, ny, 0));
        m.quad(qr, f.P(q[0] - nx, q[1] - ny, lq), f.P(p[0] - nx, p[1] - ny, lp), pr, side, f.N(-nx, -ny, 0));
        if (i === 0) m.quad(f.P(p[0] - nx, p[1] - ny, lp), f.P(p[0] + nx, p[1] + ny, lp), pl, pr, side, f.N(-(b[0] - a[0]), -(b[1] - a[1]), 0));
        if (i === n - 1) m.quad(f.P(q[0] + nx, q[1] + ny, lq), f.P(q[0] - nx, q[1] - ny, lq), qr, ql, side, f.N(b[0] - a[0], b[1] - a[1], 0));
    }
}

/** A floor's side under its edge: down to the ground, or as thick as the slab of one on legs. */
function skirt(m: MeshBuilder, fl: Floor, f: HoleFrame, side: Color) {
    const legs = !!fl.deck.legs;
    for (const ring of fl.rings) for (let i = 0; i < ring.length; i++) {
        const a = ring[i]!, b = ring[(i + 1) % ring.length]!, open = !!fl.deck.open?.includes(i);
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 1e-4) continue;
        const nx = -(b[1] - a[1]) / L * WALL_W, ny = (b[0] - a[0]) / L * WALL_W, n = Math.max(1, Math.ceil(L / 0.3));
        // whichever side is outside: try both, a closed box costs little (an open edge has no wall over it: right under the edge)
        for (const s of open ? [0] : [1, -1]) for (let j = 0; j < n; j++) {
            const at = (k: number, h: number | null): V3 => { const x = a[0] + ((b[0] - a[0]) * k) / n, y = a[1] + ((b[1] - a[1]) * k) / n, g = heightOn(fl, x, y); return f.P(x + nx * s * 1.02, y + ny * s * 1.02, h === null ? (legs ? g - SLAB : -LANE_UP) : g + h); };
            m.quad(at(j, null), at(j + 1, null), at(j + 1, 0), at(j, 0), side, f.N(nx * (s || 1), ny * (s || 1), 0));
            if (open) m.quad(at(j + 1, null), at(j, null), at(j, 0), at(j + 1, 0), side, f.N(-nx, -ny, 0));
        }
    }
    if (fl.deck.drain) {
        // the edge of the hole, as thick as the slab
        const edge = ringed(fl.deck.drain), at = ([x, y]: P2, h: number) => f.P(x, y, heightOn(fl, x, y) + h);
        edge.forEach((a, i) => { const b = edge[(i + 1) % edge.length]!; m.quad(at(b, -SLAB), at(a, -SLAB), at(a, 0), at(b, 0), side, f.N(fl.deck.drain![0] - a[0], fl.deck.drain![1] - a[1], 0)); });
    }
    if (!legs) return;
    // the slab's underside, and its legs
    const pts = fl.rings[0]!, P = (p: P2) => f.P(p[0], p[1], heightOn(fl, p[0], p[1]) - SLAB);
    const under = fl.deck.drain ? fine(fl) : ShapeUtils.triangulateShape(pts.map(([x, y]) => new Vector2(x, y)), []).map((t) => t.map((i) => pts[i]!));
    for (const [a, b, d] of under) m.tri(P(a!), P(b!), P(d!), side, [0, -1, 0]);
    for (const [x, y] of legsOf(fl)) bar(m, f.P(x, y, -LANE_UP), f.P(x, y, heightOn(fl, x, y) - SLAB), LEG_R, side, 6);
}

/** One floor with its walls. */
function floor(m: MeshBuilder, fl: Floor, f: HoleFrame, theme: Pick<Theme, 'felt' | 'felt2' | 'sand' | 'top' | 'wall' | 'decks'>, own?: Color, cup?: P2) {
    const t = theme.decks?.[fl.id] ?? theme, edge = own ?? t.wall;
    felt(m, fl, f, t, cup);
    skirt(m, fl, f, edge);
    const round = fl.rings.reduce((n, r) => n + r.length, 0);
    fl.walls.forEach((s, k) => { if (s[4] !== 1) wall(m, fl, f, [s[0]!, s[1]!], [s[2]!, s[3]!], t.top, t.wall, k < round && !fl.deck.legs ? -LANE_UP - 0.01 : undefined, k < round ? SLAB : 0.01); });
}

/** A floor that comes and goes (a bridge that falls), by itself: for its hole's look to move. */
export function loneFloor(m: MeshBuilder, fl: Floor, f: HoleFrame, t: Theme) { floor(m, fl, f, t); }

/** What of a hole the player stands on and bumps into: the felt and its walls. */
export function laneSolid(m: MeshBuilder, h: Hole, place: HolePlace) {
    const f = new HoleFrame(place), grey = new Color('#777'), t = { felt: grey, felt2: grey, top: grey, wall: grey };
    for (const fl of ready(h).floors) if (!comesAndGoes(fl.deck)) floor(m, fl, f, t, grey);
}

/** A hole: its floors and walls, posts (but those its theme or its look draws), cup, flag, tee and the sign. */
export function buildHole(m: MeshBuilder, h: Hole, place: HolePlace, labels: Labels, t: Theme = themeOf(h.theme), mine: (post: number) => boolean = () => false): HoleFrame {
    const f = new HoleFrame(place), all = ready(h);
    for (const fl of all.floors) if (!comesAndGoes(fl.deck)) floor(m, fl, f, t, all.old ? FELT_EDGE : undefined, fl === all.cup && !all.old ? h.cup : undefined);
    if (!t.ownPosts) postsOf(h).forEach((p, i) => {
        if (mine(i)) return;
        const [x, y] = p.at, r = p.r, g = f.kit(x, y), hy = all.pegs[i]!.lo, up = all.old ? 0.1 : (p.tall ?? 0.2) - 0.03;
        lathe(m, g, 0, 0, [[r, hy - 0.01], [r, hy + up], [r * 0.85, hy + up + 0.03], [0, hy + up + 0.03]], t.post, 14);
    });
    // the cup: a dark hole with a white rim, and its flag
    const [cx, cy] = h.cup, ch = cupHeight(h) + 0.002;
    for (let i = 0; i < 20; i++) {
        const a0 = (i / 20) * Math.PI * 2, a1 = ((i + 1) / 20) * Math.PI * 2;
        // as the felt slopes there
        const P = (r: number, a: number, dh = 0) => { const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r; return f.P(x, y, Math.max(ch, heightOn(all.cup, x, y) + 0.003) + dh); };
        // The felt continues underneath. Cap it so the bottom reads dark from above too.
        m.tri(f.P(cx, cy, ch), P(CUP_R, a0), P(CUP_R, a1), CUP, [0, 1, 0]);
        m.quad(P(CUP_R, a0, -0.06), P(CUP_R, a1, -0.06), P(CUP_R, a1), P(CUP_R, a0), CUP);
        m.quad(P(CUP_R, a0), P(CUP_R, a1), P(CUP_R + 0.012, a1, 0.001), P(CUP_R + 0.012, a0, 0.001), RIM, [0, 1, 0]);
    }
    const pole = f.P(cx + CUP_R * 0.7, cy, ch);
    bar(m, pole, [pole[0], pole[1] + 0.62, pole[2]], 0.006, POLE, 4);
    const fl = (x: number, y: number, hh: number): V3 => [pole[0] + f.rx * x + f.fx * y, pole[1] + hh, pole[2] + f.rz * x + f.fz * y];
    m.tri(fl(0, 0, 0.62), fl(0, 0, 0.44), fl(0.2, 0, 0.53), t.flag, f.N(0, -1, 0));
    m.tri(fl(0, 0, 0.62), fl(0.2, 0, 0.53), fl(0, 0, 0.44), t.flag, f.N(0, 1, 0));
    // the tee: a rubber mat with a dot
    const [tx, ty] = h.tee, th = lieHeight(h, tx, ty) + 0.003;
    m.quad(f.P(tx - 0.22, ty - 0.18, th), f.P(tx + 0.22, ty - 0.18, th), f.P(tx + 0.22, ty + 0.18, th), f.P(tx - 0.22, ty + 0.18, th), MAT, [0, 1, 0]);
    m.quad(f.P(tx - 0.025, ty - 0.025, th + 0.002), f.P(tx + 0.025, ty - 0.025, th + 0.002), f.P(tx + 0.025, ty + 0.025, th + 0.002), f.P(tx - 0.025, ty + 0.025, th + 0.002), DOT, [0, 1, 0]);
    // the sign beside the tee, facing the player coming to it
    const minX = Math.min(...all.floors[0]!.rings.flatMap((r) => r.filter(([, y]) => y < 1.5).map(([x]) => x)));
    const sx = minX - 0.45, sy = 0.15;
    bar(m, f.P(sx, sy, -LANE_UP), f.P(sx, sy, 0.75), 0.02, POLE, 4);
    const len = lengthOf(h).toFixed(1).replace('.', ',');
    labels.add(f.P(sx - 0.33, sy - 0.03, 0.62), f.P(sx + 0.33, sy - 0.03, 0.62), 0.33, board(t.sign, '#fff', `${h.n}. ${h.name}`, [`Par ${h.par} · ${len} m`], t.accent));
    return f;
}
