// The places people live and work at between the towns: the map has their houses and their roads, and nothing between them. Which of a far block's houses belong
// together, which of them is the dwelling and which are barns, a gravel yard among them, the way in from the road that runs by, a yard tree, stacked wood, bales.
// The buildings and the roads are the map's; the rest is a guess, clear of all it has. Worked out once for a whole block, so its cells agree. Pure, tested.
import { nearestOnSeg, segDist, segSegDist, segsCross } from '../../../../../packages/protocol/src/segment.ts';
import { hashString } from '../../../../../packages/protocol/src/hash.ts';
import { inRing } from '../../../../../packages/protocol/src/ring.ts';
import { ringOf, type FarHouse } from './houses.ts';
import { FLARE } from './roadEnds.ts';
import { pointsOf, type FarRoad } from './roads.ts';
import type { Pasture } from './pastures.ts';

export type XZ = [number, number];
export type Place = {
    /** its yard, a convex ring (none: it lies by a road that is its yard) */
    yard?: XZ[];
    /** the way in from the road, `w` metres wide */
    way?: { pts: XZ[]; w: number; /** where it comes out on its road's middle line: which road, how far along it, the way it runs there and the way out from it */ on?: { r: FarRoad; q: XZ; s: number; u: XZ; d: XZ } };
    /** the mailbox by the road, its front to it; `v` 0..1: which colour */
    post?: { x: number; z: number; yaw: number; v: number };
    /** its yard tree: where, and how large (1: as the forest's) */
    tree?: [x: number, z: number, scale: number];
    /** round bales in white plastic, in rows two deep: the middle of each, and the way they lie */
    bales: { x: number; z: number; angle: number }[];
    wood?: { x: number; z: number; angle: number };
    /** a farm (it has a barn): who it is, and its yard's middle */
    farm?: { id: string; c: XZ };
};
/** What a block's places are, by house where it matters: which are barns, and where each house's door looks. */
export type Places = { places: Place[]; barns: ReadonlySet<string>; faces: ReadonlyMap<string, XZ>; /** the farms' (pastures.ts) */ pastures?: readonly Pasture[] };

/** Houses so near each other (m, middle to middle) are one place; no more than so many, or it is a village. */
const TOGETHER = 45, VILLAGE = 9;
/** A dwelling is some such size (m²); a building this large that isn't the dwelling is a barn, as is one tagged a house but much larger than it. */
const DWELLING = 130, HOME = { min: 45, max: 420 }, BARN = 160, MUCH = 1.6;
/** The way in is at most so long (m), and so wide: to a farm, to a house. */
const LONG = 150, FARM_WAY = 3.4, HOUSE_WAY = 2.8;
/** It meets the road this square at the least (the sine of the angle between them), so it never runs along beside it. */
const SQUARE = 0.6;
/** What is laid keeps so far from a wall (m) it doesn't lead to. */
const WALL = 0.8;

type B = { h: FarHouse; ring: XZ[]; x: number; z: number; area: number };
const chance = (id: string, salt: string) => (hashString(`${salt}:${id}`) >>> 0) / 4294967296;
const dist = (a: Readonly<XZ>, b: Readonly<XZ>) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const wallsOf = (r: XZ[]) => r.map((p, i): [XZ, XZ] => [p, r[(i + 1) % r.length]!]);
/** The nearest point of a ring to p, and the wall it is on. */
const nearestWall = (r: XZ[], p: XZ) => wallsOf(r).map(([a, b]) => ({ a, b, ...nearestOnSeg(p[0], p[1], a, b) })).reduce((m, n) => (n.d < m.d ? n : m));

/** The convex ring round some points. */
export function hull(points: readonly XZ[]): XZ[] {
    const s = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), turn = (o: XZ, a: XZ, b: XZ) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const half = (l: XZ[]) => { const out: XZ[] = []; for (const p of l) { while (out.length > 1 && turn(out[out.length - 2]!, out[out.length - 1]!, p) <= 0) out.pop(); out.push(p); } return out.slice(0, -1); };
    return [...half(s), ...half([...s].reverse())];
}
/** The same with its corners taken off, twice: a yard has none. */
const rounded = (r: XZ[]): XZ[] => [0, 1].reduce((q) => wallsOf(q).flatMap(([a, b]): XZ[] => [[a[0] * 0.78 + b[0] * 0.22, a[1] * 0.78 + b[1] * 0.22], [a[0] * 0.22 + b[0] * 0.78, a[1] * 0.22 + b[1] * 0.78]]), r);

/** The places of a far block. `dry`: ground that is no lake and no railway; `stands`: is a house drawn at all, with this ring (one on a road or a steep slope isn't)? */
export function placesOf(houses: readonly FarHouse[], roads: readonly FarRoad[], dry: (x: number, z: number) => boolean, stands: (ring: XZ[]) => boolean = () => true): Places {
    // (one that isn't drawn may be in another cell's eyes: nothing is laid where any stands on the map)
    const every: B[] = houses.map((h) => ({ h, ring: ringOf(h), x: h.o[0] / 10, z: h.o[1] / 10, area: h.a })).filter((b) => b.ring.length > 2), all = every.filter((b) => stands(b.ring));
    const ways = roads.filter((r) => !r.b || r.b === 'ground').map((r) => ({ r, pts: pointsOf(r), half: r.w / 2, small: r.k === 'service' || r.k === 'track' }));
    // (looked up by where they are: a block has some hundreds of each)
    const SIDE = 60, key = (x: number, z: number) => `${Math.floor(x / SIDE)},${Math.floor(z / SIDE)}`, byPlace = new Map<string, B[]>(), onMap = new Map<string, B[]>(), segs = new Map<string, { a: XZ; b: XZ; half: number; small: boolean; r: FarRoad; s: number }[]>();
    const put = <T>(m: Map<string, T[]>, k: string, v: T) => { const l = m.get(k); if (l) l.push(v); else m.set(k, [v]); };
    for (const b of all) put(byPlace, key(b.x, b.z), b);
    for (const b of every) put(onMap, key(b.x, b.z), b);
    for (const { r, pts, half, small } of ways) for (let i = 1, s = 0; i < pts.length; i++) {
        const l = dist(pts[i - 1]!, pts[i]!);
        const n = Math.max(1, Math.ceil(dist(pts[i - 1]!, pts[i]!) / SIDE)), at = (k: number): XZ => [pts[i - 1]![0] + ((pts[i]![0] - pts[i - 1]![0]) * k) / n, pts[i - 1]![1] + ((pts[i]![1] - pts[i - 1]![1]) * k) / n];
        for (let k = 0; k < n; k++) { const a = at(k), b = at(k + 1); put(segs, key((a[0] + b[0]) / 2, (a[1] + b[1]) / 2), { a, b, half, small, r, s: s + (l * k) / n }); }
        s += l;
    }
    const near = <T>(m: Map<string, T[]>, x: number, z: number, r: number): T[] => { const out: T[] = []; for (let i = Math.floor((x - r) / SIDE); i <= Math.floor((x + r) / SIDE); i++) for (let j = Math.floor((z - r) / SIDE); j <= Math.floor((z + r) / SIDE); j++) out.push(...(m.get(`${i},${j}`) ?? [])); return out; };

    // the houses that belong together: near each other, with no road between them but a way of their own
    const of = new Map<B, B[]>();
    for (const b of all) {
        const mine = of.get(b) ?? of.set(b, [b]).get(b)!;
        for (const o of near(byPlace, b.x, b.z, TOGETHER)) {
            const his = of.get(o);
            if (o === b || his === mine || dist([b.x, b.z], [o.x, o.z]) > TOGETHER || near(segs, b.x, b.z, TOGETHER + SIDE).some((s) => !s.small && segsCross([b.x, b.z], [o.x, o.z], s.a, s.b))) continue;
            for (const q of his ?? [o]) { mine.push(q); of.set(q, mine); }
        }
    }
    const barns = new Set<string>(), faces = new Map<string, XZ>(), places: Place[] = [];
    for (const group of new Set(of.values())) {
        const home = group.filter((b) => b.area >= HOME.min && b.area <= HOME.max && !/barn|farm|shed|garage|industrial|cabin/.test(b.h.k)).sort((p, q) => Math.abs(Math.log(p.area / DWELLING)) - Math.abs(Math.log(q.area / DWELLING)) || (p.h.i < q.h.i ? -1 : 1))[0];
        const big = group.filter((b) => b !== home && (/barn|farm/.test(b.h.k) || b.area >= BARN && (b.h.k === 'yes' || !!home && b.area > MUCH * home.area)));
        // (a large building by itself that says no more is a barn in a field)
        if (!home && !big.length || group.length > VILLAGE) continue;
        for (const b of big) if (!/industrial|retail|church/.test(b.h.k)) barns.add(b.h.i);
        const lead = home ?? big[0]!, id = lead.h.i, farm = big.length > 0, members = group.filter((b) => b === lead || b.area >= 30 && dist([b.x, b.z], [lead.x, lead.z]) < 75);
        const by = near(onMap, lead.x, lead.z, 260), lanes = near(segs, lead.x, lead.z, 260), toRoad = (p: XZ) => lanes.map((s) => ({ s, ...nearestOnSeg(p[0], p[1], s.a, s.b) })).sort((m, n) => m.d - m.s.half - (n.d - n.s.half))[0];
        const road = toRoad([lead.x, lead.z]);
        // the yard's middle: between the dwelling and the rest, or before the house, on its side to the road
        const mean = (l: B[]): XZ => [l.reduce((s, b) => s + b.x, 0) / l.length, l.reduce((s, b) => s + b.z, 0) / l.length], m = mean(members);
        let c: XZ;
        if (farm && members.length > 1) { const w = members.map((b) => nearestWall(b.ring, m).q); c = [w.reduce((s, p) => s + p[0], 0) / w.length, w.reduce((s, p) => s + p[1], 0) / w.length]; }
        else { const to: XZ = road && road.d < LONG ? road.q : [lead.x, lead.z + 10], w = nearestWall(lead.ring, to), l = dist(w.q, to) || 1, o = Math.min(farm ? 9 : 6, Math.max(2, l / 2)); c = [w.q[0] + ((to[0] - w.q[0]) * o) / l, w.q[1] + ((to[1] - w.q[1]) * o) / l]; }
        const inHouse = (p: XZ) => by.some((b) => inRing(b.ring, p[0], p[1]));
        if (inHouse(c) || !dry(...c)) continue;
        for (const b of members) faces.set(b.h.i, c);
        const place: Place = { bales: [], ...(farm && { farm: { id, c } }) }, r0 = farm ? 6 : 3.2;
        const at = [0, 1, 2, 3, 4, 5, 6, 7].map((k): XZ => [c[0] + r0 * Math.cos((k * Math.PI) / 4), c[1] + r0 * Math.sin((k * Math.PI) / 4)]);
        if (farm) for (const b of members) {
            // (along the wall that looks at it, no farther than one would drive; before the dwelling's a strip of lawn is left)
            const w = nearestWall(b.ring, c), L = dist(w.a, w.b) || 1, off = b === home ? 2.6 : 0.2, d = w.d || 1, n: XZ = [(c[0] - w.q[0]) / d, (c[1] - w.q[1]) / d];
            for (const k of [0.06, 0.94]) { const p: XZ = [w.a[0] + (w.b[0] - w.a[0]) * k, w.a[1] + (w.b[1] - w.a[1]) * k], far = dist(p, c), s = Math.min(1, 24 / (far || 1)); if (L > 3) at.push([c[0] + (p[0] - c[0]) * s + n[0] * off, c[1] + (p[1] - c[1]) * s + n[1] * off]); }
        }
        const yard = rounded(hull(at));
        // (not over the road, into a lake, nor through a house that has nothing to do with it)
        if (yard.every((p) => dry(...p)) && !lanes.some((s) => !s.small && yard.some((p) => segDist(p[0], p[1], s.a, s.b) < s.half))) place.yard = yard;

        // the way in: to the nearest road, or a little along it, where nothing stands in the way
        const w = farm ? FARM_WAY : HOUSE_WAY, clear = (pts: XZ[]) => pts.slice(1).every((q, i) => {
            const p = pts[i]!, l = dist(p, q), n = Math.ceil(l / 4);
            return Array.from({ length: n + 1 }, (_, k): XZ => [p[0] + ((q[0] - p[0]) * k) / n, p[1] + ((q[1] - p[1]) * k) / n]).every((s) => dry(...s)) && !by.some((b) => dist([b.x, b.z], p) < l + 60 && wallsOf(b.ring).some(([u, v]) => segSegDist(p, q, u, v) < w / 2 + WALL));
        });
        // (from where the yard is nearest a road, a little in on it)
        const edge = place.yard && [...place.yard].map((p) => ({ p, r: toRoad(p) })).filter((q) => q.r).sort((p, q) => p.r!.d - p.r!.s.half - (q.r!.d - q.r!.s.half))[0], from: XZ = edge ? [edge.p[0] + (c[0] - edge.p[0]) * 0.3, edge.p[1] + (c[1] - edge.p[1]) * 0.3] : c;
        const start = toRoad(from);
        if (start && (edge ? edge.r!.d - edge.r!.s.half > 0.3 : start.d - start.s.half > 1.5)) {
            const to = lanes.flatMap((s) => { const n = Math.max(1, Math.ceil(dist(s.a, s.b) / 8)); return [nearestOnSeg(from[0], from[1], s.a, s.b).q, ...Array.from({ length: n + 1 }, (_, k): XZ => [s.a[0] + ((s.b[0] - s.a[0]) * k) / n, s.a[1] + ((s.b[1] - s.a[1]) * k) / n])].map((q) => ({ q, half: s.half, d: dist(q, from) || 1, l: dist(s.a, s.b) || 1, s })); })
                .filter(({ q, d, l, s }) => d < Math.min(LONG, start.d + 45) && Math.abs((s.b[0] - s.a[0]) * (q[1] - from[1]) - (s.b[1] - s.a[1]) * (q[0] - from[0])) > SQUARE * d * l).sort((p, q) => p.d - q.d);
            for (const { q, half, d, s, l } of to.slice(0, 40)) {
                // (it ends under the road's edge)
                const e: XZ = [q[0] + ((from[0] - q[0]) * (half - 0.4)) / d, q[1] + ((from[1] - q[1]) * (half - 0.4)) / d], bend = (chance(id, 'bend') - 0.5) * 0.24 * d, nx = -(e[1] - from[1]) / d, nz = (e[0] - from[0]) / d;
                const curve = [0, 0.25, 0.5, 0.75, 1].map((t): XZ => { const o = 4 * t * (1 - t) * bend; return [from[0] + (e[0] - from[0]) * t + nx * o, from[1] + (e[1] - from[1]) * t + nz * o]; });
                const pts = d > 20 && clear(curve) ? curve : clear([from, e]) ? [from, e] : null;
                if (!pts) continue;
                const inn = pts[pts.length - 2]!, k = dist(q, inn) || 1, out: XZ = [(inn[0] - q[0]) / k, (inn[1] - q[1]) / k];
                place.way = { pts, w, on: { r: s.r, q, s: s.s + dist(s.a, q), u: [(s.b[0] - s.a[0]) / l, (s.b[1] - s.a[1]) / l], d: out } };
                break;
            }
        }
        /** Is a spot free of houses, roads, the yard and the way by so much each? */
        const free = (p: XZ, wall: number, lane: number, out: number) => dry(...p) && !by.some((b) => inRing(b.ring, ...p) || nearestWall(b.ring, p).d < wall) && !lanes.some((s) => segDist(p[0], p[1], s.a, s.b) < s.half + lane)
            && !(place.yard && (inRing(place.yard, ...p) || nearestWall(place.yard, p).d < out)) && !place.way?.pts.slice(1).some((q, i) => segDist(p[0], p[1], place.way!.pts[i]!, q) < w / 2 + out);
        // the mailbox where the way comes out, on one side of it or the other
        const on = home && place.way?.on;
        if (on) for (const side of chance(id, 'post') < 0.5 ? [1, -1] : [-1, 1]) {
            const o = side * (w / 2 + FLARE.way + 0.4), n: XZ = -on.u[1] * on.d[0] + on.u[0] * on.d[1] > 0 ? [-on.u[1], on.u[0]] : [on.u[1], -on.u[0]], out = on.r.w / 2 + 1, den = n[0] * on.d[0] + n[1] * on.d[1], t = (out - o * (-on.d[1] * n[0] + on.d[0] * n[1])) / den;
            const p: XZ = [on.q[0] + on.d[0] * t - on.d[1] * o, on.q[1] + on.d[1] * t + on.d[0] * o];
            if (!free(p, 1.5, 0.7, 0.2)) continue;
            place.post = { x: p[0], z: p[1], yaw: Math.atan2(-n[0], -n[1]), v: chance(id, 'colour') };
            break;
        }
        // a yard tree by the dwelling, a big one, as nearly every old farm has
        if (home && chance(id, 'tree') < (farm ? 0.85 : 0.5)) for (let k = 0, a = chance(id, 'where') * 16; k < 16 && !place.tree; k++, a += 5) {
            const r = Math.hypot(home.h.o[3], home.h.o[4]) / 20 + 6.5, p: XZ = [home.x + r * Math.cos((a * Math.PI) / 8), home.z + r * Math.sin((a * Math.PI) / 8)];
            if (free(p, 5.5, 4, 1.2)) place.tree = [p[0], p[1], 0.95 + 0.35 * chance(id, 'old')];
        }
        // bales behind the largest barn, wood along a wall
        const barn = big.filter((b) => barns.has(b.h.i)).sort((p, q) => q.area - p.area)[0];
        if (barn && barn.area > 260 && chance(id, 'bales') < 0.55) {
            const away = wallsOf(barn.ring).filter(([a, b]) => dist(a, b) > 11).sort((p, q) => dist([(q[0][0] + q[1][0]) / 2, (q[0][1] + q[1][1]) / 2], c) - dist([(p[0][0] + p[1][0]) / 2, (p[0][1] + p[1][1]) / 2], c));
            for (const [a, b] of away.slice(0, 2)) {
                const L = dist(a, b), u: XZ = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], mid: XZ = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], s = inRing(barn.ring, mid[0] - u[1] * 0.2, mid[1] + u[0] * 0.2) ? 1 : -1, n: XZ = [u[1] * s, -u[0] * s];
                const many = Math.min(8, Math.floor((L - 4) / BALE.w), 3 + Math.floor(6 * chance(id, 'many')));
                const spots = [0, 1].flatMap((row) => Array.from({ length: many - row }, (_, i) => { const t = 2 + (i + 0.5) * BALE.w, o = 4 + row * BALE.r * 2.05; return { x: a[0] + u[0] * t + n[0] * o, z: a[1] + u[1] * t + n[1] * o, angle: Math.atan2(u[1], u[0]) }; }));
                const fits = spots.filter((p) => free([p.x, p.z], 1.6, 2.5, 1));
                if (fits.length >= 4) { place.bales = fits; break; }
            }
        }
        if (home && chance(id, 'wood') < 0.55) for (const b of [...members.filter((q) => q.area < 90), home]) for (const [p, q] of wallsOf(b.ring)) {
            const L = dist(p, q), u: XZ = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], mid: XZ = [p[0] + u[0] * L * 0.7, p[1] + u[1] * L * 0.7], s = inRing(b.ring, mid[0] - u[1] * 0.2, mid[1] + u[0] * 0.2) ? 1 : -1, o: XZ = [mid[0] + u[1] * s * 0.6, mid[1] - u[0] * s * 0.6];
            if (place.wood || L < 5 || place.yard && inRing(place.yard, ...o) || !free(o, 0.4, 2, 0.5)) continue;
            // (its low side, where one takes from it, looks out from the wall)
            place.wood = { x: o[0], z: o[1], angle: Math.atan2(u[1] * s, u[0] * s) };
        }
        if (place.yard || place.way || place.tree) places.push(place);
    }
    return { places, barns, faces };
}
/** A round bale: so far from its middle to its side, and so long along the row (m). */
export const BALE = { r: 0.65, w: 1.3 };

/** Is (x, z) in a place's yard, on its way in, or by what stands there, with `room` round it (m)? */
export function onPlace(places: readonly Place[], x: number, z: number, room: number): boolean {
    return places.some((p) => !!p.yard && (inRing(p.yard, x, z) || nearestWall(p.yard, [x, z]).d < room) || !!p.way?.pts.slice(1).some((q, i) => segDist(x, z, p.way!.pts[i]!, q) < p.way!.w / 2 + room) || !!p.tree && Math.hypot(x - p.tree[0], z - p.tree[1]) < 4 + room || p.bales.some((b) => Math.hypot(x - b.x, z - b.z) < 1 + room) || !!p.post && Math.hypot(x - p.post.x, z - p.post.z) < 0.4 + room || !!p.wood && Math.hypot(x - p.wood.x, z - p.wood.z) < 1.3 + room);
}
/** The places that reach into a box, with `room` round it. */
export const placesIn = (places: readonly Place[], b: { minX: number; maxX: number; minZ: number; maxZ: number }, room = 4): Place[] =>
    places.filter((p) => { const at = [...(p.yard ?? []), ...(p.way?.pts ?? []), ...(p.tree ? [[p.tree[0], p.tree[1]]] : []), ...(p.post ? [[p.post.x, p.post.z]] : []), ...p.bales.map((q) => [q.x, q.z])]; return at.length > 0 && Math.min(...at.map((q) => q[0]!)) < b.maxX + room && Math.max(...at.map((q) => q[0]!)) > b.minX - room && Math.min(...at.map((q) => q[1]!)) < b.maxZ + room && Math.max(...at.map((q) => q[1]!)) > b.minZ - room; });
