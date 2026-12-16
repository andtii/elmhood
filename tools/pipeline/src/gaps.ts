// The small pieces of ground left over in a town's middle, shut in between a street, a car park, paving and the
// walls of shops and flats. No map says what such a piece is, so it was drawn as the land round it: a wedge of
// lawn between the paving and the cars. Here it becomes the paving of a paved street it lies beside (so the car park
// behind it keeps its kerb), else what lies along most of its edge.
//
// Kept narrow on purpose. A piece stays as it is when it is large, when it lies outside the middle (where the shops
// stand close), when it touches a mapped lawn, a gravel path, a track, a house that keeps its garden, or a
// building nobody has said what it is, and when a mapped tree, hedge, fence or wall stands in it.
import { STREET, GRAVEL_SURFACES, edgeDist, inCarriageway, lineDist, streetEdges, type XZ } from '@elmhood/protocol';
import { pointInRing } from './osm.ts';
import { simplify } from './trails.ts';
import type { FrontageStrip } from './frontage.ts';

export const GAP = {
    /** The middle: at least `shops` of them within `near` m. */
    shops: 5, near: 100,
    /** No larger piece than this is a leftover, and none smaller is worth drawing (m2). */
    most: 150, least: 1,
    /** At least this much of its edge lies along street, car park or paving, not walls. */
    hard: 0.5,
    /** A fence this near a car park's edge all along is the car park's (m). */
    fence: 3,
    /** The squares it is worked out in (m). */
    cell: 0.25,
};

type Area = { outer: XZ[]; holes: XZ[][] };
type Edge = { id: string; drivable: boolean; tunnel?: boolean; bridge?: boolean; kind: string; surface?: string; sidewalk?: string; width: number; pts: XZ[] };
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
export type Gap = FrontageStrip & { holes: XZ[][]; m2: number };

/** What a square is: nothing yet, something that keeps its neighbour as it is, a wall, or (from FIRST) a surface. */
const BARE = 0, OPEN = 1, WALL = 2, FIRST = 3;
const r2 = (v: number) => Math.round(v * 100) / 100;

export function leftovers(inp: GapInput): Gap[] {
    const shops = inp.shops.filter((p) => inp.shops.filter((q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < GAP.near).length >= GAP.shops);
    const out: Gap[] = [];
    for (const group of clusters(shops, 2 * GAP.near)) out.push(...inMiddle(inp, group));
    return out.map((g, i) => ({ ...g, id: `gap:${i}` }));
}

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

function inMiddle(inp: GapInput, shops: XZ[]): Gap[] {
    const S = GAP.cell, M = GAP.near + 30;
    const x0 = Math.floor(Math.min(...shops.map((p) => p[0])) - M), z0 = Math.floor(Math.min(...shops.map((p) => p[1])) - M);
    const w = Math.ceil((Math.max(...shops.map((p) => p[0])) + M - x0) / S), h = Math.ceil((Math.max(...shops.map((p) => p[1])) + M - z0) / S);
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
    const inArea = (a: Area) => (p: XZ) => pointInRing(p, a.outer) && !a.holes.some((q) => pointInRing(p, q));

    // the lower first: what is painted later lies over it
    for (const a of inp.keep) paint(a.outer, 0, OPEN, inArea(a));
    const ways = inp.edges.filter((e) => !e.tunnel && e.pts.length > 1);
    const gravel = (e: Edge) => GRAVEL_SURFACES.has(e.surface ?? '') || e.kind === 'track' || e.kind === 'path' && !e.surface;
    const paving = (e: Edge) => ['paving_stones', 'sett', 'concrete', 'paved'].includes(e.surface ?? '') || e.kind === 'pedestrian';
    const stone = new Set(ways.filter((e) => e.drivable && paving(e)).map((e) => e.id));
    const strip = (e: Edge, half: number, kind: number, over = true) => paint(e.pts, half, kind, (p) => lineDist(e.pts, p[0], p[1]) <= half, over);
    for (const e of ways) if (!e.drivable) strip(e, e.width / 2, gravel(e) ? OPEN : paving(e) ? surface(e.id, 'walk') : surface('', 'road'));
    for (const e of ways) {
        if (!e.drivable) continue;
        const mid = e.pts[Math.floor(e.pts.length / 2)]!, built = inp.builtUp.some((a) => inArea(a)(mid) || inArea(a)(e.pts[0]!));
        const { pave } = streetEdges(e, built), half = e.width / 2 + STREET.kerb + STREET.pavement;
        if (pave) {
            const k = surface(e.id, 'pavement');
            paint(e.pts, half, k, (p) => lineDist(e.pts, p[0], p[1]) <= half && (pave === 'both' || (sideOf(e.pts, p) > 0) === (pave === 'right')));
        }
    }
    for (const p of inp.paved) paint(p.ring, 0, surface(p.road ?? '', p.level === 'road' || p.level === 'walk' ? p.level : 'pavement'), (q) => pointInRing(q, p.ring));
    for (const a of inp.parking) paint(a.outer, 0, surface('', 'road'), inArea(a));
    for (const e of ways) if (e.drivable) paint(e.pts, e.width / 2, gravel(e) ? OPEN : surface(e.kind === 'service' ? '' : e.id, 'road'), (p) => inCarriageway(e, p[0], p[1]));
    const round = (l: XZ[]) => inp.parking.some((a) => l.every((p) => edgeDist(a.outer, p[0], p[1]) < GAP.fence));
    for (const l of [...inp.lines, ...inp.fences.filter((f) => !round(f))]) paint(l, 0.4, OPEN, (p) => lineDist(l, p[0], p[1]) < 0.4, false);
    for (const p of [...inp.trees, ...inp.left]) paint([p], 0.6, OPEN, (q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.6, false);
    for (const b of inp.buildings) paint(b.footprint, 0, b.town ? WALL : OPEN, (p) => pointInRing(p, b.footprint));

    const out: Gap[] = [], seen = new Uint8Array(w * h), mostCells = GAP.most / (S * S);
    for (let start = 0; start < at.length; start++) {
        if (at[start] !== BARE || seen[start]) continue;
        const cells = [start], shares = new Map<number, number>();
        seen[start] = 1;
        let open = false, walls = 0, hard = 0;
        for (const c of cells) {
            const i = c % w;
            if (i === 0 || i === w - 1 || c < w || c >= w * (h - 1)) { open = true; continue; }
            for (const d of [1, -1, w, -w]) {
                const k = at[c + d]!;
                if (k === BARE) { if (!seen[c + d]) { seen[c + d] = 1; cells.push(c + d); } }
                else if (k === OPEN) open = true;
                else if (k === WALL) walls++;
                else { hard++; shares.set(k, (shares.get(k) ?? 0) + 1); }
            }
        }
        if (open || cells.length > mostCells || cells.length * S * S < GAP.least || hard < GAP.hard * (hard + walls)) continue;
        const [mx, mz] = [0, 1].map((k) => cells.reduce((s, c) => s + centre(c % w, Math.floor(c / w))[k]!, 0) / cells.length) as XZ;
        if (shops.filter((p) => Math.hypot(p[0] - mx, p[1] - mz) < GAP.near).length < GAP.shops) continue;
        const beside = [...shares].sort((a, b) => b[1] - a[1] || a[0] - b[0]).map(([k]) => surfaces[k - FIRST]!);
        const { road, level } = beside.find((s) => s.level === 'road' && stone.has(s.road)) ?? beside[0]!;
        // in under its neighbours by a square, so no seam shows; up to a raised pavement it ends at the kerb
        const grown = new Set(cells);
        for (const c of cells) for (const d of [1, -1, w, -w, w + 1, w - 1, 1 - w, -1 - w]) {
            const k = at[c + d]!;
            if (k === WALL || (k >= FIRST && (level === 'pavement' || surfaces[k - FIRST]!.level !== 'pavement'))) grown.add(c + d);
        }
        const rings = outline(grown, w).map((r) => closed(r.map(([i, j]) => [x0 + i * S, z0 + j * S] as XZ))).filter((r) => r.length > 2)
            .sort((a, b) => size(b) - size(a));
        out.push({ id: '', road, level, ring: rings[0]!, holes: rings.slice(1), m2: Math.round(cells.length * S * S) });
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
