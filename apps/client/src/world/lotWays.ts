// A way in to the car parks the map has shut in. OpenStreetMap often draws a car park and its street without the few metres between them: on the
// ground it then lies on a lawn with a kerb all round. The shortest way that is clear leads from it to the asphalt of a street or a service
// road, as a small piece of car park of its own (an area `way:<lot>`), so whatever goes by a tile's areas keeps clear of it: the gardens, the
// bins, the works' yards. The tile's own data, its roads and the server's road graph have the map's. Pure.
import { isVilla, type GenTile, type XZ } from '@elmhood/town-kit';
import { inRing } from '../../../../packages/protocol/src/ring.ts';
import { lineDist, nearestOnSeg, outsideDist, segSegDist, segsCross } from '../../../../packages/protocol/src/segment.ts';
import { sampleGrid } from '../../../../packages/protocol/src/pastEdge.ts';

/** What of a tile's streets (streets.gen.json) it goes by: the asphalt that joins a car park to its street already, its bays, what stands there. */
export type LotStreets = { aprons?: readonly { ring: XZ[] }[]; bays?: readonly { w: number; l: number; at: readonly (readonly [number, number, number])[] }[]; things?: readonly { p: XZ }[]; signs?: readonly { p: XZ }[] };

/** Two pieces of asphalt this near are one (m). */
const JOINED = 0.35;
/** A way in is at most so long, as wide as this, and at least so wide where the car park's side is short (m). */
const MOST = 12, WIDE = 5, LEAST = 3;
/** It keeps so far from a home and from any other house, a trunk or a post, a railway's middle (m), and is no steeper than this. */
const HOME = 3, HOUSE = 0.6, POST = 0.4, TRACK = 5, STEEP = 0.12;
/** A car park no deeper than this (m) is one row of cars that drive straight out: it is open along the whole row, if that isn't longer than this. In a
 *  deeper one the way goes through a gap in the row. */
const ROW = 8, LONG = 45;
/** A way through a row costs as much as one so much longer (m). */
const THROUGH = 5;
/** The streets a car park would have its way in from, a small one before a bigger. */
const FROM: Record<string, number> = { service: 1, residential: 1, living_street: 1, unclassified: 1.2, tertiary: 1.5 };
/** No way goes over these. */
const SHUT = /^(water|pitch|cemetery|platform|sand|railway|playground)$/;

type Box = readonly [x0: number, z0: number, x1: number, z1: number];
const boxOf = (pts: readonly XZ[]): Box => pts.reduce<Box>(([a, b, c, d], [x, z]) => [Math.min(a, x), Math.min(b, z), Math.max(c, x), Math.max(d, z)], [Infinity, Infinity, -Infinity, -Infinity]);
const near = (p: Box, q: Box, r: number) => p[0] - r < q[2] && q[0] - r < p[2] && p[1] - r < q[3] && q[1] - r < p[3];

/** How far a ring is from another, or from a line (`open`); 0 where one lies in the other. */
export function apart(a: readonly XZ[], b: readonly XZ[], open = false): number {
    if (inRing(a, ...b[0]!) || !open && inRing(b, ...a[0]!)) return 0;
    let d = Infinity;
    for (let i = 0; i < a.length; i++) for (let j = open ? 1 : 0; j < b.length; j++) d = Math.min(d, segSegDist(a[i]!, a[(i + 1) % a.length]!, b[(j || b.length) - 1]!, b[j]!));
    return d;
}

/** The car parks of a tile that no asphalt leads to, each a group of those that lie against each other. One the tile's edge cuts isn't among them: its way in may lie in the next tile. `drives`: the kinds cars drive on. */
export function shutLots(t: GenTile, drives: ReadonlySet<string>, streets: LotStreets = {}): GenTile['areas'][] {
    const { minX, maxX, minZ, maxZ } = t.bounds, lots = t.areas.filter((a) => a.kind === 'parking' || a.kind === 'bus_station');
    if (!lots.length) return [];
    const all = [...lots, ...(streets.aprons ?? []).map((a) => ({ ...a, id: '', kind: 'apron' }) as GenTile['areas'][0])].map((a) => ({ a, box: boxOf(a.ring) })), group = all.map((_, i) => i);
    const roads = t.roads.filter((r) => drives.has(r.kind) && !r.tunnel && r.pts.length > 1).map((r) => ({ r, box: boxOf(r.pts) }));
    all.forEach((p, i) => { for (let j = 0; j < i; j++) if (group[i] !== group[j] && near(p.box, all[j]!.box, JOINED) && apart(p.a.ring, all[j]!.a.ring) < JOINED) { const from = group[i]!, to = group[j]!; group.forEach((g, k) => { if (g === from) group[k] = to; }); } });
    const open = new Set(all.flatMap(({ a, box }, i) => a.ring.some(([x, z]) => Math.min(x - minX, maxX - x, z - minZ, maxZ - z) < 0.5)
        || roads.some(({ r, box: b }) => near(box, b, r.width / 2 + JOINED) && apart(a.ring, r.pts, true) < r.width / 2 + JOINED) ? [group[i]!] : []));
    return [...new Set(group)].filter((g) => !open.has(g)).map((g) => all.filter((p, i) => group[i] === g && p.a.kind === 'parking').map((p) => p.a)).filter((l) => l.length);
}

/** A tile with a way in to each car park that is shut in and has a clear one. */
export function lotWays(t: GenTile, drives: ReadonlySet<string>, streets: LotStreets = {}): GenTile {
    const ways = shutLots(t, drives, streets).flatMap((lots) => wayTo(t, lots, drives, streets) ?? []);
    return ways.length ? { ...t, areas: [...t.areas, ...ways] } : t;
}

/** A strip `w` wide, from `e0` to `e1` metres from p along (dx, dz). */
const strip = (p: XZ, dx: number, dz: number, e0: number, e1: number, w: number): XZ[] => ([[e0, -w / 2], [e1, -w / 2], [e1, w / 2], [e0, w / 2]] as const).map(([e, s]) => [p[0] + dx * e - dz * s, p[1] + dz * e + dx * s]);

/** A tile's streets without the bays its ways in go through (`t`: as loaded): nobody parks in the gap. */
export function gapsInBays<S extends { bays: { at: [number, number, number][]; no?: number[] }[] }>(streets: S, t: GenTile): S {
    const ways = t.areas.filter((a) => a.id.startsWith('way:')).map((a) => a.ring), gone = ([x, z]: readonly [number, number, number]) => ways.some((r) => inRing(r, x, z));
    if (!streets.bays.some((b) => b.at.some(gone))) return streets;
    return { ...streets, bays: streets.bays.map((b) => {
        const keep = b.at.flatMap((p, i) => (gone(p) ? [] : [i]));
        return keep.length === b.at.length ? b : { ...b, at: keep.map((i) => b.at[i]!), ...(b.no && { no: b.no.flatMap((i) => { const k = keep.indexOf(i); return k < 0 ? [] : [k]; }) }) };
    }).filter((b) => b.at.length) };
}

/** The best way in to one of `lots` (car parks, or a works' yard: worksLand.ts). */
export function wayTo(t: GenTile, lots: GenTile['areas'], drives: ReadonlySet<string>, streets: LotStreets): GenTile['areas'][0] | null {
    const all = boxOf(lots.flatMap((a) => a.ring)), by = <T>(l: readonly T[], pts: (it: T) => readonly XZ[]) => l.filter((it) => near(all, boxOf(pts(it)), MOST + 8)), at = <T extends { p: XZ }>(l: readonly T[] = []) => l.map((o) => o.p);
    const roads = by(t.roads.filter((r) => r.pts.length > 1), (r) => r.pts), from = roads.filter((r) => drives.has(r.kind) && FROM[r.kind] && !r.tunnel && !r.bridge && !(r as { h?: number[] }).h);
    const houses = by(t.buildings, (b) => b.footprint), shut = by(t.areas.filter((a) => SHUT.test(a.kind)), (a) => a.ring), rails = by(t.rails, (r) => r.pts), fences = by(t.barriers ?? [], (b) => b.pts), rough = roads.filter((r) => r.kind === 'steps' || (r as { h?: number[] }).h);
    const posts = by([...t.trees.map(([x, z]): XZ => [x, z]), ...at(t.props.filter((p) => p.kind !== 'crossing')), ...at(streets.things), ...at(streets.signs)], (p) => [p]), bays = (streets.bays ?? []).flatMap((b) => b.at.map(([x, z, a]) => ({ x, z, c: Math.cos(a), s: Math.sin(a), w: b.w / 2, l: b.l / 2 })));
    /** The bay a point lies in. */
    const inBay = ([x, z]: XZ) => bays.find((b) => { const dx = x - b.x, dz = z - b.z; return Math.abs(dx * b.c - dz * b.s) < b.w && Math.abs(dx * b.s + dz * b.c) < b.l; });
    const ground = (p: XZ) => sampleGrid(t.terrain[0]!, ...p);
    /** Is the strip from p on to `far` m along (dx, dz) clear, `w` wide? */
    const clear = (p: XZ, dx: number, dz: number, far: number, w: number) => {
        if (posts.some(([x, z]) => { const u = (x - p[0]) * dx + (z - p[1]) * dz; return u > -POST && u < far + POST && Math.abs((x - p[0]) * dz - (z - p[1]) * dx) < w / 2 + POST; })) return false;
        // (what goes right across it: quicker to ask)
        const end: XZ = [p[0] + dx * far, p[1] + dz * far], cross = (l: readonly XZ[], ring: boolean) => l.some((c, i) => (ring || i > 0) && segsCross(p, end, l[(i || l.length) - 1]!, c));
        if (fences.some((b) => cross(b.pts, false)) || houses.some((b) => cross(b.footprint, true))) return false;
        for (let u = 0; u <= far + 0.01; u += Math.min(0.5, far / 4 + 0.01)) for (const k of [-0.5, -0.25, 0, 0.25, 0.5]) {
            const q: XZ = [p[0] + dx * u - dz * w * k, p[1] + dz * u + dx * w * k];
            if (houses.some((b) => outsideDist(b.footprint, ...q) < (isVilla(b) ? HOME : HOUSE)) || shut.some((a) => inRing(a.ring, ...q)) || rails.some((r) => lineDist(r.pts, ...q) < TRACK) || fences.some((b) => lineDist(b.pts, ...q) < POST) || rough.some((r) => lineDist(r.pts, ...q) < r.width / 2)) return false;
        }
        return Math.abs(ground(end) - ground(p)) / Math.max(2, far) < STEEP;
    };
    // every straight way from its sides to a street, the cheapest first: the first that is clear is the one
    type Try = { cost: number; lot: GenTile['areas'][0]; p: XZ; dx: number; dz: number; far: number; w: number; out: number; r: GenTile['roads'][0]; a: XZ; b: XZ; bay: ReturnType<typeof inBay> };
    const tries: Try[] = [];
    for (const lot of lots) for (let i = 0; i < lot.ring.length; i++) {
        const a = lot.ring[i]!, b = lot.ring[(i + 1) % lot.ring.length]!, L = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (L < 2) continue;
        const w = Math.max(LEAST, Math.min(WIDE, L - 0.4)), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, side = inRing(lot.ring, (a[0] + b[0]) / 2 - uz * 0.05, (a[1] + b[1]) / 2 + ux * 0.05) ? -1 : 1, n = Math.max(1, Math.floor(L - w) + 1);
        for (let k = 0; k < n; k++) {
            const u = n === 1 ? L / 2 : w / 2 + ((L - w) * k) / (n - 1), p: XZ = [a[0] + ux * u, a[1] + uz * u];
            for (const r of from) for (let j = 1; j < r.pts.length; j++) {
                const { q, d } = nearestOnSeg(...p, r.pts[j - 1]!, r.pts[j]!), far = d - r.width / 2;
                if (far < 0 || far > MOST) continue;
                const dx = (q[0] - p[0]) / d, dz = (q[1] - p[1]) / d, out = (-uz * side) * dx + ux * side * dz;
                if (out < 0.5) continue;
                const bay = [-0.35, 0, 0.35].map((s) => inBay([p[0] - dx * 1.2 - dz * w * s, p[1] - dz * 1.2 + dx * w * s])).find((o) => o);
                tries.push({ cost: far * FROM[r.kind]! + (1 - out) * 6 + (bay ? THROUGH : 0), lot, p, dx, dz, far, w, out, r, a, b, bay });
            }
        }
    }
    tries.sort((p, q) => p.cost - q.cost);
    let best: { lot: GenTile['areas'][0]; ring: XZ[] } | null = null;
    for (const { lot, p, dx, dz, far, w, out, r, a, b, bay } of tries) {
        let deep = 1.2;
        if (bay) {
            while (deep < ROW && inRing(lot.ring, p[0] - dx * deep, p[1] - dz * deep)) deep += 0.2;
            // a row that faces the street, all of it: as far out as its farther end is from the street, which may run a little askew
            const L = Math.hypot(b[0] - a[0], b[1] - a[1]), m: XZ = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], row = deep < ROW && Math.abs(bay.s * dx + bay.c * dz) > 0.9, all = Math.max(...[a, m, b].map((e) => lineDist(r.pts, ...e))) - r.width / 2;
            if (row && out > 0.97 && L > w + 0.5 && L < LONG && all < MOST && clear(m, dx, dz, all, L - 0.4)) { best = { lot, ring: strip(m, dx, dz, -1.2, all + 0.3, L - 0.4) }; break; }
            deep = row ? 1.2 : 2 * bay.l + 0.5;
        }
        if (clear(p, dx, dz, far, w)) { best = { lot, ring: strip(p, dx, dz, -deep, far + 0.3, w) }; break; }
    }
    if (!best) return null;
    const { surface, kerb } = best.lot as { surface?: string; kerb?: boolean };
    return { id: `way:${best.lot.id}`, kind: 'parking', ring: best.ring, ...(surface && { surface }), ...(kerb !== undefined && { kerb }) } as GenTile['areas'][0];
}
