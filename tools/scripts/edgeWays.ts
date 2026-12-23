// The gardens' ways that go on over a tile's edge to a street in the next tile (apps/client/src/world/gardens/overEdges.ts): every
// tile's gardens are laid out as the game does it, and where a path or a drive leaves the tile the next one is asked, by the same rules,
// whether it comes to a street there. A seen garden that reaches over an edge is laid out by what stands on both sides. Printed as JSON by tile; the client's build runs it beside the rest (vite.config.ts `edgeWays`).
//
//   node tools/scripts/edgeWays.ts
import { resolve } from 'node:path';
import { FacadeStyle, chance, facadeStyle, homesIn, isVilla, nearBox, openShare, type GenTile } from '../../packages/town-kit/src/index.ts';
import { tileId } from '../../packages/protocol/src/grid.ts';
import { inRing } from '../../packages/protocol/src/ring.ts';
import { garageDrives, garagesOf } from '../../apps/client/src/world/gardens/garageDrives.ts';
import { comingIn, frontsOf, goesOn, outAt, treeAt, withHomes, type Edges } from '../../apps/client/src/world/gardens/overEdges.ts';
import { cut, hasMail, layOut, type Garden, type Strip } from '../../apps/client/src/world/gardens/plan.ts';
import { toStreet } from '../../apps/client/src/world/gardens/ways.ts';
import { packPast, sampleGrid } from '../../packages/protocol/src/pastEdge.ts';
import { onSunk } from '../../packages/protocol/src/sunk.ts';
import { hasFront } from '../../apps/client/src/world/asLoaded.ts';
import { flatPaths, stairPath } from '../../apps/client/src/world/flatYard.ts';
import { doorPath } from '../../apps/client/src/world/gardens/doorPath.ts';
import { siteOf } from '../../apps/client/src/world/site.ts';
import { scattered } from '../../apps/client/src/world/nature/clearings.ts';
import { byHand, standingIn } from '../../apps/client/src/world/standing.ts';
import { lookAgain } from './lookAgain.ts';
import { piecesOf } from './cutTiles.ts';
import { segDist } from '../../packages/protocol/src/segment.ts';
import { edgeSquares, packEdge } from '../../apps/client/src/world/light/woodEdge.ts';
import { fieldWalls, hasWalls, packWalls } from '../../apps/client/src/world/fieldWalls.ts';
import { knownOf, landOf, loadedTile, type Loaded } from './loadedTiles.ts';
import { townTileIds } from './midblocks.ts';

const r2 = ([x, z]: readonly [number, number]): [number, number] => [Math.round(x * 100) / 100, Math.round(z * 100) / 100];

type XZ = [number, number];
/** Nor does one go on that hardly crosses the edge but runs along it (the sine of the angle between them). */
const ACROSS = 0.25;
/** A way over the edge comes from no house farther from it than this, and meets no garden farther in (m). */
const NEAR = 60;
/** A door no farther from an edge than this may have its street past it (m): as far as a path is looked for (gardens/wayIn.ts). */
const BEYOND = 45;
/** A draw in two digits that still picks the same of three or of four pavings (ground/shape.ts). */
const coarse = (v: number) => Math.round(((Math.floor(v * 12) + 0.5) / 12) * 100) / 100;
const within = ({ bounds: b }: GenTile, [x, z]: XZ) => x >= b.minX && x <= b.maxX && z >= b.minZ && z <= b.maxZ;

type Left = { s: Strip; from: string; to: string };
type Tile = Loaded & { site: ReturnType<typeof siteOf>; plots: XZ[][]; posts: Map<number, number>; laid: Garden[] };

/** The two sides of a drive down to a cellar. */
const edgesOf = (d: NonNullable<Garden['down']>): [XZ, XZ][] => [-1, 1].map((k) => [onSunk(d, 0, (k * d.w) / 2), onSunk(d, Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]), (k * d.w) / 2)]);

/** Garden `g` of a house in tile `from`, cut at the tiles' edges: what lies in each. */
function partsOf(g: Garden, from: string, tiles: ReadonlyMap<string, Loaded>): Map<string, Garden> {
    const out = new Map<string, Garden>(), two = (v: number) => Math.round(v * 100) / 100, { id: name, footprint, obb } = tiles.get(from)!.t.buildings.find((b) => b.id === g.id)!;
    const part = (id: string): Garden | undefined => {
        const t = tiles.get(id)?.t;
        if (!t || out.has(id)) return out.get(id);
        const { minX, maxX, minZ, maxZ } = t.bounds, plot = [[minX, 0, 1, 0], [maxX, 0, -1, 0], [0, minZ, 0, 1], [0, maxZ, 0, -1]].reduce((ring, [x, z, nx, nz]) => cut(ring, ring.map(() => ''), { x: x!, z: z!, nx: nx!, nz: nz!, tag: '' }).ring, g.plot);
        // (a house at the very edge may have all of its ground in the next tile)
        out.set(id, { id: id === from ? g.id : '', plot: (plot.length > 2 || id !== from ? plot : g.plot).map(r2), fences: [], strips: [], things: [], ...(id === from ? {} : { house: { id: name, footprint, obb } }), ...(id === from && g.doors ? { doors: g.doors.map((d) => ({ ...d, x: two(d.x), z: two(d.z), r: two(d.r), ...(d.nx === undefined ? {} : { nx: two(d.nx), nz: two(d.nz!) }) })) } : {}) });
        return out.get(id);
    };
    part(from);
    // (a deck stays whole, in its house's tile)
    if (g.decks) part(from)!.decks = g.decks.map((d) => ({ ...d, a: r2(d.a), b: r2(d.b), w: two(d.w), y: two(d.y), foot: two(d.foot), ...(d.steps && { steps: { from: r2(d.steps.from), to: r2(d.steps.to), low: two(d.steps.low) } }) }));
    for (const f of g.fences) for (const p of piecesOf(f.pts[0]!, f.pts[1]!)) part(p.tile)?.fences.push({ ...f, ...(f.y !== undefined && { y: two(f.y) }), v: two(f.v), pts: [r2(p.a), r2(p.b)] });
    for (const s of g.strips) piecesOf(s.a, s.b).forEach((p, i, l) => part(p.tile)?.strips.push({ ...s, a: r2(p.a), b: r2(p.b), v: coarse(s.v), laid: true, ...(i ? { over: 'a' as const } : l.length > 1 ? { over: 'b' as const } : {}) }));
    const d = g.down;
    if (d) {
        const down = { ...d, a: r2(d.a), b: r2(d.b), w: two(d.w), foot: two(d.foot), level: two(d.level), top: [two(d.top[0]), two(d.top[1])] as const, ...(d.beside && { beside: { ...d.beside, to: two(d.beside.to) } }) };
        for (const [p, q] of edgesOf(d)) for (const { tile } of piecesOf(p, q)) { const at = part(tile); if (at) at.down = down; }
        part(from)!.down = down;
    }
    for (const q of g.gates ?? []) { const p = part(tileId(Math.floor(q.pts[0][0] / 250), Math.floor(-q.pts[0][1] / 250))); if (p) (p.gates ??= []).push({ ...q, pts: [r2(q.pts[0]), r2(q.pts[1])] }); }
    for (const x of g.things) part(tileId(Math.floor(x.x / 250), Math.floor(-x.z / 250)))?.things.push({ ...x, x: two(x.x), z: two(x.z), yaw: two(x.yaw), s: two(x.s), v: two(x.v) });
    return out;
}

/** Tile `id` with what stands in the tiles round it, as one. */
function roundOf<T extends Loaded>(id: string, tiles: ReadonlyMap<string, T>): { all: T[]; t: GenTile; site: ReturnType<typeof siteOf> } {
    const l = tiles.get(id)!, { minX, maxX, minZ, maxZ } = l.t.bounds;
    const { tx, ty } = l.t, all = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, y]) => tiles.get(tileId(tx + x!, ty + y!)) ?? []), there = (x: number, y: number) => (tiles.has(tileId(tx + x, ty + y)) ? 250 : 0);
    const t = { ...l.t, bounds: { minX: minX - there(-1, 0), maxX: maxX + there(1, 0), minZ: minZ - there(0, 1), maxZ: maxZ + there(0, -1) }, ...Object.fromEntries((['buildings', 'roads', 'areas', 'barriers', 'trees', 'props', 'rails'] as const).map((k) => [k, all.flatMap((o) => (o.t[k] ?? []) as unknown[])])) } as GenTile;
    return { all, t, site: siteOf(t, all.flatMap((o) => (o.streets ? standingIn(o.streets) : []))) };
}

/** The seen gardens near an edge of tile `id`, laid out by the houses and the streets of the tiles round it too. */
function seenOver(id: string, tiles: ReadonlyMap<string, Loaded>): Garden[] {
    const l = tiles.get(id)!, { minX, maxX, minZ, maxZ } = l.t.bounds, own = new Set(l.t.buildings.filter((b) => b.garden && b.front !== undefined && !l.hand.has(b.id) && Math.min(b.obb.cx - minX, maxX - b.obb.cx, b.obb.cz - minZ, maxZ - b.obb.cz) < NEAR).map((b) => b.id));
    if (!own.size) return [];
    const { all, t, site } = roundOf(id, tiles);
    const inside = ([x, z]: XZ) => x >= minX && x <= maxX && z >= minZ && z <= maxZ;
    return layOut(t, (b) => all.some((o) => o.hand.has(b)), site, undefined, (b) => own.has(b.id), { full: true }).out
        .filter((g) => ![...g.fences.flatMap((f) => f.pts), ...g.strips.flatMap((s) => [s.a, s.b]), ...g.things.map((x): XZ => [x.x, x.z]), ...(g.down ? edgesOf(g.down).flat() : [])].every(inside));
}
/** The paths from tile `id`'s doors that come to nothing in it but to a street past its edge, by their house: laid by the same rules on the ground of the tiles round it too. */
function doorsOver(id: string, tiles: ReadonlyMap<string, Tile>, edges: Readonly<Record<string, Edges>>): Map<string, Strip[][]> {
    const l = tiles.get(id)!, { minX, maxX, minZ, maxZ } = l.t.bounds, skip = (b: string) => l.hand.has(b), out = new Map<string, Strip[][]>();
    const near = (d: { x: number; z: number }) => Math.min(d.x - minX, maxX - d.x, d.z - minZ, maxZ - d.z) < BEYOND, stops = (g: Garden) => !g.strips.some((s) => s.kind === 'path') || g.strips.some((s) => s.worn || s.open);
    const villas = l.laid.flatMap((g) => { const b = g.id && g.doors?.[0] && near(g.doors[0]) && l.t.buildings.find((o) => o.id === g.id); return b && !b.garden && stops(g) ? [{ b, g }] : []; });
    // (only where a block of flats stands so near an edge that a door of it may)
    const blocks = l.t.buildings.some((b) => facadeStyle(b) === FacadeStyle.Apartments && !skip(b.id) && b.footprint.some(([x, z]) => near({ x, z })));
    const flats = blocks ? flatPaths(l.t, skip, l.site, l.laid) : { all: [], lost: [] }, lost = flats.lost.filter(({ d }) => near(d));
    if (!villas.length && !lost.length) return out;
    const { all, t, site } = roundOf(id, tiles), theirs = flats.all.map(({ g }) => g), leaves = (l: readonly Strip[]) => l.some((s) => !s.worn && !s.open && piecesOf(s.a, s.b).some((p) => p.tile !== id));
    // the gardens round those doors, with the fences and all that stands in them: a path goes along no neighbour's fence
    const ends = [...villas.map(({ g }) => g.doors![0]!), ...lost.map(({ d }) => d)], laid = all.flatMap((o) => {
        const { out: gardens, guests } = layOut(o.t, (b) => o.hand.has(b), o.site, goesOn(edges[o.t.id]), ({ obb }) => ends.some((d) => Math.hypot(d.x - obb.cx, d.z - obb.cz) < BEYOND + 25), { full: true, parts: edges[o.t.id]?.seen });
        return [...gardens, ...guests];
    });
    const add = (b: string, way: Strip[]) => { if (leaves(way) && !way.some((s) => s.worn || s.open)) out.set(b, [...(out.get(b) ?? []), way]); };
    for (const { b, g } of villas) {
        const own: Garden = { ...g, doors: g.doors!.map((d) => ({ ...d })), strips: g.strips.filter((s) => !s.worn) };
        doorPath(b, own, t, site, [...laid.filter((o) => o.id !== b.id), own]);
        add(b.id, own.strips.filter((s) => s.kind === 'path'));
    }
    for (const { b, d } of lost) if (!site.near(d.x, d.z, 4).onPaving(d.x + d.nx, d.z + d.nz)) add(b.id, stairPath(b, { ...d }, t, site, laid, theirs));
    return out;
}
/** The seen gardens that reach over an edge, each tile its part of them. */
export function seenParts(tiles: ReadonlyMap<string, Loaded>): Map<string, Garden[]> {
    const out = new Map<string, Garden[]>();
    for (const id of tiles.keys()) for (const g of seenOver(id, tiles)) for (const [to, part] of partsOf(g, id, tiles)) (out.get(to) ?? out.set(to, []).get(to)!).push(part);
    return out;
}
/** The ways over the edges of the tiles `ids`, by tile. `loaded`: gets the tiles as they were loaded for it. */
export function edgeWays(root: string, ids: readonly string[] = townTileIds(root), loaded = new Map<string, Loaded>()): Record<string, Edges> {
    const tiles = new Map<string, Tile>(), left: Left[] = [], changed = new Map<string, Loaded>();
    const out: Record<string, Edges> = {}, of = (id: string) => (out[id] ??= { out: [], in: [] });
    /** Lays out tile `id`; `on`: what is said of each way that leaves it. */
    const lay = (id: string, on: (s: Strip) => boolean) => {
        const l = tiles.get(id)!, garages = garagesOf(l.streets), skip = (b: string) => l.hand.has(b), { minX, maxX, minZ, maxZ } = l.t.bounds, { out: gardens, guests } = layOut(l.t, skip, l.site, on, ({ obb: { cx, cz } }) => Math.min(cx - minX, maxX - cx, cz - minZ, maxZ - cz) < NEAR, { parts: out[id]?.seen }), all = [...gardens, ...guests];
        l.laid = [...all, ...garageDrives(garages, l.t, skip, l.site, all, on)];
        return all;
    };
    // the houses before which a paving strip of the next tile lies: what each tile can't tell by itself is asked of those round it
    const asked = new Map<string, { strip: string; i: number; p: XZ }[]>();
    // the ground past each tile's edge that is asked for, by its houses as they are laid and by all that is laid out after
    const posts = new Map(ids.map((id) => [id, new Map<number, number>()]));
    for (const id of ids) {
        const ask: { strip: string; i: number; p: XZ }[] = [], l = loadedTile(root, id, (strip, i, p) => { ask.push({ strip, i, p }); return undefined; }, posts.get(id));
        if (l) { loaded.set(id, l); asked.set(id, ask); }
    }
    for (const [id, ask] of asked) {
        const { tx, ty } = loaded.get(id)!.t, round = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => ((x || y) && loaded.get(tileId(tx + x, ty + y))) || [])), fronts: Record<string, string> = {};
        for (const { strip, i, p } of ask) for (const l of round) {
            const b = l.t.buildings.find((o) => Math.abs(o.obb.cx - p[0]) < 80 && Math.abs(o.obb.cz - p[1]) < 80 && inRing(o.footprint, p[0], p[1]));
            // (what lies before a home made by hand is its own tile's to say: nothing is known of it here)
            if (b && l.hand.has(b.id) && isVilla(b)) break;
            if (b) { fronts[strip] = (fronts[strip] ?? '').padEnd(i, '-') + (hasFront(b, { hand: (h) => l.hand.has(h), taken: l.taken }) ? 1 : 0); break; }
        }
        // (most say what the rest of the strip says already)
        const l = Object.keys(fronts).length ? loadedTile(root, id, frontsOf({ out: [], in: [], fronts }), posts.get(id))! : null;
        if (l && JSON.stringify(l.t.areas) !== JSON.stringify(loaded.get(id)!.t.areas)) { of(id).fronts = fronts; changed.set(id, l); }
    }
    for (const [id, l] of changed) loaded.set(id, l);
    for (const [id, l] of loaded) if (Object.keys(l.whole).length) of(id).whole = l.whole;
    for (const [id, again] of Object.entries(lookAgain(root))) if (loaded.has(id)) of(id).again = again;
    for (const id of loaded.keys()) { const land = landOf(root, id); if (land) of(id).land = land; }
    for (const [id, l] of loaded) tiles.set(id, { ...l, site: siteOf(l.t, l.streets ? standingIn(l.streets) : []), plots: [], posts: posts.get(id)!, laid: [] });
    for (const [id, parts] of seenParts(tiles)) of(id).seen = parts;
    // first all that leave their tile, and every garden's ground: a way goes through nobody's
    for (const [id, l] of tiles) l.plots = lay(id, (s) => {
        const d = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1, to = tileId(Math.floor((s.b[0] + ((s.b[0] - s.a[0]) / d) * 0.3) / 250), Math.floor(-(s.b[1] + ((s.b[1] - s.a[1]) / d) * 0.3) / 250));
        if (to !== id && tiles.has(to)) left.push({ s: { ...s }, from: id, to });
        return false;
    }).map((g) => g.plot);
    const joined = new Map<string, { from: string; to: string; rest: Strip[] }>();
    for (const { s, from, to } of left) {
        const n = tiles.get(to)!, d = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) || 1, key = `${from} ${outAt(s.b)}`;
        // (one from a door past the edge is in the next tile already)
        const inside = !within(tiles.get(from)!.t, s.a), on = Math.min(Math.abs(s.b[0] - n.t.bounds.minX), Math.abs(s.b[0] - n.t.bounds.maxX)) < 0.05 ? 0 : 1;
        if (joined.has(key) || !inside && Math.abs(s.b[on]! - s.a[on]!) / d < ACROSS) continue;
        // (a hair's breadth in, where it is this tile's to say)
        const b: [number, number] = [s.b[0] + ((s.b[0] - s.a[0]) / d) * 0.02, s.b[1] + ((s.b[1] - s.a[1]) / d) * 0.02], way = toStreet({ ...s, b }, n.site.near(b[0], b[1], 45), n.t.bounds, n.plots);
        if (!way || way === 'hedge' || way.some((w) => w.open)) continue;
        // what lies past the edge: the straight way's own part, or from where it bends there
        const rest = way.length > 1 ? way.slice(1) : way;
        joined.set(key, { from, to, rest: rest.map((w, i) => ({ a: r2(i ? w.a : s.b), b: r2(w.b), w: w.w, kind: w.kind, v: coarse(w.v), ...(w.paving ? { paving: w.paving } : {}), ...(i || inside ? {} : { over: 'a' as const }) })) });
    }
    // then those that are taken: a way that could go two ways goes the first
    for (const id of new Set([...joined.values()].map((j) => j.from))) {
        lay(id, (s) => joined.has(`${id} ${outAt(s.b)}`));
        for (const g of tiles.get(id)!.laid) {
            const rests = g.strips.filter((s) => s.on).map((s) => {
                const at = outAt(s.b), { to, rest } = joined.get(`${id} ${at}`)!;
                of(id).out.push(at);
                of(to).in.push(...rest);
                return rest;
            });
            // its mailbox, which the garden has by the last way out of it, stands by the street too
            const rest = g.strips[g.strips.length - 1]?.on && g.strips.some((s) => s.kind === 'path') && hasMail(g.id) && !tiles.get(id)!.t.buildings.find((b) => b.id === g.id)?.garden && rests[rests.length - 1];
            if (rest) rest[rest.length - 1]!.mail = Math.round(chance(g.id, 'mailcol') * 100) / 100;
        }
    }
    // the doors whose path comes to nothing in their own tile: to a street past its edge
    const doors = [...tiles.keys()].map((id) => [id, doorsOver(id, tiles, out)] as const);
    for (const [id, houses] of doors) for (const [b, paths] of houses) for (const path of paths) {
        const parts = path.flatMap((s) => piecesOf(s.a, s.b).map((p, i, l) => ({ tile: p.tile, s: { ...s, a: r2(p.a), b: r2(p.b), v: coarse(s.v), ...(i ? { over: 'a' as const } : l.length > 1 ? { over: 'b' as const, on: true } : {}) } })));
        const own = parts.filter((p) => p.tile === id).map((p) => p.s), last = parts[parts.length - 1]!;
        if (own.length) { const all = (of(id).doors ??= {}) as Record<string, Strip[]>; (all[b] ??= []).push(...own); tiles.get(id)!.laid.push({ id: '', plot: [], fences: [], strips: own, things: [] }); }
        // (a villa's mailbox by the street, as above)
        if (last.tile !== id && hasMail(b) && isVilla(tiles.get(id)!.t.buildings.find((o) => o.id === b)!)) last.s.mail = Math.round(chance(b, 'mailcol') * 100) / 100;
        for (const p of parts) if (p.tile !== id && tiles.has(p.tile)) of(p.tile).in.push(p.s);
    }
    // the ground past the edges that something stands on: what the houses and their doors asked of it, and along the paths and drives
    for (const [id, l] of tiles) {
        const on = (x: number, z: number) => { if (!within(l.t, [x, z])) sampleGrid(l.t.terrain[0], x, z); };
        const along = (a: XZ, b: XZ, r: number) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2) + 1; for (let k = 0; k <= n; k++) for (const u of [-r, 0, r]) for (const v of [-r, 0, r]) on(a[0] + ((b[0] - a[0]) * k) / n + u, a[1] + ((b[1] - a[1]) * k) / n + v); };
        for (const s of l.laid.flatMap((g) => g.strips)) along(s.a, s.b, s.w / 2 + 1);
        for (const g of out[id]?.seen ?? []) { for (const f of g.fences) along(f.pts[0]!, f.pts[1]!, 0.5); for (const x of g.things) along([x.x, x.z], [x.x, x.z], 1); }
        if (l.posts.size) of(id).past = packPast(l.t.terrain[0], l.posts);
    }
    // the neighbours' houses by whose walls a tile's open ground is lawn
    for (const [id, { t }] of tiles) {
        const homes = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => (x || y ? homesIn(tiles.get(tileId(t.tx + x, t.ty + y))?.t.buildings ?? []) : []))), near: number[] = [];
        for (let i = 0; i < homes.length; i += 3) if (nearBox(t.bounds, homes[i]!, homes[i + 1]!, homes[i + 2]!)) near.push(homes[i]! - t.bounds.minX, homes[i + 1]! - t.bounds.minZ, homes[i + 2]!);
        if (near.length) of(id).homes = near;
    }
    // what the ground is, 2.5 m a square: a wood, or not (the last of its areas that lies there, as it is painted)
    const woods = new Map<string, Uint8Array>(), woodsOf = (id: string, t: GenTile) => {
        let w = woods.get(id);
        if (w) return w;
        woods.set(id, w = new Uint8Array(100 * 100));
        const { minX, minZ } = t.bounds, at = (v: number) => Math.max(0, Math.min(100, Math.ceil(v / 2.5 - 0.5)));
        for (const a of t.areas) for (let zs = a.ring.map((p) => p[1] - minZ), j = at(Math.min(...zs)), to = at(Math.max(...zs)); j < to; j++) {
            // where its rings cross the row, west to east: inside from every other one to the next
            const z = minZ + (j + 0.5) * 2.5, xs: number[] = [];
            for (const ring of [a.ring, ...(a.holes ?? [])]) for (let i = 0, k = ring.length - 1; i < ring.length; k = i++) { const p = ring[i]!, q = ring[k]!; if ((p[1] > z) !== (q[1] > z)) xs.push(p[0] + ((z - p[1]) * (q[0] - p[0])) / (q[1] - p[1])); }
            xs.sort((p, q) => p - q);
            for (let k = 0; k + 1 < xs.length; k += 2) w.fill(a.kind === 'forest' ? 1 : 0, j * 100 + at(xs[k]! - minX), j * 100 + at(xs[k + 1]! - minX));
        }
        return w;
    };
    // the walls and fences between the villages' fields and the roads, by what stands in the tile and right past its edges
    for (const [id, l] of tiles) {
        const { t } = l, round = [-1, 0, 1].flatMap((x) => [-1, 0, 1].flatMap((y) => tiles.get(tileId(t.tx + x, t.ty + y)) ?? []));
        if (!knownOf(root, t).town) continue;
        const homes = withHomes(t, out[id]).homes!, near = round.filter((o) => o.laid !== undefined), at = ([x, z]: XZ) => x > t.bounds.minX - 5 && x < t.bounds.maxX + 5 && z > t.bounds.minZ - 5 && z < t.bounds.maxZ + 5, ways = near.flatMap((o) => o.laid.flatMap((g) => g.strips)).filter((s) => at(s.a) || at(s.b) || Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1]) > 5);
        const free = (x: number, z: number, post = 15) => {
            const own = near.find((o) => within(o.t, [x, z]));
            // (what the map calls something else than open ground, and what is mown)
            if (!own || own.t.areas.some((a) => !(a.kind === 'grass' && !a.mown || a.kind === 'farmland') && inRing(a.ring, x, z) && !a.holes?.some((h) => inRing(h, x, z)))) return false;
            return openShare(x, z, homes) >= 1 && near.every(({ site }) => !site.inHouse(x, z) && !site.onRoad(x, z, 0.8) && !site.onTrack(x, z, 9) && !site.atBarrier(x, z, post) && !site.atPoint(x, z, 1.3)) && !ways.some((s) => segDist(x, z, s.a, s.b) < s.w / 2 + 1.5);
        };
        const walls = fieldWalls(t.bounds, t.roads.filter((r) => hasWalls(r.kind) && !r.bridge && !r.tunnel), free);
        if (walls.length) of(id).walls = packWalls(walls, t.bounds);
        // and the young trees where a wood meets those fields
        const wide = [-1, 0, 1].flatMap((y) => [-1, 0, 1].map((x) => { const n = tileId(t.tx + x, t.ty - y), o = tiles.get(n); return o && woodsOf(n, o.t); }));
        const wood = (x: number, z: number) => { const i = Math.floor((x - t.bounds.minX) / 2.5) + 100, j = Math.floor((z - t.bounds.minZ) / 2.5) + 100; return wide[Math.floor(j / 100) * 3 + Math.floor(i / 100)]?.[(j % 100) * 100 + (i % 100)] === 1; };
        const edge = edgeSquares(t.bounds.minX, t.bounds.minZ, 250, wood, (x, z) => free(x, z, 1.5));
        if (edge.length) of(id).edge = packEdge(edge, t.bounds);
    }
    // the trees the pipeline scattered over garden land that stand in a drive or a path
    for (const [id, l] of tiles) { const gone = inTheWays(id, l, out[id]); if (gone.length) of(id).felled = gone.flatMap(([x, z]) => treeAt(l.t, x, z)); }
    return out;
}

/** A tree is asked of the ways of the houses so near it (m, each way): a way may be long. */
const BY = 40;
/** The scattered trees in the ways of a tile's gardens, by their middle. Only the ways are laid out: some 3 s for all the towns, where whole gardens take 9. */
function inTheWays(id: string, l: Tile, e: Edges | undefined): XZ[] {
    const trees = l.t.trees.filter((q) => scattered(q[3])).map(([x, z]): XZ => [x, z]);
    if (!trees.length) return [];
    const skip = (b: string) => l.hand.has(b), site = siteOf(l.t, [...(l.streets ? standingIn(l.streets) : []), ...byHand(id)]), on = goesOn(e);
    const { out, guests } = layOut(l.t, skip, site, on, ({ obb }) => trees.some(([x, z]) => Math.abs(x - obb.cx) < BY && Math.abs(z - obb.cz) < BY), { parts: e?.seen }), all = [...out, ...guests];
    const ways = [...all, ...garageDrives(garagesOf(l.streets), l.t, skip, site, all, on), ...comingIn(e)].flatMap((g) => g.strips);
    return trees.filter(([x, z]) => ways.some((s) => segDist(x, z, s.a, s.b) < s.w / 2 + CLEAR));
}
/** So far from a drive's edge a trunk's middle stands (m). */
const CLEAR = 0.2;

if (process.argv[1] && resolve(process.argv[1]) === import.meta.filename) console.log(JSON.stringify(edgeWays(resolve(import.meta.dirname, '../..'))));
