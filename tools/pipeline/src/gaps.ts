// The small pieces of ground left over in a town's middle, shut in between a street, a car park, paving and the
// walls of shops and flats. No map says what such a piece is, so it was drawn as the land round it: a wedge of
// lawn between the paving and the cars. Here it becomes the paving of a paved street it lies beside (so the car park
// behind it keeps its kerb), else what lies along most of its edge.
//
// Outside the middle only the scraps are paved (`slivers`): a few m2 of grass in the middle of one surface.
//
// Kept narrow on purpose. A piece stays as it is when it is large, when it lies outside the middle (where the shops
// stand close), when it touches a mapped lawn, a gravel path, a track, a house that keeps its garden, or a
// building nobody has said what it is, and when a mapped tree, hedge, fence or wall stands in it.
import { TILE_SIZE, STREET, GRAVEL_SURFACES, edgeDist, inCarriageway, lineDist, segDist, streetEdges, type XZ } from '@elmhood/protocol';
import { pointInRing } from './osm.ts';
import { simplify } from './trails.ts';
import type { FrontageStrip } from './frontage.ts';

export const GAP = {
    /** The middle: at least `shops` of them within `near` m. */
    shops: 5, near: 100,
    /** No larger piece than this is a leftover, and none smaller is worth drawing (m2). */
    most: 150, least: 1,
    /** Outside the middle, no larger than this (m2), and this much of its hard edge of one surface: grass between a pavement
     *  and a cycle path is a verge, a larger patch in the paving a green island. */
    scrap: 12, one: 0.9,
    /** ... or this much of it a street laid with stone, which has no verges. */
    stone: 0.35,
    /** An island of ground the asphalt shuts in on works' and shops' land is grass, up to this large (m2): larger is a yard. */
    island: 700,
    /** At least this much of its edge lies along street, car park or paving, not walls. */
    hard: 0.5,
    /** A fence this near a car park's edge all along is the car park's (m). */
    fence: 3,
    /** The squares it is worked out in (m). */
    cell: 0.25,
};

type Area = { outer: XZ[]; holes: XZ[][] };
type Edge = { id: string; drivable: boolean; tunnel?: boolean; bridge?: boolean; kind: string; surface?: string; sidewalk?: string; roundabout?: boolean; width: number; pts: XZ[] };
export type GapInput = {
    edges: Edge[];
    /** `town`: shops, pubs, flats and public buildings, paved up to; the others keep the ground beside them */
    buildings: { footprint: XZ[]; town: boolean }[];
    builtUp: Area[];
    /** mapped lawns, water and the like */
    keep: Area[];
    parking: Area[];
    /** paving there is already (frontage.ts, area-fixes.ts); `road`: the street it belongs to */
    paved: { ring: XZ[]; road?: string; level?: string }[];
    shops: XZ[];
    trees: XZ[];
    /** hedges, walls and railways */
    lines: XZ[][];
    /** fences; a car park's own, round it, doesn't count */
    fences: XZ[][];
    /** what a tile's author has placed on the ground there (gap-fixes.ts): a piece that holds one stays */
    left: XZ[];
};
/** A piece, as frontage paving; `road` '' for asphalt that belongs to no street (a car park's). */
export type Gap = FrontageStrip & { holes: XZ[][]; m2: number; /** beside a mapped lawn */ lawn?: boolean };

/** What a square is: nothing yet, something that keeps its neighbour as it is, a wall, a lawn an island may lie by, or
 *  (from FIRST) a surface. */
const BARE = 0, OPEN = 1, WALL = 2, LAWN = 3, FIRST = 4;
const r2 = (v: number) => Math.round(v * 100) / 100;

export function leftovers(inp: GapInput): Gap[] {
    const out: Gap[] = [];
    for (const group of middles(inp.shops)) out.push(...inMiddle(inp, group));
    return out.map((g, i) => ({ ...g, id: `gap:${i}` }));
}

/** The towns' middles: the shops of each that stand close. */
const middles = (shops: XZ[]) => clusters(shops.filter((p) => among(shops, p)), 2 * GAP.near);

function clusters(pts: XZ[], far: number): XZ[][] {
    const left = new Set(pts), out: XZ[][] = [];
    for (const p of pts) {
        if (!left.delete(p)) continue;
        const group = [p];
        for (const a of group) for (const b of left) if (Math.hypot(a[0] - b[0], a[1] - b[1]) < far) { left.delete(b); group.push(b); }
        out.push(group);
    }
    return out;
}

type Box = [number, number, number, number];
const boxOf = (l: XZ[]): Box => l.reduce<Box>((b, [x, z]) => [Math.min(b[0], x), Math.min(b[1], z), Math.max(b[2], x), Math.max(b[3], z)], [Infinity, Infinity, -Infinity, -Infinity]);
const among = (shops: XZ[], p: XZ) => shops.filter((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < GAP.near).length >= GAP.shops;

function inMiddle(inp: GapInput, shops: XZ[]): Gap[] {
    const M = GAP.near + 30, [x0, z0, x1, z1] = boxOf(shops);
    return within(inp, [x0 - M, z0 - M, x1 + M, z1 + M], GAP.most, (p) => among(shops, p));
}

/** The scraps of ground (GAP.scrap) in the midst of one surface in built-up land, outside the middles `leftovers` sees to.
 *  `tiles`: those being built (all, when left out); a piece may reach in from the next one. */
export function slivers(inp: GapInput, tiles?: readonly { tx: number; ty: number }[]): Gap[] {
    const mid = middles(inp.shops);
    return bySquare(inp, inp.builtUp, tiles, 15, (part, box, own) => within(part, box, GAP.scrap, (p) => own(p) && !mid.some((g) => among(g, p)), GAP.one), 'scrap');
}

/** The islands of ground shut in by asphalt on works' and shops' land (`land`), which the map says nothing of: the middle of a
 *  roundabout or a turning loop, the strip between a car park and a cycle path, the rim between a mapped lawn (`lawns`) and the
 *  street. Grass, as such islands are, not the bare yard round the halls. None by a wall (that is a yard), nor what
 *  `leftovers` and `slivers` pave. */
export function islands(inp: GapInput, land: Area[], lawns: Area[], tiles?: readonly { tx: number; ty: number }[]): Gap[] {
    // a tree on it is no reason to leave it bare
    const mid = middles(inp.shops);
    return bySquare({ ...inp, trees: [] }, land, tiles, 60, (part, box, own) => within(part, box, GAP.island, own, 1, lawns)
        .filter((g) => (g.lawn || g.m2 > (mid.some((m) => among(m, g.ring[0]!)) ? GAP.most : GAP.scrap)) && !rows(part, g)), 'island');
}

/** Between the drives of a car park the map has only the drives of: more than half of its edge along them, and no car park beside it. */
function rows(inp: GapInput, g: Gap): boolean {
    const drives = inp.edges.filter((e) => e.kind === 'service' && !e.roundabout);
    let all = 0, by = 0;
    for (let i = 0; i < g.ring.length; i++) {
        const a = g.ring[i]!, b = g.ring[(i + 1) % g.ring.length]!, n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]));
        for (let k = 0; k < n; k++) {
            const x = a[0] + (b[0] - a[0]) * (k + 0.5) / n, z = a[1] + (b[1] - a[1]) * (k + 0.5) / n;
            if (inp.parking.some((p) => edgeDist(p.outer, x, z) < 1 || pointInRing([x, z], p.outer))) return false;
            all++;
            if (drives.some((e) => lineDist(e.pts, x, z) < e.width / 2 + 0.5)) by++;
        }
    }
    return by > all / 2;
}

/** `find` for a tile's square of ground at a time, with `room` round it for the largest piece; what lies in one square (`own`) is
 *  that one's. */
function bySquare(inp: GapInput, land: Area[], tiles: readonly { tx: number; ty: number }[] | undefined, room: number,
    find: (part: GapInput, box: Box, own: (p: XZ) => boolean) => Gap[], name: string): Gap[] {
    const SIDE = TILE_SIZE, ROOM = room, out: Gap[] = [], squares = new Map<string, XZ>();
    const wanted = tiles && new Set(tiles.flatMap(({ tx, ty }) => [-1, 0, 1].flatMap((a) => [-1, 0, 1].map((b) => `${tx + a} ${-ty - 1 + b}`))));
    for (const a of land) {
        const b = boxOf(a.outer);
        for (let i = Math.floor(b[0] / SIDE); i * SIDE <= b[2]; i++) for (let j = Math.floor(b[1] / SIDE); j * SIDE <= b[3]; j++) if (!wanted || wanted.has(`${i} ${j}`)) squares.set(`${i} ${j}`, [i, j]);
    }
    const boxed = <T>(l: T[], pts: (v: T) => XZ[], more: number) => l.map((v) => { const b = boxOf(pts(v)); return { v, b: [b[0] - more, b[1] - more, b[2] + more, b[3] + more] as Box }; });
    const all = {
        edges: boxed(inp.edges, (e) => e.pts, 12), buildings: boxed(inp.buildings, (b) => b.footprint, 0), keep: boxed(inp.keep, (a) => a.outer, 0), parking: boxed(inp.parking, (a) => a.outer, 0),
        paved: boxed(inp.paved, (p) => p.ring, 0), trees: boxed(inp.trees, (p) => [p], 1), left: boxed(inp.left, (p) => [p], 1), lines: boxed(inp.lines, (l) => l, 1), fences: boxed(inp.fences, (l) => l, 1),
    };
    for (const [i, j] of [...squares.values()].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
        const box: Box = [i * SIDE - ROOM, j * SIDE - ROOM, (i + 1) * SIDE + ROOM, (j + 1) * SIDE + ROOM];
        const here = <T>(l: { v: T; b: Box }[]) => l.filter(({ b }) => b[0] < box[2] && b[2] > box[0] && b[1] < box[3] && b[3] > box[1]).map(({ v }) => v);
        const part: GapInput = { ...inp, edges: here(all.edges), buildings: here(all.buildings), keep: here(all.keep), parking: here(all.parking), paved: here(all.paved), trees: here(all.trees), left: here(all.left), lines: here(all.lines), fences: here(all.fences) };
        const on = (p: XZ) => land.some((a) => pointInRing(p, a.outer) && !a.holes.some((q) => pointInRing(p, q)));
        // named by where it lies, whatever else is built
        const own = (p: XZ) => Math.floor(p[0] / SIDE) === i && Math.floor(p[1] / SIDE) === j && on(p);
        out.push(...find(part, box, own).map((g, k) => ({ ...g, id: `${name}:${i}_${j}:${k}` })));
    }
    return out;
}

/** The pieces of at most `most` m2 in a box whose middle is `ok`, `one` of their hard edge along a single kind of surface;
 *  `lawns`: only those with asphalt round them, and lawn, and no wall. */
function within(inp: GapInput, box: Box, most: number, ok: (p: XZ) => boolean, one = 0, lawns?: Area[]): Gap[] {
    const S = GAP.cell, x0 = Math.floor(box[0]), z0 = Math.floor(box[1]), w = Math.ceil((box[2] - x0) / S), h = Math.ceil((box[3] - z0) / S);
    const at = new Uint16Array(w * h);
    const surfaces: { road: string; level: FrontageStrip['level'] }[] = [];
    const index = new Map<string, number>();
    const surface = (road: string, level: FrontageStrip['level']) => {
        const key = `${level} ${road}`;
        let k = index.get(key);
        if (k === undefined) { index.set(key, (k = FIRST + surfaces.length)); surfaces.push({ road, level }); }
        return k;
    };
    const centre = (i: number, j: number): XZ => [x0 + (i + 0.5) * S, z0 + (j + 0.5) * S];
    const paint = (pts: XZ[], reach: number, kind: number, has: (p: XZ) => boolean, over = true) => {
        const i0 = Math.max(0, Math.floor((Math.min(...pts.map((p) => p[0])) - reach - x0) / S)), i1 = Math.min(w - 1, Math.ceil((Math.max(...pts.map((p) => p[0])) + reach - x0) / S));
        const j0 = Math.max(0, Math.floor((Math.min(...pts.map((p) => p[1])) - reach - z0) / S)), j1 = Math.min(h - 1, Math.ceil((Math.max(...pts.map((p) => p[1])) + reach - z0) / S));
        for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) if ((over || at[j * w + i] === BARE) && has(centre(i, j))) at[j * w + i] = kind;
    };
    // a street by its pieces, an area row by row: town-wide, asking every square about every outline takes minutes
    const along = (pts: XZ[], reach: number, kind: number, has: (p: XZ) => boolean, over = true) => {
        for (let i = 0; i + 1 < pts.length; i++) { const [a, b] = [pts[i]!, pts[i + 1]!]; paint([a, b], reach, kind, (p) => segDist(p[0], p[1], a, b) <= reach + 1e-6 && has(p), over); }
    };
    const fill = (a: Area, kind: number) => {
        const rings = [a.outer, ...a.holes], [bx0, bz0, bx1, bz1] = boxOf(a.outer);
        const j0 = Math.max(0, Math.floor((bz0 - z0) / S)), j1 = Math.min(h - 1, Math.ceil((bz1 - z0) / S)), i0 = Math.max(0, Math.floor((bx0 - x0) / S)), i1 = Math.min(w - 1, Math.ceil((bx1 - x0) / S));
        for (let j = j0; j <= j1; j++) {
            const z = z0 + (j + 0.5) * S, at0: number[] = [];
            for (const q of rings) for (let k = 0, m = q.length - 1; k < q.length; m = k++) { const [ax, az] = q[k]!, [bx, bz] = q[m]!; if (az > z !== bz > z) at0.push(((bx - ax) * (z - az)) / (bz - az) + ax); }
            at0.sort((p, q) => p - q);
            for (let i = i0, k = 0; i <= i1; i++) { const x = x0 + (i + 0.5) * S; while (k < at0.length && at0[k]! <= x) k++; if ((at0.length - k) % 2) at[j * w + i] = kind; }
        }
    };
    const ring = (outer: XZ[]): Area => ({ outer, holes: [] });
    const inArea = (a: Area) => (p: XZ) => pointInRing(p, a.outer) && !a.holes.some((q) => pointInRing(p, q));

    // the lower first: what is painted later lies over it
    for (const a of inp.keep) fill(a, OPEN);
    for (const a of lawns ?? []) fill(a, LAWN);
    const ways = inp.edges.filter((e) => !e.tunnel && e.pts.length > 1);
    const gravel = (e: Edge) => GRAVEL_SURFACES.has(e.surface ?? '') || e.kind === 'track' || e.kind === 'path' && !e.surface;
    const paving = (e: Edge) => ['paving_stones', 'sett', 'concrete', 'paved'].includes(e.surface ?? '') || e.kind === 'pedestrian';
    const stone = new Set(ways.filter((e) => e.drivable && paving(e)).map((e) => e.id));
    const strip = (e: Edge, half: number, kind: number, over = true) => along(e.pts, half, kind, () => true, over);
    for (const e of ways) if (!e.drivable) strip(e, e.width / 2, gravel(e) ? OPEN : paving(e) ? surface(e.id, 'walk') : surface('', 'road'));
    for (const e of ways) {
        if (!e.drivable) continue;
        const mid = e.pts[Math.floor(e.pts.length / 2)]!, built = inp.builtUp.some((a) => inArea(a)(mid) || inArea(a)(e.pts[0]!));
        const { pave } = streetEdges(e, built), half = e.width / 2 + STREET.kerb + STREET.pavement;
        if (pave) {
            const k = surface(e.id, 'pavement');
            along(e.pts, half, k, (p) => lineDist(e.pts, p[0], p[1]) <= half && (pave === 'both' || (sideOf(e.pts, p) > 0) === (pave === 'right')));
        }
    }
    for (const p of inp.paved) fill(ring(p.ring), surface(p.road ?? '', p.level === 'road' || p.level === 'walk' ? p.level : 'pavement'));
    for (const a of inp.parking) fill(a, surface('', 'road'));
    for (const e of ways) if (e.drivable) along(e.pts, e.width / 2, gravel(e) ? OPEN : surface(e.kind === 'service' ? '' : e.id, 'road'), (p) => inCarriageway(e, p[0], p[1]));
    const round = (l: XZ[]) => inp.parking.some((a) => l.every((p) => edgeDist(a.outer, p[0], p[1]) < GAP.fence));
    for (const l of [...inp.lines, ...inp.fences.filter((f) => !round(f))]) along(l, 0.4, OPEN, (p) => lineDist(l, p[0], p[1]) < 0.4, false);
    for (const p of [...inp.trees, ...inp.left]) paint([p], 0.6, OPEN, (q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.6, false);
    for (const b of inp.buildings) fill(ring(b.footprint), b.town ? WALL : OPEN);

    const out: Gap[] = [], seen = new Uint8Array(w * h), mostCells = most / (S * S), queue = new Int32Array(w * h), beside = [1, -1, w, -w], shares = new Map<number, number>();
    for (let start = 0; start < at.length; start++) {
        if (at[start] !== BARE || seen[start]) continue;
        seen[start] = 1;
        queue[0] = start;
        let open = false, lawn = false, walls = 0, hard = 0, n = 1;
        shares.clear();
        for (let q = 0; q < n; q++) {
            const c = queue[q]!;
            const i = c % w;
            if (i === 0 || i === w - 1 || c < w || c >= w * (h - 1)) { open = true; continue; }
            for (let s = 0; s < 4; s++) {
                const o = c + beside[s]!, k = at[o]!;
                if (k === BARE) { if (!seen[o]) { seen[o] = 1; queue[n++] = o; } }
                else if (k === OPEN) open = true;
                else if (k === LAWN) lawn = true;
                else if (k === WALL) walls++;
                else if (n <= mostCells) { hard++; shares.set(k, (shares.get(k) ?? 0) + 1); }
            }
        }
        if (open || n > mostCells || n * S * S < GAP.least || hard < GAP.hard * (hard + walls)) continue;
        const cells = [...queue.subarray(0, n)];
        const [mx, mz] = [0, 1].map((k) => cells.reduce((s, c) => s + centre(c % w, Math.floor(c / w))[k]!, 0) / cells.length) as XZ;
        if (!ok([mx, mz])) continue;
        const next = [...shares].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([k]) => surfaces[k - FIRST]!);
        if (one) {
            const kinds = new Map<string, number>();
            for (const [k, m] of shares) { const s = surfaces[k - FIRST]!, kind = s.level === 'road' ? (stone.has(s.road) ? 'stone' : 'asphalt') : s.level!; kinds.set(kind, (kinds.get(kind) ?? 0) + m); }
            // (a street laid with stone has no verge: a scrap by it is paved, whatever else it lies beside)
            if (Math.max(...kinds.values()) < one * hard && !(!lawns && (kinds.get('stone') ?? 0) > GAP.stone * hard) || (lawns && (walls || !kinds.has('asphalt')))) continue;
        }
        const { road, level } = next.find((s) => s.level === 'road' && stone.has(s.road)) ?? next[0]!;
        // in under its neighbours by a square, so no seam shows; up to a raised pavement it ends at the kerb
        const grown = new Set(cells);
        for (const c of cells) for (const d of [1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w]) {
            const k = at[c + d]!;
            if (k === WALL || k === LAWN || (k >= FIRST && (level === 'pavement' || surfaces[k - FIRST]!.level !== 'pavement'))) grown.add(c + d);
        }
        const rings = outline(grown, w).map((r) => closed(r.map(([i, j]) => [x0 + i * S, z0 + j * S] as XZ))).filter((r) => r.length > 2)
            .sort((a, b) => size(b) - size(a));
        out.push({ id: '', road, level, ring: rings[0]!, holes: rings.slice(1), m2: Math.round(cells.length * S * S), ...(lawn ? { lawn } : {}) });
    }
    return out;
}

/** Which side of a line a point lies on: more than 0 to the right of its direction. */
function sideOf(pts: XZ[], p: XZ): number {
    let best = Infinity, side = 0;
    for (let i = 0; i + 1 < pts.length; i++) {
        const a = pts[i]!, b = pts[i + 1]!, d = lineDist([a, b], p[0], p[1]);
        if (d < best) { best = d; side = (b[0] - a[0]) * (p[1] - a[1]) - (b[1] - a[1]) * (p[0] - a[0]); }
    }
    return side;
}

const size = (r: XZ[]) => Math.abs(r.reduce((s, p, i) => { const q = r[(i + 1) % r.length]!; return s + p[0] * q[1] - q[0] * p[1]; }, 0)) / 2;

/** A ring of square corners with its steps smoothed out: simplified from its two ends farthest apart. */
function closed(ring: XZ[]): XZ[] {
    let far = 0;
    for (let i = 1; i < ring.length; i++) if (Math.hypot(ring[i]![0] - ring[0]![0], ring[i]![1] - ring[0]![1]) > Math.hypot(ring[far]![0] - ring[0]![0], ring[far]![1] - ring[0]![1])) far = i;
    const tol = GAP.cell;
    return [...simplify(ring.slice(0, far + 1), tol), ...simplify([...ring.slice(far), ring[0]!], tol).slice(1, -1)].map(([x, z]) => [r2(x), r2(z)]);
}

/** The outlines of a set of squares (numbered row by row, `w` to a row): corners in squares, the set always on one's right. */
function outline(cells: Set<number>, w: number): XZ[][] {
    const next = new Map<string, XZ[]>(), key = (p: XZ) => `${p[0]} ${p[1]}`;
    const add = (a: XZ, b: XZ) => { const l = next.get(key(a)); if (l) l.push(b); else next.set(key(a), [b]); };
    for (const c of [...cells].sort((a, b) => a - b)) {
        const i = c % w, j = Math.floor(c / w);
        if (!cells.has(c - w)) add([i, j], [i + 1, j]);
        if (!cells.has(c + 1)) add([i + 1, j], [i + 1, j + 1]);
        if (!cells.has(c + w)) add([i + 1, j + 1], [i, j + 1]);
        if (!cells.has(c - 1)) add([i, j + 1], [i, j]);
    }
    const out: XZ[][] = [];
    for (const [k, l] of next) while (l.length) {
        const start = k.split(' ').map(Number) as XZ, ring = [start];
        let p = l.pop()!, from = start;
        while (key(p) !== k) {
            ring.push(p);
            const ways = next.get(key(p))!;
            // where two squares meet at a corner: turn right, so each keeps its own outline
            const turn = (q: XZ) => (p[0] - from[0]) * (q[1] - p[1]) - (p[1] - from[1]) * (q[0] - p[0]);
            ways.sort((a, b) => turn(a) - turn(b));
            from = p;
            p = ways.pop()!;
        }
        out.push(ring);
    }
    return out;
}
