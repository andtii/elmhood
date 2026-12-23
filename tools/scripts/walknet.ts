// Builds the townsfolk's walking network (docs/design/townsfolk.md) from the pipeline's output:
// town/roads.gen.json and every town/tiles/*/tile.gen.json
// (with the road signs of streets.gen.json, which people walk round). Pavements on both sides of the
// streets that have them, footways and paths, corners, crossings, and the doors of homes, shops,
// offices and schools. Nothing in it goes through a building, a fence, water or the railway (but on the path
// beside the road at a level crossing: town/crossings.json).
//
// Deterministic. The client build (apps/client/vite.config.ts, `walkNet`) bundles it as a lazy
// chunk; nothing is committed.
//
//   node tools/scripts/walknet.ts        prints what it found
import { existsSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join, resolve } from 'node:path';
import { STREET } from '../../packages/protocol/src/street.ts';
import type { CrossingFile } from '../../packages/protocol/src/crossings.ts';
import type { TownPlace } from '../../packages/protocol/src/places.ts';
import { BUILT_UP_LAND, onBuiltUp, streetEdges } from '../../packages/protocol/src/frontage.ts';
import { tunnelEdge } from '../../packages/protocol/src/tunnel.ts';
import { SOLIDS, footprint } from '../../apps/client/src/events/place.ts';
import { buildRideNet } from './ridenet.ts';
import { isHouse } from '../../packages/town-kit/src/house-look.ts';
import { gardenBuildings } from '../../packages/town-kit/src/garden-buildings.ts';
import type { GenBuilding, GenTile } from '../../packages/town-kit/src/types.ts';
import { seenParts } from './edgeWays.ts';
import { loadedTile, seenOf } from './loadedTiles.ts';
import { doorWays, type DoorWay, type DoorWays } from './doorWays.ts';
import type { NetJson, Place, PlaceKind } from '../../packages/walk/src/net.ts';
import { almhultTileIds, townTileIds } from '../pipeline/src/town-tiles.ts';
import { playBenches } from '../../apps/client/src/world/playgrounds.ts';
import { withPathLamps } from '../../apps/client/src/world/props/pathLamps.ts';
import { withBenches, type TileBench } from '../../apps/client/src/world/props/tileBenches.ts';
import { pavementsOf, pavementsOn } from '../../packages/protocol/src/pavements.ts';
import { barriersOff } from '../../packages/protocol/src/barriersOff.ts';
import { DRIVE } from '../../apps/client/src/world/ground/carriageway.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import { segMeet } from '../../packages/protocol/src/segMeet.ts';
import { nearestOnSeg, segSegDist, segsCross } from '../../packages/protocol/src/segment.ts';

const load = createRequire(import.meta.url);

/** The level crossings that have a path with barriers of its own: people on foot go over there. */
const PATHS_OVER = (load('../../town/crossings.json') as CrossingFile).crossings.filter((c) => c.path);
/** Is the way from a to b on such a path, between its barriers or just outside them? */
function overTracks(a: XZ, b: XZ): boolean {
    return PATHS_OVER.some((c) => [a, b].every(([x, z]) => {
        const dx = x - c.x, dz = z - c.z, side = dz * c.dir[0]! - dx * c.dir[1]!;
        return Math.abs(dx * c.dir[0]! + dz * c.dir[1]! - c.path!.at) < 30 && Math.abs(side - c.path!.side) < c.path!.half;
    }));
}

/** The benches tile `id` puts up itself (town/tiles/<id>/benches.ts), as the client has them among its props. */
export function tileBenches(root: string, id: string): TileBench[] | undefined {
    const f = join(root, 'town/tiles', id, 'benches.ts');
    return existsSync(f) ? (load(f) as { benches: TileBench[] }).benches : undefined;
}

export type XZ = [number, number];
type RoadsNode = { id: string; x: number; z: number; control?: string };
export type RoadsEdge = { id: string; from: string; to: string; kind: string; drivable: boolean; oneway?: boolean; width: number; surface?: string; sidewalk?: string; layer?: number; bridge?: boolean; tunnel?: boolean; roundabout?: boolean; pts: XZ[] };
export type Roads = { nodes: RoadsNode[]; edges: RoadsEdge[] };
export type NetTile = {
    id: string;
    areas: { kind: string; ring: XZ[]; holes?: XZ[][] }[];
    roads: { edge: string; kind: string; width: number; pts: XZ[]; surface?: string; sidewalk?: string; h?: number[]; bridge?: boolean; tunnel?: boolean }[];
    rails: { pts: XZ[] }[];
    buildings: { id: string; kind: string; name?: string; footprint: XZ[]; area: number; levels: number }[];
    trees: [number, number, number, string?][];
    props: { id: string; kind: string; p: XZ; a?: number }[];
    barriers?: { kind: string; h: number; pts: XZ[] }[];
    /** road signs (streets.gen.json) */
    signs?: { p: XZ }[];
    /** what else stands in the street (streets.gen.json) */
    things?: { k: string; p: XZ; a: number }[];
    /** the ways out of its homes' front doors, and the gardens they go through (doorWays.ts); without them people come out of the wall nearest the street */
    doors?: DoorWays;
};

/** No line comes nearer a wall than this (m). */
export const WALL_CLEAR = 0.75;
/** Nor nearer a tree, lamp or bench (it goes round). */
const POST_CLEAR = 0.85;
/** Where one stands up from a bench: this far in front of its middle (m). */
export const BENCH_FRONT = 0.8;
/** How far a door may lie from the nearest line. */
const DOOR_REACH = 40;
/** Open country further than this from any building has no walkers. */
const TOWN = 80;

const FOOT = new Set(['footway', 'path', 'pedestrian', 'cycleway', 'steps', 'track']);
/** kinds cars drive on (packages/traffic) */
const CARS = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'tertiary', 'tertiary_link', 'unclassified', 'residential', 'road', 'living_street', 'trunk', 'motorway']);
const BIG = new Set(['primary', 'primary_link', 'secondary', 'secondary_link', 'trunk']);
/** Cost of a metre along a street without a pavement. */
const BARE: Record<string, number> = { living_street: 1.05, service: 1.4, residential: 1.3, unclassified: 2, road: 2, tertiary: 2.5, tertiary_link: 2.5 };
/** Roofs on posts: people may walk under them. */
const OPEN = new Set(['roof', 'carport']);
const HOMES = new Set(['apartments', 'house', 'detached', 'terrace', 'residential', 'semidetached_house', 'bungalow']);
const WORK: Record<string, number> = { office: 1, civic: 1, industrial: 0.5, commercial: 0.7, retail: 0.5, supermarket: 0.5, 'retail;yes': 0.5, school: 0.4, kindergarten: 0.4, college: 0.5, hotel: 0.5, warehouse: 0.15, train_station: 0.3, public: 0.6, fire_station: 0.5 };
/** What the town's places (town/places.gen.json) are for, and how many they draw. */
const VISITS: Partial<Record<TownPlace['kind'], [PlaceKind, number]>> = {
    grocery: ['shop', 14], shop: ['shop', 5], pharmacy: ['shop', 6], bank: ['shop', 3], hair: ['shop', 2], health: ['shop', 2], library: ['shop', 6], culture: ['shop', 2], museum: ['shop', 2], service: ['shop', 1], public: ['shop', 1],
    cafe: ['food', 6], restaurant: ['food', 5], fastfood: ['food', 5], sport: ['sport', 4], church: ['venue', 1], hotel: ['venue', 1], school: ['school', 5], preschool: ['preschool', 3],
};
/** The middle of the town's centre, between the square and Köpmangatan: its shops draw twice as many. */
const CENTRE: XZ = [200, -200];

// ---------------------------------------------------------------- geometry

export const dist = (a: XZ, b: XZ) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const unit = (a: XZ, b: XZ): XZ => { const d = dist(a, b) || 1; return [(b[0] - a[0]) / d, (b[1] - a[1]) / d]; };


/** The polyline moved `off` m to the right of its direction. */
function offset(pts: XZ[], off: number): XZ[] {
    if (!off) return pts.map((p): XZ => [p[0], p[1]]);
    return pts.map((p, i): XZ => {
        const u = i ? unit(pts[i - 1], p) : null, w = i + 1 < pts.length ? unit(p, pts[i + 1]) : null;
        const f = (u ?? w)!, g = (w ?? u)!;
        let nx = -(f[1] + g[1]), nz = f[0] + g[0];
        const l = Math.hypot(nx, nz);
        if (l < 1e-6) { nx = -f[1]; nz = f[0]; } else { nx /= l; nz /= l; }
        const cos = Math.max(0.6, -nx * f[1] + nz * f[0]);
        return [p[0] + (nx * off) / cos, p[1] + (nz * off) / cos];
    });
}
export const length = (pts: XZ[]) => pts.reduce((s, p, i) => s + (i ? dist(pts[i - 1], p) : 0), 0);

/** The polyline without its first `a` and last `b` metres. */
export function trim(pts: XZ[], a: number, b: number): XZ[] {
    const L = length(pts), from = a, to = L - b;
    const out: XZ[] = [];
    let s = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const l = dist(pts[i], pts[i + 1]), e = s + l;
        const at = (d: number): XZ => { const u = l ? (d - s) / l : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * u, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * u]; };
        if (e >= from && s <= to) {
            if (!out.length) out.push(at(Math.max(s, from)));
            out.push(at(Math.min(e, to)));
        }
        s = e;
    }
    return out;
}

/** Things by the 20 m cells their boxes touch. */
export class Cells<T> {
    private m = new Map<number, T[]>();
    private static key(i: number, j: number) { return (i + 2000) * 4096 + (j + 2000); }
    add(v: T, x0: number, z0: number, x1: number, z1: number) {
        for (let i = Math.floor(x0 / 20); i <= Math.floor(x1 / 20); i++) for (let j = Math.floor(z0 / 20); j <= Math.floor(z1 / 20); j++) {
            const k = Cells.key(i, j), l = this.m.get(k);
            if (l) l.push(v); else this.m.set(k, [v]);
        }
    }
    near(a: XZ, b: XZ, pad: number): Set<T> {
        const out = new Set<T>();
        for (let i = Math.floor((Math.min(a[0], b[0]) - pad) / 20); i <= Math.floor((Math.max(a[0], b[0]) + pad) / 20); i++)
            for (let j = Math.floor((Math.min(a[1], b[1]) - pad) / 20); j <= Math.floor((Math.max(a[1], b[1]) + pad) / 20); j++)
                for (const v of this.m.get(Cells.key(i, j)) ?? []) out.add(v);
        return out;
    }
}
type Seg = { a: XZ; b: XZ };
function addRing(c: Cells<Ring>, r: Ring) {
    const xs = r.ring.map((p) => p[0]), zs = r.ring.map((p) => p[1]);
    c.add(r, Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs));
}
function addLine<T extends Seg>(c: Cells<T>, s: T) { c.add(s, Math.min(s.a[0], s.b[0]), Math.min(s.a[1], s.b[1]), Math.max(s.a[0], s.b[0]), Math.max(s.a[1], s.b[1])); }
type Ring = { id: string; ring: XZ[] };

/** Distance from segment a-b to a ring's area (0 inside). */
export function ringDist(a: XZ, b: XZ, ring: XZ[]): number {
    if (inRing(ring, a[0], a[1])) return 0;
    let d = Infinity;
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) d = Math.min(d, segSegDist(a, b, ring[j], ring[i]));
    return d;
}

// ---------------------------------------------------------------- the network

type V = { p: XZ; lift: number; y: number | null };
type E = { a: number; b: number; k: number; extra: number; x: boolean; door?: boolean };

/** `anyHouse`: a plain building drawn as a house (town-kit's `isHouse`, as the gardens go) is a home
 *  wherever it stands. The region's towns: OSM maps little built-up land round them, so
 *  the rule for Älmhult, a "yes" building inside built-up land, leaves most of their houses empty. */
export type WalkOptions = { anyHouse?: boolean };

export function buildWalkNet(roads: Roads, tiles: NetTile[], town_: TownPlace[], opts: WalkOptions = {}): NetJson {
    // --- what stands in the way
    const walls = new Cells<Ring>(), plots = new Cells<Ring>(), hedges = new Cells<Seg>(), water = new Cells<Ring>(), fences = new Cells<Seg>(), rails = new Cells<Seg>(), posts = new Cells<XZ>(), town = new Cells<XZ>();
    const builtUp = new Cells<Ring>(), platforms = new Cells<Ring>(), drive = new Cells<Seg & { w: number; e: RoadsEdge }>();
    const graded = new Map<string, { p: XZ; h: number }[]>();
    for (const t of tiles) {
        for (const b of t.buildings) {
            if (!OPEN.has(b.kind)) addRing(walls, { id: b.id, ring: b.footprint });
            const p = b.footprint[0];
            town.add(p, p[0], p[1], p[0], p[1]);
        }
        for (const a of t.areas) {
            if (a.kind === 'water') addRing(water, { id: '', ring: a.ring });
            if (a.kind === 'platform') addRing(platforms, { id: '', ring: a.ring });
            if (BUILT_UP_LAND.has(a.kind)) addRing(builtUp, { id: '', ring: a.ring });
        }
        for (const f of barriersOff(t, DRIVE)) for (let i = 0; i + 1 < f.pts.length; i++) addLine(fences, { a: f.pts[i], b: f.pts[i + 1] });
        for (const g of t.doors?.plots ?? []) addRing(plots, { id: g.house, ring: g.ring });
        for (const f of t.doors?.fences ?? []) for (let i = 0; i + 1 < f.length; i++) addLine(hedges, { a: f[i], b: f[i + 1] });
        for (const r of t.rails) for (let i = 0; i + 1 < r.pts.length; i++) addLine(rails, { a: r.pts[i], b: r.pts[i + 1] });
        for (const [x, z] of t.trees) posts.add([x, z], x, z, x, z);
        for (const p of t.props) if (!/crossing|zebra|_|school|bank|clinic|dentist|library|police|pharmacy/.test(p.kind) || p.kind === 'waste_basket' || p.kind === 'bus_stop') posts.add(p.p, p.p[0], p.p[1], p.p[0], p.p[1]);
        for (const s of t.things ?? []) for (const u of s.k === 'shelter' || s.k === 'rack' ? [-1.5, -0.5, 0.5, 1.5] : [0]) {
            const p: XZ = [s.p[0] + Math.cos(s.a) * u, s.p[1] - Math.sin(s.a) * u];
            posts.add(p, p[0], p[1], p[0], p[1]);
        }
        for (const s of t.signs ?? []) posts.add(s.p, s.p[0], s.p[1], s.p[0], s.p[1]);
        for (const r of t.roads) if (r.h) {
            const l = graded.get(r.edge) ?? [];
            r.pts.forEach((p, i) => l.push({ p, h: r.h![i] ?? r.h![r.h!.length - 1] }));
            graded.set(r.edge, l);
        }
    }
    for (const s of SOLIDS) addRing(walls, { id: 'billboard', ring: footprint(s) });
    for (const e of roads.edges) if (CARS.has(e.kind)) for (let i = 0; i + 1 < e.pts.length; i++) addLine(drive, { a: e.pts[i], b: e.pts[i + 1], w: e.width / 2, e });
    const inside = (c: Cells<Ring>, p: XZ) => [...c.near(p, p, 0)].some((r) => inRing(r.ring, p[0], p[1]));

    /** May people walk straight from a to b? `own`: a building whose wall may be near (its door). */
    const clear = (a: XZ, b: XZ, up: boolean, own = '', pad = WALL_CLEAR) => {
        for (const r of walls.near(a, b, pad)) if (r.id !== own ? ringDist(a, b, r.ring) < pad : inRing(r.ring, a[0], a[1]) || inRing(r.ring, b[0], b[1]) || inRing(r.ring, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2) || r.ring.some((p, i) => segsCross(a, b, p, r.ring[(i + 1) % r.ring.length]))) return false;
        if (up) return true;
        for (const r of water.near(a, b, 0.5)) if (ringDist(a, b, r.ring) < 0.5) return false;
        for (const f of fences.near(a, b, 0)) if (segsCross(a, b, f.a, f.b)) return false;
        if (!overTracks(a, b)) for (const f of rails.near(a, b, 2)) if (segSegDist(a, b, f.a, f.b) < 2) return false;
        return true;
    };

    // --- lines along every way
    const verts: V[] = [], edges: E[] = [];
    const vert = (p: XZ, lift: number, y: number | null = null) => verts.push({ p, lift, y }) - 1;
    const link = (a: number, b: number, k: number, extra = 0, x = false, door = false) => { if (a !== b) edges.push({ a, b, k, extra, x, door }); };

    type Arm = { e: RoadsEdge; start: boolean; ang: number; foot: boolean; r: number; l: number; t: number; vr: number; vl: number };
    const arms = new Map<string, Arm[]>();
    const nodes = new Map(roads.nodes.map((n) => [n.id, n]));
    const lines: { e: RoadsEdge; foot: boolean; offR: number; offL: number; kR: number; kL: number; liftR: number; liftL: number; len: number; A: Arm; B: Arm }[] = [];
    // footbridges with no heights of their own (a tile draws them) and the stairs up to them
    const high = new Set<string>();
    for (const e of roads.edges) if (FOOT.has(e.kind) && !graded.has(e.id) && (e.bridge || (e.layer ?? 0) > 0)) { high.add(e.from); high.add(e.to); }
    for (const e of roads.edges) {
        const foot = FOOT.has(e.kind), up = graded.has(e.id);
        if (!foot && !e.drivable) continue;
        // under the railway one walks on the path beside the street
        if (tunnelEdge(e.id) === 'road') continue;
        if (!up && (e.tunnel || e.bridge || (e.layer ?? 0) !== 0)) continue;
        if (foot && !up && (high.has(e.from) || high.has(e.to)) && e.kind === 'steps') continue;
        const len = length(e.pts);
        if (len < 0.5) continue;
        const mid = e.pts[Math.floor(e.pts.length / 2)];
        if (!town.near(mid, mid, TOWN).size && !town.near(e.pts[0], e.pts[0], TOWN).size) continue;
        if (foot && inside(platforms, mid)) continue;
        let offR = 0, offL = 0, kR = 1, kL = 1, liftR = 3, liftL = 3;
        if (!foot) {
            const { pave } = streetEdges(e, onBuiltUp(e.pts, (p) => inside(builtUp, p)));
            const paved = e.width / 2 + STREET.kerb + 1, bare = Math.max(0.3, e.width / 2 - 0.45), k = BARE[e.kind] ?? 4;
            const r = !up && (pave === 'both' || pave === 'right'), l = !up && (pave === 'both' || pave === 'left');
            offR = r ? paved : bare; offL = l ? paved : bare;
            kR = r ? 1 : k; kL = l ? 1 : k;
            liftR = r ? 18 : 6; liftL = l ? 18 : 6;
        } else if (e.kind === 'track' || e.kind === 'path') kR = kL = 1.15;
        const arm = (start: boolean): Arm => {
            // the direction out of the node, taken a little way along
            const q = trim(start ? e.pts : [...e.pts].reverse(), 0, Math.max(0, len - 5));
            const u = unit(q[0], q[q.length - 1]);
            const a: Arm = { e, start, ang: Math.atan2(u[1], u[0]), foot, r: start ? offR : offL, l: start ? offL : offR, t: 0, vr: -1, vl: -1 };
            const id = start ? e.from : e.to, at = arms.get(id);
            if (at) at.push(a); else arms.set(id, [a]);
            return a;
        };
        lines.push({ e, foot, offR, offL, kR, kL, liftR, liftL, len, A: arm(true), B: arm(false) });
    }
    // how far from its node each arm's lines begin: where they meet the neighbouring arms' lines
    const meet = (i: Arm, j: Arm) => {
        const phi = ((j.ang - i.ang) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), s = Math.sin(phi);
        if (phi < 0.15 || phi > Math.PI - 0.1) return null;
        const c = Math.cos(phi);
        return { i: (i.r * c + j.l) / s, j: (j.l * c + i.r) / s };
    };
    for (const at of arms.values()) {
        at.sort((a, b) => a.ang - b.ang);
        if (at.length < 2) continue;
        at.forEach((i, k) => {
            const j = at[(k + 1) % at.length], m = meet(i, j);
            if (!m) return;
            i.t = Math.max(i.t, Math.min(14, m.i)); j.t = Math.max(j.t, Math.min(14, m.j));
        });
    }
    const yAt = (e: RoadsEdge, p: XZ): number | null => {
        const g = graded.get(e.id);
        if (!g) return null;
        let best = Infinity, y = 0;
        for (let i = 0; i + 1 < g.length; i++) {
            if (dist(g[i].p, g[i + 1].p) > 30) continue;
            const pr = nearestOnSeg(p[0], p[1], g[i].p, g[i + 1].p);
            if (pr.d < best) { best = pr.d; y = g[i].h + (g[i + 1].h - g[i].h) * pr.t; }
        }
        return best < e.width / 2 + 0.5 ? y : null;
    };
    for (const l of lines) {
        // a short piece gives both ends their share
        const want = l.A.t + l.B.t, f = want > l.len * 0.9 ? (l.len * 0.9) / want : 1;
        const base = trim(l.e.pts, l.A.t * f, l.B.t * f);
        const draw = (off: number, lift: number, k: number): [number, number] => {
            const pts = offset(base, off);
            const ids = pts.map((p) => vert(p, lift, yAt(l.e, p)));
            for (let i = 0; i + 1 < ids.length; i++) link(ids[i], ids[i + 1], k);
            return [ids[0], ids[ids.length - 1]];
        };
        const [r0, r1] = draw(l.offR, l.liftR, l.kR);
        const [l0, l1] = l.foot ? [r0, r1] : draw(-l.offL, l.liftL, l.kL);
        l.A.vr = r0; l.A.vl = l0; l.B.vr = l1; l.B.vl = r1;
    }
    for (const [id, at] of arms) {
        const n = nodes.get(id)!, o: XZ = [n.x, n.z];
        at.forEach((i, k) => {
            const j = at[(k + 1) % at.length];
            if (i === j && i.foot) return;
            // round the corner, by the point where the two lines would meet
            const m = i !== j ? meet(i, j) : null;
            const u: XZ = [Math.cos(i.ang), Math.sin(i.ang)];
            const c: XZ | null = m && m.i > 0 && m.i < 14 ? [o[0] + u[0] * m.i - u[1] * i.r, o[1] + u[1] * m.i + u[0] * i.r] : null;
            if (c && i.t - m!.i > 1 && j.t - m!.j > 1) {
                const v = vert(c, verts[i.vr].lift);
                link(i.vr, v, 1); link(v, j.vl, 1);
            } else link(i.vr, j.vl, 1);
            // over the arm
            if (!i.foot) {
                const zebra = n.control === 'crossing';
                const extra = zebra ? 2 : BIG.has(i.e.kind) ? 60 : i.e.kind === 'tertiary' || i.e.kind === 'unclassified' ? 25 : 8;
                const a = verts[i.vl], b = verts[i.vr], d = dist(a.p, b.p);
                if (d > 3 && a.y === null && b.y === null) {
                    const s = Math.min(0.45, 1.3 / d);
                    const at2 = (t: number): XZ => [a.p[0] + (b.p[0] - a.p[0]) * t, a.p[1] + (b.p[1] - a.p[1]) * t];
                    const p = vert(at2(s), 6), q = vert(at2(1 - s), 6);
                    link(i.vl, p, 1); link(p, q, 1, extra, CARS.has(i.e.kind)); link(q, i.vr, 1);
                } else link(i.vl, i.vr, 1, extra, CARS.has(i.e.kind));
            }
        });
    }

    // --- keep what is clear; go round trees and posts; note what runs in the carriageway
    let keep: E[] = [];
    for (const e of edges) {
        const A = verts[e.a], B = verts[e.b], up = A.y !== null || B.y !== null;
        if (dist(A.p, B.p) < 0.01) { keep.push(e); continue; }
        if (!clear(A.p, B.p, up)) continue;
        if (!e.x && !up) for (const d of drive.near(A.p, B.p, 8)) {
            if (d.e.bridge || d.e.tunnel) continue;
            // in the road: anywhere nearer its middle than half a metre inside its edge
            if (segSegDist(A.p, B.p, d.a, d.b) < d.w - 0.7) { e.x = true; e.extra += BIG.has(d.e.kind) ? 60 : 8; break; }
        }
        let post: { q: XZ; t: number } | null = null;
        if (!up) for (const p of posts.near(A.p, B.p, POST_CLEAR)) {
            const pr = nearestOnSeg(p[0], p[1], A.p, B.p);
            if (pr.d >= POST_CLEAR || pr.t <= 0.02 || pr.t >= 0.98) continue;
            const u = unit(A.p, B.p), side = (p[0] - A.p[0]) * -u[1] + (p[1] - A.p[1]) * u[0] > 0 ? -1 : 1;
            post = { q: [p[0] - u[1] * side * POST_CLEAR, p[1] + u[0] * side * POST_CLEAR], t: pr.t };
            if (clear(A.p, post.q, false) && clear(post.q, B.p, false)) break;
            post = null;
        }
        if (post) {
            const v = vert(post.q, A.lift + (B.lift - A.lift) * post.t);
            keep.push({ ...e, b: v }, { ...e, a: v, extra: 0 });
        } else keep.push(e);
    }
    keep = largest(keep, verts.length);

    // --- doors
    const segs = new Cells<Seg & { e: E; cuts: { t: number; v: number }[] }>();
    const cut = new Map<E, { t: number; v: number }[]>();
    for (const e of keep) if (!e.x) { const s = { a: verts[e.a].p, b: verts[e.b].p, e, cuts: [] }; addLine(segs, s); cut.set(e, s.cuts); }
    /** Does the way from a to b go through a hedge, a fence or a thing in a garden? */
    const hedged = (a: XZ, b: XZ) => { for (const f of hedges.near(a, b, 0)) if (segsCross(a, b, f.a, f.b)) return true; return false; };
    /** Or through somebody's garden (not `own`'s, where it ends)? */
    const through = (a: XZ, b: XZ, own: string) => hedged(a, b) || [...plots.near(a, b, 0)].some((r) => r.id !== own && (inRing(r.ring, b[0], b[1]) || r.ring.some((p, i) => segsCross(a, b, p, r.ring[(i + 1) % r.ring.length]))));
    /** Joins a door at p to the nearest line it has a clear way to; -1: none. `way`: how one comes there from the door itself, through its own garden. */
    const doorAt = (p: XZ, own: string, way?: DoorWay, open = false): { v: number; d: number; join: () => number } | null => {
        for (const reach of [12, DOOR_REACH]) {
            const c = [...segs.near(p, p, reach)].map((s) => ({ s, pr: nearestOnSeg(p[0], p[1], s.a, s.b) })).filter((x) => x.pr.d < reach).sort((a, b) => a.pr.d - b.pr.d).slice(0, 4);
            for (const { s, pr } of c) {
                const y = verts[s.e.a].y !== null || verts[s.e.b].y !== null;
                if (y || !clear(p, pr.q, false, own, 0.4) || way && through(p, pr.q, own) || open && hedged(p, pr.q)) continue;
                // never over a street to the door
                let road = false;
                for (const d of drive.near(p, pr.q, 8)) if (segSegDist(p, pr.q, d.a, d.b) < d.w - 0.7) { road = true; break; }
                if (road) continue;
                return { v: -1, d: pr.d, join: () => {
                    const from = (way ?? [[...p, 2] as const]).map(([x, z, lift]) => vert([x, z], lift)), v = from[from.length - 1]!;
                    let w: number;
                    if (pr.t <= 0.01) w = s.e.a; else if (pr.t >= 0.99) w = s.e.b;
                    else { w = vert(pr.q, verts[s.e.a].lift); s.cuts.push({ t: pr.t, v: w }); }
                    from.forEach((a, i) => doors.push({ a, b: from[i + 1] ?? w, k: 1, extra: 0, x: false, door: true }));
                    return from[0]!;
                } };
            }
        }
        return null;
    };
    const doors: E[] = [];
    const places: Place[] = [];
    /** The middle of a wall with the shortest way out; through no hedge, if there is one such. */
    const wallDoor = (b: NetTile['buildings'][0]) => wallOut(b, true) ?? wallOut(b, false);
    const wallOut = (b: NetTile['buildings'][0], open: boolean) => {
        let area = 0;
        const f = b.footprint;
        for (let i = 0, j = f.length - 1; i < f.length; j = i++) area += f[j][0] * f[i][1] - f[i][0] * f[j][1];
        let best: ReturnType<typeof doorAt> = null;
        for (let i = 0, j = f.length - 1; i < f.length; j = i++) {
            const l = dist(f[j], f[i]);
            if (l < 2) continue;
            const u = unit(f[j], f[i]), s = area > 0 ? 1 : -1;
            const p: XZ = [(f[i][0] + f[j][0]) / 2 + u[1] * s * 0.45, (f[i][1] + f[j][1]) / 2 - u[0] * s * 0.45];
            const d = doorAt(p, b.id, undefined, open);
            if (d && (!best || d.d < best.d)) best = d;
        }
        return best;
    };
    /** The way out of a door until it comes to a line of the network: over it, or to the place by the street with a clear way to one. */
    const toLine = (id: string, way: DoorWay): ReturnType<typeof doorAt> => {
        for (let i = 1; i < way.length; i++) {
            const [ax, az, al] = way[i - 1]!, [bx, bz, bl] = way[i]!, a: XZ = [ax, az], b: XZ = [bx, bz], l = dist(a, b), on = (u: number): DoorWay => [...way.slice(0, i), [ax + (bx - ax) * u, az + (bz - az) * u, al + (bl - al) * u]];
            if (!clear(a, b, true, id, 0.2)) return null;
            const stop = hedged(a, b);
            let first = Infinity;
            for (const s of segs.near(a, b, 0)) { const m = segMeet(a, b, s.a, s.b); if (m) first = Math.min(first, dist(a, m) / l); }
            // (a hair's breadth short of it)
            if (first < Infinity) { const to = on(Math.max(0, first - 0.02 / l)), p = to[to.length - 1]!, got = hedged(a, [p[0], p[1]]) ? null : doorAt([p[0], p[1]], id, to); if (got) return got; }
            if (stop) return null;
            if (i === way.length - 1) for (let k = 0; k <= Math.min(3, l); k += 0.5) { const to = on(1 - k / l), p = to[to.length - 1]!, got = doorAt([p[0], p[1]], id, to); if (got) return got; }
        }
        return way.length > 1 ? null : doorAt([way[0]![0], way[0]![1]], id, way);
    };
    const done = new Set<string>();
    for (const t of tiles) {
        for (const b of t.buildings) {
            if (done.has(b.id)) continue;
            done.add(b.id);
            const floor = b.area * Math.max(1, b.levels);
            const kinds: [PlaceKind, number][] = [];
            const plain = b.kind === 'yes' && !b.name;
            if (HOMES.has(b.kind) || (plain && b.area > 70 && b.area < 500 && inside(builtUp, b.footprint[0])) || (plain && opts.anyHouse && isHouse(b as never))) kinds.push(['home', b.kind === 'apartments' || b.kind === 'residential' ? Math.max(2, Math.round(floor / 60)) : 2]);
            const work = WORK[b.kind] ?? (b.name && b.kind === 'yes' ? 0.6 : 0);
            if (work > 0) kinds.push(['work', Math.max(1, Math.min(120, Math.round((floor * work) / 40)))]);
            if (!kinds.length) continue;
            const seen = kinds[0]![0] === 'home' ? (t.doors?.ways.get(b.id) ?? []).flatMap((w) => toLine(b.id, w) ?? []) : [], at = seen.length ? seen : [wallDoor(b)];
            // (a house of several doors: some of its people to each)
            at.forEach((d, i) => {
                const v = d?.join() ?? -1;
                if (v >= 0) for (const [k, w] of kinds) if (k === 'home' || !i) places.push({ id: b.id, k, v, w: k === 'home' ? Math.max(1, Math.round(w / at.length)) : w, ...(b.name ? { n: b.name } : {}) });
            });
        }
    }
    // the town's shops, cafés, schools and so on, by their own doors
    const buildings = new Map(tiles.flatMap((t) => t.buildings.map((b) => [b.id, b] as const)));
    for (const p of town_) {
        const what = VISITS[p.kind];
        if (!what || p.level || p.hours === 'off') continue;
        const b = p.b ? buildings.get(p.b) : undefined;
        // at its own door; where there is no way to that, at another wall of its building
        const at = p.door ? doorAt([p.door.x + p.door.nx * 0.45, p.door.z + p.door.nz * 0.45], p.b ?? '') : null;
        const v = (at ?? (b ? wallDoor(b) : doorAt([p.x, p.z], '')))?.join() ?? -1;
        if (v >= 0) places.push({ id: p.id, k: what[0], v, w: what[1], n: p.name, hours: p.hours });
    }
    // the benches that face a way (seats/benches.ts): reached from where one stands up in front of them
    const benches = new Set<string>();
    for (const t of tiles) {
        for (const p of t.props) {
            if (p.kind !== 'bench' || p.a === undefined || benches.has(p.id)) continue;
            benches.add(p.id);
            const at = doorAt([p.p[0] + Math.sin(p.a) * BENCH_FRONT, p.p[1] + Math.cos(p.a) * BENCH_FRONT], '');
            if (at) places.push({ id: p.id, k: 'bench', v: at.join(), w: 1, s: [Math.round(p.p[0] * 100) / 100, Math.round(p.p[1] * 100) / 100, Math.round(p.a * 1000) / 1000] });
        }
    }
    // lines are cut where doors join them
    const out: E[] = [...doors];
    for (const e of keep) {
        const c = cut.get(e);
        if (!c?.length) { out.push(e); continue; }
        c.sort((a, b) => a.t - b.t);
        let a = e.a;
        for (const s of c) { out.push({ ...e, a, b: s.v, extra: 0 }); a = s.v; }
        out.push({ ...e, a });
    }

    straighten(out, verts);

    // --- numbered afresh, in cm
    const id = new Int32Array(verts.length).fill(-1);
    const net: NetJson = { v: [], lift: [], y: [], e: [], kinds: [], places: [] };
    let px = 0, pz = 0, pa = 0;
    const kinds = new Map<string, number>();
    const num = (i: number) => {
        if (id[i] < 0) {
            id[i] = net.lift.length;
            const x = Math.round(verts[i].p[0] * 100), z = Math.round(verts[i].p[1] * 100);
            net.v.push(x - px, z - pz);
            px = x; pz = z;
            net.lift.push(Math.round(verts[i].lift));
            if (verts[i].y !== null) net.y.push([id[i], Math.round(verts[i].y! * 100)]);
        }
        return id[i];
    };
    for (const e of out) {
        const a = num(e.a), b = num(e.b), key = `${Math.round(e.k * 100)},${Math.round(e.extra * 100)},${(e.x ? 1 : 0) + (e.door ? 8 : 0)}`;
        let k = kinds.get(key);
        if (k === undefined) { kinds.set(key, k = kinds.size); net.kinds.push(key.split(',').map(Number) as [number, number, number]); }
        net.e.push(a - pa, b - a, k);
        pa = a;
    }
    // a home is only its door
    for (const p of places) if ((p.k === 'shop' || p.k === 'food') && dist(verts[p.v].p, CENTRE) < 400) p.w *= 2;
    for (const p of places) net.places.push({ ...p, id: p.k === 'home' ? '' : p.id, v: num(p.v) });
    return net;
}

/** Takes out the points where a line only goes straight on (within 0.12 m). Edits `edges`. */
function straighten(edges: E[], verts: V[]) {
    const at = new Map<number, E[]>();
    const add = (v: number, e: E) => { const l = at.get(v); if (l) l.push(e); else at.set(v, [e]); };
    for (const e of edges) { add(e.a, e); add(e.b, e); }
    const gone = new Set<E>();
    for (const [v, l] of at) {
        if (l.length !== 2) continue;
        const [p, q] = l;
        if (p.x || q.x || p.door || q.door || p.k !== q.k || verts[v].y !== null) continue;
        const a = p.a === v ? p.b : p.a, b = q.a === v ? q.b : q.a;
        if (a === b || a === v || b === v) continue;
        const A = verts[a], B = verts[b];
        const pr = nearestOnSeg(...verts[v].p, A.p, B.p);
        // the terrain under a long stretch is looked up as it is walked; only the surface changes matter
        if (pr.d > 0.12 || pr.t <= 0 || pr.t >= 1 || dist(A.p, B.p) > 60 || A.lift !== verts[v].lift || B.lift !== A.lift || A.y !== null || B.y !== null) continue;
        p.a = a; p.b = b; p.extra += q.extra;
        gone.add(q);
        const m = at.get(b)!;
        m[m.indexOf(q)] = p;
    }
    const kept = edges.filter((e) => !gone.has(e));
    edges.length = 0;
    for (const e of kept) edges.push(e);
}

/** The edges of the largest connected part. */
function largest(edges: E[], n: number): E[] {
    const root = new Int32Array(n).map((_, i) => i);
    const find = (i: number): number => { while (root[i] !== i) { root[i] = root[root[i]]; i = root[i]; } return i; };
    for (const e of edges) root[find(e.a)] = find(e.b);
    const size = new Map<number, number>();
    for (const e of edges) { const r = find(e.a); size.set(r, (size.get(r) ?? 0) + 1); }
    let best = -1, most = 0;
    for (const [r, s] of size) if (s > most) { best = r; most = s; }
    return edges.filter((e) => find(e.a) === best);
}

/** The ways out of a town's homes, by its tiles; laid out once (some 10 s for Älmhult's). */
const doorsKept = new Map<string, DoorWays[]>();
function doorsOf(root: string, key: string, ids: string[]): DoorWays[] {
    const k = `${root} ${key}`, kept = doorsKept.get(k);
    if (kept) return kept;
    const loaded = new Map(ids.map((id) => [id, loadedTile(root, id)!])), parts = seenParts(loaded), out = ids.map((id) => doorWays(loaded.get(id)!, parts.get(id)));
    doorsKept.set(k, out);
    return out;
}

/** The whole town's generated data, read from a checkout: Älmhult's, or with `key` a town of the
 *  region's (town/areas/<key>/: its roads, places and tiles), and how to build its network. Without `doors` nobody
 *  needs to know where its homes' own doors are, and it is read much sooner. */
export function readTown(root: string, key = '', doors = true): { roads: Roads; tiles: NetTile[]; places: TownPlace[]; opts: WalkOptions } {
    const roads = JSON.parse(readFileSync(join(root, key ? `town/areas/${key}/roads.gen.json` : 'town/roads.gen.json'), 'utf8')) as Roads;
    const tiles: NetTile[] = [];
    for (const id of key ? townTileIds(root, key) : almhultTileIds(root)) {
        const f = join(root, 'town/tiles', id, 'tile.gen.json');
        if (!existsSync(f)) continue;
        const streets = join(root, 'town/tiles', id, 'streets.gen.json');
        const t = { ...JSON.parse(readFileSync(f, 'utf8')), ...(existsSync(streets) ? (({ signs, things }) => ({ signs, things }))(JSON.parse(readFileSync(streets, 'utf8'))) : {}) } as NetTile;
        // (with the garages the map lacks: nobody walks through one)
        t.buildings = gardenBuildings(t.buildings as unknown as GenBuilding[], seenOf(root, t as unknown as GenTile).looks, (t as unknown as GenTile).terrain[0]!).list as unknown as NetTile['buildings'];
        // with the benches it puts up itself, as the client has them
        tiles.push(withBenches(withPathLamps(pavementsOf(key, t, DRIVE)), [...tileBenches(root, id) ?? [], ...playBenches(id)]));
    }
    if (doors) for (const [i, d] of doorsOf(root, key, tiles.map((t) => t.id)).entries()) tiles[i]!.doors = d;
    const places = (JSON.parse(readFileSync(join(root, key ? `town/areas/${key}/places.gen.json` : 'town/places.gen.json'), 'utf8')) as { places: TownPlace[] }).places;
    return { roads: { ...roads, edges: pavementsOn(key, roads.edges, DRIVE) }, tiles, places, opts: key ? { anyHouse: true } : {} };
}

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) {
    const key = process.argv[2] ?? '';  // node tools/scripts/walknet.ts [dio]
    const t0 = Date.now(), { roads, tiles, places, opts } = readTown(resolve(import.meta.dirname, '..', '..'), key);
    const net = buildWalkNet(roads, tiles, places, opts), kinds: Record<string, number> = {}, ride = buildRideNet(roads, tiles);
    for (const p of net.places) kinds[p.k] = (kinds[p.k] ?? 0) + 1;
    console.log(`cycling: ${ride.lift.length} vertices, ${ride.e.length / 3} edges, ${JSON.stringify(ride).length} bytes`);
    console.log(`${net.lift.length} vertices, ${net.e.length / 3} edges, ${JSON.stringify(net).length} bytes, ${Date.now() - t0} ms`, kinds);
}
