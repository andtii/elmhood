// The land round the works nobody has made by hand. Many stand straight on a lawn or a field: such a one gets a yard of asphalt with a way in
// from the street, sometimes with a fence round it or a hedge to the street; and any with room for it gets bays for those who work there,
// lorry places before its docks and a lamp or two. All of it a guess from the building's id. A large one lies over its tile's edge, so it is worked
// out for the whole town as the client is built (tools/scripts/worksLands.ts), and each tile gets its part into its own data as it is loaded (areas,
// barriers, props, bays): whatever goes by those draws it, parks in it and keeps off it. Pure, tested on the whole town.
import { FacadeStyle, chance, facadeStyle, isVilla, type GenBuilding, type GenTile, type WayOut, type XZ } from '@elmhood/town-kit';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { lineDist, outsideDist } from '../../../../packages/protocol/src/segment.ts';
import { sampleGrid } from '../../../../packages/protocol/src/pastEdge.ts';
import { apart, wayTo, type LotStreets } from './lotWays.ts';
import { siteOf, type Site } from './site.ts';
import type { OnPlatform } from './platformThings.ts';
import { before } from './waysOut.ts';
import { hasRoom } from './yardSpot.ts';

/** A works so large (m²) has a yard. */
const WORKS = 250;
/** How far a yard goes out from a wall with gates, and from another (m); less than so far at every side is no yard, and on so much one drives. */
const FRONT = 17, SIDE = 6, LEAST = 3, ROOM = 5;
/** It keeps so far from a home, a railway's middle, a trunk or a post (m), and its ground is no more than so much higher or lower than the building's. */
const HOME = 12, TRACK = 7, POST = 1.4, LEVEL = 1.2;
const YARD = /^industrial$/, KEPT = /^(grass|forest|wood|parking|paved|bus_station|water|scrub|verge|meadow|pitch)$/, OURS = /^(industrial|commercial)$/;
/** A bay: how wide and long, how far from the wall, and how many there are at most. A lorry's place before a dock: how wide and long. */
const BAY = { w: 2.6, l: 5, off: 0.9, most: 12, least: 3 }, DOCK = { w: 3.9, l: 13.5 };

type Area = GenTile['areas'][0];
type Frame = { cx: number; cz: number; c: number; s: number };
const at = ({ cx, cz, c, s }: Frame, u: number, v: number): XZ => [cx + u * c - v * s, cz + u * s + v * c];

/** What of it lies in one tile: it goes into the tile's own data as it is loaded (asLoaded.ts). */
export type Land = { areas: GenTile['areas']; barriers: NonNullable<GenTile['barriers']>; props: GenTile['props']; bays: NonNullable<GenTile['yardBays']>; /** what stands on its railway platforms (platformThings.ts) */ on?: OnPlatform };
/** A works with what lies round it. */
export type Works = {
    b: GenBuilding;
    /** its tile with those round it, as one */ t: GenTile; streets: LotStreets;
    /** its gates and doors, as its tile draws them */ out: readonly WayOut[];
    /** may anything of ours lie there: on a tile, and one with nothing put there by hand */ ours: (x: number, z: number) => boolean;
};

/** Is `b` such a works? */
export const isWorks = (b: GenBuilding) => b.area >= WORKS && facadeStyle(b) === FacadeStyle.Industrial;

/** The land of all of them, whole: tools/scripts/worksLands.ts cuts it at the tiles' edges. `drives`: the kinds of road cars drive on. */
export function worksLand(all: readonly Works[], drives: ReadonlySet<string>): Land {
    const areas: Land['areas'] = [], barriers: Land['barriers'] = [], props: Land['props'] = [], bays: Land['bays'] = [], laid = new Map<string, XZ[]>(), works = [...all].sort((p, q) => q.b.area - p.b.area || (p.b.id < q.b.id ? -1 : 1));
    for (const w of works) {
        const { b, t } = w, bare = siteOf(t);
        if (bare.onArea(b.obb.cx, b.obb.cz, YARD)) continue;
        const found = yardOf(w, bare, [...laid.values()]);
        if (!found) continue;
        const { ring, wide } = found, yard = { id: `yard:${b.id}`, kind: 'industrial', ring } as Area, near = (l: readonly XZ[]) => t.roads.some((r) => drives.has(r.kind) && !r.tunnel && r.pts.length > 1 && apart(l, r.pts, true) < r.width / 2 + 0.6);
        // (from the street to where there is room to turn, or else to any side of it)
        const way = wide.some(near) ? null : wayTo(t, wide.map((l) => ({ ...yard, ring: l })), drives, w.streets);
        if (!way && !near(ring) || way?.ring.some(([x, z]) => !w.ours(x, z))) continue;   // (no lorry gets there)
        laid.set(b.id, ring);
        areas.push(yard, ...(way ? [{ ...way, kerb: false } as Area] : []));
        edge(w, bare, ring, way?.ring, barriers);
    }
    const taken: { x: number; z: number; r: number }[] = [];
    /** What a row of bays is painted on: a strip of new asphalt, flush with the yard. */
    const asphalt = (id: string, row: readonly { x: number; z: number }[], { nx, nz }: { nx: number; nz: number }, { w, l }: { w: number; l: number }) => {
        const p = row[0]!, q = row[row.length - 1]!, L = Math.hypot(q.x - p.x, q.z - p.z), ux = L ? (q.x - p.x) / L : -nz, uz = L ? (q.z - p.z) / L : nx, hw = w / 2 + 0.3, hl = l / 2 + 0.3;
        areas.push({ id: `${id}:${areas.length}`, kind: 'parking', surface: 'asphalt', kerb: false, ring: ([[p, -hw, -hl], [q, hw, -hl], [q, hw, hl], [p, -hw, hl]] as const).map(([o, u, v]): XZ => [o.x + ux * u + nx * v, o.z + uz * u + nz * v]) } as Area);
    };
    for (const { b, t, streets, out, ours } of works) {
        const near = siteOf({ ...t, areas: [...t.areas, ...areas], barriers: [...(t.barriers ?? []), ...barriers] }).near(b.obb.cx, b.obb.cz, Math.hypot(b.obb.len, b.obb.wid) / 2 + 30);
        const land = (x: number, z: number) => ours(x, z) && near.onArea(x, z, OURS) && !near.onArea(x, z, KEPT) && !(streets.bays ?? []).some((r) => r.at.some((p) => Math.hypot(p[0] - x, p[1] - z) < 3.5));
        const room = (x: number, z: number, angle: number, half: XZ) => hasRoom(t, near, { x, z, angle, half }, { land, ways: 0.5, barriers: 0.4, points: 0.5, taken });
        const docks = out.filter((g) => g.dock).map((g) => ({ g, x: g.x + g.nx * (DOCK.l / 2 + 0.7), z: g.z + g.nz * (DOCK.l / 2 + 0.7) })).filter(({ g, x, z }) => room(x, z, Math.atan2(g.nz, g.nx), [DOCK.l / 2, DOCK.w / 2]));
        if (docks.length) for (const l of inRows(docks, ({ g }) => g)) asphalt(`dock:${b.id}`, l, l[0]!.g, DOCK);
        if (docks.length) bays.push({ id: `dock:${b.id}`, kind: 'perpendicular', w: DOCK.w, l: DOCK.l, use: 'work', no: docks.map((_, i) => i), at: docks.map(({ g, x, z }) => [x, z, Math.atan2(g.nx, g.nz)]) });
        // (nor before a neighbour's gates)
        const ways = works.filter((w) => Math.hypot(w.b.obb.cx - b.obb.cx, w.b.obb.cz - b.obb.cz) < (w.b.obb.len + b.obb.len) / 2 + 40).flatMap((w) => w.out), row = rowOf(b, ways, room);
        if (row.length) { asphalt(`works:${b.id}`, row.map(([x, z]) => ({ x, z })), { nx: Math.sin(row[0]![2]), nz: Math.cos(row[0]![2]) }, BAY); bays.push({ id: `works:${b.id}`, kind: 'perpendicular', w: BAY.w, l: BAY.l, use: 'work', at: row }); taken.push(...row.map(([x, z]) => ({ x, z, r: 2.4 }))); }
        lamps(b, laid.get(b.id), ways, room, [...t.props, ...props], props);
    }
    return { areas, barriers, props, bays };
}

/** A tile with its part of it. */
export const withLand = (t: GenTile, l: Land | undefined): GenTile => (l ? { ...t, areas: [...t.areas, ...l.areas], props: [...t.props, ...l.props], ...(l.barriers.length && { barriers: [...(t.barriers ?? []), ...l.barriers] }), ...(l.bays.length && { yardBays: l.bays }), ...(l.on && { onPlatform: l.on }) } : t);

/** The yard round `b`: its own box, each side of it let out as far as the ground there is free; null where there is hardly any. (In a corner cut out
 *  of its outline there may be a shed, a tree or the end of a street: they stand in the yard, and it lies under the street.) */
function yardOf({ b, t, out, ours }: Works, all: Site, others: readonly XZ[][]): { ring: XZ[]; /** the parts of it on the sides where it goes far out */ wide: XZ[][] } | null {
    const { cx, cz, angle, len, wid } = b.obb, f: Frame = { cx, cz, c: Math.cos(angle), s: Math.sin(angle) }, g = t.terrain[0]!, foot = b.ground ?? b.base;
    const near = all.near(cx, cz, Math.hypot(len, wid) / 2 + FRONT + HOME + 20), homes = near.houses.filter(({ it }) => isVilla(it));
    const free = (u: number, v: number) => {
        const [x, z] = at(f, u, v);
        return ours(x, z) && !near.inHouse(x, z, b.id) && !near.onRoad(x, z, 0.4) && !near.onTrack(x, z, TRACK) && !near.atBarrier(x, z, 0.6) && !near.atPoint(x, z, POST)
            && near.areas.every(({ it }) => it.kind === 'commercial' || !inRing(it.ring, x, z)) && !others.some((r) => inRing(r, x, z)) && Math.abs(sampleGrid(g, x, z) - foot) < LEVEL && homes.every(({ it }) => outsideDist(it.footprint, x, z) > HOME);
    };
    // u0, u1, v0, v1: how far each side has come, one metre at a time and all of them in turn
    const to = [-len / 2, len / 2, -wid / 2, wid / 2], way = ([[-1, 0], [1, 0], [0, -1], [0, 1]] as const).map(([u, v]) => [u * f.c - v * f.s, u * f.s + v * f.c] as const);
    const most = way.map(([nx, nz]) => (out.some((q) => q.deep > 10 && q.nx * nx + q.nz * nz > 0.8) ? FRONT : SIDE)), gone = [0, 0, 0, 0], open = [true, true, true, true];
    while (open.some(Boolean)) for (const k of [0, 1, 2, 3]) {
        if (!open[k]) continue;
        const along = k < 2 ? [to[2]!, to[3]!] : [to[0]!, to[1]!], next = to[k]! + (k % 2 ? 1 : -1), n = Math.max(2, Math.ceil((along[1]! - along[0]!) / 1.5));
        if (gone[k]! >= most[k]! || !Array.from({ length: n + 1 }, (_, i) => along[0]! + ((along[1]! - along[0]!) * i) / n).every((q) => (k < 2 ? free(next, q) : free(q, next)))) { open[k] = false; continue; }
        to[k] = next; gone[k]!++;
    }
    const gates = most.flatMap((m, k) => (m === FRONT ? [gone[k]!] : []));
    if (Math.max(...gone) < LEAST || gates.length && Math.max(...gates) < LEAST) return null;
    const box = (u0: number, u1: number, v0: number, v1: number) => [at(f, u0, v0), at(f, u1, v0), at(f, u1, v1), at(f, u0, v1)], [u0, u1, v0, v1] = to as [number, number, number, number];
    return { ring: box(u0, u1, v0, v1), wide: [box(u0, -len / 2, v0, v1), box(len / 2, u1, v0, v1), box(u0, u1, v0, -wid / 2), box(u0, u1, wid / 2, v1)].filter((_, k) => gone[k]! >= ROOM) };
}

/** Wire netting on steel posts. */
export const NET = { kind: 'fence', type: 'net', material: 'metal', colour: '#7d8386' } as const;
/** From where to where along a stretch from `a0` to `a1` it is `free`, in pieces over 3 m, each with the number of the step it ends at. */
export function freeRuns(a0: number, a1: number, free: (a: number) => boolean, step = 0.5): [from: number, to: number, end: number][] {
    const out: [number, number, number][] = [], n = Math.floor((a1 - a0) / step);
    let from: number | null = null;
    for (let j = 0; j <= n + 1; j++) {
        const a = a0 + j * step;
        if (j <= n && free(a)) { from ??= a; continue; }
        if (from !== null && a - step - from > 3) out.push([from, a - step, j]);
        from = null;
    }
    return out;
}

/** What stands round a yard: wire netting on steel posts, open where one drives in; or a low hedge just outside the side to the street; or nothing. */
function edge({ b, ours }: Works, site: Site, ring: readonly XZ[], way: readonly XZ[] | undefined, barriers: Land['barriers']) {
    const k = chance(b.id, 'yardedge'), fence = k < 0.4;
    if (k > 0.75) return;
    const mid: XZ = [(ring[0]![0] + ring[2]![0]) / 2, (ring[0]![1] + ring[2]![1]) / 2], street = way ? [(way[1]![0] + way[2]![0]) / 2, (way[1]![1] + way[2]![1]) / 2] as XZ : site.street(...mid, 90);
    const sides = ring.map((p, i) => ({ p, q: ring[(i + 1) % ring.length]! })), to = street && [...sides].sort((x, y) => lineDist([x.p, x.q], ...street) - lineDist([y.p, y.q], ...street))[0];
    for (const [i, side] of sides.entries()) {
        if (!fence && side !== to) continue;
        const { p, q } = side, L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, inX = Math.sign((mid[0] - p[0]) * -uz + (mid[1] - p[1]) * ux), o = fence ? 0.35 : -0.9;
        const spot = (a: number): XZ => [p[0] + ux * a - uz * inX * o, p[1] + uz * a + ux * inX * o];
        const free = (a: number) => {
            const [x, z] = spot(a);
            return ours(x, z) && !site.onRoad(x, z, fence ? 1.2 : 1) && !(way && (inRing(way, x, z) || lineDist([...way, way[0]!], x, z) < 1)) && !site.atBarrier(x, z, 0.8) && site.houses.every(({ it }) => Math.hypot(it.obb.cx - x, it.obb.cz - z) > it.obb.len / 2 + it.obb.wid / 2 + 3 || outsideDist(it.footprint, x, z) > 2);
        };
        for (const [from, to, j] of freeRuns(0.35, L - 0.35, free)) barriers.push({ id: `yard:${b.id}:${i}:${j}`, pts: [spot(from), spot(to)], ...(fence ? { ...NET, h: 2 } : { kind: 'hedge', h: 0.9 }) } as Land['barriers'][0]);
    }
}

/** Docks side by side in one wall, a group of each. */
function inRows<T extends { x: number; z: number }>(l: readonly T[], way: (it: T) => { nx: number; nz: number }): T[][] {
    const out: T[][] = [];
    for (const it of l) { const row = out[out.length - 1], last = row?.[row.length - 1]; if (last && Math.hypot(last.x - it.x, last.z - it.z) < DOCK.w + 1.2 && way(last).nx === way(it).nx) row.push(it); else out.push([it]); }
    return out;
}

type Room = (x: number, z: number, angle: number, half: XZ) => boolean;
/** The walls of its outline: the corner each begins at, along it, and out from it. */
function* wallsRound(b: GenBuilding) {
    const ring = b.footprint, side = ring.reduce((s, p, i) => { const q = ring[(i + 1) % ring.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0) > 0 ? 1 : -1;
    for (const [i, p] of ring.entries()) {
        const q = ring[(i + 1) % ring.length]!, L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1, ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L;
        yield { p, L, ux, uz, nx: uz * side, nz: -ux * side };
    }
}

/** The bays by its wall, their cars' noses to it: the longest row there is room for, with the ground behind it free to drive on. */
function rowOf(b: GenBuilding, out: readonly WayOut[], room: Room): [number, number, number][] {
    const most = Math.min(BAY.most, Math.max(BAY.least, Math.round(b.area / 150)));
    let best: [number, number, number][] = [];
    for (const { p, L, ux, uz, nx, nz } of wallsRound(b)) {
        let run: typeof best = [];
        for (let a = 0.8 + BAY.w / 2; a < L - 0.8 - BAY.w / 2 && best.length < most; a += BAY.w) {
            const spot = (o: number): XZ => [p[0] + ux * a + nx * o, p[1] + uz * a + nz * o], [x, z] = spot(BAY.off + BAY.l / 2), [ax, az] = spot(BAY.off + BAY.l + 2.8), way = Math.atan2(nz, nx);
            if (room(x, z, way, [BAY.l / 2, BAY.w / 2]) && room(ax, az, way, [2.4, BAY.w / 2]) && [BAY.off, BAY.off + BAY.l / 2, BAY.off + BAY.l].every((o) => !before(out, ...spot(o), BAY.w / 2))) { run.push([x, z, Math.atan2(-nx, -nz)]); if (run.length > best.length) best = [...run]; } else run = [];
        }
    }
    return best.length < BAY.least ? [] : best;
}

/** Its lamps: in the yard's corners, or some way out from its own; at most one for each 25 m of it. */
function lamps(b: GenBuilding, ring: readonly XZ[] | undefined, out: readonly WayOut[], room: Room, there: GenTile['props'], props: GenTile['props']) {
    const { cx, cz } = b.obb, most = Math.min(4, Math.max(1, Math.round((b.obb.len + b.obb.wid) / 45)));
    const corners = ring ? ring.map((p): XZ => { const d = Math.hypot(p[0] - cx, p[1] - cz); return [p[0] + ((cx - p[0]) / d) * 1.8, p[1] + ((cz - p[1]) / d) * 1.8]; }) : [...wallsRound(b)].filter((w) => w.L > 10).flatMap(({ p, L, ux, uz, nx, nz }): XZ[] => [11, 8].map((o): XZ => [p[0] + ux * L * 0.8 + nx * o, p[1] + uz * L * 0.8 + nz * o]));
    let n = 0;
    for (const [i, [x, z]] of corners.entries()) {
        if (n >= most || there.some((p) => p.kind === 'lamp' && Math.hypot(p.p[0] - x, p.p[1] - z) < 18) || before(out, x, z, 0.4) || !room(x, z, 0, [0.3, 0.3])) continue;
        props.push({ id: `yard:${b.id}:${i}`, kind: 'lamp', p: [x, z], a: Math.atan2(cx - x, cz - z), h: 7 });
        there.push(props[props.length - 1]!);
        n++;
    }
}

/** A tile's streets with the bays of its works' yards among their own. */
export const withYardBays = <S extends { bays: unknown[]; things?: unknown[]; signs?: unknown[] }>(streets: S, t: GenTile): S => (t.yardBays || t.onPlatform ? { ...streets, ...(t.yardBays && { bays: [...streets.bays, ...t.yardBays] }), ...(t.onPlatform && { things: [...(streets.things ?? []), ...t.onPlatform.things], signs: [...(streets.signs ?? []), ...t.onPlatform.signs] }) } : streets);
